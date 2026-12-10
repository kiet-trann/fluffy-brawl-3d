import {
  AnimalSpecies,
  BallEntity,
  GameEvent,
  GameMode,
  GamePhase,
  GummyEntity,
  IceTileState,
  ItemEntity,
  MatchSnapshot,
  PlayerState,
  ProjectileEntity,
  TeamId,
  WeaponType,
} from './types';

/**
 * Compact wire codec for MatchSnapshot:
 * Shrinks 8-player snapshot payloads by ~5x–6x (from ~6.5 KB down to ~1.1 KB)
 * so 5–8 players stay lag-free even over public WSS relays or 4G networks!
 */

const PHASE_LIST: GamePhase[] = ['lobby', 'countdown', 'playing', 'round_over', 'match_over'];
const MAP_LIST = ['submarine', 'iceberg', 'gummy_heist', 'beast_ball'] as const;
const MODE_LIST: GameMode[] = ['last_stand', 'team_heist', 'team_soccer'];
const SPECIES_LIST: AnimalSpecies[] = ['corgi', 'cat', 'duck', 'dino', 'shark', 'panda'];
const TEAM_LIST: TeamId[] = ['none', 'red', 'blue'];
const WEAPON_LIST: WeaponType[] = ['pan', 'freeze_gun', 'bomb', 'bat', 'banana'];
const ICE_STATE_LIST: IceTileState['state'][] = ['solid', 'shaking', 'fallen'];
const PROJ_KIND_LIST: ProjectileEntity['kind'][] = ['freeze_bolt', 'spec_bomb', 'spec_banana'];
const EVENT_LIST: GameEvent['type'][] = [
  'hit',
  'pan_clang',
  'bat_homerun',
  'freeze',
  'bomb_explode',
  'splash',
  'ko',
  'grab',
  'throw',
  'banana_slip',
  'goal',
  'gummy_score',
  'steam_burst',
  'countdown',
  'round_win',
];

const q1 = (n: number) => Math.round(n * 10) / 10;
const q2 = (n: number) => Math.round(n * 100) / 100;
const q3 = (n: number) => Math.round(n * 1000) / 1000;

export interface PackedSnapshot {
  /** Monotonic snapshot sequence number (rejects stale/out-of-order packets) */
  s: number;
  /** Host timestamp (ms) */
  t: number;
  /** Header tuple: [phaseIdx, mapIdx, modeIdx, round, targetWins, timeLeft, countdown, waterLevel, flags, redScore, blueScore, banner, bannerSub] */
  h: [number, number, number, number, number, number, number, number, number, number, number, string, string];
  /** Players compact tuples */
  p: (number | string | null)[][];
  /** World items (unheld only, or armed) */
  i?: (number | string | null)[][];
  /** Gummies */
  g?: (number | string | null)[][];
  /** Soccer ball */
  b?: (number | string | null)[] | null;
  /** Projectiles */
  r?: (number | string)[][];
  /** Ice tiles: [id, x, z, ring, stateIdx, fallY] */
  c?: number[][];
  /** Recent events (only events since last few ticks) */
  e?: (number | string)[][];
}

