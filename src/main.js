import { sfx } from './audio.js?v=1';
import { CHIP_CATALOG, ALL_CHIP_KEYS } from './chips.js?v=1';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d', { alpha: false });

let viewW = window.innerWidth;
let viewH = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

function resizeCanvas() {
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const ARENA_RADIUS = 1050;

const state = {
  mode: 'START',
  wave: 1,
  waveTimer: 25,
  waveDuration: 25,
  kills: 0,
  overloads: 0,
  shards: 12,
  xp: 0,
  level: 1,
  xpToNext: 20,
  rerollCost: 5,
  repairCost: 8,
  shopLocked: false,
  shopOffers: [null, null, null],
  selectedSlot: null,
  grid: Array(9).fill(null),
  computedWeapons: [],
  screenShake: 0,
  gridPulse: 0,
  bannerTimer: 0
};

const player = {
  x: 0, y: 0, vx: 0, vy: 0,
  radius: 18, speed: 245,
  hp: 100, maxHp: 100, invuln: 0,
  dashCharges: 2, maxDashCharges: 2,
  dashCooldown: 2.4, dashRechargeTimer: 0, dashActiveTimer: 0,
  dashDirX: 1, dashDirY: 0, aimAngle: 0, magnetRadius: 125
};

const tetherNodes = [];
let tetherNodeSeq = 0;
let tetherSampleTimer = 0;
const overloadPolys = [];
const railBeams = [];
const lightningArcs = [];

const MAX_ENEMIES = 260;
const enemies = Array.from({ length: MAX_ENEMIES }, () => ({
  active: false, type: 'swarmer', x: 0, y: 0, vx: 0, vy: 0,
  radius: 14, hp: 20, maxHp: 20, speed: 120, damage: 10,
  color: '#ff2a55', angle: 0, shootTimer: 0, stunTimer: 0, hitFlash: 0, shockCooldown: 0
}));

const MAX_BULLETS = 450;
const bullets = Array.from({ length: MAX_BULLETS }, () => ({
  active: false, fromPlayer: true, x: 0, y: 0, vx: 0, vy: 0,
  radius: 5, damage: 10, color: '#00f5d4', life: 1.5, pierce: 0, vampChance: 0
}));

const MAX_SHARDS = 260;
const shards = Array.from({ length: MAX_SHARDS }, () => ({
  active: false, x: 0, y: 0, vx: 0, vy: 0, value: 1, color: '#00ff87', life: 25
}));

const MAX_PARTICLES = 320;
const particles = Array.from({ length: MAX_PARTICLES }, () => ({
  active: false, x: 0, y: 0, vx: 0, vy: 0, size: 3, color: '#00f5d4', life: 0.4, maxLife: 0.4
}));

const MAX_FLOAT_TEXTS = 70;
const floatTexts = Array.from({ length: MAX_FLOAT_TEXTS }, () => ({
  active: false, x: 0, y: 0, vy: -45, text: '', color: '#ffffff', size: 13, life: 0.65
}));

function spawnEnemy(type, x, y, hpMult = 1) {
  const e = enemies.find(item => !item.active);
  if (!e) return null;
  e.active = true; e.type = type; e.x = x; e.y = y; e.vx = 0; e.vy = 0;
  e.stunTimer = 0; e.hitFlash = 0; e.shockCooldown = 0;
  e.angle = Math.random() * Math.PI * 2;

  if (type === 'swarmer') { e.radius = 13; e.maxHp = Math.round(18 * hpMult); e.speed = 135 + Math.min(60, state.wave * 4); e.damage = 9; e.color = '#ff2a55'; }
  else if (type === 'mini_swarmer') { e.radius = 9; e.maxHp = Math.round(10 * hpMult); e.speed = 165; e.damage = 7; e.color = '#fb923c'; }
  else if (type === 'bruiser') { e.radius = 23; e.maxHp = Math.round(68 * hpMult); e.speed = 68; e.damage = 16; e.color = '#9b5de5'; }
  else if (type === 'turret') { e.radius = 16; e.maxHp = Math.round(32 * hpMult); e.speed = 85; e.damage = 11; e.color = '#fee440'; e.shootTimer = 1.2 + Math.random(); }
  else if (type === 'splitter') { e.radius = 19; e.maxHp = Math.round(42 * hpMult); e.speed = 92; e.damage = 12; e.color = '#f97316'; }
  else if (type === 'boss') { e.radius = 48; e.maxHp = Math.round(650 * hpMult); e.speed = 62; e.damage = 22; e.color = '#ff007f'; e.shootTimer = 1.8; }
  e.hp = e.maxHp;
  return e;
}

function spawnBullet(fromPlayer, x, y, vx, vy, radius, damage, color, life = 1.6, pierce = 0, vampChance = 0) {
  const b = bullets.find(item => !item.active);
  if (!b) return;
  Object.assign(b, { active: true, fromPlayer, x, y, vx, vy, radius, damage, color, life, pierce, vampChance });
}

function spawnShard(x, y, value = 1) {
  const s = shards.find(item => !item.active);
  if (!s) return;
  const angle = Math.random() * Math.PI * 2, burst = 35 + Math.random() * 55;
  Object.assign(s, { active: true, x, y, vx: Math.cos(angle) * burst, vy: Math.sin(angle) * burst, value, color: value >= 5 ? '#fee440' : '#00ff87', life: 30 });
}

function spawnParticles(x, y, color, count = 8, speedMax = 180) {
  let spawned = 0;
  for (let i = 0; i < MAX_PARTICLES && spawned < count; i++) {
    const p = particles[i];
    if (!p.active) {
      const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * speedMax;
      Object.assign(p, { active: true, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: 2 + Math.random() * 3, color, maxLife: 0.25 + Math.random() * 0.25 });
      p.life = p.maxLife;
      spawned++;
    }
  }
}

function spawnFloatText(x, y, text, color = '#ffffff', size = 13) {
  const ft = floatTexts.find(item => !item.active);
  if (!ft) return;
  Object.assign(ft, { active: true, x: x + (Math.random() - 0.5) * 14, y: y - 10, vy: -48, text, color, size, life: 0.65 });
}

const keys = {};
window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if ((e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') && state.mode === 'PLAYING') {
    e.preventDefault();
    triggerDash();
  }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

const joystick = { active: false, touchId: null, originX: 0, originY: 0, currX: 0, currY: 0, dx: 0, dy: 0, maxRadius: 54 };

canvas.addEventListener('touchstart', e => {
  sfx.init();
  if (state.mode !== 'PLAYING') return;
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (!joystick.active && t.clientX < viewW * 0.72) {
      Object.assign(joystick, { active: true, touchId: t.identifier, originX: t.clientX, originY: t.clientY, currX: t.clientX, currY: t.clientY, dx: 0, dy: 0 });
    }
  }
}, { passive: false });

canvas.addEventListener('touchmove', e => {
  if (state.mode === 'PLAYING') e.preventDefault();
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (joystick.active && t.identifier === joystick.touchId) {
      joystick.currX = t.clientX; joystick.currY = t.clientY;
      const rawDx = joystick.currX - joystick.originX, rawDy = joystick.currY - joystick.originY;
      const dist = Math.hypot(rawDx, rawDy);
      if (dist > 4) {
        const clamped = Math.min(dist, joystick.maxRadius);
        joystick.dx = (rawDx / dist) * (clamped / joystick.maxRadius);
        joystick.dy = (rawDy / dist) * (clamped / joystick.maxRadius);
      } else { joystick.dx = 0; joystick.dy = 0; }
    }
  }
}, { passive: false });

