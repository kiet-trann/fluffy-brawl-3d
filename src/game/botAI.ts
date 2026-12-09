import {
  BallEntity,
  GummyEntity,
  IceTileState,
  ItemEntity,
  MapId,
  PlayerInput,
  PlayerState,
} from './types';

export function computeBotInput(
  bot: PlayerState,
  allPlayers: PlayerState[],
  items: ItemEntity[],
  gummies: GummyEntity[],
  ball: BallEntity | null,
  iceTiles: IceTileState[],
  mapId: MapId,
  time: number
): PlayerInput {
  const input: PlayerInput = {
    moveX: 0,
    moveZ: 0,
    jump: false,
    punch: false,
    grab: false,
    dash: false,
    specX: 0,
    specZ: 0,
    specThrow: false,
  };

  // Spectator sabotage AI when eliminated in Last Stand
  if (!bot.alive) {
    const aliveEnemies = allPlayers.filter((p) => p.alive && p.id !== bot.id);
    if (aliveEnemies.length > 0 && bot.specCooldown <= 0) {
      const target = aliveEnemies[Math.floor(time * 0.7) % aliveEnemies.length];
      input.specX = target.x;
      input.specZ = target.z;
      input.specThrow = Math.random() < 0.04;
    }
    return input;
  }

  // Mash jump to wake up faster if KO'd or grabbed
  if (bot.koTimer > 0 || bot.grabbedById) {
    input.jump = Math.random() < 0.12;
    return input;
  }

  if (bot.frozenTimer > 0) return input;

  const isEnemy = (p: PlayerState) =>
    p.id !== bot.id && p.alive && (bot.team === 'none' || p.team !== bot.team);

  const enemies = allPlayers.filter(isEnemy);

  // 1. Iceberg survival check: run off shaking/empty tiles immediately!
  if (mapId === 'iceberg') {
    const safeTiles = iceTiles.filter((t) => t.state === 'solid');
    const standingSafe = safeTiles.some((t) => Math.hypot(bot.x - t.x, bot.z - t.z) < 1.85);
    if (!standingSafe && safeTiles.length > 0) {
      let best = safeTiles[0];
      let bestD = Infinity;
      for (const t of safeTiles) {
        const d = Math.hypot(bot.x - t.x, bot.z - t.z);
        if (d < bestD) {
          bestD = d;
          best = t;
        }
      }
      const dx = best.x - bot.x;
      const dz = best.z - bot.z;
      const len = Math.hypot(dx, dz) || 1;
      input.moveX = dx / len;
      input.moveZ = dz / len;
      if (bestD > 2.2) input.jump = Math.random() < 0.1;
      return input;
    }
  }

  // 2. If carrying a Gummy in Gummy Heist -> sprint back to own vault!
  if (mapId === 'gummy_heist' && bot.grabbedTargetId?.startsWith('gummy_')) {
    const vaultX = bot.team === 'red' ? -9.5 : 9.5;
    const dx = vaultX - bot.x;
    const dz = 0 - bot.z;
    const dist = Math.hypot(dx, dz) || 1;
    input.moveX = dx / dist;
    input.moveZ = dz / dist;
    if (dist < 1.8) {
      input.grab = true; // drop it safely in vault
    }
    return input;
  }

  // 3. If carrying a knocked-out player -> carry to edge and THROW!
  if (bot.grabbedTargetId && !bot.grabbedTargetId.startsWith('gummy_')) {
    const edgeZ = bot.z >= 0 ? 5.2 : -5.2;
    const edgeX = mapId === 'submarine' ? (bot.x >= 0 ? 8.8 : -8.8) : bot.x * 1.4;
    const dx = edgeX - bot.x;
    const dz = edgeZ - bot.z;
    const len = Math.hypot(dx, dz) || 1;
    input.moveX = dx / len;
    input.moveZ = dz / len;
    // Near edge? Throw!
    if (
      (mapId === 'submarine' && (Math.abs(bot.z) > 3.1 || Math.abs(bot.x) > 7.4)) ||
      (mapId === 'iceberg' && Math.hypot(bot.x, bot.z) > 4.5) ||
      Math.random() < 0.025
    ) {
      input.grab = true;
    }
    return input;
  }

  // 4. Mode-specific primary goal: BEAST BALL (Soccer)
  if (mapId === 'beast_ball' && ball) {
    const targetGoalX = bot.team === 'red' ? 13.4 : -13.4;
    // Position slightly behind ball along goal line
    const gdx = targetGoalX - ball.x;
    const gdz = 0 - ball.z;
    const glen = Math.hypot(gdx, gdz) || 1;
    const behindX = ball.x - (gdx / glen) * 1.5;
    const behindZ = ball.z - (gdz / glen) * 1.5;

    const distBall = Math.hypot(ball.x - bot.x, ball.z - bot.z);
    const goalX = distBall < 2.4 ? ball.x : behindX;
    const goalZ = distBall < 2.4 ? ball.z : behindZ;
    const dx = goalX - bot.x;
    const dz = goalZ - bot.z;
    const len = Math.hypot(dx, dz) || 1;
    input.moveX = dx / len;
    input.moveZ = dz / len;

    if (distBall < 2.5) {
      if (bot.stamina > 45 && Math.random() < 0.08) input.dash = true;
      else if (Math.random() < 0.16) input.punch = true;
    }
    return input;
  }

  // 5. Mode-specific goal: GUMMY HEIST
  if (mapId === 'gummy_heist') {
    // Look for unclaimed gummy or enemy vault gummy
    const wantedGummies = gummies.filter(
      (g) => !g.holderId && g.scoredTeam !== bot.team
    );
    if (wantedGummies.length > 0) {
      let nearest = wantedGummies[0];
      let bestD = Infinity;
      for (const g of wantedGummies) {
        const d = Math.hypot(g.x - bot.x, g.z - bot.z) - (g.isGiant ? 2.5 : 0);
        if (d < bestD) {
          bestD = d;
          nearest = g;
        }
      }
      const dist = Math.hypot(nearest.x - bot.x, nearest.z - bot.z);
      const dx = nearest.x - bot.x;
      const dz = nearest.z - bot.z;
      const len = Math.hypot(dx, dz) || 1;
      input.moveX = dx / len;
      input.moveZ = dz / len;
      if (dist < 1.9) {
        input.grab = true;
      }
      return input;
    }
  }

  // 6. Pick up nearby weapon if unarmed
  if (!bot.heldWeaponId) {
    const freeItems = items.filter((it) => !it.holderId && !it.activeTrap && it.armedTimer <= 0);
    let nearestItem: ItemEntity | null = null;
    let bestD = 5.5;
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
      input.moveX = dx / len;
      input.moveZ = dz / len;
      if (bestD < 1.6) input.grab = true;
      return input;
    }
  }

  // 7. Fight nearest enemy!
  if (enemies.length > 0) {
    let target = enemies[0];
    let bestD = Infinity;
    for (const e of enemies) {
      const d = Math.hypot(e.x - bot.x, e.z - bot.z) - (e.koTimer > 0 ? 2.5 : 0);
      if (d < bestD) {
        bestD = d;
        target = e;
      }
    }

    const dx = target.x - bot.x;
    const dz = target.z - bot.z;
    const dist = Math.hypot(dx, dz) || 1;

    // Subtle steering back from submarine edges if too close
    let steerX = dx / dist;
    let steerZ = dz / dist;
    if (mapId === 'submarine') {
      if (Math.abs(bot.x) > 7.6) steerX -= Math.sign(bot.x) * 0.9;
      if (Math.abs(bot.z) > 3.3) steerZ -= Math.sign(bot.z) * 0.9;
    }
    const slen = Math.hypot(steerX, steerZ) || 1;
    input.moveX = steerX / slen;
    input.moveZ = steerZ / slen;

    // Grab knocked-out enemy!
    if (target.koTimer > 0 && dist < 1.85 && !bot.heldWeaponId) {
      input.grab = true;
      return input;
    }

    // Ranged freeze gun or bomb
    if (
      (bot.heldWeaponType === 'freeze_gun' || bot.heldWeaponType === 'bomb') &&
      dist < 8.5 &&
      dist > 2.2
    ) {
      if (Math.random() < 0.08) input.punch = true;
      return input;
    }

    // Melee combat with stamina awareness
    if (dist < 2.2 && bot.stamina > 18) {
      if (Math.random() < 0.14) input.punch = true;
    } else if (dist >= 2.3 && dist < 4.5 && bot.stamina > 55) {
      if (Math.random() < 0.04) input.dash = true;
    }
  } else {
    // Gentle wander near center
    const dx = -bot.x;
    const dz = -bot.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 2) {
      input.moveX = dx / dist;
      input.moveZ = dz / dist;
    }
  }

  return input;
}
