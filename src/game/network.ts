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

const PEER_PREFIX = 'fluffy-brawl-v1-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_CONFIG = {
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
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
  private callbacks: NetworkCallbacks;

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

  public createOnlineRoom(name: string, species: AnimalSpecies) {
    this.disconnect();
    this.role = 'host';
    const code = generateRoomCode();
    this.roomCode = code;
    this.callbacks.onStatus('connecting', `Đang mở phòng ${code}...`);

    const peer = new Peer(`${PEER_PREFIX}${code}`, PEER_CONFIG);
    this.peer = peer;

    peer.on('open', (id) => {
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
      this.callbacks.onStatus('connected', `Phòng ${code} đã sẵn sàng!`);
      this.emitLobby();
    });

    peer.on('connection', (conn) => {
      conn.on('open', () => {
        if (this.lobbyPlayers.length >= 8) {
          conn.send({ type: 'kick', reason: 'Phòng đã đầy (tối đa 8 người)!' } as NetMessage);
          conn.close();
          return;
        }
        this.guestConns.set(conn.peer, conn);
      });

      conn.on('data', (raw) => {
        const msg = raw as NetMessage;
        this.handleHostReceive(conn.peer, msg);
      });

      conn.on('close', () => {
        this.guestConns.delete(conn.peer);
        this.lobbyPlayers = this.lobbyPlayers.filter((p) => p.id !== conn.peer);
        this.callbacks.onPeerLeft?.(conn.peer);
        this.emitLobby();
      });
    });

    peer.on('error', (err) => {
      this.callbacks.onStatus(
        'error',
        `Lỗi kết nối P2P (${err.type}). Thử tạo lại phòng hoặc chơi chế độ Solo!`
      );
    });
  }

  public joinOnlineRoom(roomCodeInput: string, name: string, species: AnimalSpecies) {
    this.disconnect();
    const code = roomCodeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 3) {
      this.callbacks.onStatus('error', 'Mã phòng không hợp lệ!');
      return;
    }

    this.role = 'guest';
    this.roomCode = code;
    this.callbacks.onStatus('connecting', `Đang vào phòng ${code}...`);

    const peer = new Peer(PEER_CONFIG);
    this.peer = peer;

    peer.on('open', (id) => {
      this.localId = id;
      const conn = peer.connect(`${PEER_PREFIX}${code}`, { reliable: true });
      this.hostConn = conn;

      const timeout = window.setTimeout(() => {
        if (!conn.open) {
          this.disconnect();
          this.callbacks.onStatus('error', `Không tìm thấy phòng "${code}". Kiểm tra lại mã phòng!`);
        }
      }, 9000);

      conn.on('open', () => {
        window.clearTimeout(timeout);
        this.callbacks.onStatus('connected', `Đã vào phòng ${code}!`);
        const hello: NetMessage = {
          type: 'hello',
          name: name.trim() || 'Người Chơi',
          species,
        };
        conn.send(hello);
      });

      conn.on('data', (raw) => {
        const msg = raw as NetMessage;
        if (msg.type === 'lobby_state') {
          this.lobbyPlayers = msg.players;
          this.settings = msg.settings;
          this.roomCode = msg.roomCode;
          this.callbacks.onLobbyUpdate(msg.players, msg.settings, msg.roomCode);
        } else if (msg.type === 'snapshot') {
          this.callbacks.onSnapshot(msg.snapshot);
        } else if (msg.type === 'kick') {
          this.callbacks.onStatus('error', msg.reason);
          this.disconnect();
        }
      });

      conn.on('close', () => {
        this.disconnect();
        this.callbacks.onStatus('error', 'Chủ phòng đã ngắt kết nối.');
      });
    });

    peer.on('error', (err) => {
      this.disconnect();
      this.callbacks.onStatus('error', `Không thể kết nối phòng ${code} (${err.type}).`);
    });
  }

  private handleHostReceive(peerId: string, msg: NetMessage) {
    if (msg.type === 'hello') {
      const existing = this.lobbyPlayers.find((p) => p.id === peerId);
      if (!existing) {
        const redCount = this.lobbyPlayers.filter((p) => p.team === 'red').length;
        const blueCount = this.lobbyPlayers.filter((p) => p.team === 'blue').length;
        this.lobbyPlayers.push({
          id: peerId,
          name: msg.name.slice(0, 14),
          species: msg.species,
          team: redCount <= blueCount ? 'red' : 'blue',
          isBot: false,
          isHost: false,
          ready: true,
          wins: 0,
        });
      }
      this.emitLobby();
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
      const msg: NetMessage = { type: 'update_profile', ...patch };
      this.hostConn.send(msg);
    }
  }

  public updateSettings(patch: Partial<RoomSettings>) {
    if (this.role !== 'host') return;
    this.settings = { ...this.settings, ...patch };
    this.emitLobby();
  }

  public sendInput(input: PlayerInput) {
    if (this.role === 'guest' && this.hostConn?.open) {
      const msg: NetMessage = { type: 'input', input };
      this.hostConn.send(msg);
    }
  }

  public broadcastSnapshot(snapshot: MatchSnapshot) {
    if (this.role !== 'host') return;
    const msg: NetMessage = { type: 'snapshot', snapshot };
    for (const conn of this.guestConns.values()) {
      if (conn.open) {
        conn.send(msg);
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
        if (conn.open) conn.send(msg);
      }
    }
  }

  public disconnect() {
    for (const conn of this.guestConns.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.guestConns.clear();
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