function endTouch(e) {
  for (let i = 0; i < e.changedTouches.length; i++) {
    if (joystick.active && e.changedTouches[i].identifier === joystick.touchId) {
      Object.assign(joystick, { active: false, touchId: null, dx: 0, dy: 0 });
    }
  }
}
canvas.addEventListener('touchend', endTouch);
canvas.addEventListener('touchcancel', endTouch);

const btnDash = document.getElementById('btnDash');
btnDash.addEventListener('pointerdown', e => {
  e.stopPropagation();
  sfx.init();
  if (state.mode === 'PLAYING') triggerDash();
});

function triggerDash() {
  if (player.dashCharges <= 0 || player.dashActiveTimer > 0) return;
  player.dashCharges--;
  player.dashActiveTimer = 0.22;
  player.invuln = 0.36;
  state.screenShake = Math.max(state.screenShake, 6);
  state.gridPulse = 1.0;
  sfx.playDash();

  let dirX = joystick.dx, dirY = joystick.dy;
  if (Math.hypot(dirX, dirY) < 0.1) {
    let kx = 0, ky = 0;
    if (keys['KeyW'] || keys['ArrowUp']) ky -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) ky += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) kx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) kx += 1;
    if (kx !== 0 || ky !== 0) { const len = Math.hypot(kx, ky); dirX = kx / len; dirY = ky / len; }
    else { dirX = Math.cos(player.aimAngle); dirY = Math.sin(player.aimAngle); }
  } else { const len = Math.hypot(dirX, dirY); dirX /= len; dirY /= len; }

  player.dashDirX = dirX; player.dashDirY = dirY;
  addTetherNode(player.x, player.y);
  spawnParticles(player.x, player.y, '#00f5d4', 14, 220);
}

function addTetherNode(x, y) {
  tetherNodes.push({ x, y, life: 1.55, maxLife: 1.55, id: ++tetherNodeSeq });
  const n = tetherNodes.length;
  if (n >= 5) {
    const p1 = tetherNodes[n - 2], p2 = tetherNodes[n - 1];
    for (let i = 0; i <= n - 5; i++) {
      const q1 = tetherNodes[i], q2 = tetherNodes[i + 1];
      if (Math.hypot(q2.x - q1.x, q2.y - q1.y) > 140) continue;
      if (segmentsIntersect(p1.x, p1.y, p2.x, p2.y, q1.x, q1.y, q2.x, q2.y)) {
        triggerArcOverload(tetherNodes.slice(i + 1).map(pt => ({ x: pt.x, y: pt.y })));
        tetherNodes.length = 0;
        break;
      }
    }
  }
}

function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) => (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  return ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) && ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy);
}

function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
    if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / ((yj - yi) || 0.0001) + xi)) inside = !inside;
  }
  return inside;
}

function triggerArcOverload(polygon) {
  if (polygon.length < 3) return;
  state.overloads++;
  state.screenShake = 14;
  state.gridPulse = 1.6;
  sfx.playOverload();
  overloadPolys.push({ points: polygon, life: 0.65, maxLife: 0.65 });

  let cx = 0, cy = 0;
  polygon.forEach(p => { cx += p.x; cy += p.y; });
  cx /= polygon.length; cy /= polygon.length;

  let hitCount = 0;
  for (let i = 0; i < MAX_ENEMIES; i++) {
    const e = enemies[i];
    if (!e.active) continue;
    if (pointInPolygon(e.x, e.y, polygon) || Math.hypot(e.x - cx, e.y - cy) < 95) {
      hitCount++;
      const trueDmg = Math.max(25, Math.round(e.maxHp * 0.28 + 20 * state.wave));
      e.stunTimer = 1.35;
      damageEnemy(e, trueDmg, '#fee440', true);
      spawnParticles(e.x, e.y, '#fee440', 10, 220);
    }
  }
  showCombatBanner('ARC OVERLOAD!', hitCount > 0 ? `KÍCH NỔ ${hitCount} MỤC TIÊU (28% MAX HP)` : 'VÒNG MẠCH QUÁ TẢI!');
}

function showCombatBanner(title, sub) {
  const banner = document.getElementById('combatBanner');
  document.getElementById('combatBannerTitle').textContent = title;
  document.getElementById('combatBannerSub').textContent = sub;
  banner.style.opacity = '1';
  state.bannerTimer = 1.35;
}

function getAdjacentIndices(idx) {
  const row = Math.floor(idx / 3), col = idx % 3, adj = [];
  if (row > 0) adj.push(idx - 3);
  if (row < 2) adj.push(idx + 3);
  if (col > 0) adj.push(idx - 1);
  if (col < 2) adj.push(idx + 1);
  return adj;
}

function rebuildWeaponsFromMatrix() {
  state.computedWeapons = [];
  for (let i = 0; i < 9; i++) {
    const slot = state.grid[i];
    if (!slot) continue;
    const meta = CHIP_CATALOG[slot.chipId];
    if (!meta || meta.category !== 'weapon') continue;

    const tierMult = slot.tier === 1 ? 1 : slot.tier === 2 ? 1.65 : 2.6;
    let rateMult = 1, dmgMult = 1, extraCount = 0, vampChance = 0;

    getAdjacentIndices(i).forEach(adjIdx => {
      const modSlot = state.grid[adjIdx];
      if (!modSlot) return;
      const modMeta = CHIP_CATALOG[modSlot.chipId];
      if (!modMeta || modMeta.category !== 'mod') return;
      const modTierScale = 1 + (modSlot.tier - 1) * 0.45;
      if (modMeta.rateBonus) rateMult += modMeta.rateBonus * modTierScale;
      if (modMeta.dmgBonus) dmgMult += modMeta.dmgBonus * modTierScale;
      if (modMeta.multiBonus) extraCount += modMeta.multiBonus + (modSlot.tier - 1);
      if (modMeta.vampChance) vampChance += modMeta.vampChance * modTierScale;
    });

    state.computedWeapons.push({
      slotIndex: i, chipId: slot.chipId, tier: slot.tier, color: meta.color,
      damage: Math.round(meta.baseDmg * tierMult * dmgMult),
      cooldown: meta.baseCd / rateMult, timer: Math.random() * 0.25,
      count: 1 + extraCount, vampChance, dmgMult, orbitAngle: (i / 9) * Math.PI * 2
    });
  }
}

function findNearestEnemy(x, y, maxRange = 900) {
  let best = null, bestDist = maxRange;
  for (let i = 0; i < MAX_ENEMIES; i++) {
    const e = enemies[i];
    if (!e.active) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bestDist) { bestDist = d; best = e; }
  }
  return best;
}

