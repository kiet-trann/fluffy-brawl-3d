import {
  BallEntity,
  GummyEntity,
  IceTileState,
  ItemEntity,
  MapId,
  PlayerInput,
  PlayerState,
} from './types';

type BotPersonality = 'brawler' | 'trickster' | 'opportunist';

interface BotBrain {
  personality: BotPersonality;
  nextThinkAt: number;
  nextPunchAt: number;
  nextDashAt: number;
  nextRangedAt: number;
  nextGrabAt: number;
  koNoticeMap: Map<string, number>;
  strafeSign: number;
  nextStrafeFlipAt: number;
  targetId: string | null;
  targetHoldUntil: number;
  cachedMoveX: number;
  cachedMoveZ: number;
  recoveringStamina: boolean;
  aimJitter: number;
}

const brains = new Map<string, BotBrain>();

function hashBotId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getBrain(botId: string, time: number): BotBrain {
  let b = brains.get(botId);
  if (!b) {
    const h = hashBotId(botId);
    const personalities: BotPersonality[] = ['brawler', 'trickster', 'opportunist'];
    b = {
      personality: personalities[h % personalities.length],
      nextThinkAt: 0,
      nextPunchAt: time + 0.4 + (h % 5) * 0.1,
      nextDashAt: time + 1.8 + (h % 7) * 0.25,
      nextRangedAt: time + 1.0,
      nextGrabAt: time + 1.2,
      koNoticeMap: new Map(),
      strafeSign: h % 2 === 0 ? 1 : -1,
      nextStrafeFlipAt: time + 2.0 + (h % 4) * 0.5,
      targetId: null,
      targetHoldUntil: 0,
      cachedMoveX: 0,
      cachedMoveZ: 0,
      recoveringStamina: false,
      aimJitter: 0,
    };
    brains.set(botId, b);
  }
  return b;
}

/** Smoothly steer around static arena obstacles + armed bombs + banana peels + active steam vents */
function applyHazardAndObstacleAvoidance(
  bot: PlayerState,
  desiredX: number,
  desiredZ: number,
  items: ItemEntity[],
  mapId: MapId,
  steamDanger: boolean
): { x: number; z: number } {
  let sx = desiredX;
  let sz = desiredZ;

  // 1. Dodge armed ticking bombs (radius 5.8m) & active banana traps (radius 2.4m)
  for (const it of items) {
    if (it.holderId) continue;
    if (it.armedTimer > 0) {
      const dx = bot.x - it.x;
      const dz = bot.z - it.z;
      const d = Math.hypot(dx, dz);
      if (d < 5.8 && d > 0.01) {
        const w = ((5.8 - d) / 5.8) * 2.6;
        sx += (dx / d) * w;
        sz += (dz / d) * w;
      }
    } else if (it.activeTrap) {
      const dx = bot.x - it.x;
      const dz = bot.z - it.z;
      const d = Math.hypot(dx, dz);
      if (d < 2.6 && d > 0.01) {
        const w = ((2.6 - d) / 2.6) * 2.1;
        sx += (dx / d) * w;
        sz += (dz / d) * w;
      }
    }
  }

  // 2. Dodge warning/erupting submarine steam vents at (-9.6, 1.4) and (+9.6, 1.4)
  if (mapId === 'submarine' && steamDanger) {
    for (const vx of [-9.6, 9.6]) {
      const dx = bot.x - vx;
      const dz = bot.z - 1.4;
      const d = Math.hypot(dx, dz);
      if (d < 4.5 && d > 0.01) {
        const w = ((4.5 - d) / 4.5) * 3.0;
        sx += (dx / d) * w;
        sz += (dz / d) * w;
      }
    }
  }

  // 3. Steer tangentially around static pillars so bots NEVER walk face-first into obstacles
  const obstacles: [number, number, number][] =
    mapId === 'submarine'
      ? [[0, -5.8, 3.3]]
      : mapId === 'gummy_heist'
        ? [
            [0, -8.2, 2.3],
            [0, 8.2, 2.3],
          ]
        : [];

  for (const [ox, oz, rad] of obstacles) {
    const dx = bot.x - ox;
    const dz = bot.z - oz;
    const d = Math.hypot(dx, dz);
    if (d < rad && d > 0.01) {
      const nx = dx / d;
      const nz = dz / d;
      const push = ((rad - d) / rad) * 2.2;
      // Push outward + slight tangent glide
      sx += nx * push - nz * push * 0.55;
      sz += nz * push + nx * push * 0.55;
    }
  }

  // 4. Smart edge safety on enlarged open-edge maps (Submarine 36x18, Gummy Heist 44x26)
  if (mapId === 'submarine') {
    if (Math.abs(bot.x) > 15.6) sx -= Math.sign(bot.x) * 1.9;
    if (Math.abs(bot.z) > 7.2) sz -= Math.sign(bot.z) * 1.9;
  } else if (mapId === 'gummy_heist') {
    if (Math.abs(bot.x) > 20.0) sx -= Math.sign(bot.x) * 1.5;
    if (Math.abs(bot.z) > 11.2) sz -= Math.sign(bot.z) * 1.5;
  }

  const len = Math.hypot(sx, sz);
  if (len < 0.05) return { x: 0, z: 0 };
  return { x: sx / len, z: sz / len };
}

