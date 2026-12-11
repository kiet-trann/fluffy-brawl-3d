import {
  AnimalSpecies,
  LobbyPlayer,
  MatchSnapshot,
  NetMessage,
  NetStats,
  PlayerInput,
  RoomSettings,
  TeamId,
} from './types';
import { MqttRelayClient, RELAY_BROKERS } from './mqttRelay';
import { FastP2PLink, RtcSignal } from './fastP2P';
import { PackedSnapshot, packSnapshot, unpackSnapshot } from './netCodec';

const TOPIC_PREFIX = 'fb3d/v3';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
// First letter encodes which WSS relay broker hosts the room (invisible to users!)
const BROKER_0_PREFIX = 'ABCDEFGHJKLM'; // wss://broker.hivemq.com:8884/mqtt
const BROKER_1_PREFIX = 'NPQRSTUVWXYZ'; // wss://broker.emqx.io:8084/mqtt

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
  const match = trimmed.match(/[?&]room=([A-Za-z0-9]{3,8})/i);
  if (match) return match[1].toUpperCase();
  return trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function packInputTuple(seq: number, inp: PlayerInput): number[] {
  const flags =
    (inp.jump ? 1 : 0) |
    (inp.punch ? 2 : 0) |
    (inp.grab ? 4 : 0) |
    (inp.dash ? 8 : 0) |
    (inp.specThrow ? 16 : 0);
  const arr = [
    seq,
    Math.round(inp.moveX * 100) / 100,
    Math.round(inp.moveZ * 100) / 100,
    flags,
  ];
  if (inp.aimAngle !== undefined) {
    arr.push(Math.round(inp.aimAngle * 1000) / 1000);
  }
  return arr;
}

function unpackInputTuple(d: number[]): { seq: number; input: PlayerInput } {
  const flags = d[3] ?? 0;
  const input: PlayerInput = {
    moveX: d[1] ?? 0,
    moveZ: d[2] ?? 0,
    jump: (flags & 1) !== 0,
    punch: (flags & 2) !== 0,
    grab: (flags & 4) !== 0,
    dash: (flags & 8) !== 0,
    specX: 0,
    specZ: 0,
    specThrow: (flags & 16) !== 0,
  };
  if (d.length >= 5 && typeof d[4] === 'number') {
    input.aimAngle = d[4];
  }
  return { seq: d[0] ?? 0, input };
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
  onResyncRequested?: () => void;
  onStatus: (status: 'idle' | 'connecting' | 'connected' | 'error', msg?: string) => void;
}

export class NetworkManager {
  public role: 'none' | 'host' | 'guest' = 'none';
  public localId = 'local-host';
  public roomCode = '';

  // Layer 1 (Ultra-Fast Unreliable UDP): Native WebRTC signaled over WSS Relay!
  private guestLinks = new Map<string, FastP2PLink>();
  private hostLink: FastP2PLink | null = null;
  private hostPeerId = '';

  // Layer 2 (100% Firewall/4G-Proof): Dual-Broker WSS MQTT Relay
  private relay: MqttRelayClient | null = null;
  private relayBrokerIdx = 0;
  private peerLastSeen = new Map<string, number>();
  private hostLastSeen = 0;
  private lastSnapReceivedAt = 0;

  // Dual-rate snapshot cadence: 30Hz on UDP P2P, 16Hz on WSS Relay fallback!
  private snapSeq = 0;
  private lastRelaySnapAt = 0;
  private lastSnapSeq = 0;
  private inputSeq = 0;
  private lastInputSeqByPeer = new Map<string, number>();
  private lastSentInput: PlayerInput | null = null;
  private lastInputSentAt = 0;
  private pingMs = 0;

  private handshakedPeers = new Set<string>();
  private callbacks: NetworkCallbacks;

  private connectTimer: number | null = null;
  private helloRetryTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private isIntentionalDisconnect = false;
  private unloadHandler: (() => void) | null = null;
  private visibilityHandler: (() => void) | null = null;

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

  /**
   * Adaptive Host tick cadence:
   * - 30 Hz for direct UDP WebRTC P2P guests (buttery smooth, zero head-of-line blocking!)
   * - 16 Hz for WSS Relay fallback guests (automatically throttled inside broadcastSnapshot)
   */
  public getSnapshotInterval(phase: string): number {
    if (phase === 'lobby') return 1 / 15;
    if (this.handshakedPeers.size === 0) return 1 / 15;
    return this.hasP2PGuests() ? 1 / 30 : 1 / 16;
  }