function damageEnemy(e, amount, color = '#ffffff', isCrit = false, vampChance = 0) {
  if (!e.active) return;
  e.hp -= amount;
  e.hitFlash = 0.09;
  spawnFloatText(e.x, e.y, isCrit ? `${amount}!` : `${amount}`, color, isCrit ? 16 : 12);

  if (e.hp <= 0) {
    e.active = false;
    state.kills++;
    spawnParticles(e.x, e.y, e.color, e.type === 'boss' ? 36 : 10, e.type === 'boss' ? 300 : 160);
    if (vampChance > 0 && Math.random() < vampChance && player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + 1);
      spawnFloatText(player.x, player.y - 16, '+1 HP', '#00ff87', 13);
    }
    if (e.type === 'splitter') {
      const hpMult = 1 + (state.wave - 1) * 0.16;
      spawnEnemy('mini_swarmer', e.x - 12, e.y, hpMult);
      spawnEnemy('mini_swarmer', e.x + 12, e.y, hpMult);
    }
    const shardDrops = e.type === 'boss' ? 16 : e.type === 'bruiser' ? 3 : 1;
    for (let k = 0; k < shardDrops; k++) spawnShard(e.x, e.y, e.type === 'boss' ? 3 : 1);
  }
}
let enemySpawnAccum = 0;