export function computeBotInput(
  bot: PlayerState,
  allPlayers: PlayerState[],
  items: ItemEntity[],
  gummies: GummyEntity[],
  ball: BallEntity | null,
  iceTiles: IceTileState[],
  mapId: MapId,
  time: number,
  steamDanger = false
): PlayerInput {
  const brain = getBrain(bot.id, time);
  const input: PlayerInput = {
    moveX: brain.cachedMoveX,
    moveZ: brain.cachedMoveZ,
    jump: false,
    punch: false,
    grab: false,
    dash: false,
    specX: 0,
    specZ: 0,
    specThrow: false,
  };

  // Spectator sabotage: playful, occasional, slightly scattered (not laser sniper!)
  if (!bot.alive) {
    input.moveX = 0;
    input.moveZ = 0;
    const aliveEnemies = allPlayers.filter((p) => p.alive && p.id !== bot.id);
    if (aliveEnemies.length > 0 && bot.specCooldown <= 0) {
      const target = aliveEnemies[Math.floor(time * 0.45 + hashBotId(bot.id)) % aliveEnemies.length];
      input.specX = target.x + Math.sin(time * 2.1) * 2.4;
      input.specZ = target.z + Math.cos(time * 1.7) * 2.4;
      input.specThrow = Math.random() < 0.018;
    }
    return input;
  }

  // Natural human mash rate to recover from KO or actively struggle free when grabbed!
  if (bot.grabbedById) {
    // Pull away toward arena center while mashing at human speed (~3 mashes/sec)
    const cx = -bot.x;
    const cz = -bot.z;
    const cl = Math.hypot(cx, cz) || 1;
    input.moveX = cx / cl;
    input.moveZ = cz / cl;
    input.jump = Math.random() < 0.055;
    input.punch = !input.jump && Math.random() < 0.04;
    return input;
  }

  if (bot.koTimer > 0) {
    input.moveX = 0;
    input.moveZ = 0;
    input.jump = Math.random() < 0.075;
    return input;
  }

  if (bot.frozenTimer > 0) {
    input.moveX = 0;
    input.moveZ = 0;
    return input;
  }

  // Periodic playful strafe flip
  if (time >= brain.nextStrafeFlipAt) {
    brain.strafeSign *= -1;
    brain.nextStrafeFlipAt = time + 1.8 + Math.random() * 1.6;
  }

  // Smart Stamina management (pauses aggression when tired instead of fighting into exhaustion!)
  if (bot.stamina < 28 || bot.exhaustedTimer > 0) {
    brain.recoveringStamina = true;
  } else if (bot.stamina > 62) {
    brain.recoveringStamina = false;
  }

  const isEnemy = (p: PlayerState) =>
    p.id !== bot.id && p.alive && (bot.team === 'none' || p.team !== bot.team);
  const enemies = allPlayers.filter(isEnemy);

  // Track when bot first notices a KO'd opponent (human reaction delay 0.55–0.95s before trying to grab!)
  for (const e of enemies) {
    if (e.koTimer > 0) {
      if (!brain.koNoticeMap.has(e.id)) brain.koNoticeMap.set(e.id, time);
    } else {
      brain.koNoticeMap.delete(e.id);
    }
  }

  // High-priority survival checks run smoothly every frame so bots look genuinely smart
  // 1. Iceberg survival check (enlarged hex radius 3.9 -> proactively flee shaking red tiles!)
  if (mapId === 'iceberg') {
    const solidTiles = iceTiles.filter((t) => t.state === 'solid');
    const standingSolid = solidTiles.some((t) => Math.hypot(bot.x - t.x, bot.z - t.z) < 3.35);
    if (!standingSolid && solidTiles.length > 0) {
      let best = solidTiles[0];
      let bestScore = Infinity;
      for (const t of solidTiles) {
        // Prefer nearby solid tiles closer to the center (lower ring = safer!)
        const score = Math.hypot(bot.x - t.x, bot.z - t.z) + t.ring * 1.6;
        if (score < bestScore) {
          bestScore = score;
          best = t;
        }
      }
      const dx = best.x - bot.x;
      const dz = best.z - bot.z;
      const len = Math.hypot(dx, dz) || 1;
      const steered = applyHazardAndObstacleAvoidance(bot, dx / len, dz / len, items, mapId, false);
      brain.cachedMoveX = steered.x;
      brain.cachedMoveZ = steered.z;
      input.moveX = steered.x;
      input.moveZ = steered.z;
      if (Math.hypot(dx, dz) > 3.4 && Math.random() < 0.06) input.jump = true;
      return input;
    }
  }

  // 2. Carrying a Gummy in Gummy Heist -> smartly weave around hazards back to enlarged vault (+-17.5)!
  if (mapId === 'gummy_heist' && bot.grabbedTargetId?.startsWith('gummy_')) {
    const vaultX = bot.team === 'red' ? -17.5 : 17.5;
    const dx = vaultX - bot.x;
    const dz = 0 - bot.z;
    const dist = Math.hypot(dx, dz) || 1;
    const steered = applyHazardAndObstacleAvoidance(bot, dx / dist, dz / dist, items, mapId, false);
    brain.cachedMoveX = steered.x;
    brain.cachedMoveZ = steered.z;
    input.moveX = steered.x;
    input.moveZ = steered.z;
    return input;
  }

  // 3. Carrying a knocked-out opponent -> carry toward enlarged arena edge & toss!
  if (bot.grabbedTargetId && !bot.grabbedTargetId.startsWith('gummy_')) {
    let edgeX = bot.x * 1.5;
    let edgeZ = bot.z >= 0 ? 10.5 : -10.5;
    if (mapId === 'submarine') {
      // Aim for the open middle gap (x in [-8, +8]) instead of walking into corner railings!
      edgeX = Math.max(-7.5, Math.min(7.5, bot.x));
      edgeZ = bot.z >= 0 ? 9.6 : -9.6;
    }
    const dx = edgeX - bot.x;
    const dz = edgeZ - bot.z;
    const len = Math.hypot(dx, dz) || 1;
    brain.cachedMoveX = dx / len;
    brain.cachedMoveZ = dz / len;
    input.moveX = brain.cachedMoveX;
    input.moveZ = brain.cachedMoveZ;

    const nearDrop =
      (mapId === 'submarine' && (Math.abs(bot.z) > 7.2 || Math.abs(bot.x) > 15.8)) ||
      (mapId === 'iceberg' && Math.hypot(bot.x, bot.z) > 10.2);
    if (nearDrop && time >= brain.nextPunchAt) {
      input.punch = true;
      brain.nextPunchAt = time + 0.9;
    }
    return input;
  }

  // Human-like tactical decision cadence (~3–4 thinks/sec instead of 60Hz robot jitter)
  const shouldThink = time >= brain.nextThinkAt;
  if (shouldThink) {
    brain.nextThinkAt = time + 0.22 + Math.random() * 0.16;
    brain.aimJitter = (Math.random() - 0.5) * 0.45; // subtle natural ±13° imperfection
  }

  // 4. BEAST BALL (Grand 46 x 28 stadium -> goals at x = +-23.2) with smart team role spacing!
  if (mapId === 'beast_ball' && ball) {
    const attackGoalX = bot.team === 'red' ? 23.4 : -23.4;
    const ownGoalX = bot.team === 'red' ? -21.0 : 21.0;

    // Determine if this bot is the closest teammate to the ball (striker) or support/defender
    const teammates = allPlayers.filter(
      (p) => p.alive && p.team === bot.team && p.id !== bot.id
    );
    const myDistBall = Math.hypot(ball.x - bot.x, ball.z - bot.z);
    const closerTeammates = teammates.filter(
      (t) => Math.hypot(ball.x - t.x, ball.z - t.z) + 1.2 < myDistBall
    ).length;

    let goalX = ball.x;
    let goalZ = ball.z;
    if (closerTeammates >= 1 && brain.personality !== 'brawler') {
      // Smart midfield/defense positioning instead of clumping 4 bots on top of the ball!
      goalX = ball.x * 0.55 + ownGoalX * 0.45;
      goalZ = ball.z * 0.6 + brain.strafeSign * 4.5;
    } else {
      const gdx = attackGoalX - ball.x;
      const gdz = 0 - ball.z;
      const glen = Math.hypot(gdx, gdz) || 1;
      const behindX = ball.x - (gdx / glen) * 2.0;
      const behindZ = ball.z - (gdz / glen) * 2.0;
      goalX = myDistBall < 2.8 ? ball.x : behindX;
      goalZ = myDistBall < 2.8 ? ball.z : behindZ;
    }

    const dx = goalX - bot.x;
    const dz = goalZ - bot.z;
    const len = Math.hypot(dx, dz) || 1;
    const steered = applyHazardAndObstacleAvoidance(bot, dx / len, dz / len, items, mapId, false);
    brain.cachedMoveX = steered.x;
    brain.cachedMoveZ = steered.z;
    input.moveX = steered.x;
    input.moveZ = steered.z;

    if (myDistBall < 2.7 && !brain.recoveringStamina) {
      if (bot.stamina > 52 && time >= brain.nextDashAt && Math.random() < 0.35) {
        input.dash = true;
        brain.nextDashAt = time + 2.8 + Math.random() * 1.6;
      } else if (time >= brain.nextPunchAt) {
        input.punch = true;
        brain.nextPunchAt = time + 0.72 + Math.random() * 0.45;
      }
    }
    return input;
  }

  // 5. GUMMY HEIST (44 x 26 arena): smartly balance collecting gummies & intercepting enemy carriers!
  if (mapId === 'gummy_heist') {
    const enemyCarriers = enemies.filter((e) => e.grabbedTargetId?.startsWith('gummy_'));
    const interceptor =
      brain.personality === 'brawler' && enemyCarriers.length > 0 ? enemyCarriers[0] : null;

    if (interceptor && Math.hypot(interceptor.x - bot.x, interceptor.z - bot.z) < 13) {
      const dx = interceptor.x - bot.x;
      const dz = interceptor.z - bot.z;
      const d = Math.hypot(dx, dz) || 1;
      const steered = applyHazardAndObstacleAvoidance(bot, dx / d, dz / d, items, mapId, false);
      brain.cachedMoveX = steered.x;
      brain.cachedMoveZ = steered.z;
      input.moveX = steered.x;
      input.moveZ = steered.z;
      if (d < 2.4 && time >= brain.nextPunchAt && !brain.recoveringStamina) {
        input.punch = true;
        brain.nextPunchAt = time + 0.8 + Math.random() * 0.45;
      }
      return input;
    }

    const wantedGummies = gummies.filter((g) => !g.holderId && g.scoredTeam !== bot.team);
    if (wantedGummies.length > 0) {
      let nearest = wantedGummies[0];
      let bestD = Infinity;
      for (const g of wantedGummies) {
        const d = Math.hypot(g.x - bot.x, g.z - bot.z) - (g.isGiant ? 3.5 : 0);
        if (d < bestD) {
          bestD = d;
          nearest = g;
        }
      }
      const dx = nearest.x - bot.x;
      const dz = nearest.z - bot.z;
      const len = Math.hypot(dx, dz) || 1;
      const steered = applyHazardAndObstacleAvoidance(bot, dx / len, dz / len, items, mapId, false);
      brain.cachedMoveX = steered.x;
      brain.cachedMoveZ = steered.z;
      input.moveX = steered.x;
      input.moveZ = steered.z;
      return input;
    }
  }

  // 6. Opportunistic weapon pickup (tricksters & opportunists love toys!)
  if (!bot.heldWeaponId && !brain.recoveringStamina) {
    const searchRange = brain.personality === 'trickster' ? 11.5 : 8.0;
    const freeItems = items.filter((it) => !it.holderId && !it.activeTrap && it.armedTimer <= 0);
    let nearestItem: ItemEntity | null = null;
    let bestD = searchRange;
    for (const it of freeItems) {
      const d = Math.hypot(it.x - bot.x, it.z - bot.z);
      if (d < bestD) {
        bestD = d;
        nearestItem = it;
      }
    }
    if (nearestItem) {
      const dx = nearestItem.x - bot.x;
      const dz = nearestItem.z - bot.z;
      const len = Math.hypot(dx, dz) || 1;
      const steered = applyHazardAndObstacleAvoidance(
        bot,
        dx / len,
        dz / len,
        items,
        mapId,
        steamDanger
      );
      brain.cachedMoveX = steered.x;
      brain.cachedMoveZ = steered.z;
      input.moveX = steered.x;
      input.moveZ = steered.z;
      return input;
    }
  }

  // 7. Playful, Smart, NON-OP Combat!
  if (enemies.length > 0) {
    // Choose target with anti-dogpile fairness so 4 bots don't gang up on 1 human!
    let target = enemies.find((e) => e.id === brain.targetId) ?? null;
    if (!target || time >= brain.targetHoldUntil) {
      // Count how many other bots already picked each enemy
      const hunterCounts = new Map<string, number>();
      for (const [otherId, ob] of brains) {
        if (otherId !== bot.id && ob.targetId) {
          hunterCounts.set(ob.targetId, (hunterCounts.get(ob.targetId) ?? 0) + 1);
        }
      }

      let bestTarget = enemies[0];
      let bestScore = Infinity;
      for (const e of enemies) {
        const dist = Math.hypot(e.x - bot.x, e.z - bot.z);
        const hunters = hunterCounts.get(e.id) ?? 0;
        // Strongly spread out targets; slight preference for bot-vs-bot brawls so humans aren't swarmed!
        const humanAntiSwarmPenalty = !e.isBot && hunters >= 1 ? 7.5 : 0;
        const crowdPenalty = hunters * 4.5;
        const koBonus = e.koTimer > 0 && brain.personality === 'opportunist' ? -2.2 : 0;
        const score = dist + crowdPenalty + humanAntiSwarmPenalty + koBonus;
        if (score < bestScore) {
          bestScore = score;
          bestTarget = e;
        }
      }
      target = bestTarget;
      brain.targetId = target.id;
      brain.targetHoldUntil = time + 2.4 + Math.random() * 1.8;
    }

    const dx = target.x - bot.x;
    const dz = target.z - bot.z;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;

    // Playful footwork:
    // - If recovering stamina OR low HP (< 35), back off & circle cautiously instead of suiciding!
    // - Otherwise blend approach + playful lateral strafe so bots feel human!
    let wantX = dirX;
    let wantZ = dirZ;
    if ((brain.recoveringStamina || bot.hp < 35) && dist < 6.0) {
      wantX = -dirX * 0.72 + -dirZ * brain.strafeSign * 0.65;
      wantZ = -dirZ * 0.72 + dirX * brain.strafeSign * 0.65;
    } else if (dist < 4.5) {
      const strafeAmt = brain.personality === 'trickster' ? 0.55 : 0.3;
      wantX = dirX + -dirZ * brain.strafeSign * strafeAmt;
      wantZ = dirZ + dirX * brain.strafeSign * strafeAmt;
    } else {
      // Subtle human steering imperfection
      const c = Math.cos(brain.aimJitter * 0.5);
      const s = Math.sin(brain.aimJitter * 0.5);
      wantX = dirX * c - dirZ * s;
      wantZ = dirX * s + dirZ * c;
    }

    const steered = applyHazardAndObstacleAvoidance(bot, wantX, wantZ, items, mapId, steamDanger);
    brain.cachedMoveX = steered.x;
    brain.cachedMoveZ = steered.z;
    input.moveX = steered.x;
    input.moveZ = steered.z;

    // Check facing alignment before swinging so bots swing realistically (not 180-degree instant snaps)
    const fx = Math.sin(bot.rotY);
    const fz = Math.cos(bot.rotY);
    const facingDot = fx * dirX + fz * dirZ;

    // Merciful KO grab: wait 0.55s human reaction window, grab ~55% of the time with real cooldown!
    if (
      target.koTimer > 0 &&
      dist < 2.05 &&
      !bot.heldWeaponId &&
      time >= brain.nextGrabAt &&
      !brain.recoveringStamina
    ) {
      const noticedAt = brain.koNoticeMap.get(target.id) ?? time;
      if (time - noticedAt >= 0.55) {
        brain.nextGrabAt = time + 2.2 + Math.random() * 1.4;
        if (Math.random() < 0.55) {
          input.grab = true;
          return input;
        }
      }
    }

    // Banana peel trap drop: tricksters drop banana peels when being chased or in traffic!
    if (bot.heldWeaponType === 'banana' && dist < 5.5 && time >= brain.nextRangedAt) {
      input.punch = true;
      brain.nextRangedAt = time + 1.6;
      return input;
    }

    // Ranged toys (Freeze Gun / Bomb): real cooldown (1.4–2.3s), safe min distance for bombs, non-sniper!
    if (
      (bot.heldWeaponType === 'freeze_gun' || bot.heldWeaponType === 'bomb') &&
      dist < 11.5 &&
      dist > 3.6 &&
      facingDot > 0.72 &&
      time >= brain.nextRangedAt
    ) {
      input.punch = true;
      brain.nextRangedAt = time + 1.45 + Math.random() * 0.9;
      return input;
    }

    // Melee punch / pan / bat: fair human cadence (0.72–1.25s between swings, never frame-perfect spam!)
    if (
      dist < 2.35 &&
      facingDot > 0.55 &&
      !brain.recoveringStamina &&
      bot.stamina > 20 &&
      time >= brain.nextPunchAt
    ) {
      input.punch = true;
      brain.nextPunchAt = time + 0.72 + Math.random() * 0.52;
    } else if (
      dist >= 3.0 &&
      dist < 5.8 &&
      facingDot > 0.8 &&
      !brain.recoveringStamina &&
      bot.stamina > 58 &&
      time >= brain.nextDashAt
    ) {
      // Occasional dramatic Dropkick (every 3.0–4.8s), never spammed!
      brain.nextDashAt = time + 3.0 + Math.random() * 1.8;
      if (Math.random() < (brain.personality === 'brawler' ? 0.65 : 0.35)) {
        input.dash = true;
      }
    }
  } else {
    // Roam smoothly back toward center
    const dx = -bot.x;
    const dz = -bot.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 3) {
      const steered = applyHazardAndObstacleAvoidance(
        bot,
        dx / dist,
        dz / dist,
        items,
        mapId,
        steamDanger
      );
      brain.cachedMoveX = steered.x;
      brain.cachedMoveZ = steered.z;
      input.moveX = steered.x;
      input.moveZ = steered.z;
    } else {
      brain.cachedMoveX = 0;
      brain.cachedMoveZ = 0;
      input.moveX = 0;
      input.moveZ = 0;
    }
  }

  return input;
}
