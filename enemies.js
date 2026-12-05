function applyEliteModifier(e) {
  e.isElite = true;
  e.maxHp = Math.round((e.maxHp || e.hp) * 2.8);
  e.hp = e.maxHp;
  e.dmg = Math.round(e.dmg * 1.45);
  e.speed = Math.round(e.speed * 1.12);
  e.r = Math.round(e.r * 1.28);
  e.val = Math.max(3, (e.val || 1) * 3);
  return e;
}

// Hook giảm chỉ số khi người chơi dính Nguyền Rủa (Curse)
const _origRecalcStatsCurse = recalcStats;
recalcStats = function(state) {
  _origRecalcStatsCurse(state);
  const p = state && state.player;
  if (p && p.curseTimer > 0 && p.curseStacks > 0) {
    const mult = Math.max(0.55, 1 - p.curseStacks * 0.10);
    state.stats.finalSpeed = Math.round(state.stats.finalSpeed * mult);
    state.stats.finalDmgMult = +(state.stats.finalDmgMult * mult).toFixed(3);
    state.stats.finalAtkSpeedMult = +(state.stats.finalAtkSpeedMult * mult).toFixed(3);
  }
};

function applyPlayerCurse(state, helpers) {
  const p = state && state.player;
  if (!p || p.downed) return;
  const prev = p.curseStacks || 0;
  p.curseStacks = Math.min(3, prev + 1);
  p.curseTimer = 4.5;
  recalcStats(state);
  if (helpers && helpers.addFloatText) {
    helpers.addFloatText(p.x, p.y - p.r - 18, `NGUYỀN RỦA x${p.curseStacks} (-${p.curseStacks * 10}%)`, '#e879f9');
  }
  if (helpers && helpers.spawnParticles) {
    helpers.spawnParticles(p.x, p.y, '#e879f9', 8, 120);
  }
}

function tickPlayerCurse(state, dt) {
  const p = state && state.player;
  if (!p || !p.curseTimer || p.curseTimer <= 0) return;
  p.curseTimer -= dt;
  if (p.curseTimer <= 0) {
    p.curseTimer = 0;
    p.curseStacks = 0;
    recalcStats(state);
  }
}