function updatePlaying(dt) {
  state.waveTimer -= dt;
  if (state.waveTimer <= 0) { completeWave(); return; }

  let moveX = joystick.dx, moveY = joystick.dy;
  if (Math.hypot(moveX, moveY) < 0.05) {
    let kx = 0, ky = 0;
    if (keys['KeyW'] || keys['ArrowUp']) ky -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) ky += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) kx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) kx += 1;
    if (kx !== 0 || ky !== 0) { const l = Math.hypot(kx, ky); moveX = kx / l; moveY = ky / l; }
  }

  if (player.dashActiveTimer > 0) {
    player.dashActiveTimer -= dt;
    player.x += player.dashDirX * 790 * dt;
    player.y += player.dashDirY * 790 * dt;
    if ((tetherSampleTimer -= dt) <= 0) { tetherSampleTimer = 0.032; addTetherNode(player.x, player.y); }
  } else {
    player.x += moveX * player.speed * dt;
    player.y += moveY * player.speed * dt;
  }

  const distFromCenter = Math.hypot(player.x, player.y);
  const maxPlayerDist = ARENA_RADIUS - player.radius;
  if (distFromCenter > maxPlayerDist) {
    player.x = (player.x / distFromCenter) * maxPlayerDist;
    player.y = (player.y / distFromCenter) * maxPlayerDist;
  }

  if (player.dashCharges < player.maxDashCharges) {
    if ((player.dashRechargeTimer += dt) >= player.dashCooldown) {
      player.dashRechargeTimer = 0; player.dashCharges++;
    }
  }
  if (player.invuln > 0) player.invuln -= dt;

  const nearest = findNearestEnemy(player.x, player.y, 700);
  if (nearest) player.aimAngle = Math.atan2(nearest.y - player.y, nearest.x - player.x);
  else if (Math.hypot(moveX, moveY) > 0.1) player.aimAngle = Math.atan2(moveY, moveX);

  for (let i = tetherNodes.length - 1; i >= 0; i--) {
    if ((tetherNodes[i].life -= dt) <= 0) tetherNodes.splice(i, 1);
  }

  if (tetherNodes.length >= 2) {
    for (let i = 0; i < MAX_ENEMIES; i++) {
      const e = enemies[i];
      if (!e.active || e.shockCooldown > 0) continue;
      for (let j = 0; j < tetherNodes.length - 1; j++) {
        const a = tetherNodes[j], b = tetherNodes[j + 1];
        if (Math.hypot(b.x - a.x, b.y - a.y) > 140) continue;
        if (distPointToSegment(e.x, e.y, a.x, a.y, b.x, b.y) < e.radius + 8) {
          e.shockCooldown = 0.28;
          damageEnemy(e, Math.max(6, Math.round(8 + state.wave * 2.5)), '#00f5d4', false);
          sfx.playZap();
          break;
        }
      }
    }
  }

  for (let wIdx = 0; wIdx < state.computedWeapons.length; wIdx++) {
    const w = state.computedWeapons[wIdx];
    w.timer -= dt;

    if (w.chipId === 'saw') {
      w.orbitAngle += (3.6 + w.tier * 0.5) * dt;
      const sawRadius = 66 + (w.dmgMult - 1) * 20;
      const bladeSize = 12 + w.tier * 2 + (w.dmgMult - 1) * 6;
      for (let c = 0; c < w.count; c++) {
        const ang = w.orbitAngle + (c / w.count) * Math.PI * 2;
        const sx = player.x + Math.cos(ang) * sawRadius, sy = player.y + Math.sin(ang) * sawRadius;
        if (w.timer <= 0) {
          for (let i = 0; i < MAX_ENEMIES; i++) {
            const e = enemies[i];
            if (e.active && Math.hypot(e.x - sx, e.y - sy) < e.radius + bladeSize) {
              damageEnemy(e, w.damage, w.color, false, w.vampChance);
              spawnParticles(e.x, e.y, w.color, 3, 90);
            }
          }
        }
      }
      if (w.timer <= 0) w.timer = w.cooldown;
      continue;
    }

    if (w.timer > 0) continue;
    const target = findNearestEnemy(player.x, player.y, w.chipId === 'rail' ? 520 : 380);
    if (!target) continue;

    w.timer = w.cooldown;
    const baseAng = Math.atan2(target.y - player.y, target.x - player.x);

    if (w.chipId === 'pulse') {
      sfx.playShoot(w.tier * 40);
      for (let c = 0; c < w.count; c++) {
        const ang = baseAng + (c - (w.count - 1) / 2) * 0.14;
        spawnBullet(true, player.x + Math.cos(ang) * 20, player.y + Math.sin(ang) * 20, Math.cos(ang) * 650, Math.sin(ang) * 650, 4.5 + (w.dmgMult - 1) * 2.5, w.damage, w.color, 1.1, w.tier >= 3 ? 1 : 0, w.vampChance);
      }
    } else if (w.chipId === 'tesla') {
      sfx.playZap();
      const maxJumps = 2 + w.count, chainPts = [{ x: player.x, y: player.y }], hitSet = new Set();
      let currTarget = target, currX = player.x, currY = player.y;
      for (let jump = 0; jump < maxJumps && currTarget; jump++) {
        hitSet.add(currTarget);
        chainPts.push({ x: currTarget.x, y: currTarget.y });
        damageEnemy(currTarget, w.damage, '#fee440', false, w.vampChance);
        currX = currTarget.x; currY = currTarget.y;
        let nextE = null, bestD = 155;
        for (let i = 0; i < MAX_ENEMIES; i++) {
          const cand = enemies[i];
          if (!cand.active || hitSet.has(cand)) continue;
          const d = Math.hypot(cand.x - currX, cand.y - currY);
          if (d < bestD) { bestD = d; nextE = cand; }
        }
        currTarget = nextE;
      }
      lightningArcs.push({ points: chainPts, life: 0.16, maxLife: 0.16 });
    } else if (w.chipId === 'rail') {
      sfx.playRail();
      for (let c = 0; c < w.count; c++) {
        const ang = baseAng + (c - (w.count - 1) / 2) * 0.08;
        const x2 = player.x + Math.cos(ang) * 520, y2 = player.y + Math.sin(ang) * 520;
        railBeams.push({ x1: player.x, y1: player.y, x2, y2, life: 0.2, maxLife: 0.2, color: w.color });
        for (let i = 0; i < MAX_ENEMIES; i++) {
          const e = enemies[i];
          if (e.active && distPointToSegment(e.x, e.y, player.x, player.y, x2, y2) <= e.radius + 9) {
            damageEnemy(e, w.damage, '#c084fc', true, w.vampChance);
          }
        }
      }
    }
  }

  const spawnInterval = Math.max(0.24, 1.05 - state.wave * 0.075);
  if ((enemySpawnAccum += dt) >= spawnInterval) {
    enemySpawnAccum = 0;
    const hpMult = 1 + (state.wave - 1) * 0.22;
    const spawnAngle = Math.random() * Math.PI * 2, spawnDist = Math.min(ARENA_RADIUS - 35, 440 + Math.random() * 140);
    const sx = Math.max(-ARENA_RADIUS + 40, Math.min(ARENA_RADIUS - 40, player.x + Math.cos(spawnAngle) * spawnDist));
    const sy = Math.max(-ARENA_RADIUS + 40, Math.min(ARENA_RADIUS - 40, player.y + Math.sin(spawnAngle) * spawnDist));
    const roll = Math.random();
    let type = 'swarmer';
    if (state.wave >= 2 && roll > 0.72) type = 'turret';
    if (state.wave >= 2 && roll > 0.84) type = 'splitter';
    if (state.wave >= 3 && roll > 0.91) type = 'bruiser';
    spawnEnemy(type, sx, sy, hpMult);
  }

  for (let i = 0; i < MAX_ENEMIES; i++) {
    const e = enemies[i];
    if (!e.active) continue;
    if (e.hitFlash > 0) e.hitFlash -= dt;
    if (e.shockCooldown > 0) e.shockCooldown -= dt;
    if (e.stunTimer > 0) { e.stunTimer -= dt; continue; }

    const dx = player.x - e.x, dy = player.y - e.y, dist = Math.hypot(dx, dy) || 1;
    e.angle = Math.atan2(dy, dx);

    if (e.type === 'turret') {
      if (dist > 250) { e.x += (dx / dist) * e.speed * dt; e.y += (dy / dist) * e.speed * dt; }
      else if (dist < 170) { e.x -= (dx / dist) * e.speed * 0.8 * dt; e.y -= (dy / dist) * e.speed * 0.8 * dt; }
      if ((e.shootTimer -= dt) <= 0) {
        e.shootTimer = 2.1;
        spawnBullet(false, e.x, e.y, (dx / dist) * 260, (dy / dist) * 260, 6, e.damage, '#ff007f', 2.8);
      }
    } else if (e.type === 'boss') {
      e.x += (dx / dist) * e.speed * dt; e.y += (dy / dist) * e.speed * dt;
      if ((e.shootTimer -= dt) <= 0) {
        e.shootTimer = 2.2;
        for (let k = 0; k < 12; k++) {
          const a = e.angle + (k / 12) * Math.PI * 2;
          spawnBullet(false, e.x, e.y, Math.cos(a) * 240, Math.sin(a) * 240, 7, e.damage, '#ff007f', 3.2);
        }
      }
    } else {
      e.x += (dx / dist) * e.speed * dt; e.y += (dy / dist) * e.speed * dt;
    }
    if (dist < e.radius + player.radius - 2 && player.invuln <= 0) damagePlayer(e.damage);
  }

  for (let i = 0; i < MAX_BULLETS; i++) {
    const b = bullets[i];
    if (!b.active) continue;
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0 || Math.hypot(b.x, b.y) > ARENA_RADIUS) { b.active = false; continue; }
    if (b.fromPlayer) {
      for (let j = 0; j < MAX_ENEMIES; j++) {
        const e = enemies[j];
        if (e.active && Math.hypot(e.x - b.x, e.y - b.y) < e.radius + b.radius) {
          damageEnemy(e, b.damage, b.color, false, b.vampChance);
          spawnParticles(b.x, b.y, b.color, 4, 110);
          if (b.pierce > 0) b.pierce--; else b.active = false;
          break;
        }
      }
    } else if (player.invuln <= 0 && Math.hypot(player.x - b.x, player.y - b.y) < player.radius + b.radius - 2) {
      b.active = false; damagePlayer(b.damage);
    }
  }

  for (let i = 0; i < MAX_SHARDS; i++) {
    const s = shards[i];
    if (!s.active) continue;
    if ((s.life -= dt) <= 0) { s.active = false; continue; }
    s.vx *= 0.9; s.vy *= 0.9; s.x += s.vx * dt; s.y += s.vy * dt;
    const dx = player.x - s.x, dy = player.y - s.y, dist = Math.hypot(dx, dy);
    if (dist < player.magnetRadius) {
      const pull = 460 * (1 - dist / player.magnetRadius) + 180;
      s.x += (dx / (dist || 1)) * pull * dt; s.y += (dy / (dist || 1)) * pull * dt;
    }
    if (dist < player.radius + 10) {
      s.active = false; state.shards += s.value; state.xp += s.value; sfx.playPickup();
      if (state.xp >= state.xpToNext) {
        state.xp -= state.xpToNext; state.level++; state.xpToNext = Math.round(state.xpToNext * 1.35);
        player.maxHp += 10; player.hp = Math.min(player.maxHp, player.hp + 15);
        showCombatBanner(`CORE LEVEL ${state.level}!`, '+10 MAX HP & HỒI PHỤC');
      }
    }
  }

  for (let i = 0; i < MAX_PARTICLES; i++) { const p = particles[i]; if (p.active) { p.x += p.vx * dt; p.y += p.vy * dt; if ((p.life -= dt) <= 0) p.active = false; } }
  for (let i = 0; i < MAX_FLOAT_TEXTS; i++) { const ft = floatTexts[i]; if (ft.active) { ft.y += ft.vy * dt; if ((ft.life -= dt) <= 0) ft.active = false; } }
  for (let i = overloadPolys.length - 1; i >= 0; i--) if ((overloadPolys[i].life -= dt) <= 0) overloadPolys.splice(i, 1);
  for (let i = railBeams.length - 1; i >= 0; i--) if ((railBeams[i].life -= dt) <= 0) railBeams.splice(i, 1);
  for (let i = lightningArcs.length - 1; i >= 0; i--) if ((lightningArcs[i].life -= dt) <= 0) lightningArcs.splice(i, 1);

  if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - dt * 32);
  if (state.gridPulse > 0) state.gridPulse = Math.max(0, state.gridPulse - dt * 2.5);
  if (state.bannerTimer > 0 && (state.bannerTimer -= dt) <= 0) document.getElementById('combatBanner').style.opacity = '0';
  updateHudDom();
}

