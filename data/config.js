const CONFIG = {
  ARENA_SIZE: 1600, GRID_STEP: 80, CAM_ZOOM: 0.72,
  BASE_WAVE_TIME: 30, MAX_WAVE_TIME: 60,
  MAX_ENEMIES: 220, MAX_SHARDS: 160,
  SPAWN_DIST_MIN: 620, SPAWN_DIST_MAX: 880
};

const TIERS = [
  { name: 'Trắng',      color: '#cfd8dc', mult: 1.00, costMult: 1.0 },
  { name: 'Xanh lá',    color: '#39ff14', mult: 1.32, costMult: 1.5 },
  { name: 'Xanh dương', color: '#00f3ff', mult: 1.72, costMult: 2.2 },
  { name: 'Tím',        color: '#bf5af2', mult: 2.22, costMult: 3.3 },
  { name: 'Vàng',       color: '#ffae00', mult: 2.85, costMult: 4.8 },
  { name: 'Đỏ',         color: '#ff2a55', mult: 3.65, costMult: 7.0 }
];

const WEAPONS = {};
const BASE_WEAPON_IDS = [];
const FUSION_RECIPES = [];
const MODULES = [];

function findFusionRecipe(id1, id2) {
  return FUSION_RECIPES.find(r => (r.a === id1 && r.b === id2) || (r.a === id2 && r.b === id1)) || null;
}

function createBaseStats() {
  return {
    maxHp: 100, armor: 0, regen: 0, selfDrain: 0, lifesteal: 0, thornsDmg: 0,
    dmgMult: 1, meleeDmgMult: 1, rangedDmgMult: 1,
    atkSpeed: 1, speed: 245, rotSpeedMult: 1,
    critChance: 0.05, critDmg: 1.6,
    rangeMult: 1, areaMult: 1, bonusProj: 0, pierceBonus: 0,
    dashCdMult: 1, maxDashBonus: 0, pickupRange: 95,
    dataMult: 1, enemyCountMult: 1, enemySpeedMult: 0
  };
}

function recalcStats(state) {
  const s = createBaseStats();
  for (const id in state.ownedMods) {
    const cnt = state.ownedMods[id];
    if (!cnt) continue;
    const mod = MODULES.find(m => m.id === id);
    if (!mod) continue;
    for (const k in mod.stats) s[k] = (s[k] || 0) + mod.stats[k] * cnt;
  }
  s.finalMaxHp = Math.max(35, Math.round(s.maxHp));
  s.finalDmgMult = Math.max(0.25, +s.dmgMult.toFixed(2));
  s.finalMeleeMult = Math.max(0.25, +s.meleeDmgMult.toFixed(2));
  s.finalRangedMult = Math.max(0.25, +s.rangedDmgMult.toFixed(2));
  s.finalAtkSpeedMult = Math.max(0.3, Math.min(2.5, +s.atkSpeed.toFixed(2)));
  s.finalSpeed = Math.max(130, Math.min(400, Math.round(s.speed)));
  s.finalRotSpeed = Math.min((Math.PI * 2) / 3.0, 2.1 * Math.max(0.4, s.rotSpeedMult));
  s.finalCritChance = Math.max(0, Math.min(0.75, +s.critChance.toFixed(2))); s.critDmg = Math.max(1.25, Math.min(2.60, +s.critDmg.toFixed(2))); s.finalDmgMult = Math.min(3.20, s.finalDmgMult);
  s.lifestealChance = Math.max(0, Math.min(0.60, +s.lifesteal.toFixed(2)));
  s.finalRangeMult = Math.max(0.45, +s.rangeMult.toFixed(2));
  s.finalAreaMult = Math.max(0.50, +s.areaMult.toFixed(2));
  s.finalDashCd = Math.max(0.75, 2.2 * Math.max(0.35, s.dashCdMult));
  s.finalMaxDash = Math.max(1, Math.min(5, 2 + Math.round(s.maxDashBonus)));
  s.finalDataMult = Math.max(0.4, +s.dataMult.toFixed(2));
  s.finalEnemyCountMult = Math.max(0.5, +s.enemyCountMult.toFixed(2));
  s.pickupRange = Math.max(40, Math.round(s.pickupRange));
  state.stats = s;
  return s;
}
