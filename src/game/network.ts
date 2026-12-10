import Peer, { DataConnection } from 'peerjs';
import {
  AnimalSpecies,
  LobbyPlayer,
  MatchSnapshot,
  NetMessage,
  PlayerInput,
  RoomSettings,
  TeamId,
} from './types';
import { MqttRelayClient, RELAY_BROKERS } from './mqttRelay';

const PEER_PREFIX = 'fluffy-brawl-v3-';
const TOPIC_PREFIX = 'fb3d/v3';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
// First letter encodes which WSS relay broker hosts the room (invisible to users!)
const BROKER_0_PREFIX = 'ABCDEFGHJKLM'; // wss://broker.hivemq.com:8884/mqtt
const BROKER_1_PREFIX = 'NPQRSTUVWXYZ'; // wss://broker.emqx.io:8084/mqtt

const PEER_CONFIG = {
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
      // Public OpenRelay TURN servers (UDP + TCP + TLS on 80/443 for strict NATs)
      {
        urls: 'turn:openrelay.metered.ca:80',
        username: 'openrelayproject',
        credential: 'openrelayproject',
      },
      {
        urls: 'turn:openrelay.metered.ca:443',
        username: 'openrelayproject',
        credential: 'openrelayproject',
      },
      {
        urls: 'turn:openrelay.metered.ca:443?transport=tcp',
        username: 'openrelayproject',
        credential: 'openrelayproject',
      },
    ],
  },
};

