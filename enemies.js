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

function spawnWaveEnemy(state, x, y, scale, spdMult, uid) {
  const w = state.wave || 1;
  const eliteChance = (w % 5 === 0) ? 0.14 : 0.07;
  const makeElite = Math.random() < eliteChance;

  const pool = [{ type: 'drone', weight: 32 }];
  if (w >= 2)  pool.push({ type: 'swift',   weight: 22 });
  if (w >= 3)  pool.push({ type: 'tank',    weight: 18 });
  if (w >= 4)  pool.push({ type: 'shooter', weight: 14 });
  if (w >= 4)  pool.push({ type: 'bomber',  weight: 15 });
  if (w >= 6)  pool.push({ type: 'dasher',  weight: 14 });
  if (w >= 9)  pool.push({ type: 'slime',   weight: 13 });
  if (w >= 13) pool.push({ type: 'blinker', weight: 12 });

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
  } else {
    e = { uid, type: 'drone', x, y, r: 14, hp: Math.round(20 * scale), speed: (110 + Math.min(50, w * 3.5)) * spdMult, color: '#ff2a55', dmg: Math.round(10 + w), val: 1, flash: 0, thornsCd: 0 };
  }

  e.maxHp = e.maxHp || e.hp;
  if (makeElite) applyEliteModifier(e);
  state.enemies.push(e);
}

function updateSpecialEnemyAI(e, best, dx, dy, dist, dt, state) {
  if (e.type !== 'dasher') return false;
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
    if (e.dashTimer <= 0) {
      e.dashState = 'cooldown';
      e.dashTimer = 1.5;
    }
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
    e.aimX = best.x;
    e.aimY = best.y;
    e.dashAng = Math.atan2(best.y - e.y, best.x - e.x);
    return true;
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
  const isFlash = e.flash > 0;
  const col = isFlash ? '#ffffff' : e.color;
  const r = e.r;

  // Hào quang vàng cho Quái Tinh Anh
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
    // Vẽ tia cảnh báo đỏ khi đang tụ lực lướt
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
  } else if (_baseDrawEnemyShape) {
    _baseDrawEnemyShape(ctx, e, tSec);
  }

  // Vương miện vàng trên đầu Quái Tinh Anh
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