function drawPlayerCurse(ctx, p, tSec) {
  if (!p || !p.curseTimer || p.curseTimer <= 0 || !p.curseStacks) return;
  const rad = p.r + 12;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-(tSec || 0) * 2.4);
  ctx.strokeStyle = 'rgba(232, 121, 249, 0.78)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < p.curseStacks; i++) {
    const a = (i * Math.PI * 2) / p.curseStacks;
    const ox = Math.cos(a) * rad, oy = Math.sin(a) * rad;
    ctx.fillStyle = '#e879f9';
    ctx.beginPath();
    ctx.arc(ox, oy, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function spawnWaveEnemy(state, x, y, scale, spdMult, uid) {
  const w = state.wave || 1;
  const eliteChance = (w % 5 === 0) ? 0.14 : 0.07;
  const makeElite = Math.random() < eliteChance;

  const pool = [{ type: 'drone', weight: w >= 20 ? 18 : 30 }];
  if (w >= 2)  pool.push({ type: 'swift',   weight: w >= 20 ? 15 : 22 });
  if (w >= 3)  pool.push({ type: 'tank',    weight: 16 });
  if (w >= 4)  pool.push({ type: 'shooter', weight: 13 });
  if (w >= 4)  pool.push({ type: 'bomber',  weight: 14 });
  if (w >= 6)  pool.push({ type: 'dasher',  weight: 13 });
  if (w >= 9)  pool.push({ type: 'slime',   weight: 12 });
  if (w >= 13) pool.push({ type: 'blinker', weight: 11 });
  if (w >= 17) pool.push({ type: 'spawner', weight: 10 });
  if (w >= 22) pool.push({ type: 'curser',  weight: 10 });
  if (w >= 28) pool.push({ type: 'reaper',  weight: 9 });

  const totalW = pool.reduce((acc, it) => acc + it.weight, 0);
  let rPick = Math.random() * totalW, chosen = 'drone';
  for (const it of pool) {
    if ((rPick -= it.weight) <= 0) { chosen = it.type; break; }
  }

  let e;
  if (chosen === 'shooter') {
    e = { uid, type: 'shooter', x, y, r: 16, hp: Math.round(32 * scale), speed: 80 * spdMult, color: '#ffae00', dmg: Math.round(12 + w * 1.2), val: 2, shootCd: 2.3, flash: 0, thornsCd: 0 };
  } else if (chosen === 'tank') {
    e = { uid, type: 'tank', x, y, r: 22, hp: Math.round(68 * scale), speed: 66 * spdMult, color: '#ff00aa', dmg: Math.round(15 + w * 1.4), val: 2, flash: 0, thornsCd: 0 };
  } else if (chosen === 'swift') {
    e = { uid, type: 'swift', x, y, r: 12, hp: Math.round(16 * scale), speed: 150 * spdMult, color: '#39ff14', dmg: Math.round(9 + w), val: 1, flash: 0, thornsCd: 0 };
  } else if (chosen === 'bomber') {
    e = { uid, type: 'bomber', x, y, r: 15, hp: Math.round(22 * scale), speed: 132 * spdMult, color: '#ff5500', dmg: Math.round(12 + w * 1.1), val: 2, flash: 0, thornsCd: 0 };
  } else if (chosen === 'dasher') {
    e = { uid, type: 'dasher', x, y, r: 14, hp: Math.round(28 * scale), speed: 112 * spdMult, color: '#ff006e', dmg: Math.round(14 + w * 1.3), val: 2, dashState: 'chase', dashTimer: 0.6 + Math.random() * 0.8, flash: 0, thornsCd: 0 };
  } else if (chosen === 'slime') {
    const mhp = Math.round(54 * scale);
    e = { uid, type: 'slime', x, y, r: 23, hp: mhp, maxHp: mhp, speed: 78 * spdMult, color: '#00ff88', dmg: Math.round(13 + w * 1.2), val: 2, isMiniSlime: false, flash: 0, thornsCd: 0 };
  } else if (chosen === 'blinker') {
    e = { uid, type: 'blinker', x, y, r: 14, hp: Math.round(30 * scale), speed: 108 * spdMult, color: '#a855f7', dmg: Math.round(13 + w * 1.2), val: 2, lastWarp: 0, flash: 0, thornsCd: 0 };
  } else if (chosen === 'spawner') {
    e = { uid, type: 'spawner', x, y, r: 21, hp: Math.round(84 * scale), speed: 64 * spdMult, color: '#00e5ff', dmg: Math.round(13 + w * 1.2), val: 3, spawnCd: 2.2 + Math.random() * 1.2, spawnCharge: 0, _scale: scale, _spdMult: spdMult, flash: 0, thornsCd: 0 };
  } else if (chosen === 'curser') {
    e = { uid, type: 'curser', x, y, r: 17, hp: Math.round(62 * scale), speed: 76 * spdMult, color: '#e879f9', dmg: Math.round(14 + w * 1.3), val: 3, curseCd: 1.8 + Math.random(), auraTick: 0, flash: 0, thornsCd: 0 };
  } else if (chosen === 'reaper') {
    e = { uid, type: 'reaper', x, y, r: 19, hp: Math.round(78 * scale), speed: 58 * spdMult, color: '#ff1744', dmg: Math.round(18 + w * 1.5), val: 4, reaperState: 'idle', reaperTimer: 1.4 + Math.random() * 1.4, slashAng: 0, slashLocked: false, flash: 0, thornsCd: 0 };
  } else {
    e = { uid, type: 'drone', x, y, r: 14, hp: Math.round(20 * scale), speed: (110 + Math.min(50, w * 3.5)) * spdMult, color: '#ff2a55', dmg: Math.round(10 + w), val: 1, flash: 0, thornsCd: 0 };
  }

  e.maxHp = e.maxHp || e.hp;
  if (makeElite) applyEliteModifier(e);
  state.enemies.push(e);
}

function updateSpecialEnemyAI(e, best, dx, dy, dist, dt, state, helpers) {
  if (e.isBoss && typeof updateBossAI === 'function') return updateBossAI(e, best, dx, dy, dist, dt, state, helpers);
  // 1. QUÁI LƯỚT (DASHER)
  if (e.type === 'dasher') {
    if (e.dashState === 'charge') {
      e.dashTimer -= dt;
      if (e.dashTimer <= 0) {
        e.dashState = 'dash';
        e.dashTimer = 0.32;
        const ang = Math.atan2((e.aimY || best.y) - e.y, (e.aimX || best.x) - e.x);
        e.dashAng = ang;
        e.dashVx = Math.cos(ang) * 560;
        e.dashVy = Math.sin(ang) * 560;
        state.rings.push({ x: e.x, y: e.y, r: 8, maxR: 28, color: '#ff006e', life: 0.2, maxLife: 0.2 });
      }
      return true;
    }
    if (e.dashState === 'dash') {
      e.dashTimer -= dt;
      e.x = Math.max(e.r, Math.min(CONFIG.ARENA_SIZE - e.r, e.x + e.dashVx * dt));
      e.y = Math.max(e.r, Math.min(CONFIG.ARENA_SIZE - e.r, e.y + e.dashVy * dt));
      if (e.dashTimer <= 0) { e.dashState = 'cooldown'; e.dashTimer = 1.5; }
      return true;
    }
    if (e.dashState === 'cooldown') {
      e.dashTimer -= dt;
      if (e.dashTimer <= 0) e.dashState = 'chase';
      return false;
    }
    if (dist < 290 && dist > 65) {
      e.dashState = 'charge';
      e.dashTimer = 0.65;
      e.aimX = best.x; e.aimY = best.y;
      e.dashAng = Math.atan2(best.y - e.y, best.x - e.x);
      return true;
    }
    return false;
  }

  // 2. QUÁI SẢN SINH (SPAWNER)
  if (e.type === 'spawner') {
    if (e.spawnCharge > 0) {
      e.spawnCharge -= dt;
      if (e.spawnCharge <= 0) {
        e.spawnCd = e.isElite ? 3.2 : 4.2;
        const activeMinions = state.enemies.filter(m => !m.dead && m.parentUid === e.uid).length;
        if (state.enemies.length < CONFIG.MAX_ENEMIES - 8 && activeMinions < 6) {
          const cnt = e.isElite ? 3 : 2;
          const sc = e._scale || 1, sm = e._spdMult || 1, w = state.wave || 1;
          for (let k = 0; k < cnt; k++) {
            const a = Math.random() * Math.PI * 2;
            const mx = Math.max(35, Math.min(CONFIG.ARENA_SIZE - 35, e.x + Math.cos(a) * (e.r + 16)));
            const my = Math.max(35, Math.min(CONFIG.ARENA_SIZE - 35, e.y + Math.sin(a) * (e.r + 16)));
            const mhp = Math.round(13 * sc);
            state.enemies.push({
              uid: helpers && helpers.allocUid ? helpers.allocUid() : Math.floor(Math.random() * 1e9),
              parentUid: e.uid, type: 'swarmling', x: mx, y: my, r: 10,
              hp: mhp, maxHp: mhp, speed: 148 * sm, color: '#67e8f9',
              dmg: Math.max(1, Math.round(8 + w * 0.9)), val: 1, flash: 0.08, thornsCd: 0
            });
          }
          state.rings.push({ x: e.x, y: e.y, r: e.r, maxR: e.r + 34, color: '#00e5ff', life: 0.25, maxLife: 0.25 });
        }
      }
      return true;
    }
    e.spawnCd -= dt;
    if (e.spawnCd <= 0) {
      e.spawnCharge = 0.6;
      return true;
    }
    if (dist < 240) {
      e.x = Math.max(e.r, Math.min(CONFIG.ARENA_SIZE - e.r, e.x - (dx / dist) * e.speed * 0.7 * dt));
      e.y = Math.max(e.r, Math.min(CONFIG.ARENA_SIZE - e.r, e.y - (dy / dist) * e.speed * 0.7 * dt));
      return true;
    }
    if (dist <= 450) return true;
    return false;
  }

  // 3. QUÁI NGUYỀN RỦA (CURSER)
  if (e.type === 'curser') {
    const auraR = e.isElite ? 165 : 135;
    const p = state.player;
    if (!p.downed && Math.hypot(p.x - e.x, p.y - e.y) <= auraR + p.r) {
      e.auraTick = (e.auraTick || 0) + dt;
      if (e.auraTick >= 0.65) {
        e.auraTick = 0;
        applyPlayerCurse(state, helpers);
      }
    } else {
      e.auraTick = 0;
    }

    if ((e.curseCd -= dt) <= 0 && dist < 560) {
      e.curseCd = e.isElite ? 2.4 : 3.2;
      const spd = 255;
      state.enemyBullets.push({
        x: e.x, y: e.y, vx: (dx / dist) * spd, vy: (dy / dist) * spd,
        dmg: Math.max(1, Math.round(e.dmg * 0.65)), life: 2.6, isCurse: true
      });
    }
    if (dist < 320) return true;
    return false;
  }

  // 4. QUÁI CHÉM SIÊU XA RỘNG (REAPER - XUYÊN MAP 2400PX)
  if (e.type === 'reaper') {
    const slashLen = 2400;
    const halfW = e.isElite ? 58 : 46;
    if (e.reaperState === 'charge') {
      e.reaperTimer -= dt;
      const desired = Math.atan2(best.y - e.y, best.x - e.x);
      if (e.reaperTimer > 0.48) {
        const diff = Math.atan2(Math.sin(desired - e.slashAng), Math.cos(desired - e.slashAng));
        e.slashAng += diff * Math.min(1, 3.2 * dt);
        e.slashLocked = false;
      } else {
        e.slashLocked = true;
      }
      if (e.reaperTimer <= 0) {
        const x2 = e.x + Math.cos(e.slashAng) * slashLen;
        const y2 = e.y + Math.sin(e.slashAng) * slashLen;
        state.beams.push({ x1: e.x, y1: e.y, x2, y2, color: '#ff1744', width: halfW * 1.75, life: 0.28, maxLife: 0.28 });
        state.beams.push({ x1: e.x, y1: e.y, x2, y2, color: '#ffffff', width: 10, life: 0.22, maxLife: 0.22 });
        state.rings.push({ x: e.x, y: e.y, r: e.r, maxR: e.r + 48, color: '#ff1744', life: 0.26, maxLife: 0.26 });

        const p = state.player;
        if (!p.downed) {
          const ldx = x2 - e.x, ldy = y2 - e.y, len2 = ldx * ldx + ldy * ldy;
          const t = Math.max(0, Math.min(1, ((p.x - e.x) * ldx + (p.y - e.y) * ldy) / len2));
          const dSeg = Math.hypot(p.x - (e.x + t * ldx), p.y - (e.y + t * ldy));
          if (dSeg <= halfW + p.r * 0.7 && helpers && helpers.damagePlayer) {
            helpers.damagePlayer(Math.round(e.dmg * 1.65));
          }
        }
        e.reaperState = 'cooldown';
        e.reaperTimer = e.isElite ? 2.9 : 3.7;
        e.slashLocked = false;
      }
      return true;
    }
    if (e.reaperState === 'cooldown') {
      e.reaperTimer -= dt;
      if (e.reaperTimer <= 0) e.reaperState = 'idle';
      return false;
    }
    e.reaperTimer -= dt;
    if (e.reaperTimer <= 0 && dist <= slashLen) {
      e.reaperState = 'charge';
      e.reaperTimer = 1.35;
      e.slashAng = Math.atan2(best.y - e.y, best.x - e.x);
      e.slashLocked = false;
      return true;
    }
    return false;
  }

  return false;
}

function onEnemyHit(e, state, helpers) {
  if (e.type !== 'blinker' || e.dead || e.hp <= 0) return;
  const now = performance.now() * 0.001;
  if (now - (e.lastWarp || 0) < 0.55) return;
  if (Math.random() >= 0.20) return;

  e.lastWarp = now;
  const p = state.player;
  const oldX = e.x, oldY = e.y;
  const ang = Math.random() * Math.PI * 2;
  const dist = 280 + Math.random() * 170;
  const nx = Math.max(55, Math.min(CONFIG.ARENA_SIZE - 55, p.x + Math.cos(ang) * dist));
  const ny = Math.max(55, Math.min(CONFIG.ARENA_SIZE - 55, p.y + Math.sin(ang) * dist));
  e.x = nx; e.y = ny;

  state.rings.push({ x: oldX, y: oldY, r: 6, maxR: 32, color: '#a855f7', life: 0.24, maxLife: 0.24 });
  state.rings.push({ x: nx, y: ny, r: 32, maxR: 8, color: '#a855f7', life: 0.24, maxLife: 0.24 });
  state.arcs.push({ x1: oldX, y1: oldY, x2: nx, y2: ny, color: '#a855f7', life: 0.2 });
  if (helpers && helpers.addFloatText) helpers.addFloatText(nx, ny - e.r - 6, 'WARP!', '#c084fc');
}

function onEnemyDeath(e, state, helpers) {
  if (e.isBoss && typeof handleBossDeath === 'function') { handleBossDeath(e, state, helpers); return; }
  if (e.type === 'bomber') {
    const blastR = e.isElite ? 115 : 88;
    const blastDmg = Math.round(e.dmg * 1.35);
    state.rings.push({ x: e.x, y: e.y, r: 10, maxR: blastR, color: '#ff5500', life: 0.28, maxLife: 0.28 });
    if (helpers && helpers.spawnParticles) helpers.spawnParticles(e.x, e.y, '#ff5500', 14, 190);
    const p = state.player;
    if (!p.downed && Math.hypot(p.x - e.x, p.y - e.y) <= blastR + p.r) {
      if (helpers && helpers.damagePlayer) helpers.damagePlayer(blastDmg);
    }
  } else if (e.type === 'slime' && !e.isMiniSlime) {
    const p = state.player;
    const baseAng = Math.atan2(e.y - p.y, e.x - p.x) + Math.PI / 2;
    const halfHp = Math.max(1, Math.round((e.maxHp || 30) * 0.5));
    const childR = Math.max(11, Math.round(e.r * 0.65));
    for (const side of [-1, 1]) {
      const ox = Math.max(40, Math.min(CONFIG.ARENA_SIZE - 40, e.x + Math.cos(baseAng) * 20 * side));
      const oy = Math.max(40, Math.min(CONFIG.ARENA_SIZE - 40, e.y + Math.sin(baseAng) * 20 * side));
      const child = {
        uid: helpers && helpers.allocUid ? helpers.allocUid() : Math.floor(Math.random() * 1e9),
        type: 'slime', x: ox, y: oy, r: childR,
        hp: halfHp, maxHp: halfHp,
        speed: Math.round(e.speed * 1.22),
        color: '#00ff88',
        dmg: Math.max(1, Math.round(e.dmg * 0.75)),
        val: 1, isMiniSlime: true, isElite: !!e.isElite,
        flash: 0.08, thornsCd: 0
      };
      state.enemies.push(child);
    }
    if (helpers && helpers.addFloatText) helpers.addFloatText(e.x, e.y - 12, 'TÁCH ĐÔI!', '#00ff88');
  }
}

const _baseDrawEnemyShape = (typeof drawEnemyShape === 'function') ? drawEnemyShape : null;
drawEnemyShape = function(ctx, e, tSec) {
  if (e.isBoss && typeof drawBossShape === 'function') { drawBossShape(ctx, e, tSec); return; }
  const isFlash = e.flash > 0;
  const col = isFlash ? '#ffffff' : e.color;
  const r = e.r;

  // Vẽ vùng cảnh báo chém xuyên map của REAPER dưới sàn
  if (e.type === 'reaper' && e.reaperState === 'charge') {
    const slashLen = 2400;
    const halfW = e.isElite ? 58 : 46;
    const prog = 1 - Math.max(0, Math.min(1, e.reaperTimer / 1.35));
    const innerW = halfW * (1 - prog);
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.slashAng || 0);
    ctx.fillStyle = e.slashLocked ? 'rgba(255, 23, 68, 0.24)' : 'rgba(255, 23, 68, 0.13)';
    ctx.fillRect(0, -halfW, slashLen, halfW * 2);
    ctx.strokeStyle = e.slashLocked ? 'rgba(255, 180, 195, 0.9)' : 'rgba(255, 23, 68, 0.65)';
    ctx.lineWidth = e.slashLocked ? 2.6 : 1.6;
    ctx.strokeRect(0, -halfW, slashLen, halfW * 2);
    // Hai vạch laser khép dần vào tâm báo hiệu lúc chém
    ctx.strokeStyle = e.slashLocked ? '#ffffff' : '#ff5252';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -innerW); ctx.lineTo(slashLen, -innerW);
    ctx.moveTo(0, innerW); ctx.lineTo(slashLen, innerW);
    ctx.stroke();
    ctx.restore();
  }

  // Vẽ vòng aura nguyền rủa của CURSER
  if (e.type === 'curser') {
    const auraR = e.isElite ? 165 : 135;
    ctx.save();
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.34)';
    ctx.fillStyle = 'rgba(232, 121, 249, 0.06)';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(e.x, e.y, auraR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  if (e.isElite) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 174, 0, 0.75)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r + 5 + Math.sin((tSec || 0) * 8) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (e.type === 'bomber') {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate((tSec || 0) * 2.2);
    ctx.fillStyle = isFlash ? '#ffffff' : '#1f0b04';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    const pulse = 0.35 + 0.25 * Math.sin((tSec || 0) * 16);
    ctx.fillStyle = isFlash ? '#ffffff' : '#ffae00';
    ctx.beginPath(); ctx.arc(0, 0, r * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (e.type === 'dasher') {
    if (e.dashState === 'charge') {
      const ang = e.dashAng || 0;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 0, 110, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x + Math.cos(ang) * 240, e.y + Math.sin(ang) * 240);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.dashAng !== undefined ? e.dashAng : (tSec || 0) * 2);
    ctx.fillStyle = isFlash ? '#ffffff' : '#1c0512';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(r * 1.25, 0); ctx.lineTo(-r * 0.95, -r * 0.88); ctx.lineTo(-r * 0.45, 0); ctx.lineTo(-r * 0.95, r * 0.88);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (e.type === 'slime') {
    ctx.save();
    ctx.translate(e.x, e.y);
    const wobX = 1 + Math.sin((tSec || 0) * 7 + (e.uid || 0)) * 0.10;
    const wobY = 1 - Math.sin((tSec || 0) * 7 + (e.uid || 0)) * 0.10;
    ctx.scale(wobX, wobY);
    ctx.fillStyle = isFlash ? '#ffffff' : 'rgba(0, 255, 136, 0.18)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col;
    if (e.isMiniSlime) {
      ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(-r * 0.28, 0, r * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.28, 0, r * 0.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (e.type === 'blinker') {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate((tSec || 0) * 2.5);
    ctx.fillStyle = isFlash ? '#ffffff' : '#160926';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15); ctx.lineTo(r * 0.85, 0); ctx.lineTo(0, r * 1.15); ctx.lineTo(-r * 0.85, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.rotate(-(tSec || 0) * 5.0);
    ctx.strokeStyle = '#e9d5ff';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-r * 0.45, -r * 0.45, r * 0.9, r * 0.9);
    ctx.restore();
  } else if (e.type === 'spawner' || e.type === 'swarmling') {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate((tSec || 0) * (e.type === 'swarmling' ? 4.2 : 1.1));
    ctx.fillStyle = isFlash ? '#ffffff' : '#051921';
    ctx.strokeStyle = col;
    ctx.lineWidth = e.type === 'swarmling' ? 2.0 : 2.6;
    const sides = e.type === 'swarmling' ? 3 : 6;
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (i * Math.PI * 2) / sides;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (e.type === 'spawner') {
      const podR = e.spawnCharge > 0 ? r * 0.34 : r * 0.22;
      for (let k = 0; k < 3; k++) {
        const pa = (k * Math.PI * 2) / 3;
        ctx.fillStyle = e.spawnCharge > 0 ? '#ffffff' : '#00e5ff';
        ctx.beginPath(); ctx.arc(Math.cos(pa) * r * 0.48, Math.sin(pa) * r * 0.48, podR, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  } else if (e.type === 'curser') {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(-(tSec || 0) * 1.8);
    ctx.fillStyle = isFlash ? '#ffffff' : '#1b0724';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
      const px = Math.cos(a) * r * 1.18, py = Math.sin(a) * r * 1.18;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = isFlash ? '#ffffff' : '#f0abfc';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (e.type === 'reaper') {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.reaperState === 'charge' ? (e.slashAng || 0) : (tSec || 0) * 1.6);
    ctx.fillStyle = isFlash ? '#ffffff' : '#24040b';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(r * 1.35, 0);
    ctx.lineTo(0, -r * 1.15);
    ctx.lineTo(-r * 0.5, -r * 0.35);
    ctx.lineTo(-r * 1.2, 0);
    ctx.lineTo(-r * 0.5, r * 0.35);
    ctx.lineTo(0, r * 1.15);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = e.reaperState === 'charge' ? '#ffffff' : '#ff1744';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (_baseDrawEnemyShape) {
    _baseDrawEnemyShape(ctx, e, tSec);
  }

  if (e.isElite) {
    const cy = e.y - r - 8;
    ctx.save();
    ctx.fillStyle = '#ffae00';
    ctx.beginPath();
    ctx.moveTo(e.x - 6, cy + 4);
    ctx.lineTo(e.x - 6, cy - 2);
    ctx.lineTo(e.x - 2, cy + 1);
    ctx.lineTo(e.x, cy - 4);
    ctx.lineTo(e.x + 2, cy + 1);
    ctx.lineTo(e.x + 6, cy - 2);
    ctx.lineTo(e.x + 6, cy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
};