function distPointToSegment(px, py, x1, y1, x2, y2) {
  const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2));
  return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
}

function damagePlayer(amount) {
  player.hp = Math.max(0, player.hp - amount);
  player.invuln = 0.65; state.screenShake = 11; sfx.playHitPlayer();
  spawnParticles(player.x, player.y, '#ff2a55', 14, 210);
  spawnFloatText(player.x, player.y - 14, `-${amount}`, '#ff2a55', 15);
  updateHudDom();
  if (player.hp <= 0) triggerGameOver();
}

function updateHudDom() {
  document.getElementById('hudHpText').textContent = `${player.hp}/${player.maxHp}`;
  document.getElementById('hudHpBar').style.width = `${(player.hp / player.maxHp) * 100}%`;
  document.getElementById('hudShardsText').textContent = state.shards;
  document.getElementById('hudLevelText').textContent = state.level;
  document.getElementById('hudWaveLabel').textContent = state.wave % 5 === 0 ? `BOSS WAVE ${state.wave}` : `WAVE ${state.wave}`;
  document.getElementById('hudTimerText').textContent = Math.max(0, state.waveTimer).toFixed(1);
  document.getElementById('hudKillsText').textContent = state.kills;

  document.getElementById('dashChargesText').textContent = `${player.dashCharges}/${player.maxDashCharges}`;
  const dashCircle = document.getElementById('dashCooldownCircle');
  dashCircle.style.strokeDashoffset = player.dashCharges === player.maxDashCharges ? '0' : `${282.7 * (1 - player.dashRechargeTimer / player.dashCooldown)}`;
  btnDash.classList.toggle('dash-ready-ring', player.dashCharges > 0);
  btnDash.style.opacity = player.dashCharges > 0 ? '1' : '0.6';
}

