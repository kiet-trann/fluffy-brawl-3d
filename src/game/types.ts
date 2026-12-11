export type AnimalSpecies = 'corgi' | 'cat' | 'duck' | 'dino' | 'shark' | 'panda';

export type GameMode = 'last_stand' | 'team_heist' | 'team_soccer';

export type MapId = 'submarine' | 'iceberg' | 'gummy_heist' | 'beast_ball';

export type TeamId = 'none' | 'red' | 'blue';

export type WeaponType = 'pan' | 'freeze_gun' | 'bomb' | 'bat' | 'banana';

export type GamePhase = 'lobby' | 'countdown' | 'playing' | 'round_over' | 'match_over';

export interface AnimalDef {
  id: AnimalSpecies;
  name: string;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  emoji: string;
}

export const ANIMALS: AnimalDef[] = [
  {
    id: 'corgi',
    name: 'Nemo Corgi',
    tagline: 'Mông tròn húc cực lực',
    primaryColor: '#F59E0B',
    secondaryColor: '#FFF7ED',
    accentColor: '#EA580C',
    emoji: '🐶',
  },
  {
    id: 'cat',
    name: 'Mochi Mèo',
    tagline: 'Lanh lợi hay cà khịa',
    primaryColor: '#FDE68A',
    secondaryColor: '#FFFFFF',
    accentColor: '#F472B6',
    emoji: '🐱',
  },
  {
    id: 'duck',
    name: 'Quack Vịt',
    tagline: 'Quạu nhẹ nhưng cực lầy',
    primaryColor: '#FACC15',
    secondaryColor: '#FEF08A',
    accentColor: '#F97316',
    emoji: '🦆',
  },
  {
    id: 'dino',
    name: 'Dino Mập',
    tagline: 'Chân ngắn tay vung mạnh',
    primaryColor: '#34D399',
    secondaryColor: '#D1FAE5',
    accentColor: '#059669',
    emoji: '🦖',
  },
  {
    id: 'shark',
    name: 'Sharky Béo',
    tagline: 'Trùm bơi lội tàu ngầm',
    primaryColor: '#38BDF8',
    secondaryColor: '#F0F9FF',
    accentColor: '#0284C7',
    emoji: '🦈',
  },
  {
    id: 'panda',
    name: 'Pao Gấu Trúc',
    tagline: 'Bụng bự lăn không cản nổi',
    primaryColor: '#F8FAFC',
    secondaryColor: '#1E293B',
    accentColor: '#22C55E',
    emoji: '🐼',
  },
];

export interface MapDef {
  id: MapId;
  name: string;
  mode: GameMode;
  modeLabel: string;
  description: string;
  badgeColor: string;
  tacticalTip: string;
}

export const MAPS: MapDef[] = [
  {
    id: 'submarine',
    name: 'Tàu Ngầm Đắm',
    mode: 'last_stand',
    modeLabel: 'SINH TỒN ĐỘC LẬP',
    description: 'Chiến đấu trên nóc tàu ngầm đang chìm dần, nước dâng cao + van hơi nước đẩy bay!',
    badgeColor: '#F59E0B',
    tacticalTip: 'Giữ Stamina khi tàu sắp chìm, dụ đối thủ gần mép rồi dùng K khiêng ném xuống biển!',
  },
  {
    id: 'iceberg',
    name: 'Tảng Băng Nứt',
    mode: 'last_stand',
    modeLabel: 'SINH TỒN ĐỘC LẬP',
    description: 'Sàn băng trơn trượt với các ô lục giác tự nứt và rơi xuống biển mỗi 8 giây!',
    badgeColor: '#38BDF8',
    tacticalTip: 'Súng Đóng Băng trên sàn trơn cực nguy hiểm — chỉ cần húc nhẹ là đối thủ trượt thẳng ra vực!',
  },
  {
    id: 'gummy_heist',
    name: 'Cướp Kẹo Khổng Lồ',
    mode: 'team_heist',
    modeLabel: 'CHIA TEAM (ĐỎ vs XANH)',
    description: 'Khiêng Kẹo Gummy khổng lồ về kho đội mình! Người vác kẹo chạy chậm — đồng đội phải che chắn!',
    badgeColor: '#EC4899',
    tacticalTip: 'Bạn có thể lẻn vào kho ĐỊCH để trộm lại kẹo, hoặc thả vỏ chuối chặn cầu!',
  },
  {
    id: 'beast_ball',
    name: 'Đá Bóng Thú Cưng',
    mode: 'team_soccer',
    modeLabel: 'CHIA TEAM (ĐỎ vs XANH)',
    description: 'Sân bóng vật lý 3D siêu nảy! Đấm, húc đầu, vung gậy bóng chày sút tung lưới đối phương!',
    badgeColor: '#22C55E',
    tacticalTip: '1 người giữ khung thành dùng Chảo/Súng Băng, 1-2 người lao lên Dropkick (Shift) sút cực căng!',
  },
];

