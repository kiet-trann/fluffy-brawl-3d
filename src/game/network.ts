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

const PEER_PREFIX = 'fluffy-brawl-v2-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_CONFIG = {
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
    ],
  },
};

export function generateRoomCode(): string {
  let out = '';
  for (let i = 0; i < 4; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

export function extractRoomCode(raw: string): string {
  const trimmed = raw.trim();
  // Support pasting full invite URL like https://.../?room=K7M2
  const match = trimmed.match(/[?&]room=([A-Za-z0-9]{3,8})/i);
  if (match) return match[1].toUpperCase();
  return trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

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

  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null;
  private guestConns = new Map<string, DataConnection>();
  private handshakedPeers = new Set<string>();
  private callbacks: NetworkCallbacks;

  private connectTimer: number | null = null;
  private helloRetryTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private isIntentionalDisconnect = false;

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

  public createOnlineRoom(name: string, species: AnimalSpecies, retryCount = 0) {
    this.disconnect();
    this.isIntentionalDisconnect = false;
    this.role = 'host';
    const code = generateRoomCode();
    this.roomCode = code;
    this.callbacks.onStatus('connecting', `Đang mở phòng ${code}...`);

    const peer = new Peer(`${PEER_PREFIX}${code}`, PEER_CONFIG);
    this.peer = peer;

    this.connectTimer = window.setTimeout(() => {
      if (this.peer === peer && !peer.open) {
        this.disconnect();
        this.callbacks.onStatus(
          'error',
          'Không kết nối được máy chủ tạo phòng. Kiểm tra mạng rồi thử lại!'
        );
      }
    }, 12000);

    peer.on('open', (id) => {
      if (this.connectTimer !== null) {
        window.clearTimeout(this.connectTimer);
        this.connectTimer = null;
      }
      this.localId = id;
      this.lobbyPlayers = [
        {
          id,
          name: name.trim() || 'Chủ Phòng',
          species,
          team: 'red',
          isBot: false,
          isHost: true,
          ready: true,
          wins: 0,
        },
      ];
      this.callbacks.onStatus('connected', `Phòng ${code} đã mở! Gửi mã hoặc Link Mời cho bạn bè.`);
      this.emitLobby();
    });

    // Auto-reconnect signaling socket if idle server drops it, so new friends can ALWAYS join!
    peer.on('disconnected', () => {
      if (this.isIntentionalDisconnect || this.peer !== peer || peer.destroyed) return;
      this.reconnectTimer = window.setTimeout(() => {
        if (!this.isIntentionalDisconnect && this.peer === peer && !peer.destroyed) {
          try {
            peer.reconnect();
          } catch {
            // ignore
          }
        }
      }, 1500);
    });

    peer.on('connection', (conn) => {
      // Register IMMEDIATELY before 'open' so early 'hello' packets are NEVER missed!
      this.guestConns.set(conn.peer, conn);

      conn.on('open', () => {
        if (this.lobbyPlayers.length >= 8 && !this.lobbyPlayers.some((p) => p.id === conn.peer)) {
          this.safeSend(conn, { type: 'kick', reason: 'Phòng đã đầy (tối đa 8 người)!' });
          window.setTimeout(() => conn.close(), 150);
          return;
        }
        // If hello already arrived before open, send current lobby state right away
        if (this.handshakedPeers.has(conn.peer)) {
          this.sendLobbyTo(conn);
        }
      });

      conn.on('data', (raw) => {
        const msg = raw as NetMessage;
        this.handleHostReceive(conn, msg);
      });

      const handleDrop = () => {
        if (this.guestConns.get(conn.peer) !== conn) return;
        this.guestConns.delete(conn.peer);
        this.handshakedPeers.delete(conn.peer);
        const existed = this.lobbyPlayers.some((p) => p.id === conn.peer);
        if (existed) {
          this.lobbyPlayers = this.lobbyPlayers.filter((p) => p.id !== conn.peer);
          this.callbacks.onPeerLeft?.(conn.peer);
          this.emitLobby();
        }
      };

      conn.on('close', handleDrop);
      conn.on('error', handleDrop);
    });

    peer.on('error', (err) => {
      if (this.isIntentionalDisconnect || this.peer !== peer) return;
      if (err.type === 'unavailable-id' && retryCount < 3) {
        this.createOnlineRoom(name, species, retryCount + 1);
        return;
      }
      if (err.type === 'network' || err.type === 'server-error') {
        this.callbacks.onStatus('connecting', 'Mạng chập chờn, đang tự kết nối lại...');
        return;
      }
      this.disconnect();
      this.callbacks.onStatus(
        'error',
        `Lỗi tạo phòng (${err.type}). Thử bấm tạo lại hoặc chơi chế độ Bot!`
      );
    });
  }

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
    this.callbacks.onStatus('connecting', `Đang tìm phòng ${code}...`);

    const peer = new Peer(PEER_CONFIG);
    this.peer = peer;
    let joinedLobby = false;

    const failConnect = (reason: string) => {
      if (this.peer !== peer) return;
      this.disconnect();
      this.callbacks.onStatus('error', reason);
    };

    this.connectTimer = window.setTimeout(() => {
      if (!joinedLobby) {
        failConnect(
          `Hết thời gian vào phòng "${code}". Kiểm tra mã phòng hoặc thử đổi Wi-Fi / 4G (một số mạng chặn P2P).`
        );
      }
    }, 15000);

    peer.on('open', (id) => {
      if (this.peer !== peer) return;
      this.localId = id;
      this.callbacks.onStatus('connecting', `Đã kết nối máy chủ, đang bắt tay với phòng ${code}...`);

      // Use JSON serialization (100% reliable in PeerJS 1.5+, avoids binarypack bugs!)
      const conn = peer.connect(`${PEER_PREFIX}${code}`, {
        reliable: true,
        serialization: 'json',
      });
      this.hostConn = conn;

      const sendHello = () => {
        if (!conn.open) return;
        this.safeSend(conn, {
          type: 'hello',
          name: name.trim() || 'Người Chơi',
          species,
        });
      };

      conn.on('open', () => {
        this.callbacks.onStatus('connecting', `Đang tải dữ liệu phòng ${code}...`);
        sendHello();
        // Retry hello every 1s until Host confirms with lobby_state!
        this.helloRetryTimer = window.setInterval(() => {
          if (joinedLobby) {
            if (this.helloRetryTimer !== null) {
              window.clearInterval(this.helloRetryTimer);
              this.helloRetryTimer = null;
            }
            return;
          }
          sendHello();
        }, 1000);
      });

      conn.on('data', (raw) => {
        const msg = raw as NetMessage;
        if (msg.type === 'lobby_state') {
          if (!joinedLobby) {
            joinedLobby = true;
            this.clearTimers();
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
      });

      conn.on('close', () => {
        if (!this.isIntentionalDisconnect) {
          failConnect('Chủ phòng đã đóng phòng hoặc mất kết nối.');
        }
      });

      conn.on('error', () => {
        if (!this.isIntentionalDisconnect) {
          failConnect(`Lỗi đường truyền tới phòng "${code}".`);
        }
      });
    });

    peer.on('error', (err) => {
      if (this.isIntentionalDisconnect || this.peer !== peer) return;
      if (err.type === 'peer-unavailable') {
        failConnect(`Không tìm thấy phòng "${code}"! Kiểm tra lại mã hoặc bảo chủ phòng mở lại.`);
      } else {
        failConnect(`Không thể vào phòng "${code}" (${err.type}).`);
      }
    });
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

  private handleHostReceive(conn: DataConnection, msg: NetMessage) {
    const peerId = conn.peer;
    if (msg.type === 'hello') {
      this.guestConns.set(peerId, conn);
      this.handshakedPeers.add(peerId);
      const existing = this.lobbyPlayers.find((p) => p.id === peerId);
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
      // Direct confirmation straight to joining peer as well
      this.sendLobbyTo(conn);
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
    } else if (this.role === 'guest' && this.hostConn?.open) {
      this.safeSend(this.hostConn, { type: 'update_profile', ...patch });
    }
  }

  public updateSettings(patch: Partial<RoomSettings>) {
    if (this.role !== 'host') return;
    this.settings = { ...this.settings, ...patch };
    this.emitLobby();
  }

  public sendInput(input: PlayerInput) {
    if (this.role === 'guest' && this.hostConn?.open) {
      // Strip undefined fields cleanly for lean JSON packets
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
      this.safeSend(this.hostConn, { type: 'input', input: clean });
    }
  }

  public broadcastSnapshot(snapshot: MatchSnapshot) {
    if (this.role !== 'host') return;
    const msg: NetMessage = { type: 'snapshot', snapshot };
    for (const [peerId, conn] of this.guestConns) {
      // Only stream snapshots after peer completed hello handshake!
      if (conn.open && this.handshakedPeers.has(peerId)) {
        this.safeSend(conn, msg);
      }
    }
  }

  private emitLobby() {
    const playersCopy = this.lobbyPlayers.map((p) => ({ ...p }));
    const settingsCopy = { ...this.settings };
    this.callbacks.onLobbyUpdate(playersCopy, settingsCopy, this.roomCode);

    if (this.role === 'host') {
      const msg: NetMessage = {
        type: 'lobby_state',
        players: playersCopy,
        settings: settingsCopy,
        roomCode: this.roomCode,
      };
      for (const conn of this.guestConns.values()) {
        if (conn.open) this.safeSend(conn, msg);
      }
    }
  }

  public disconnect() {
    this.isIntentionalDisconnect = true;
    this.clearTimers();
    for (const conn of this.guestConns.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.guestConns.clear();
    this.handshakedPeers.clear();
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