export function packSnapshot(snap: MatchSnapshot, seq: number): PackedSnapshot {
  const flags = (snap.steamVentWarning ? 1 : 0) | (snap.steamVentActive ? 2 : 0);

  const out: PackedSnapshot = {
    s: seq,
    t: Date.now(),
    h: [
      Math.max(0, PHASE_LIST.indexOf(snap.phase)),
      Math.max(0, MAP_LIST.indexOf(snap.mapId)),
      Math.max(0, MODE_LIST.indexOf(snap.mode)),
      snap.roundNumber,
      snap.targetWins,
      q1(snap.timeLeft),
      q1(snap.countdown),
      q2(snap.waterLevel),
      flags,
      snap.redScore,
      snap.blueScore,
      snap.bannerText,
      snap.bannerSubtext,
    ],
    p: snap.players.map((p) => {
      const pFlags = (p.alive ? 1 : 0) | (p.isBot ? 2 : 0);
      const wIdx = p.heldWeaponType ? WEAPON_LIST.indexOf(p.heldWeaponType) : -1;
      return [
        p.id,
        p.name,
        Math.max(0, SPECIES_LIST.indexOf(p.species)),
        Math.max(0, TEAM_LIST.indexOf(p.team)),
        pFlags,
        q2(p.x),
        q2(p.y),
        q2(p.z),
        q1(p.vx),
        q1(p.vy),
        q1(p.vz),
        q2(p.rotY),
        q3(p.qx),
        q3(p.qy),
        q3(p.qz),
        q3(p.qw),
        q1(p.avx),
        q1(p.avy),
        q1(p.avz),
        Math.round(p.stamina),
        q1(p.exhaustedTimer),
        Math.round(p.koDamage),
        q1(p.koTimer),
        q1(p.frozenTimer),
        q1(p.respawnTimer),
        q2(p.punchTimer),
        q2(p.dashTimer),
        wIdx,
        p.heldWeaponAmmo,
        p.grabbedTargetId ? 1 : 0,
        p.grabbedById ? 1 : 0,
        q1(p.specCooldown),
        q1(p.specX),
        q1(p.specZ),
        p.wins,
        p.kos,
        Math.round(p.hp),
        Math.round(p.struggle),
      ];
    }),
  };

  // Only include non-empty collections to keep packets ultra-small!
  const visibleItems = snap.items.filter((it) => !it.holderId);
  if (visibleItems.length > 0) {
    out.i = visibleItems.map((it) => [
      it.id,
      Math.max(0, WEAPON_LIST.indexOf(it.type)),
      q2(it.x),
      q2(it.y),
      q2(it.z),
      q3(it.qx),
      q3(it.qy),
      q3(it.qz),
      q3(it.qw),
      q1(it.armedTimer),
      it.activeTrap ? 1 : 0,
    ]);
  }

  if (snap.gummies.length > 0) {
    out.g = snap.gummies.map((g) => [
      g.id,
      q2(g.x),
      q2(g.y),
      q2(g.z),
      q3(g.qx),
      q3(g.qy),
      q3(g.qz),
      q3(g.qw),
      g.isGiant ? 1 : 0,
      g.value,
      g.holderId ? 1 : 0,
      Math.max(0, TEAM_LIST.indexOf(g.scoredTeam)),
    ]);
  }

  if (snap.ball) {
    const b = snap.ball;
    out.b = [
      q2(b.x),
      q2(b.y),
      q2(b.z),
      q1(b.vx),
      q1(b.vy),
      q1(b.vz),
      q3(b.qx),
      q3(b.qy),
      q3(b.qz),
      q3(b.qw),
    ];
  }

  if (snap.projectiles.length > 0) {
    out.r = snap.projectiles.map((pr) => [
      pr.id,
      Math.max(0, PROJ_KIND_LIST.indexOf(pr.kind)),
      q2(pr.x),
      q2(pr.y),
      q2(pr.z),
      q1(pr.vx),
      q1(pr.vy),
      q1(pr.vz),
    ]);
  }

  if (snap.iceTiles.length > 0) {
    out.c = snap.iceTiles.map((t) => [
      t.id,
      q2(t.x),
      q2(t.z),
      t.ring,
      Math.max(0, ICE_STATE_LIST.indexOf(t.state)),
      q2(t.fallY),
    ]);
  }

  if (snap.events.length > 0) {
    // Only send the most recent 6 events (enough to survive brief packet loss)
    const recent = snap.events.slice(-6);
    out.e = recent.map((ev) => {
      const row: (number | string)[] = [
        ev.id,
        Math.max(0, EVENT_LIST.indexOf(ev.type)),
        q1(ev.x),
        q1(ev.y),
        q1(ev.z),
      ];
      if (ev.text || ev.color) {
        row.push(ev.text ?? '');
        if (ev.color) row.push(ev.color);
      }
      return row;
    });
  }

  return out;
}