  public getNetStats(): NetStats {
    if (this.role === 'none' || this.roomCode === 'SOLO') {
      return { transport: 'local', pingMs: 0, sendHz: 0, guestCount: 0 };
    }
    if (this.role === 'host') {
      const hasP2p = this.hasP2PGuests();
      const anyRelay = this.hasRelayOnlyGuests();
      return {
        transport:
          this.handshakedPeers.size === 0 ? 'local' : hasP2p && !anyRelay ? 'p2p' : hasP2p ? 'p2p' : 'relay',
        pingMs: 0,
        sendHz: Math.round(1 / this.getSnapshotInterval('playing')),
        guestCount: this.handshakedPeers.size,
      };
    }
    return {
      transport: this.hostLink?.isFastOpen ? 'p2p' : 'relay',
      pingMs: this.pingMs,
      sendHz: this.hostLink?.isFastOpen ? 30 : 20,
      guestCount: Math.max(0, this.lobbyPlayers.length - 1),
    };
  }

  private hasP2PGuests(): boolean {
    for (const peerId of this.handshakedPeers) {
      if (this.guestLinks.get(peerId)?.isFastOpen) return true;
    }
    return false;
  }

  private hasRelayOnlyGuests(): boolean {
    for (const peerId of this.handshakedPeers) {
      if (!this.guestLinks.get(peerId)?.isFastOpen) return true;
    }
    return false;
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
    this.visibilityHandler = () => {
      if (document.visibilityState === 'visible' && !this.isIntentionalDisconnect && this.roomCode && this.roomCode !== 'SOLO') {
        if (this.role === 'host' && (!this.relay || !this.relay.isReady)) {
          this.scheduleHostRelayReconnect(this.roomCode, this.relayBrokerIdx);
        } else if (this.role === 'guest') {
          this.sendToHost({ type: 'resync_req' }, false);
        }
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  private detachUnloadCleanup() {
    if (this.unloadHandler) {
      window.removeEventListener('beforeunload', this.unloadHandler);
      this.unloadHandler = null;
    }
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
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
   * Creates an Online Room:
   * - Races HiveMQ & EMQX WSS relays in parallel (~1.2–1.8s open)
   * - Automatically upgrades every joining guest to native Unreliable-UDP WebRTC (`fastP2P.ts`) for 2–25ms latency!
   */
  public createOnlineRoom(name: string, species: AnimalSpecies) {
    this.disconnect();
    this.isIntentionalDisconnect = false;
    this.role = 'host';
    this.snapSeq = 0;
    this.callbacks.onStatus('connecting', 'Đang tạo phòng online...');

    let roomOpened = false;
    const candidateRelays: MqttRelayClient[] = [];
    const candidateCodes = RELAY_BROKERS.map((_, idx) => generateRoomCode(idx));

    const finalizeOpen = (winningCode: string, winningBrokerIdx: number, winningRelay: MqttRelayClient) => {
      if (roomOpened || this.isIntentionalDisconnect) return;
      roomOpened = true;
      if (this.connectTimer !== null) {
        window.clearTimeout(this.connectTimer);
        this.connectTimer = null;
      }
      for (const r of candidateRelays) {
        if (r !== winningRelay) r.close();
      }
      this.relay = winningRelay;
      this.relayBrokerIdx = winningBrokerIdx;
      this.roomCode = winningCode;
      this.localId = `host-${winningCode}`;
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
    }, 12000);

    const launchHostBroker = (brokerUrl: string, bIdx: number, attempt = 0) => {
      if (roomOpened || this.isIntentionalDisconnect) return;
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
            this.peerLastSeen.set(env.from, Date.now());
            if (env.msg.type === 'leave') {
              this.removePeer(env.from);
            } else if (env.msg.type !== 'heartbeat') {
              this.handleHostReceive(env.from, env.msg);
            }
          } catch {
            // ignore malformed packet
          }
        },
        onError: () => {
          if (this.isIntentionalDisconnect) return;
          if (!roomOpened) {
            // Rapid automatic retry on cold TLS drop so first click ALWAYS succeeds!
            if (attempt < 3) {
              window.setTimeout(() => launchHostBroker(brokerUrl, bIdx, attempt + 1), 300);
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
    };

    RELAY_BROKERS.forEach((brokerUrl, bIdx) => launchHostBroker(brokerUrl, bIdx, 0));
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
          if (this.relay === relay) {
            this.emitLobby();
            this.callbacks.onResyncRequested?.();
          }
        },
        onMessage: (_topic, payload) => {
          if (this.relay !== relay || this.isIntentionalDisconnect) return;
          try {
            const env = JSON.parse(payload) as RelayEnvelope;
            if (!env || !env.from || env.from === this.localId) return;
            this.peerLastSeen.set(env.from, Date.now());
            if (env.msg.type === 'leave') this.removePeer(env.from);
            else if (env.msg.type !== 'heartbeat') this.handleHostReceive(env.from, env.msg);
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
    }, 450);
  }

  /** Host initiates native Unreliable-UDP WebRTC link to a newly joined Guest over WSS Relay */
  private ensureHostP2PLink(peerId: string) {
    if (this.guestLinks.has(peerId) || this.isIntentionalDisconnect) return;
    const link = new FastP2PLink(peerId, true, {
      onSignal: (remoteId, sig) => {
        if (this.relay?.isReady && this.roomCode) {
          const topics = this.roomTopics(this.roomCode);
          this.relay.publish(
            topics.fromHost,
            JSON.stringify({ from: this.localId, to: remoteId, msg: { type: 'rtc', sig } })
          );
        }
      },
      onMessage: (remoteId, text) => {
        if (this.isIntentionalDisconnect) return;
        this.peerLastSeen.set(remoteId, Date.now());
        try {
          const msg = JSON.parse(text) as NetMessage;
          this.handleHostReceive(remoteId, msg);
        } catch {
          // ignore
        }
      },
      onFastOpen: () => {
        // Immediately push current state over ultra-fast UDP channel!
        this.callbacks.onResyncRequested?.();
      },
      onClose: (remoteId) => {
        if (this.guestLinks.get(remoteId) === link) {
          this.guestLinks.delete(remoteId);
        }
      },
    });
    this.guestLinks.set(peerId, link);
  }

  private startHostHeartbeat(code: string) {
    if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
    const topics = this.roomTopics(code);
    this.heartbeatTimer = window.setInterval(() => {
      if (this.role !== 'host' || this.isIntentionalDisconnect) return;
      const now = Date.now();
      if (this.relay?.isReady) {
        this.relay.publish(
          topics.fromHost,
          JSON.stringify({ from: this.localId, msg: { type: 'heartbeat' } })
        );
      }
      // Prune abruptly disconnected guests (>15s silent on BOTH P2P & Relay)
      for (const p of [...this.lobbyPlayers]) {
        if (p.id === this.localId || p.isBot) continue;
        const last = this.peerLastSeen.get(p.id) ?? 0;
        if (last > 0 && now - last > 15000) {
          this.removePeer(p.id);
        }
      }
    }, 3500);
  }

  private removePeer(peerId: string) {
    const link = this.guestLinks.get(peerId);
    if (link) {
      this.guestLinks.delete(peerId);
      link.close();
    }
    this.handshakedPeers.delete(peerId);
    this.peerLastSeen.delete(peerId);
    this.lastInputSeqByPeer.delete(peerId);
    const existed = this.lobbyPlayers.some((p) => p.id === peerId);
    if (existed) {
      this.lobbyPlayers = this.lobbyPlayers.filter((p) => p.id !== peerId);
      this.callbacks.onPeerLeft?.(peerId);
      this.emitLobby();
    }
  }

  /**
   * Joins an Online Room:
   * - Connects instantly over WSS Relay matching the room code's broker (~1s)
   * - Accepts Host's native Unreliable-UDP WebRTC Offer automatically -> upgrades to 2–25ms P2P!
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
    this.hostPeerId = `host-${code}`;
    this.relayBrokerIdx = brokerIndexForCode(code);
    this.hostLastSeen = Date.now();
    this.lastSnapReceivedAt = Date.now();
    this.lastSnapSeq = 0;
    this.inputSeq = 0;
    this.lastSentInput = null;
    this.pingMs = 0;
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

      if (msg.type === 'rtc') {
        if (!this.hostLink) {
          this.hostLink = new FastP2PLink(this.hostPeerId, false, {
            onSignal: (_remoteId, sig) => {
              if (this.relay?.isReady && this.roomCode) {
                this.relay.publish(
                  topics.toHost,
                  JSON.stringify({ from: this.localId, msg: { type: 'rtc', sig } })
                );
              }
            },
            onMessage: (_remoteId, text) => {
              if (this.isIntentionalDisconnect) return;
              try {
                handleFromHost(JSON.parse(text) as NetMessage);
              } catch {
                // ignore
              }
            },
            onFastOpen: () => {
              // Immediately measure direct UDP P2P ping!
              this.sendToHost({ type: 'ping', ts: Date.now() }, false);
            },
            onClose: () => {
              this.hostLink = null;
            },
          });
        }
        this.hostLink.handleSignal(msg.sig as RtcSignal);
        return;
      }

      if (msg.type === 'pong') {
        const rtt = Math.max(1, Math.min(999, Date.now() - msg.ts));
        this.pingMs = this.pingMs === 0 ? rtt : Math.round(this.pingMs * 0.6 + rtt * 0.4);
        return;
      }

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
      } else if (msg.type === 'psnap') {
        const pkt = msg.pkt as PackedSnapshot;
        if (!pkt || typeof pkt.s !== 'number') return;
        if (pkt.s <= this.lastSnapSeq && !(pkt.s < 5 && this.lastSnapSeq > 20)) {
          return;
        }
        this.lastSnapSeq = pkt.s;
        this.lastSnapReceivedAt = Date.now();
        this.callbacks.onSnapshot(unpackSnapshot(pkt));
      } else if (msg.type === 'snapshot') {
        this.lastSnapReceivedAt = Date.now();
        this.callbacks.onSnapshot(msg.snapshot);
      } else if (msg.type === 'kick') {
        failConnect(msg.reason);
      }
    };

    const sendHello = () => {
      if (this.relay?.isReady) {
        const helloMsg: NetMessage = {
          type: 'hello',
          name: name.trim() || 'Người Chơi',
          species,
        };
        this.relay.publish(
          topics.toHost,
          JSON.stringify({ from: this.localId, msg: helloMsg })
        );
      }
    };

    this.connectTimer = window.setTimeout(() => {
      if (!joinedLobby && !this.isIntentionalDisconnect) {
        failConnect(
          `Không tìm thấy phòng "${code}" hoặc chủ phòng đã thoát. Kiểm tra lại mã phòng nhé!`
        );
      }
    }, 15000);

    this.helloRetryTimer = window.setInterval(() => {
      if (joinedLobby || this.isIntentionalDisconnect) {
        if (this.helloRetryTimer !== null) {
          window.clearInterval(this.helloRetryTimer);
          this.helloRetryTimer = null;
        }
        return;
      }
      sendHello();
    }, 550);

    // First-try bulletproof connect: rapid 250ms retry if broker drops cold TLS socket!
    const startGuestRelay = (bIdx: number) => {
      if (this.isIntentionalDisconnect || this.role !== 'guest' || this.roomCode !== code) return;
      const relay = new MqttRelayClient({
        brokerUrl: RELAY_BROKERS[bIdx],
        clientId: `fbg_${code}_${Math.random().toString(36).slice(2, 8)}`,
        topics: [topics.fromHost, topics.snap],
        onReady: () => {
          if (this.relay !== relay || this.isIntentionalDisconnect) return;
          if (!joinedLobby) {
            this.callbacks.onStatus('connecting', `Đã kết nối máy chủ, đang gọi chủ phòng ${code}...`);
            sendHello();
            window.setTimeout(() => {
              if (!joinedLobby && !this.isIntentionalDisconnect) sendHello();
            }, 280);
          } else {
            this.sendToHost({ type: 'resync_req' }, false);
          }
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
          const delay = joinedLobby ? 1200 : 250;
          this.reconnectTimer = window.setTimeout(() => {
            if (!this.isIntentionalDisconnect && this.role === 'guest' && this.roomCode === code) {
              startGuestRelay(bIdx);
            }
          }, delay);
        },
        onClose: () => {
          if (this.relay !== relay || this.isIntentionalDisconnect) return;
          const delay = joinedLobby ? 900 : 250;
          this.reconnectTimer = window.setTimeout(() => {
            if (!this.isIntentionalDisconnect && this.role === 'guest' && this.roomCode === code) {
              startGuestRelay(bIdx);
            }
          }, delay);
        },
      });
      this.relay = relay;
    };

    startGuestRelay(this.relayBrokerIdx);
  }

  private startGuestHeartbeat(code: string) {
    if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
    const topics = this.roomTopics(code);
    this.heartbeatTimer = window.setInterval(() => {
      if (this.role !== 'guest' || this.isIntentionalDisconnect) return;
      const now = Date.now();
      this.sendToHost({ type: 'ping', ts: now }, false);

      if (now - this.lastSnapReceivedAt > 2000) {
        this.sendToHost({ type: 'resync_req' }, false);
      }

      if (this.relay?.isReady && this.hostLink?.isFastOpen) {
        this.relay.publish(
          topics.toHost,
          JSON.stringify({ from: this.localId, msg: { type: 'heartbeat' } })
        );
      }

      if (!this.hostLink?.isFastOpen && now - this.hostLastSeen > 18000) {
        this.disconnect();
        this.callbacks.onStatus('error', 'Mất kết nối tới chủ phòng (chủ phòng đã thoát).');
      }
    }, 2400);
  }

  private sendToHost(msg: NetMessage, ephemeral = false, forceReliableP2P = false) {
    const rawMsg = JSON.stringify(msg);
    // Layer 1: Direct Native WebRTC (Fast UDP for inputs, Ordered Ctrl for actions/lobby!)
    if (this.hostLink) {
      if (ephemeral && !forceReliableP2P && this.hostLink.isFastOpen) {
        this.hostLink.sendFast(rawMsg);
        return;
      }
      if (this.hostLink.isCtrlOpen || this.hostLink.isFastOpen) {
        if (this.hostLink.sendCtrl(rawMsg)) return;
      }
    }
    // Layer 2: WSS MQTT Relay Fallback
    if (this.relay?.isReady && this.roomCode) {
      const topics = this.roomTopics(this.roomCode);
      const envRaw = JSON.stringify({ from: this.localId, msg });
      if (ephemeral) this.relay.publishIfClear(topics.toHost, envRaw, 8192);
      else this.relay.publish(topics.toHost, envRaw);
    }
  }

  private sendToGuest(peerId: string, msg: NetMessage, reliable = true) {
    const link = this.guestLinks.get(peerId);
    if (link) {
      const raw = JSON.stringify(msg);
      if (reliable ? link.sendCtrl(raw) : link.sendFast(raw)) return;
    }
    if (this.relay?.isReady && this.roomCode) {
      const topics = this.roomTopics(this.roomCode);
      this.relay.publish(
        topics.fromHost,
        JSON.stringify({ from: this.localId, to: peerId, msg })
      );
    }
  }

  private handleHostReceive(peerId: string, msg: NetMessage) {
    if (msg.type === 'rtc') {
      const link = this.guestLinks.get(peerId);
      if (link) link.handleSignal(msg.sig as RtcSignal);
      return;
    }

    if (msg.type === 'ping') {
      this.sendToGuest(peerId, { type: 'pong', ts: msg.ts }, true);
      return;
    }

    if (msg.type === 'resync_req') {
      this.emitLobby();
      this.callbacks.onResyncRequested?.();
      return;
    }

    if (msg.type === 'hello') {
      const existing = this.lobbyPlayers.find((p) => p.id === peerId);
      if (!existing && this.lobbyPlayers.length >= 8) {
        this.sendToGuest(peerId, { type: 'kick', reason: 'Phòng đã đầy (tối đa 8 người)!' }, true);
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
      this.callbacks.onResyncRequested?.();
      // Immediately start native Unreliable-UDP WebRTC handshake over our already-open WSS Relay!
      this.ensureHostP2PLink(peerId);
    } else if (msg.type === 'update_profile') {
      const p = this.lobbyPlayers.find((o) => o.id === peerId);
      if (p) {
        if (msg.name !== undefined) p.name = msg.name.slice(0, 14);
        if (msg.species !== undefined) p.species = msg.species;
        if (msg.team !== undefined) p.team = msg.team;
        if (msg.ready !== undefined) p.ready = msg.ready;
        this.emitLobby();
      }
    } else if (msg.type === 'pinput') {
      const { seq, input } = unpackInputTuple(msg.d);
      const prev = this.lastInputSeqByPeer.get(peerId) ?? 0;
      if (seq <= prev && !(seq < 5 && prev > 20)) return;
      this.lastInputSeqByPeer.set(peerId, seq);
      this.callbacks.onPeerInput(peerId, input);
    } else if (msg.type === 'input') {
      if (typeof msg.seq === 'number') {
        const prev = this.lastInputSeqByPeer.get(peerId) ?? 0;
        if (msg.seq <= prev && !(msg.seq < 5 && prev > 20)) return;
        this.lastInputSeqByPeer.set(peerId, msg.seq);
      }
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
      this.sendToHost({ type: 'update_profile', ...patch }, false);
    }
  }

  public updateSettings(patch: Partial<RoomSettings>) {
    if (this.role !== 'host') return;
    this.settings = { ...this.settings, ...patch };
    this.emitLobby();
  }

  /**
   * Ultra-Lean Compact Guest Input (~32 bytes!):
   * - Instant 0ms reliable delivery on action edges (Jump / Punch / Grab / Dash)
   * - 30 Hz on P2P UDP / 20 Hz on WSS Relay while moving
   * - 3 Hz keepalive when idle
   */
  public sendInput(input: PlayerInput) {
    if (this.role !== 'guest') return;
    const now = performance.now();
    const prev = this.lastSentInput;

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

    const actionEdge =
      !prev ||
      (clean.jump && !prev.jump) ||
      (clean.punch && !prev.punch) ||
      (clean.grab && !prev.grab) ||
      (clean.dash && !prev.dash) ||
      (clean.specThrow && !prev.specThrow) ||
      clean.aimAngle !== undefined;

    const moveChanged =
      !prev ||
      Math.abs(clean.moveX - prev.moveX) > 0.05 ||
      Math.abs(clean.moveZ - prev.moveZ) > 0.05 ||
      clean.jump !== prev.jump ||
      clean.punch !== prev.punch ||
      clean.grab !== prev.grab ||
      clean.dash !== prev.dash;

    const isIdle =
      clean.moveX === 0 &&
      clean.moveZ === 0 &&
      !clean.jump &&
      !clean.punch &&
      !clean.grab &&
      !clean.dash &&
      !clean.specThrow;

    const isP2p = Boolean(this.hostLink?.isFastOpen);
    const activeMinMs = isP2p ? 32 : 48;
    const elapsed = now - this.lastInputSentAt;

    if (!actionEdge) {
      if (isIdle && !moveChanged && elapsed < 320) return;
      if (!isIdle && !moveChanged && elapsed < activeMinMs) return;
      if (moveChanged && elapsed < (isP2p ? 22 : 34)) return;
    }

    this.lastSentInput = clean;
    this.lastInputSentAt = now;
    const msg: NetMessage = { type: 'pinput', d: packInputTuple(++this.inputSeq, clean) };
    // Action edges go over reliable ctrl channel so taps NEVER get lost on UDP!
    this.sendToHost(msg, !actionEdge, actionEdge);
  }

  public broadcastSnapshot(snapshot: MatchSnapshot, forceReliable = false) {
    if (this.role !== 'host' || this.roomCode === 'SOLO') return;
    if (this.handshakedPeers.size === 0) return;

    const pkt = packSnapshot(snapshot, ++this.snapSeq);
    const msg: NetMessage = { type: 'psnap', pkt };
    const rawMsg = JSON.stringify(msg);

    // 1. Direct Unreliable-UDP WebRTC at FULL 30 Hz (zero head-of-line blocking!)
    let needsRelay = false;
    for (const peerId of this.handshakedPeers) {
      const link = this.guestLinks.get(peerId);
      if (link?.isFastOpen) {
        if (forceReliable) link.sendCtrl(rawMsg);
        else link.sendFast(rawMsg, 12288);
      } else {
        needsRelay = true;
      }
    }

    // 2. Single 1-to-many broadcast over WSS Relay (paced at ~16 Hz to prevent broker congestion!)
    if (needsRelay && this.relay?.isReady && this.roomCode) {
      const now = performance.now();
      if (forceReliable || now - this.lastRelaySnapAt >= 60) {
        this.lastRelaySnapAt = now;
        const topics = this.roomTopics(this.roomCode);
        const envRaw = JSON.stringify({ from: this.localId, msg });
        if (forceReliable) this.relay.publish(topics.snap, envRaw);
        else this.relay.publishIfClear(topics.snap, envRaw, 10240);
      }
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
      const rawMsg = JSON.stringify(msg);
      for (const link of this.guestLinks.values()) {
        link.sendCtrl(rawMsg);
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

    for (const link of this.guestLinks.values()) {
      link.close();
    }
    this.guestLinks.clear();
    if (this.hostLink) {
      this.hostLink.close();
      this.hostLink = null;
    }

    this.handshakedPeers.clear();
    this.peerLastSeen.clear();
    this.lastInputSeqByPeer.clear();

    this.role = 'none';
    this.roomCode = '';
    this.lobbyPlayers = [];
    this.lastSentInput = null;
    this.pingMs = 0;
  }
}
