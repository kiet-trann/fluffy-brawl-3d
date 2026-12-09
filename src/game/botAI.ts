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

  if (bot.koTimer > 0 || bot.grabbedById) {
    input.jump = Math.random() < 0.12;
    return input;
  }

  if (bot.frozenTimer > 0) return input;

  const isEnemy = (p: PlayerState) =>
    p.id !== bot.id && p.alive && (bot.team === 'none' || p.team !== bot.team);

  const enemies = allPlayers.filter(isEnemy);

  // 1. Iceberg survival check (scaled hex radius 3.1 -> safe threshold 2.6)
  if (mapId === 'iceberg') {
    const safeTiles = iceTiles.filter((t) => t.state === 'solid');
    const standingSafe = safeTiles.some((t) => Math.hypot(bot.x - t.x, bot.z - t.z) < 2.65);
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
      if (bestD > 2.8) input.jump = Math.random() < 0.1;
      return input;
    }
  }

  // 2. If carrying a Gummy in Gummy Heist -> sprint straight into own vault (auto-scores!)
  if (mapId === 'gummy_heist' && bot.grabbedTargetId?.startsWith('gummy_')) {
    const vaultX = bot.team === 'red' ? -13.5 : 13.5;
    const dx = vaultX - bot.x;
    const dz = 0 - bot.z;
    const dist = Math.hypot(dx, dz) || 1;
    input.moveX = dx / dist;
    input.moveZ = dz / dist;
    return input;
  }

  // 3. If carrying a knocked-out player -> carry to enlarged arena edge and THROW!
  if (bot.grabbedTargetId && !bot.grabbedTargetId.startsWith('gummy_')) {
    const edgeZ = bot.z >= 0 ? 7.5 : -7.5;
    const edgeX = mapId === 'submarine' ? (bot.x >= 0 ? 13.2 : -13.2) : bot.x * 1.4;
    const dx = edgeX - bot.x;
    const dz = edgeZ - bot.z;
    const len = Math.hypot(dx, dz) || 1;
    input.moveX = dx / len;
    input.moveZ = dz / len;
    if (
      (mapId === 'submarine' && (Math.abs(bot.z) > 5.0 || Math.abs(bot.x) > 11.2)) ||
      (mapId === 'iceberg' && Math.hypot(bot.x, bot.z) > 7.5) ||
      Math.random() < 0.02
    ) {
      input.punch = true;
    }
    return input;
  }

  // 4. BEAST BALL (enlarged 36 x 22 stadium -> goals at x = +-18.2)
  if (mapId === 'beast_ball' && ball) {
    const targetGoalX = bot.team === 'red' ? 18.4 : -18.4;
    const gdx = targetGoalX - ball.x;
    const gdz = 0 - ball.z;
    const glen = Math.hypot(gdx, gdz) || 1;
    const behindX = ball.x - (gdx / glen) * 1.6;
    const behindZ = ball.z - (gdz / glen) * 1.6;

    const distBall = Math.hypot(ball.x - bot.x, ball.z - bot.z);
    const goalX = distBall < 2.6 ? ball.x : behindX;
    const goalZ = distBall < 2.6 ? ball.z : behindZ;
    const dx = goalX - bot.x;
    const dz = goalZ - bot.z;
    const len = Math.hypot(dx, dz) || 1;
    input.moveX = dx / len;
    input.moveZ = dz / len;

    if (distBall < 2.6) {
      if (bot.stamina > 45 && Math.random() < 0.07) input.dash = true;
      else if (Math.random() < 0.16) input.punch = true;
    }
    return input;
  }

  // 5. GUMMY HEIST (just run into gummy -> auto-pickup!)
  if (mapId === 'gummy_heist') {
    const wantedGummies = gummies.filter((g) => !g.holderId && g.scoredTeam !== bot.team);
    if (wantedGummies.length > 0) {
      let nearest = wantedGummies[0];
      let bestD = Infinity;
      for (const g of wantedGummies) {
        const d = Math.hypot(g.x - bot.x, g.z - bot.z) - (g.isGiant ? 3.0 : 0);
        if (d < bestD) {
          bestD = d;
          nearest = g;
        }
      }
      const dx = nearest.x - bot.x;
      const dz = nearest.z - bot.z;
      const len = Math.hypot(dx, dz) || 1;
      input.moveX = dx / len;
      input.moveZ = dz / len;
      return input;
    }
  }

  // 6. Auto-pickup nearby weapon if unarmed
  if (!bot.heldWeaponId) {
    const freeItems = items.filter((it) => !it.holderId && !it.activeTrap && it.armedTimer <= 0);
    let nearestItem: ItemEntity | null = null;
    let bestD = 7.5;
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
      return input;
    }
  }

  // 7. Fight nearest enemy!
  if (enemies.length > 0) {
    let target = enemies[0];
    let bestD = Infinity;
    for (const e of enemies) {
      const d = Math.hypot(e.x - bot.x, e.z - bot.z) - (e.koTimer > 0 ? 3.0 : 0);
      if (d < bestD) {
        bestD = d;
        target = e;
      }
    }

    const dx = target.x - bot.x;
    const dz = target.z - bot.z;
    const dist = Math.hypot(dx, dz) || 1;

    let steerX = dx / dist;
    let steerZ = dz / dist;
    if (mapId === 'submarine') {
      if (Math.abs(bot.x) > 11.2) steerX -= Math.sign(bot.x) * 0.9;
      if (Math.abs(bot.z) > 5.2) steerZ -= Math.sign(bot.z) * 0.9;
    }
    const slen = Math.hypot(steerX, steerZ) || 1;
    input.moveX = steerX / slen;
    input.moveZ = steerZ / slen;

    if (target.koTimer > 0 && dist < 2.0 && !bot.heldWeaponId) {
      input.grab = true;
      return input;
    }

    if (
      (bot.heldWeaponType === 'freeze_gun' || bot.heldWeaponType === 'bomb') &&
      dist < 10.5 &&
      dist > 2.4
    ) {
      if (Math.random() < 0.08) input.punch = true;
      return input;
    }

    if (dist < 2.3 && bot.stamina > 18) {
      if (Math.random() < 0.14) input.punch = true;
    } else if (dist >= 2.5 && dist < 5.0 && bot.stamina > 55) {
      if (Math.random() < 0.04) input.dash = true;
    }
  } else {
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
