let nextEnemyUid = 1, nextShardId = 1, nextChestId = 1;
const peerSmooth = {};

const state = {
  mode: 'start', wave: 1, waveTime: CONFIG.BASE_WAVE_TIME, waveElapsed: 0,
  kills: 0, data: 0, rerollCost: 6, shake: 0, myReady: false,
  level: 1, exp: 0, expNext: calcExpNext(1), pendingLevelUps: 0,
  weapons: Array(6).fill(null), ownedMods: {}, buffStats: {}, shopOffers: [],
  stats: createBaseStats(), player: {},
  enemies: [], bullets: [], enemyBullets: [],
  shards: [], collectedSids: new Set(),
  chests: [], collectedCids: new Set(), pendingChests: [],
  beams: [], rings: [], arcs: [], slashes: [], particles: [], floatTexts: []
};

function jitterCd(cd) { return cd * (0.84 + Math.random() * 0.32); }
function jitterAngle(ang, spread = 0.08) { return ang + (Math.random() - 0.5) * spread; }
function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function getNearestEnemies(x, y, maxRange, limit = 4) {
  const list = [];
  for (const e of state.enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d <= maxRange) list.push({ e, d });
  }
  list.sort((a, b) => a.d - b.d);
  return list.slice(0, limit).map(item => item.e);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
function spawnParticles(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    if (state.particles.length > 140) state.particles.shift();
    const a = Math.random() * Math.PI * 2, s = (0.3 + Math.random() * 0.7) * speed;
    state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color, life: 0.25 + Math.random() * 0.2, size: 3 });
  }
}

function addFloatText(x, y, text, color) {
  if (state.floatTexts.length > 35) state.floatTexts.shift();
  state.floatTexts.push({ x, y, text, color, life: 0.55 });
}

function gainExp(amount) {
  state.exp += amount;
  let leveled = false;
  while (state.exp >= state.expNext) {
    state.exp -= state.expNext;
    state.level++;
    state.pendingLevelUps++;
    state.expNext = calcExpNext(state.level);
    leveled = true;
  }
  if (leveled && state.player.x) {
    addFloatText(state.player.x, state.player.y - 34, `LEVEL UP! LV.${state.level}`, '#00f3ff');
    spawnParticles(state.player.x, state.player.y, '#00f3ff', 18, 200);
  }
}

function resetPlayer() {
  recalcStats(state);
  const s = state.stats;
  state.player = {
    x: CONFIG.ARENA_SIZE / 2 + (Math.random() - 0.5) * 80,
    y: CONFIG.ARENA_SIZE / 2 + (Math.random() - 0.5) * 80,
    vx: 0, vy: 0, r: 16,
    hp: s.finalMaxHp, maxHp: s.finalMaxHp, invuln: 0,
    downed: false, reviveProg: 0,
    dashCharges: s.finalMaxDash, maxDash: s.finalMaxDash, dashRecharge: 0, dashActive: 0,
    dashDirX: 1, dashDirY: 0,
    orbitAngle: 0, sawAngle: 0, gyroAngle: 0
  };
}

function damagePlayer(rawDmg) {
  rawDmg = Number(rawDmg);
  if (!Number.isFinite(rawDmg) || rawDmg <= 0) rawDmg = 10 + (state.wave || 1) * 2;
  const p = state.player, s = state.stats;
  if (p.downed || p.invuln > 0) return;
  let mitigated = Math.max(1, Math.round(rawDmg / (1 + Math.max(0, s.armor) * 0.12)));
  if (!Number.isFinite(mitigated) || mitigated <= 0) mitigated = 10;
  if (!Number.isFinite(p.hp)) p.hp = p.maxHp || 100;
  p.hp -= mitigated; p.invuln = 0.55; state.shake = 10;
  addFloatText(p.x, p.y - 24, `-${mitigated}`, '#ff2a55');
  spawnParticles(p.x, p.y, '#ff2a55', 14, 180);
  if (p.hp <= 0) {
    if (!NET.isActive()) { triggerTeamGameOver(); return; }
    p.hp = 0; p.downed = true; p.reviveProg = 0; updateDashUI();
    addFloatText(p.x, p.y - 26, 'GỤC! CHỜ ĐỒNG ĐỘI CỨU', '#ff2a55');
  }
}