export function unpackSnapshot(pkt: PackedSnapshot): MatchSnapshot {
  const h = pkt.h;
  const flags = h[8] ?? 0;

  const players: PlayerState[] = (pkt.p || []).map((row) => {
    const pFlags = (row[4] as number) ?? 1;
    const wIdx = (row[27] as number) ?? -1;
    return {
      id: String(row[0]),
      name: String(row[1]),
      species: SPECIES_LIST[(row[2] as number) ?? 0] ?? 'corgi',
      team: TEAM_LIST[(row[3] as number) ?? 0] ?? 'none',
      alive: (pFlags & 1) !== 0,
      isBot: (pFlags & 2) !== 0,
      x: (row[5] as number) ?? 0,
      y: (row[6] as number) ?? 0,
      z: (row[7] as number) ?? 0,
      vx: (row[8] as number) ?? 0,
      vy: (row[9] as number) ?? 0,
      vz: (row[10] as number) ?? 0,
      rotY: (row[11] as number) ?? 0,
      qx: (row[12] as number) ?? 0,
      qy: (row[13] as number) ?? 0,
      qz: (row[14] as number) ?? 0,
      qw: (row[15] as number) ?? 1,
      avx: (row[16] as number) ?? 0,
      avy: (row[17] as number) ?? 0,
      avz: (row[18] as number) ?? 0,
      tiltX: 0,
      tiltZ: 0,
      hp: (row[36] as number) ?? 100,
      struggle: (row[37] as number) ?? 0,
      stamina: (row[19] as number) ?? 100,
      exhaustedTimer: (row[20] as number) ?? 0,
      koDamage: (row[21] as number) ?? 0,
      koTimer: (row[22] as number) ?? 0,
      frozenTimer: (row[23] as number) ?? 0,
      respawnTimer: (row[24] as number) ?? 0,
      punchTimer: (row[25] as number) ?? 0,
      dashTimer: (row[26] as number) ?? 0,
      heldWeaponId: wIdx >= 0 ? 'held' : null,
      heldWeaponType: wIdx >= 0 ? (WEAPON_LIST[wIdx] ?? null) : null,
      heldWeaponAmmo: (row[28] as number) ?? 0,
      grabbedTargetId: row[29] ? 'target' : null,
      grabbedById: row[30] ? 'holder' : null,
      specCooldown: (row[31] as number) ?? 0,
      specX: (row[32] as number) ?? 0,
      specZ: (row[33] as number) ?? 0,
      wins: (row[34] as number) ?? 0,
      kos: (row[35] as number) ?? 0,
    };
  });

  const items: ItemEntity[] = (pkt.i || []).map((row) => ({
    id: String(row[0]),
    type: WEAPON_LIST[(row[1] as number) ?? 0] ?? 'pan',
    x: (row[2] as number) ?? 0,
    y: (row[3] as number) ?? 0,
    z: (row[4] as number) ?? 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rotY: 0,
    qx: (row[5] as number) ?? 0,
    qy: (row[6] as number) ?? 0,
    qz: (row[7] as number) ?? 0,
    qw: (row[8] as number) ?? 1,
    ammo: 1,
    holderId: null,
    armedTimer: (row[9] as number) ?? 0,
    activeTrap: Boolean(row[10]),
    ownerId: null,
  }));

  const gummies: GummyEntity[] = (pkt.g || []).map((row) => ({
    id: String(row[0]),
    x: (row[1] as number) ?? 0,
    y: (row[2] as number) ?? 0,
    z: (row[3] as number) ?? 0,
    vx: 0,
    vy: 0,
    vz: 0,
    qx: (row[4] as number) ?? 0,
    qy: (row[5] as number) ?? 0,
    qz: (row[6] as number) ?? 0,
    qw: (row[7] as number) ?? 1,
    isGiant: Boolean(row[8]),
    value: (row[9] as number) ?? 10,
    holderId: row[10] ? 'holder' : null,
    scoredTeam: TEAM_LIST[(row[11] as number) ?? 0] ?? 'none',
  }));

  let ball: BallEntity | null = null;
  if (pkt.b) {
    const b = pkt.b;
    ball = {
      x: (b[0] as number) ?? 0,
      y: (b[1] as number) ?? 0,
      z: (b[2] as number) ?? 0,
      vx: (b[3] as number) ?? 0,
      vy: (b[4] as number) ?? 0,
      vz: (b[5] as number) ?? 0,
      rotX: 0,
      rotZ: 0,
      qx: (b[6] as number) ?? 0,
      qy: (b[7] as number) ?? 0,
      qz: (b[8] as number) ?? 0,
      qw: (b[9] as number) ?? 1,
      lastTouchTeam: 'none',
      lastTouchPlayerId: null,
    };
  }

  const projectiles: ProjectileEntity[] = (pkt.r || []).map((row) => ({
    id: String(row[0]),
    kind: PROJ_KIND_LIST[(row[1] as number) ?? 0] ?? 'freeze_bolt',
    ownerId: '',
    x: (row[2] as number) ?? 0,
    y: (row[3] as number) ?? 0,
    z: (row[4] as number) ?? 0,
    vx: (row[5] as number) ?? 0,
    vy: (row[6] as number) ?? 0,
    vz: (row[7] as number) ?? 0,
    life: 1,
  }));

  const iceTiles: IceTileState[] = (pkt.c || []).map((row) => ({
    id: row[0] ?? 0,
    x: row[1] ?? 0,
    z: row[2] ?? 0,
    ring: row[3] ?? 0,
    state: ICE_STATE_LIST[row[4] ?? 0] ?? 'solid',
    fallY: row[5] ?? 0,
  }));

  const events: GameEvent[] = (pkt.e || []).map((row) => ({
    id: (row[0] as number) ?? 0,
    type: EVENT_LIST[(row[1] as number) ?? 0] ?? 'hit',
    x: (row[2] as number) ?? 0,
    y: (row[3] as number) ?? 0,
    z: (row[4] as number) ?? 0,
    text: typeof row[5] === 'string' && row[5] ? row[5] : undefined,
    color: typeof row[6] === 'string' && row[6] ? row[6] : undefined,
  }));

  return {
    phase: PHASE_LIST[h[0] ?? 0] ?? 'lobby',
    mapId: MAP_LIST[h[1] ?? 0] ?? 'submarine',
    mode: MODE_LIST[h[2] ?? 0] ?? 'last_stand',
    roundNumber: h[3] ?? 1,
    targetWins: h[4] ?? 3,
    timeLeft: h[5] ?? 0,
    countdown: h[6] ?? 0,
    waterLevel: h[7] ?? -2,
    steamVentWarning: (flags & 1) !== 0,
    steamVentActive: (flags & 2) !== 0,
    redScore: h[9] ?? 0,
    blueScore: h[10] ?? 0,
    bannerText: h[11] ?? '',
    bannerSubtext: h[12] ?? '',
    players,
    items,
    gummies,
    ball,
    projectiles,
    iceTiles,
    events,
  };
}