function render() {
  ctx.fillStyle = '#06070d';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.save();
  const shakeX = state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake : 0;
  const shakeY = state.screenShake > 0 ? (Math.random() - 0.5) * state.screenShake : 0;
  ctx.translate(viewW / 2 - player.x + shakeX, viewH / 2 - player.y + shakeY);

  const gridSize = 64;
  const startX = Math.floor((player.x - viewW / 2) / gridSize) * gridSize, endX = player.x + viewW / 2 + gridSize;
  const startY = Math.floor((player.y - viewH / 2) / gridSize) * gridSize, endY = player.y + viewH / 2 + gridSize;
  ctx.strokeStyle = `rgba(0, 245, 212, ${0.08 + state.gridPulse * 0.14})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = startX; x <= endX; x += gridSize) { ctx.moveTo(x, startY); ctx.lineTo(x, endY); }
  for (let y = startY; y <= endY; y += gridSize) { ctx.moveTo(startX, y); ctx.lineTo(endX, y); }
  ctx.stroke();

  ctx.save();
  ctx.strokeStyle = '#ff007f'; ctx.lineWidth = 4; ctx.shadowColor = '#ff007f'; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.arc(0, 0, ARENA_RADIUS, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  for (const poly of overloadPolys) {
    const alpha = poly.life / poly.maxLife;
    ctx.save();
    ctx.fillStyle = `rgba(254, 228, 64, ${alpha * 0.28})`; ctx.strokeStyle = `rgba(0, 245, 212, ${alpha})`;
    ctx.lineWidth = 4; ctx.shadowColor = '#fee440'; ctx.shadowBlur = 20;
    ctx.beginPath();
    poly.points.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  if (tetherNodes.length >= 2) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowColor = '#00f5d4'; ctx.shadowBlur = 14;
    for (let i = 0; i < tetherNodes.length - 1; i++) {
      const a = tetherNodes[i], b = tetherNodes[i + 1];
      if (Math.hypot(b.x - a.x, b.y - a.y) > 140) continue;
      const alpha = Math.max(0, a.life / a.maxLife);
      ctx.strokeStyle = `rgba(0, 245, 212, ${alpha * 0.9})`; ctx.lineWidth = 5 * alpha + 1.5;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.restore();
  }

  for (let i = 0; i < MAX_SHARDS; i++) {
    const s = shards[i];
    if (!s.active) continue;
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(performance.now() * 0.004 + i);
    ctx.fillStyle = s.color; ctx.shadowColor = s.color; ctx.shadowBlur = 10;
    const r = s.value >= 3 ? 6.5 : 4.5;
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.75, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.75, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < MAX_ENEMIES; i++) {
    const e = enemies[i];
    if (!e.active) continue;
    ctx.save(); ctx.translate(e.x, e.y);
    const drawColor = e.hitFlash > 0 ? '#ffffff' : e.stunTimer > 0 ? '#fee440' : e.color;
    ctx.strokeStyle = drawColor; ctx.fillStyle = 'rgba(10, 12, 22, 0.85)';
    ctx.lineWidth = e.type === 'boss' ? 4 : 2.5; ctx.shadowColor = drawColor; ctx.shadowBlur = e.type === 'boss' ? 20 : 10;

    ctx.save(); ctx.rotate(e.angle); ctx.beginPath();
    if (e.type === 'swarmer' || e.type === 'mini_swarmer') {
      ctx.moveTo(e.radius, 0); ctx.lineTo(-e.radius * 0.8, e.radius * 0.75); ctx.lineTo(-e.radius * 0.45, 0); ctx.lineTo(-e.radius * 0.8, -e.radius * 0.75); ctx.closePath();
    } else if (e.type === 'bruiser') {
      for (let s = 0; s < 6; s++) { const a = (s / 6) * Math.PI * 2; s === 0 ? ctx.moveTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius) : ctx.lineTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius); }
      ctx.closePath();
    } else if (e.type === 'turret') {
      ctx.moveTo(e.radius, 0); ctx.lineTo(0, e.radius * 0.85); ctx.lineTo(-e.radius, 0); ctx.lineTo(0, -e.radius * 0.85); ctx.closePath();
    } else if (e.type === 'splitter') {
      const r = e.radius * 0.82; ctx.rect(-r, -r, r * 2, r * 2);
    } else if (e.type === 'boss') {
      for (let s = 0; s < 8; s++) { const a = (s / 8) * Math.PI * 2; s === 0 ? ctx.moveTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius) : ctx.lineTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius); }
      ctx.closePath();
    }
    ctx.fill(); ctx.stroke(); ctx.restore();

    if ((e.type === 'boss' || e.type === 'bruiser') && e.hp < e.maxHp) {
      const bw = e.radius * 1.8;
      ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(-bw / 2, -e.radius - 12, bw, 4);
      ctx.fillStyle = e.color; ctx.fillRect(-bw / 2, -e.radius - 12, bw * (e.hp / e.maxHp), 4);
    }
    ctx.restore();
  }

  for (const w of state.computedWeapons) {
    if (w.chipId !== 'saw') continue;
    const sawRadius = 66 + (w.dmgMult - 1) * 20, bladeSize = 12 + w.tier * 2 + (w.dmgMult - 1) * 6;
    for (let c = 0; c < w.count; c++) {
      const ang = w.orbitAngle + (c / w.count) * Math.PI * 2;
      ctx.save(); ctx.translate(player.x + Math.cos(ang) * sawRadius, player.y + Math.sin(ang) * sawRadius); ctx.rotate(performance.now() * 0.015);
      ctx.strokeStyle = '#ff007f'; ctx.fillStyle = 'rgba(255, 0, 127, 0.25)'; ctx.lineWidth = 2; ctx.shadowColor = '#ff007f'; ctx.shadowBlur = 12;
      ctx.beginPath();
      for (let t = 0; t < 8; t++) {
        const ta = (t / 8) * Math.PI * 2, tr = t % 2 === 0 ? bladeSize : bladeSize * 0.45;
        t === 0 ? ctx.moveTo(Math.cos(ta) * tr, Math.sin(ta) * tr) : ctx.lineTo(Math.cos(ta) * tr, Math.sin(ta) * tr);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }

  for (const rb of railBeams) {
    const alpha = rb.life / rb.maxLife;
    ctx.save(); ctx.strokeStyle = `rgba(192, 132, 252, ${alpha})`; ctx.lineWidth = 6 * alpha; ctx.shadowColor = '#9b5de5'; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.moveTo(rb.x1, rb.y1); ctx.lineTo(rb.x2, rb.y2); ctx.stroke(); ctx.restore();
  }

  for (const arc of lightningArcs) {
    ctx.save(); ctx.strokeStyle = `rgba(254, 228, 64, ${arc.life / arc.maxLife})`; ctx.lineWidth = 3; ctx.shadowColor = '#fee440'; ctx.shadowBlur = 14;
    ctx.beginPath();
    arc.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else { ctx.lineTo((arc.points[idx - 1].x + pt.x) / 2 + (Math.random() - 0.5) * 18, (arc.points[idx - 1].y + pt.y) / 2 + (Math.random() - 0.5) * 18); ctx.lineTo(pt.x, pt.y); }
    });
    ctx.stroke(); ctx.restore();
  }

  for (let i = 0; i < MAX_BULLETS; i++) {
    const b = bullets[i];
    if (!b.active) continue;
    ctx.save(); ctx.fillStyle = b.color; ctx.shadowColor = b.color; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }

  if (state.mode === 'PLAYING' || state.mode === 'START') {
    ctx.save(); ctx.translate(player.x, player.y);
    if (player.invuln > 0 && Math.floor(performance.now() / 50) % 2 === 0) ctx.globalAlpha = 0.55;
    ctx.save(); ctx.rotate(player.aimAngle); ctx.strokeStyle = 'rgba(0, 245, 212, 0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, player.radius + 7, -0.55, 0.55); ctx.stroke(); ctx.restore();

    ctx.rotate(performance.now() * 0.0015);
    ctx.fillStyle = '#07131c'; ctx.strokeStyle = '#00f5d4'; ctx.lineWidth = 3; ctx.shadowColor = '#00f5d4'; ctx.shadowBlur = 18;
    ctx.beginPath();
    for (let s = 0; s < 6; s++) { const a = (s / 6) * Math.PI * 2; s === 0 ? ctx.moveTo(Math.cos(a) * player.radius, Math.sin(a) * player.radius) : ctx.lineTo(Math.cos(a) * player.radius, Math.sin(a) * player.radius); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#00f5d4'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < MAX_PARTICLES; i++) { const p = particles[i]; if (p.active) { ctx.save(); ctx.globalAlpha = Math.max(0, p.life / p.maxLife); ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); ctx.restore(); } }
  ctx.font = '700 13px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
  for (let i = 0; i < MAX_FLOAT_TEXTS; i++) { const ft = floatTexts[i]; if (ft.active) { ctx.save(); ctx.globalAlpha = Math.min(1, ft.life * 1.6); ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y); ctx.restore(); } }
  ctx.restore();

  if (joystick.active && state.mode === 'PLAYING') {
    ctx.save(); ctx.strokeStyle = 'rgba(0, 245, 212, 0.35)'; ctx.fillStyle = 'rgba(0, 245, 212, 0.08)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(joystick.originX, joystick.originY, joystick.maxRadius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(0, 245, 212, 0.75)'; ctx.shadowColor = '#00f5d4'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(joystick.originX + joystick.dx * joystick.maxRadius, joystick.originY + joystick.dy * joystick.maxRadius, 18, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function startNewGame() {
  sfx.init(); sfx.playUiClick(true);
  Object.assign(state, { mode: 'PLAYING', wave: 1, waveDuration: 25, waveTimer: 25, kills: 0, overloads: 0, shards: 10, xp: 0, level: 1, xpToNext: 18, rerollCost: 5, repairCost: 8, shopLocked: false, selectedSlot: null });
  state.grid = Array(9).fill(null);
  state.grid[4] = { chipId: 'pulse', tier: 1 };
  rebuildWeaponsFromMatrix();
  Object.assign(player, { x: 0, y: 0, maxHp: 100, hp: 100, invuln: 1.0, dashCharges: 2, dashRechargeTimer: 0, dashActiveTimer: 0 });
  clearPools();
  document.getElementById('startScreen').classList.add('hidden');
  document.getElementById('gameOverScreen').classList.add('hidden'); document.getElementById('gameOverScreen').classList.remove('flex');
  document.getElementById('shopScreen').classList.add('hidden'); document.getElementById('shopScreen').classList.remove('flex');
  document.getElementById('hudLayer').classList.remove('hidden'); document.getElementById('hudLayer').classList.add('flex');
  updateHudDom();
}

function clearPools() {
  enemies.forEach(e => e.active = false); bullets.forEach(b => b.active = false); shards.forEach(s => s.active = false);
  particles.forEach(p => p.active = false); floatTexts.forEach(f => f.active = false);
  tetherNodes.length = 0; overloadPolys.length = 0; railBeams.length = 0; lightningArcs.length = 0;
}

function completeWave() {
  state.mode = 'SHOP'; sfx.playWaveClear(); clearPools();
  Object.assign(joystick, { active: false, dx: 0, dy: 0 });
  state.shards += 6 + state.wave * 2;
  state.rerollCost = 5 + Math.floor(state.wave * 0.5);
  state.repairCost = 7 + state.wave;
  state.selectedSlot = null;
  if (!state.shopLocked) rollShopOffers();
  document.getElementById('hudLayer').classList.add('hidden'); document.getElementById('hudLayer').classList.remove('flex');
  document.getElementById('shopScreen').classList.remove('hidden'); document.getElementById('shopScreen').classList.add('flex');
  renderShopUi();
}

function startNextWave() {
  sfx.playUiClick(true); state.wave++;
  state.waveDuration = Math.min(42, 24 + state.wave * 2); state.waveTimer = state.waveDuration; state.mode = 'PLAYING';
  Object.assign(player, { x: 0, y: 0, invuln: 1.2, dashCharges: player.maxDashCharges, dashRechargeTimer: 0 });
  rebuildWeaponsFromMatrix();
  if (state.wave % 5 === 0) {
    spawnEnemy('boss', 0, -340, 1 + (state.wave - 1) * 0.25);
    showCombatBanner('WARNING: OVERLORD NODE', 'BOSS XUẤT HIỆN — CẮT MẠCH ĐỂ SỐC % MÁU!');
  } else showCombatBanner(`WAVE ${state.wave}`, 'THANH TRỪNG MẠNG LƯỚI');
  document.getElementById('shopScreen').classList.add('hidden'); document.getElementById('shopScreen').classList.remove('flex');
  document.getElementById('hudLayer').classList.remove('hidden'); document.getElementById('hudLayer').classList.add('flex');
  updateHudDom();
}

function triggerGameOver() {
  state.mode = 'GAMEOVER'; joystick.active = false;
  document.getElementById('hudLayer').classList.add('hidden'); document.getElementById('hudLayer').classList.remove('flex');
  document.getElementById('gameOverScreen').classList.remove('hidden'); document.getElementById('gameOverScreen').classList.add('flex');
  document.getElementById('overWaveText').textContent = state.wave;
  document.getElementById('overKillsText').textContent = state.kills;
  document.getElementById('overOverloadsText').textContent = state.overloads;
}

function rollShopOffers() {
  for (let i = 0; i < 3; i++) {
    state.shopOffers[i] = { chipId: ALL_CHIP_KEYS[Math.floor(Math.random() * ALL_CHIP_KEYS.length)], tier: state.wave >= 4 && Math.random() < 0.22 ? 2 : 1, sold: false };
  }
}

function renderShopUi() {
  document.getElementById('shopWaveCleared').textContent = state.wave;
  document.getElementById('shopShardsText').textContent = state.shards;
  document.getElementById('shopHpStat').textContent = `${player.hp}/${player.maxHp}`;
  document.getElementById('repairCostText').textContent = state.repairCost;
  document.getElementById('rerollCostText').textContent = state.rerollCost;
  document.getElementById('nextWaveNum').textContent = state.wave + 1;

  const lockBtn = document.getElementById('btnLockShop');
  lockBtn.textContent = state.shopLocked ? '🔒 ĐÃ KHÓA' : '🔓 KHÓA';
  lockBtn.className = state.shopLocked
    ? 'px-2.5 py-1 rounded-lg bg-yellow-500/25 border border-yellow-400 text-yellow-300 font-mono-tech text-xs font-bold active:scale-95 transition'
    : 'px-2.5 py-1 rounded-lg bg-slate-800/90 border border-slate-700 text-slate-300 font-mono-tech text-xs font-bold active:scale-95 transition';

  const gridEl = document.getElementById('coreGridContainer');
  gridEl.innerHTML = '';
  for (let i = 0; i < 9; i++) {
    const item = state.grid[i], isSelected = state.selectedSlot === i;
    const slotBtn = document.createElement('button');
    slotBtn.className = `rounded-xl flex flex-col items-center justify-center relative transition-all active:scale-95 border-2 ${
      isSelected ? 'border-yellow-300 bg-yellow-500/15 shadow-[0_0_15px_rgba(254,228,64,0.45)]'
      : item ? 'bg-[#101629] border-slate-700 hover:border-cyan-400/70' : 'bg-[#070a14] border-dashed border-slate-800 hover:border-slate-600'
    }`;
    if (item) {
      const meta = CHIP_CATALOG[item.chipId];
      slotBtn.style.borderColor = isSelected ? '#fee440' : meta.color;
      slotBtn.innerHTML = `
        <span class="text-xl sm:text-2xl leading-none" style="color:${meta.color}; text-shadow: 0 0 10px ${meta.color};">${meta.icon}</span>
        <span class="text-[9px] font-mono-tech text-slate-200 font-bold mt-1 truncate max-w-[90%]">${meta.name.split(' ')[0]}</span>
        <span class="absolute top-1 right-1 px-1 rounded text-[9px] font-mono-tech font-extrabold bg-black/70" style="color:${meta.color}">T${item.tier}</span>`;
    } else slotBtn.innerHTML = `<span class="text-slate-700 font-mono-tech text-xs">+</span>`;
    slotBtn.addEventListener('click', () => handleGridSlotClick(i));
    gridEl.appendChild(slotBtn);
  }
  renderSynergyLines(); renderInspector(); renderShopCards();
}

function renderSynergyLines() {
  const svg = document.getElementById('synergySvg');
  svg.innerHTML = '';
  const getCenter = idx => ({ x: 50 + (idx % 3) * 100, y: 50 + Math.floor(idx / 3) * 100 });
  for (let i = 0; i < 9; i++) {
    const modItem = state.grid[i];
    if (!modItem || CHIP_CATALOG[modItem.chipId].category !== 'mod') continue;
    const modMeta = CHIP_CATALOG[modItem.chipId], p1 = getCenter(i);
    getAdjacentIndices(i).forEach(targetIdx => {
      const wepItem = state.grid[targetIdx];
      if (!wepItem || CHIP_CATALOG[wepItem.chipId].category !== 'weapon') return;
      const p2 = getCenter(targetIdx);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', p1.x); line.setAttribute('y1', p1.y); line.setAttribute('x2', p2.x); line.setAttribute('y2', p2.y);
      line.setAttribute('stroke', modMeta.color); line.setAttribute('stroke-width', '4'); line.setAttribute('stroke-dasharray', '6 4'); line.setAttribute('opacity', '0.85');
      svg.appendChild(line);
    });
  }
}

function handleGridSlotClick(idx) {
  sfx.playUiClick(false);
  if (state.selectedSlot === null) { if (state.grid[idx]) state.selectedSlot = idx; }
  else if (state.selectedSlot === idx) state.selectedSlot = null;
  else {
    const source = state.grid[state.selectedSlot], target = state.grid[idx];
    if (source && target && source.chipId === target.chipId && source.tier === target.tier && source.tier < 3) {
      state.grid[idx] = { chipId: target.chipId, tier: target.tier + 1 };
      state.grid[state.selectedSlot] = null; state.selectedSlot = idx; sfx.playWaveClear();
    } else {
      state.grid[idx] = source; state.grid[state.selectedSlot] = target; state.selectedSlot = idx;
    }
  }
  rebuildWeaponsFromMatrix(); renderShopUi();
}

function renderInspector() {
  const emptyEl = document.getElementById('inspectorEmpty'), detailEl = document.getElementById('inspectorDetail');
  if (state.selectedSlot === null || !state.grid[state.selectedSlot]) {
    emptyEl.classList.remove('hidden'); detailEl.classList.add('hidden'); detailEl.classList.remove('flex'); return;
  }
  emptyEl.classList.add('hidden'); detailEl.classList.remove('hidden'); detailEl.classList.add('flex');
  const item = state.grid[state.selectedSlot], meta = CHIP_CATALOG[item.chipId];
  document.getElementById('inspTierBadge').textContent = `TIER ${item.tier}${item.tier === 3 ? ' (MAX)' : ''}`;
  document.getElementById('inspCategory').textContent = meta.category === 'weapon' ? 'CHIP VŨ KHÍ' : 'CHIP KHUẾCH ĐẠI';
  document.getElementById('inspName').textContent = meta.name;
  document.getElementById('inspName').style.color = meta.color;
  document.getElementById('inspDesc').textContent = meta.desc;
  document.getElementById('inspSellValue').textContent = Math.max(4, Math.round(meta.cost * 0.55 * item.tier));

  const buffsEl = document.getElementById('inspBuffs');
  if (meta.category === 'weapon') {
    const comp = state.computedWeapons.find(w => w.slotIndex === state.selectedSlot);
    if (comp) buffsEl.textContent = `Sát thương: ${comp.damage} • Số tia/cưa: ${comp.count} • Hồi chiêu: ${comp.cooldown.toFixed(2)}s`;
  } else {
    const adjWeapons = getAdjacentIndices(state.selectedSlot).filter(i => state.grid[i] && CHIP_CATALOG[state.grid[i].chipId].category === 'weapon').length;
    buffsEl.textContent = `Đang khuếch đại ${adjWeapons} vũ khí liền kề.`;
  }
}

function renderShopCards() {
  const container = document.getElementById('shopCardsContainer');
  container.innerHTML = '';
  state.shopOffers.forEach((offer, idx) => {
    const card = document.createElement('button');
    if (!offer || offer.sold) {
      card.className = 'rounded-xl bg-[#070912] border border-slate-800/70 p-2.5 flex flex-col items-center justify-center min-h-[122px] opacity-45 cursor-default';
      card.innerHTML = `<span class="text-xs font-mono-tech text-slate-500">ĐÃ LẮP</span>`;
      container.appendChild(card); return;
    }
    const meta = CHIP_CATALOG[offer.chipId], price = Math.round(meta.cost * (offer.tier === 2 ? 1.75 : 1)), canAfford = state.shards >= price;
    card.className = `rounded-xl bg-[#0e1324] p-2.5 flex flex-col justify-between text-left border transition active:scale-95 min-h-[128px] ${canAfford ? 'hover:brightness-110' : 'opacity-60'}`;
    card.style.borderColor = meta.color;
    card.innerHTML = `
      <div>
        <div class="flex items-center justify-between">
          <span class="text-lg" style="color:${meta.color}">${meta.icon}</span>
          <span class="text-[10px] font-mono-tech font-bold px-1.5 py-0.5 rounded bg-black/60" style="color:${meta.color}">T${offer.tier}</span>
        </div>
        <div class="text-xs font-bold text-white mt-1 leading-tight">${meta.name}</div>
        <div class="text-[10px] text-slate-400 mt-1 line-clamp-2 leading-snug">${meta.desc}</div>
      </div>
      <div class="mt-2 pt-1.5 border-t border-slate-800 flex items-center justify-between font-mono-tech text-xs font-extrabold ${canAfford ? 'text-emerald-400' : 'text-rose-400'}">
        <span>MUA</span><span>${price} ◈</span>
      </div>`;
    card.addEventListener('click', () => buyShopOffer(idx, price));
    container.appendChild(card);
  });
}