export interface LobbyPlayer {
  id: string;
  name: string;
  species: AnimalSpecies;
  team: TeamId;
  isBot: boolean;
  isHost: boolean;
  ready: boolean;
  wins: number;
}

export interface PlayerInput {
  moveX: number; // -1..1
  moveZ: number; // -1..1
  jump: boolean;
  punch: boolean;
  grab: boolean;
  dash: boolean;
  aimAngle?: number; // Optional mouse skillshot aim direction (LoL style!)
  // Spectator sabotage throw target
  specX: number;
  specZ: number;
  specThrow: boolean;
}

export interface PlayerState {
  id: string;
  name: string;
  species: AnimalSpecies;
  team: TeamId;
  isBot: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotY: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  avx: number;
  avy: number;
  avz: number;
  tiltX: number;
  tiltZ: number;
  hp: number; // 0..100, <=0 eliminates player!
  struggle: number; // 0..100 breakout progress when grabbed
  stamina: number; // 0..100
  exhaustedTimer: number;
  koDamage: number; // 0..100, >=100 triggers KO
  koTimer: number; // >0 means knocked out
  frozenTimer: number; // >0 means encased in ice
  alive: boolean;
  respawnTimer: number;
  punchTimer: number;
  dashTimer: number;
  heldWeaponId: string | null;
  heldWeaponType: WeaponType | null;
  heldWeaponAmmo: number;
  grabbedTargetId: string | null; // player id or gummy id
  grabbedById: string | null;
  specCooldown: number;
  specX: number;
  specZ: number;
  wins: number;
  kos: number;
}

export interface ItemEntity {
  id: string;
  type: WeaponType;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotY: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  ammo: number;
  holderId: string | null;
  armedTimer: number; // >0 for live bombs ticking down
  activeTrap: boolean; // true for deployed banana peel
  ownerId: string | null;
}

export interface GummyEntity {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  value: number; // 25 for giant, 10 for mini
  isGiant: boolean;
  holderId: string | null;
  scoredTeam: TeamId;
}

export interface BallEntity {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotZ: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
  lastTouchTeam: TeamId;
  lastTouchPlayerId: string | null;
}

export interface ProjectileEntity {
  id: string;
  kind: 'freeze_bolt' | 'spec_bomb' | 'spec_banana';
  ownerId: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

export interface IceTileState {
  id: number;
  x: number;
  z: number;
  ring: number;
  state: 'solid' | 'shaking' | 'fallen';
  fallY: number;
}

export interface GameEvent {
  id: number;
  type:
    | 'hit'
    | 'pan_clang'
    | 'bat_homerun'
    | 'freeze'
    | 'bomb_explode'
    | 'splash'
    | 'ko'
    | 'grab'
    | 'throw'
    | 'banana_slip'
    | 'goal'
    | 'gummy_score'
    | 'steam_burst'
    | 'countdown'
    | 'round_win';
  x: number;
  y: number;
  z: number;
  text?: string;
  color?: string;
}

export interface MatchSnapshot {
  phase: GamePhase;
  mapId: MapId;
  mode: GameMode;
  roundNumber: number;
  targetWins: number;
  timeLeft: number;
  countdown: number;
  waterLevel: number;
  steamVentWarning: boolean;
  steamVentActive: boolean;
  redScore: number;
  blueScore: number;
  bannerText: string;
  bannerSubtext: string;
  players: PlayerState[];
  items: ItemEntity[];
  gummies: GummyEntity[];
  ball: BallEntity | null;
  projectiles: ProjectileEntity[];
  iceTiles: IceTileState[];
  events: GameEvent[];
}

export interface RoomSettings {
  mapId: MapId;
  botCount: number;
  targetWins: number;
}

export interface NetStats {
  transport: 'local' | 'p2p' | 'relay';
  pingMs: number;
  sendHz: number;
  guestCount: number;
}

export type NetMessage =
  | { type: 'hello'; name: string; species: AnimalSpecies }
  | { type: 'update_profile'; name?: string; species?: AnimalSpecies; team?: TeamId; ready?: boolean }
  | { type: 'lobby_state'; players: LobbyPlayer[]; settings: RoomSettings; roomCode: string }
  | { type: 'input'; seq?: number; input: PlayerInput }
  | { type: 'pinput'; d: number[] }
  | { type: 'snapshot'; snapshot: MatchSnapshot }
  | { type: 'psnap'; pkt: unknown }
  | { type: 'rtc'; sig: unknown }
  | { type: 'resync_req' }
  | { type: 'ping'; ts: number }
  | { type: 'pong'; ts: number }
  | { type: 'kick'; reason: string };