function randomId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function generateRoomCode(brokerIdx = 0): string {
  const firstPool = brokerIdx === 1 ? BROKER_1_PREFIX : BROKER_0_PREFIX;
  let out = firstPool[Math.floor(Math.random() * firstPool.length)];
  for (let i = 1; i < 4; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

function brokerIndexForCode(code: string): number {
  const first = code[0] ?? 'A';
  return BROKER_1_PREFIX.includes(first) ? 1 : 0;
}

export function extractRoomCode(raw: string): string {
  const trimmed = raw.trim();
  // Support pasting full invite URL like https://.../?room=K7M2
  const match = trimmed.match(/[?&]room=([A-Za-z0-9]{3,8})/i);
  if (match) return match[1].toUpperCase();
  return trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

type RelayEnvelope =
  | { from: string; to?: string; msg: NetMessage }
  | { from: string; to?: string; msg: { type: 'leave' } }
  | { from: string; to?: string; msg: { type: 'heartbeat' } };

export interface NetworkCallbacks {
  onLobbyUpdate: (players: LobbyPlayer[], settings: RoomSettings, roomCode: string) => void;
  onSnapshot: (snapshot: MatchSnapshot) => void;
  onPeerInput: (peerId: string, input: PlayerInput) => void;
  onPeerLeft?: (peerId: string) => void;
  onStatus: (status: 'idle' | 'connecting' | 'connected' | 'error', msg?: string) => void;
}

export class NetworkManager {
  public role: 'none' | 'host' | 'guest' = 'none';
  public localId = 'local-host';
  public roomCode = '';

  // Layer 1: Direct WebRTC P2P (ultra-low latency on LAN/open NAT)
  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null;
  private guestConns = new Map<string, DataConnection>();

  // Layer 2: WSS MQTT Relay (100% firewall/4G/CGNAT-proof over HTTPS/WSS)
  private relay: MqttRelayClient | null = null;
  private relayBrokerIdx = 0;
  private relayPeersLastSeen = new Map<string, number>();
  private hostLastSeen = 0;

  private handshakedPeers = new Set<string>();
  private callbacks: NetworkCallbacks;

  private connectTimer: number | null = null;
  private helloRetryTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private isIntentionalDisconnect = false;
  private unloadHandler: (() => void) | null = null;

  private lobbyPlayers: LobbyPlayer[] = [];
  private settings: RoomSettings = {
    mapId: 'submarine',
    botCount: 4,
    targetWins: 3,
  };

  constructor(callbacks: NetworkCallbacks) {
    this.callbacks = callbacks;
  }

  public getLobbyPlayers(): LobbyPlayer[] {
    return this.lobbyPlayers;
  }

  public getSettings(): RoomSettings {
    return this.settings;
  }

  private roomTopics(code: string) {
    const base = `${TOPIC_PREFIX}/${code}`;
    return {
      toHost: `${base}/to-host`,
      fromHost: `${base}/from-host`,
      snap: `${base}/snap`,
    };
  }

  private clearTimers() {
    if (this.connectTimer !== null) {
      window.clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
    if (this.helloRetryTimer !== null) {
      window.clearInterval(this.helloRetryTimer);
      this.helloRetryTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private attachUnloadCleanup() {
    this.detachUnloadCleanup();
    this.unloadHandler = () => {
      if (this.relay?.isReady && this.roomCode && this.roomCode !== 'SOLO') {
        const topics = this.roomTopics(this.roomCode);
        if (this.role === 'guest') {
          this.relay.publish(
            topics.toHost,
            JSON.stringify({ from: this.localId, msg: { type: 'leave' } })
          );
        } else if (this.role === 'host') {
          this.relay.publish(
            topics.fromHost,
            JSON.stringify({
              from: this.localId,
              msg: { type: 'kick', reason: 'Chủ phòng đã đóng phòng.' },
            })
          );
        }
      }
    };
    window.addEventListener('beforeunload', this.unloadHandler);
  }

  private detachUnloadCleanup() {
    if (this.unloadHandler) {
      window.removeEventListener('beforeunload', this.unloadHandler);
      this.unloadHandler = null;
    }
  }

  public startLocalSolo(name: string, species: AnimalSpecies) {
    this.disconnect();
    this.role = 'host';
    this.localId = 'host-local';
    this.roomCode = 'SOLO';
    this.lobbyPlayers = [
      {
        id: this.localId,
        name: name.trim() || 'Bạn',
        species,
        team: 'red',
        isBot: false,
        isHost: true,
        ready: true,
        wins: 0,
      },
    ];
    this.callbacks.onStatus('connected', 'Chế độ chơi nhanh (có thể thêm Bot)');
    this.emitLobby();
  }

  /**
   * Creates an Online Room with Dual-Layer Transport:
   * - Races all WSS Relays in parallel (HiveMQ + EMQX) so room opens in ~1–2s on 100% of Wi-Fi/4G/CGNAT networks
   * - Simultaneously opens PeerJS WebRTC P2P (with STUN + TURN) on the winning code for direct LAN speedups
   */
  public createOnlineRoom(name: string, species: AnimalSpecies) {
    this.disconnect();
    this.isIntentionalDisconnect = false;
    this.role = 'host';
    this.callbacks.onStatus('connecting', 'Đang tạo phòng online...');

    let roomOpened = false;
    const failedBrokers = new Set<number>();
    const candidateRelays: MqttRelayClient[] = [];
    const candidateCodes = RELAY_BROKERS.map((_, idx) => generateRoomCode(idx));

    const finalizeOpen = (winningCode: string, winningBrokerIdx: number, winningRelay: MqttRelayClient | null) => {
      if (roomOpened || this.isIntentionalDisconnect) return;
      roomOpened = true;
      if (this.connectTimer !== null) {
        window.clearTimeout(this.connectTimer);
        this.connectTimer = null;
      }
      // Close slower racing broker sockets
      for (const r of candidateRelays) {
        if (r !== winningRelay) r.close();
      }
      this.relay = winningRelay;
      this.relayBrokerIdx = winningBrokerIdx;
      this.roomCode = winningCode;
      this.localId = `${PEER_PREFIX}${winningCode}`;
      this.lobbyPlayers = [
        {
          id: this.localId,
          name: name.trim() || 'Chủ Phòng',
          species,
          team: 'red',
          isBot: false,
          isHost: true,
          ready: true,
          wins: 0,
        },
      ];
      this.attachUnloadCleanup();
      this.startHostHeartbeat(winningCode);
      // Also attach PeerJS WebRTC on the exact winning room code for direct LAN P2P speedups!
      this.startHostPeer(winningCode, () => {});
      this.callbacks.onStatus(
        'connected',
        `Phòng ${winningCode} đã mở! Gửi mã hoặc Link Mời cho bạn bè.`
      );
      this.emitLobby();
    };

    this.connectTimer = window.setTimeout(() => {
      if (!roomOpened && !this.isIntentionalDisconnect) {
        for (const r of candidateRelays) r.close();
        this.disconnect();
        this.callbacks.onStatus(
          'error',
          'Không kết nối được máy chủ phòng. Kiểm tra lại Internet rồi thử lại!'
        );
      }
    }, 10000);

    // Race all WSS MQTT Relays simultaneously — fastest healthy broker wins immediately!
    RELAY_BROKERS.forEach((brokerUrl, bIdx) => {
      const code = candidateCodes[bIdx];
      const topics = this.roomTopics(code);
      const relay = new MqttRelayClient({
        brokerUrl,
        clientId: `fbh_${code}_${Math.random().toString(36).slice(2, 7)}`,
        topics: [topics.toHost],
        onReady: () => {
          if (this.isIntentionalDisconnect) {
            relay.close();
            return;
          }
          if (roomOpened) {
            if (this.relay !== relay) relay.close();
            return;
          }
          finalizeOpen(code, bIdx, relay);
        },
        onMessage: (_topic, payload) => {
          if (this.relay !== relay || this.isIntentionalDisconnect) return;
          try {
            const env = JSON.parse(payload) as RelayEnvelope;
            if (!env || !env.from || env.from === this.localId) return;
            this.relayPeersLastSeen.set(env.from, Date.now());
            if (env.msg.type === 'leave') {
              this.removePeer(env.from);
            } else if (env.msg.type !== 'heartbeat') {
              this.handleHostReceive(env.from, env.msg, null);
            }
          } catch {
            // ignore malformed packet
          }
        },
        onError: () => {
          if (this.isIntentionalDisconnect) return;
          if (!roomOpened) {
            failedBrokers.add(bIdx);
            if (failedBrokers.size >= RELAY_BROKERS.length) {
              // All WSS brokers failed -> fallback to PeerJS WebRTC directly
              const fallbackCode = candidateCodes[0];
              this.startHostPeer(fallbackCode, () => finalizeOpen(fallbackCode, 0, null));
            }
            return;
          }
          if (this.relay === relay) {
            this.scheduleHostRelayReconnect(code, bIdx);
          }
        },
        onClose: () => {
          if (this.relay === relay && roomOpened && !this.isIntentionalDisconnect) {
            this.scheduleHostRelayReconnect(code, bIdx);
          }
        },
      });
      candidateRelays.push(relay);
    });
  }

  private scheduleHostRelayReconnect(code: string, bIdx: number) {
    if (this.reconnectTimer !== null || this.isIntentionalDisconnect) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.isIntentionalDisconnect || this.role !== 'host' || this.roomCode !== code) return;
      const topics = this.roomTopics(code);
      const relay = new MqttRelayClient({
        brokerUrl: RELAY_BROKERS[bIdx],
        clientId: `fbh_${code}_${Math.random().toString(36).slice(2, 7)}`,
        topics: [topics.toHost],
        onReady: () => {
          if (this.relay === relay) this.emitLobby();
        },
        onMessage: (_topic, payload) => {
          if (this.relay !== relay || this.isIntentionalDisconnect) return;
          try {
            const env = JSON.parse(payload) as RelayEnvelope;
            if (!env || !env.from || env.from === this.localId) return;
            this.relayPeersLastSeen.set(env.from, Date.now());
            if (env.msg.type === 'leave') this.removePeer(env.from);
            else if (env.msg.type !== 'heartbeat') this.handleHostReceive(env.from, env.msg, null);
          } catch {
            // ignore
          }
        },
        onError: () => {
          if (this.relay === relay && !this.isIntentionalDisconnect) {
            this.scheduleHostRelayReconnect(code, bIdx);
          }
        },
        onClose: () => {
          if (this.relay === relay && !this.isIntentionalDisconnect) {
            this.scheduleHostRelayReconnect(code, bIdx);
          }
        },
      });
      this.relay = relay;
    }, 2000);
  }

  private startHostPeer(code: string, onFallbackOpen: () => void) {
    try {
      const peer = new Peer(`${PEER_PREFIX}${code}`, PEER_CONFIG);
      this.peer = peer;

      peer.on('open', () => {
        if (this.peer !== peer || this.isIntentionalDisconnect) return;
        onFallbackOpen();
      });

      peer.on('disconnected', () => {
        if (this.isIntentionalDisconnect || this.peer !== peer || peer.destroyed) return;
        window.setTimeout(() => {
          if (!this.isIntentionalDisconnect && this.peer === peer && !peer.destroyed) {
            try {
              peer.reconnect();
            } catch {
              // ignore
            }
          }
        }, 2000);
      });

      peer.on('connection', (conn) => {
        if (this.peer !== peer || this.isIntentionalDisconnect) return;
        this.guestConns.set(conn.peer, conn);

        conn.on('open', () => {
          if (this.handshakedPeers.has(conn.peer)) {
            this.sendLobbyTo(conn);
          }
        });

        conn.on('data', (raw) => {
          const msg = raw as NetMessage;
          this.handleHostReceive(conn.peer, msg, conn);
        });

        const handleDrop = () => {
          if (this.guestConns.get(conn.peer) !== conn) return;
          this.guestConns.delete(conn.peer);
          // Only remove player if they are ALSO not active over WSS Relay
          const lastRelay = this.relayPeersLastSeen.get(conn.peer) ?? 0;
          if (Date.now() - lastRelay > 12000) {
            this.removePeer(conn.peer);
          }
        };

        conn.on('close', handleDrop);
        conn.on('error', handleDrop);
      });

      peer.on('error', () => {
        // Non-fatal: WSS Relay handles all clients seamlessly even if PeerJS cloud is unreachable!
      });
    } catch {
      // Non-fatal: WSS Relay keeps working
    }
  }

  private startHostHeartbeat(code: string) {
    if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
    const topics = this.roomTopics(code);
    this.heartbeatTimer = window.setInterval(() => {
      if (this.role !== 'host' || this.isIntentionalDisconnect) return;
      const now = Date.now();
      // Keep guests aware host is alive even while sitting idle in Lobby
      if (this.relay?.isReady) {
        this.relay.publish(
          topics.fromHost,
          JSON.stringify({ from: this.localId, msg: { type: 'heartbeat' } })
        );
      }
      // Prune WSS-only peers that closed their browser abruptly (>14s silent)
      for (const p of [...this.lobbyPlayers]) {
        if (p.id === this.localId || p.isBot) continue;
        const p2pOpen = this.guestConns.get(p.id)?.open ?? false;
        const lastRelay = this.relayPeersLastSeen.get(p.id) ?? 0;
        if (!p2pOpen && lastRelay > 0 && now - lastRelay > 14000) {
          this.removePeer(p.id);
        }
      }
    }, 3500);
  }

  private removePeer(peerId: string) {
    this.guestConns.delete(peerId);
    this.handshakedPeers.delete(peerId);
    this.relayPeersLastSeen.delete(peerId);
    const existed = this.lobbyPlayers.some((p) => p.id === peerId);
    if (existed) {
      this.lobbyPlayers = this.lobbyPlayers.filter((p) => p.id !== peerId);
      this.callbacks.onPeerLeft?.(peerId);
      this.emitLobby();
    }
  }

  /**
   * Joins an Online Room by racing BOTH WSS Relay (instant, firewall-proof) and PeerJS WebRTC P2P!
   */
  public joinOnlineRoom(roomCodeInput: string, name: string, species: AnimalSpecies) {
    this.disconnect();
    this.isIntentionalDisconnect = false;
    const code = extractRoomCode(roomCodeInput);
    if (code.length < 3) {
      this.callbacks.onStatus('error', 'Mã phòng không hợp lệ! Nhập đúng mã 4 ký tự.');
      return;
    }

    this.role = 'guest';
    this.roomCode = code;
    this.localId = randomId('guest');
    this.relayBrokerIdx = brokerIndexForCode(code);
    this.hostLastSeen = Date.now();
    this.callbacks.onStatus('connecting', `Đang vào phòng ${code}...`);

    let joinedLobby = false;
    const topics = this.roomTopics(code);

    const failConnect = (reason: string) => {
      if (this.isIntentionalDisconnect) return;
      this.disconnect();
      this.callbacks.onStatus('error', reason);
    };

    const handleFromHost = (msg: NetMessage) => {
      if (this.isIntentionalDisconnect) return;
      this.hostLastSeen = Date.now();
      if (msg.type === 'lobby_state') {
        if (!joinedLobby) {
          joinedLobby = true;
          if (this.connectTimer !== null) {
            window.clearTimeout(this.connectTimer);
            this.connectTimer = null;
          }
          if (this.helloRetryTimer !== null) {
            window.clearInterval(this.helloRetryTimer);
            this.helloRetryTimer = null;
          }
          this.attachUnloadCleanup();
          this.startGuestHeartbeat(code);
          this.callbacks.onStatus('connected', `Đã vào phòng ${msg.roomCode}!`);
        }
        this.lobbyPlayers = msg.players;
        this.settings = msg.settings;
        this.roomCode = msg.roomCode;
        this.callbacks.onLobbyUpdate(msg.players, msg.settings, msg.roomCode);
      } else if (msg.type === 'snapshot') {
        this.callbacks.onSnapshot(msg.snapshot);
      } else if (msg.type === 'kick') {
        failConnect(msg.reason);
      }
    };

    const sendHello = () => {
      const helloMsg: NetMessage = {
        type: 'hello',
        name: name.trim() || 'Người Chơi',
        species,
      };
      if (this.relay?.isReady) {
        this.relay.publish(
          topics.toHost,
          JSON.stringify({ from: this.localId, msg: helloMsg })
        );
      }
      if (this.hostConn?.open) {
        this.safeSend(this.hostConn, helloMsg);
      }
    };

    this.connectTimer = window.setTimeout(() => {
      if (!joinedLobby && !this.isIntentionalDisconnect) {
        failConnect(
          `Không tìm thấy phòng "${code}" hoặc chủ phòng đã thoát. Kiểm tra lại mã phòng nhé!`
        );
      }
    }, 12000);

    // Retry hello every 700ms over whichever layer is ready until Host confirms!
    this.helloRetryTimer = window.setInterval(() => {
      if (joinedLobby || this.isIntentionalDisconnect) {
        if (this.helloRetryTimer !== null) {
          window.clearInterval(this.helloRetryTimer);
          this.helloRetryTimer = null;
        }
        return;
      }
      sendHello();
    }, 700);

    // Layer 2 (Primary reliable): WSS MQTT Relay matching the Host's room code broker
    const startGuestRelay = (bIdx: number) => {
      const relay = new MqttRelayClient({
        brokerUrl: RELAY_BROKERS[bIdx],
        clientId: `fbg_${code}_${Math.random().toString(36).slice(2, 8)}`,
        topics: [topics.fromHost, topics.snap],
        onReady: () => {
          if (this.relay !== relay || this.isIntentionalDisconnect) return;
          if (!joinedLobby) {
            this.callbacks.onStatus('connecting', `Đã kết nối máy chủ, đang gọi chủ phòng ${code}...`);
          }
          sendHello();
        },
        onMessage: (_topic, payload) => {
          if (this.relay !== relay || this.isIntentionalDisconnect) return;
          try {
            const env = JSON.parse(payload) as RelayEnvelope;
            if (!env || env.from === this.localId) return;
            if (env.to && env.to !== this.localId) return;
            this.hostLastSeen = Date.now();
            if (env.msg.type === 'heartbeat' || env.msg.type === 'leave') return;
            handleFromHost(env.msg);
          } catch {
            // ignore malformed packet
          }
        },
        onError: () => {
          if (this.relay !== relay || this.isIntentionalDisconnect) return;
          // Auto-reconnect quietly if already joined or retry once during connect
          this.reconnectTimer = window.setTimeout(() => {
            if (!this.isIntentionalDisconnect && this.role === 'guest' && this.roomCode === code) {
              startGuestRelay(bIdx);
            }
          }, 1500);
        },
        onClose: () => {
          if (this.relay !== relay || this.isIntentionalDisconnect) return;
          this.reconnectTimer = window.setTimeout(() => {
            if (!this.isIntentionalDisconnect && this.role === 'guest' && this.roomCode === code) {
              startGuestRelay(bIdx);
            }
          }, 1500);
        },
      });
      this.relay = relay;
    };

    startGuestRelay(this.relayBrokerIdx);

    // Layer 1 (LAN / direct P2P booster): PeerJS WebRTC using the SAME localId!
    try {
      const peer = new Peer(this.localId, PEER_CONFIG);
      this.peer = peer;

      peer.on('open', () => {
        if (this.peer !== peer || this.isIntentionalDisconnect) return;
        const conn = peer.connect(`${PEER_PREFIX}${code}`, {
          reliable: true,
          serialization: 'json',
        });
        this.hostConn = conn;

        conn.on('open', () => {
          if (this.hostConn !== conn || this.isIntentionalDisconnect) return;
          sendHello();
        });

        conn.on('data', (raw) => {
          handleFromHost(raw as NetMessage);
        });

        conn.on('close', () => {
          if (this.hostConn === conn) this.hostConn = null;
          // Do NOT kick guest if WSS Relay is still connected!
        });
      });

      peer.on('error', () => {
        // Non-fatal: WSS Relay carries the session even when PeerJS/UDP is blocked!
      });
    } catch {
      // Non-fatal
    }
  }

  private startGuestHeartbeat(code: string) {
    if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
    const topics = this.roomTopics(code);
    this.heartbeatTimer = window.setInterval(() => {
      if (this.role !== 'guest' || this.isIntentionalDisconnect) return;
      if (this.relay?.isReady) {
        this.relay.publish(
          topics.toHost,
          JSON.stringify({ from: this.localId, msg: { type: 'heartbeat' } })
        );
      }
      // If BOTH P2P is closed AND host has been completely silent for >18s, notify user
      if (!this.hostConn?.open && Date.now() - this.hostLastSeen > 18000) {
        this.disconnect();
        this.callbacks.onStatus('error', 'Mất kết nối tới chủ phòng (chủ phòng đã thoát).');
      }
    }, 3500);
  }

  private safeSend(conn: DataConnection, msg: NetMessage) {
    if (!conn.open) return;
    try {
      conn.send(msg);
    } catch {
      // ignore transient channel error
    }
  }

  private sendLobbyTo(conn: DataConnection) {
    this.safeSend(conn, {
      type: 'lobby_state',
      players: this.lobbyPlayers.map((p) => ({ ...p })),
      settings: { ...this.settings },
      roomCode: this.roomCode,
    });
  }

  private handleHostReceive(peerId: string, msg: NetMessage, conn: DataConnection | null) {
    if (msg.type === 'hello') {
      if (conn) this.guestConns.set(peerId, conn);
      const existing = this.lobbyPlayers.find((p) => p.id === peerId);
      if (!existing && this.lobbyPlayers.length >= 8) {
        const kickMsg: NetMessage = { type: 'kick', reason: 'Phòng đã đầy (tối đa 8 người)!' };
        if (conn) this.safeSend(conn, kickMsg);
        else if (this.relay?.isReady && this.roomCode) {
          const topics = this.roomTopics(this.roomCode);
          this.relay.publish(
            topics.fromHost,
            JSON.stringify({ from: this.localId, to: peerId, msg: kickMsg })
          );
        }
        return;
      }

      this.handshakedPeers.add(peerId);
      if (!existing) {
        const redCount = this.lobbyPlayers.filter((p) => p.team === 'red').length;
        const blueCount = this.lobbyPlayers.filter((p) => p.team === 'blue').length;
        this.lobbyPlayers.push({
          id: peerId,
          name: (msg.name || 'Người Chơi').slice(0, 14),
          species: msg.species,
          team: redCount <= blueCount ? 'red' : 'blue',
          isBot: false,
          isHost: false,
          ready: true,
          wins: 0,
        });
      }
      this.emitLobby();
      if (conn) this.sendLobbyTo(conn);
    } else if (msg.type === 'update_profile') {
      const p = this.lobbyPlayers.find((o) => o.id === peerId);
      if (p) {
        if (msg.name !== undefined) p.name = msg.name.slice(0, 14);
        if (msg.species !== undefined) p.species = msg.species;
        if (msg.team !== undefined) p.team = msg.team;
        if (msg.ready !== undefined) p.ready = msg.ready;
        this.emitLobby();
      }
    } else if (msg.type === 'input') {
      this.callbacks.onPeerInput(peerId, msg.input);
    }
  }

  public updateLocalProfile(patch: {
    name?: string;
    species?: AnimalSpecies;
    team?: TeamId;
    ready?: boolean;
  }) {
    if (this.role === 'host') {
      const me = this.lobbyPlayers.find((p) => p.id === this.localId);
      if (me) {
        if (patch.name !== undefined) me.name = patch.name.slice(0, 14);
        if (patch.species !== undefined) me.species = patch.species;
        if (patch.team !== undefined) me.team = patch.team;
        if (patch.ready !== undefined) me.ready = patch.ready;
        this.emitLobby();
      }
    } else if (this.role === 'guest') {
      const msg: NetMessage = { type: 'update_profile', ...patch };
      if (this.hostConn?.open) {
        this.safeSend(this.hostConn, msg);
      } else if (this.relay?.isReady && this.roomCode) {
        const topics = this.roomTopics(this.roomCode);
        this.relay.publish(topics.toHost, JSON.stringify({ from: this.localId, msg }));
      }
    }
  }

  public updateSettings(patch: Partial<RoomSettings>) {
    if (this.role !== 'host') return;
    this.settings = { ...this.settings, ...patch };
    this.emitLobby();
  }

  public sendInput(input: PlayerInput) {
    if (this.role !== 'guest') return;
    const clean: PlayerInput = {
      moveX: Math.round(input.moveX * 100) / 100,
      moveZ: Math.round(input.moveZ * 100) / 100,
      jump: input.jump,
      punch: input.punch,
      grab: input.grab,
      dash: input.dash,
      specX: input.specX,
      specZ: input.specZ,
      specThrow: input.specThrow,
    };
    if (input.aimAngle !== undefined) {
      clean.aimAngle = Math.round(input.aimAngle * 1000) / 1000;
    }
    const msg: NetMessage = { type: 'input', input: clean };

    // Prefer direct P2P when open; automatically use WSS Relay otherwise!
    if (this.hostConn?.open) {
      this.safeSend(this.hostConn, msg);
    } else if (this.relay?.isReady && this.roomCode) {
      const topics = this.roomTopics(this.roomCode);
      this.relay.publish(topics.toHost, JSON.stringify({ from: this.localId, msg }));
    }
  }

  public broadcastSnapshot(snapshot: MatchSnapshot) {
    if (this.role !== 'host' || this.roomCode === 'SOLO') return;
    const msg: NetMessage = { type: 'snapshot', snapshot };

    // 1. Send directly over WebRTC P2P to guests with open P2P channels
    let needsRelay = false;
    for (const peerId of this.handshakedPeers) {
      const conn = this.guestConns.get(peerId);
      if (conn?.open) {
        this.safeSend(conn, msg);
      } else {
        needsRelay = true;
      }
    }

    // 2. Single 1-to-many broadcast over WSS Relay for all guests behind NAT/4G/firewalls
    if (needsRelay && this.relay?.isReady && this.roomCode) {
      const topics = this.roomTopics(this.roomCode);
      this.relay.publish(topics.snap, JSON.stringify({ from: this.localId, msg }));
    }
  }

  private emitLobby() {
    const playersCopy = this.lobbyPlayers.map((p) => ({ ...p }));
    const settingsCopy = { ...this.settings };
    this.callbacks.onLobbyUpdate(playersCopy, settingsCopy, this.roomCode);

    if (this.role === 'host' && this.roomCode && this.roomCode !== 'SOLO') {
      const msg: NetMessage = {
        type: 'lobby_state',
        players: playersCopy,
        settings: settingsCopy,
        roomCode: this.roomCode,
      };
      for (const conn of this.guestConns.values()) {
        if (conn.open) this.safeSend(conn, msg);
      }
      if (this.relay?.isReady) {
        const topics = this.roomTopics(this.roomCode);
        this.relay.publish(topics.fromHost, JSON.stringify({ from: this.localId, msg }));
      }
    }
  }

  public disconnect() {
    this.isIntentionalDisconnect = true;
    this.clearTimers();
    this.detachUnloadCleanup();

    // Send polite leave / room-closed notice over relay before tearing down
    if (this.relay?.isReady && this.roomCode && this.roomCode !== 'SOLO') {
      const topics = this.roomTopics(this.roomCode);
      if (this.role === 'guest') {
        this.relay.publish(
          topics.toHost,
          JSON.stringify({ from: this.localId, msg: { type: 'leave' } })
        );
      } else if (this.role === 'host') {
        this.relay.publish(
          topics.fromHost,
          JSON.stringify({
            from: this.localId,
            msg: { type: 'kick', reason: 'Chủ phòng đã đóng phòng.' },
          })
        );
      }
    }

    if (this.relay) {
      this.relay.close();
      this.relay = null;
    }

    for (const conn of this.guestConns.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.guestConns.clear();
    this.handshakedPeers.clear();
    this.relayPeersLastSeen.clear();

    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // ignore
      }
      this.hostConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.role = 'none';
    this.roomCode = '';
    this.lobbyPlayers = [];
  }
}