function buyShopOffer(offerIdx, price) {
  const offer = state.shopOffers[offerIdx];
  if (!offer || offer.sold || state.shards < price) { sfx.playHitPlayer(); return; }
  const targetIdx = state.grid.findIndex(s => s && s.chipId === offer.chipId && s.tier === offer.tier && s.tier < 3);
  if (targetIdx !== -1) {
    state.shards -= price; state.grid[targetIdx] = { chipId: offer.chipId, tier: offer.tier + 1 };
    offer.sold = true; state.selectedSlot = targetIdx; sfx.playWaveClear();
  } else {
    const emptyIdx = state.grid.findIndex(s => s === null);
    if (emptyIdx === -1) {
      document.getElementById('inspectorEmpty').innerHTML = `<div class="text-rose-400 font-mono-tech text-xs font-bold">LÕI 3x3 ĐÃ ĐẦY!</div><p class="text-xs text-slate-300 mt-1">Hãy hợp thể 2 chip giống nhau hoặc bán bớt chip cũ trước khi mua.</p>`;
      sfx.playHitPlayer(); return;
    }
    state.shards -= price; state.grid[emptyIdx] = { chipId: offer.chipId, tier: offer.tier };
    offer.sold = true; state.selectedSlot = emptyIdx; sfx.playUiClick(true);
  }
  rebuildWeaponsFromMatrix(); renderShopUi();
}

document.getElementById('btnMute').addEventListener('click', () => {
  sfx.init(); const isMuted = sfx.toggleMute();
  document.getElementById('iconSoundOn').classList.toggle('hidden', isMuted);
  document.getElementById('iconSoundOff').classList.toggle('hidden', !isMuted);
});
document.getElementById('btnStartGame').addEventListener('click', startNewGame);
document.getElementById('btnRestartGame').addEventListener('click', startNewGame);
document.getElementById('btnNextWave').addEventListener('click', startNextWave);
document.getElementById('btnRerollShop').addEventListener('click', () => {
  if (state.shards < state.rerollCost) return;
  sfx.playUiClick(false); state.shards -= state.rerollCost; state.rerollCost += 2; rollShopOffers(); renderShopUi();
});
document.getElementById('btnLockShop').addEventListener('click', () => { sfx.playUiClick(false); state.shopLocked = !state.shopLocked; renderShopUi(); });
document.getElementById('btnRepairCore').addEventListener('click', () => {
  if (state.shards < state.repairCost || player.hp >= player.maxHp) return;
  sfx.playPickup(); state.shards -= state.repairCost; player.hp = Math.min(player.maxHp, player.hp + 25); state.repairCost += 3; renderShopUi();
});
document.getElementById('btnSellChip').addEventListener('click', () => {
  if (state.selectedSlot === null || !state.grid[state.selectedSlot]) return;
  const item = state.grid[state.selectedSlot], meta = CHIP_CATALOG[item.chipId];
  state.shards += Math.max(4, Math.round(meta.cost * 0.55 * item.tier));
  state.grid[state.selectedSlot] = null; state.selectedSlot = null; sfx.playUiClick(false); rebuildWeaponsFromMatrix(); renderShopUi();
});
document.getElementById('btnDeselectSlot').addEventListener('click', () => { state.selectedSlot = null; renderShopUi(); });

let lastTimestamp = 0;
function gameLoop(timestamp) {
  if (!lastTimestamp) lastTimestamp = timestamp;
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  if (state.mode === 'PLAYING') updatePlaying(dt);
  else if (state.mode === 'START') state.gridPulse = 0.35 + Math.sin(timestamp * 0.003) * 0.25;
  render();
  requestAnimationFrame(gameLoop);
}
requestAnimationFrame(gameLoop);
