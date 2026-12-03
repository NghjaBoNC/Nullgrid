const CONFIG = {
  ARENA_SIZE: 1600,
  GRID_STEP: 80,
  CAM_ZOOM: 0.65,
  BASE_WAVE_TIME: 30,
  MAX_WAVE_TIME: 48,
  MAX_ENEMIES: 120,
  MAX_SHARDS: 90,
  SPAWN_DIST_MIN: 760,
  SPAWN_DIST_MAX: 960
};

const CAPS = {
  MAX_MOVE_SPEED: 380,
  MAX_ATK_SPEED_MULT: 2.2,
  BASE_ROT_SPEED: 1.35,
  MAX_ROT_SPEED: 2.094, // 2*PI / 3 = đúng 3.0 giây/vòng
  MIN_DASH_CD: 1.1,
  MAX_CRIT_CHANCE: 0.65,
  MAX_DATA_MULT: 2.5
};

const TIERS = [
  { id: 0, name: 'Trắng',      color: '#e6f1ff', mult: 1.0,  costMult: 1.0 },
  { id: 1, name: 'Xanh lá',    color: '#39ff14', mult: 1.45, costMult: 1.65 },
  { id: 2, name: 'Xanh dương', color: '#00f3ff', mult: 2.1,  costMult: 2.6 },
  { id: 3, name: 'Tím',        color: '#bf5af2', mult: 3.0,  costMult: 4.2 },
  { id: 4, name: 'Vàng',       color: '#ffae00', mult: 4.3,  costMult: 6.8 },
  { id: 5, name: 'Đỏ',         color: '#ff2a55', mult: 6.2,  costMult: 11.0 }
];

const WEAPONS = {
  laser: { id: 'laser', name: 'Laser', icon: '⚡', isFusion: false, baseCost: 12, desc: 'Bắn tia laser xuyên thấu mọi mục tiêu trên đường thẳng.', dmg: 18, cd: 0.95, range: 430, area: 1 },
  orbital: { id: 'orbital', name: 'Quỹ Đạo', icon: '🪐', isFusion: false, baseCost: 12, desc: 'Tạo hạt plasma quay quanh lõi, chém liên tục quái áp sát.', dmg: 14, cd: 0.30, range: 130, area: 1 },
  shockwave: { id: 'shockwave', name: 'Xung Kích', icon: '🌀', isFusion: false, baseCost: 13, desc: 'Phát sóng tròn quanh người, đẩy lùi và nổ lan diện rộng.', dmg: 22, cd: 1.45, range: 185, area: 1 },
  pulse: { id: 'pulse', name: 'Đạn Xung', icon: '🔫', isFusion: false, baseCost: 11, desc: 'Bắn đạn năng lượng tốc độ cao, tỉa mục tiêu cực nhanh.', dmg: 14, cd: 0.36, range: 460, area: 1 },
  arc: { id: 'arc', name: 'Hồ Quang', icon: '⛓️', isFusion: false, baseCost: 13, desc: 'Giật sét mục tiêu gần nhất và nảy sang 3 quái lân cận.', dmg: 15, cd: 0.78, range: 380, area: 1 },

  fusion_gyro: { id: 'fusion_gyro', name: 'Twin Gyro', icon: '☢️', isFusion: true, baseCost: 90, desc: '[FUSION] 2 tia laser đối xứng 180° quay quét quanh lõi (tối đa 3s/vòng).', dmg: 48, cd: 0.16, range: 330, area: 1 },
  fusion_prism: { id: 'fusion_prism', name: 'Prism Storm', icon: '💎', isFusion: true, baseCost: 90, desc: '[FUSION] Tia laser siêu cấp tóe 4 tia sét giật lan khi trúng địch.', dmg: 90, cd: 0.78, range: 490, area: 1.3 },
  fusion_singularity: { id: 'fusion_singularity', name: 'Hố Đen', icon: '🕳️', isFusion: true, baseCost: 90, desc: '[FUSION] Vòng quỹ đạo hút quái vào tâm rồi kích nổ sóng cực đại.', dmg: 82, cd: 1.15, range: 235, area: 1.35 },
  fusion_railgun: { id: 'fusion_railgun', name: 'Railgun', icon: '☄️', isFusion: true, baseCost: 90, desc: '[FUSION] Xả liên thanh chùm tia laser xuyên giáp siêu tốc.', dmg: 64, cd: 0.34, range: 540, area: 1.2 }
};

const BASE_WEAPON_IDS = ['laser', 'orbital', 'shockwave', 'pulse', 'arc'];

const FUSION_RECIPES = [
  { a: 'laser', b: 'orbital', result: 'fusion_gyro' },
  { a: 'laser', b: 'arc', result: 'fusion_prism' },
  { a: 'shockwave', b: 'orbital', result: 'fusion_singularity' },
  { a: 'pulse', b: 'laser', result: 'fusion_railgun' }
];

function findFusionRecipe(id1, id2) {
  return FUSION_RECIPES.find(r => (r.a === id1 && r.b === id2) || (r.a === id2 && r.b === id1)) || null;
}

const MODULES = [
  { id: 'nano_plating',   name: 'Nano Plating',   icon: '🛡️', tier: 0, cost: 10, maxCount: 5, desc: '+20 Máu tối đa, +1 Giáp.', mods: { maxHp: 20, armor: 1 } },
  { id: 'data_scraper',   name: 'Data Scraper',   icon: '🧲', tier: 0, cost: 11, maxCount: 5, desc: '+15% DATA rơi từ quái (cộng dồn theo gốc).', mods: { dataMult: 0.15 } },
  { id: 'overclock_coil', name: 'Overclock Coil', icon: '⚙️', tier: 0, cost: 11, maxCount: 5, desc: '+12% Tốc đánh, -5% Tầm bắn.', mods: { atkSpeedMult: 0.12, rangeMult: -0.05 } },
  { id: 'thruster_node',  name: 'Thruster Node',  icon: '💨', tier: 0, cost: 10, maxCount: 5, desc: '+8% Tốc chạy, -8% Hồi Dash.', mods: { speedMult: 0.08, dashCdMult: -0.08 } },

  { id: 'kinetic_amp',    name: 'Kinetic Amp',    icon: '🔺', tier: 1, cost: 16, maxCount: 4, desc: '+16% Sát thương tổng.', mods: { dmgMult: 0.16 } },
  { id: 'swarm_beacon',   name: 'Swarm Beacon',   icon: '📡', tier: 1, cost: 17, maxCount: 4, desc: '+22% Số lượng quái, +15% DATA rơi từ quái.', mods: { enemyCountMult: 0.22, dataMult: 0.15 } },
  { id: 'optic_lens',     name: 'Optic Lens',     icon: '🎯', tier: 1, cost: 16, maxCount: 4, desc: '+10% Chí mạng, +15% Tầm bắn.', mods: { critChance: 0.10, rangeMult: 0.15 } },
  { id: 'auto_patcher',   name: 'Auto-Patcher',   icon: '💉', tier: 1, cost: 15, maxCount: 4, desc: '+2 Hồi máu/giây, +10 Máu tối đa.', mods: { regen: 2, maxHp: 10 } },

  { id: 'siphon_daemon',  name: 'Siphon Daemon',  icon: '🩸', tier: 2, cost: 24, maxCount: 3, desc: '+7% tỉ lệ hồi 3 HP khi diệt quái, -15 Máu tối đa.', mods: { lifestealChance: 0.07, maxHp: -15 } },
  { id: 'crypto_miner',   name: 'Crypto Miner',   icon: '💎', tier: 2, cost: 26, maxCount: 3, desc: '+20% DATA rơi từ quái (cộng dồn theo gốc).', mods: { dataMult: 0.20 } },
  { id: 'shock_cap',      name: 'Shock Cap',      icon: '💥', tier: 2, cost: 24, maxCount: 3, desc: '+22% Phạm vi nổ/lan, +10% Sát thương.', mods: { areaMult: 0.22, dmgMult: 0.10 } },

  { id: 'glass_cannon',   name: 'Glass Cannon',   icon: '☠️', tier: 3, cost: 38, maxCount: 2, desc: '+40% Sát thương, +45% DMG chí mạng, -25% Máu tối đa.', mods: { dmgMult: 0.40, critDmg: 0.45, maxHpMult: -0.25 } },
  { id: 'chaos_beacon',   name: 'Chaos Beacon',   icon: '☣️', tier: 3, cost: 40, maxCount: 2, desc: '+45% Số lượng quái, +30% Tốc đánh, +25% DATA rơi.', mods: { enemyCountMult: 0.45, atkSpeedMult: 0.30, dataMult: 0.25 } },

  { id: 'uranium_core',   name: 'Uranium Core',   icon: '☢️', tier: 4, cost: 58, maxCount: 1, desc: '+75% Sát thương, tự rút 1.8 HP/s & +20% Tốc quái.', mods: { dmgMult: 0.75, selfDrain: 1.8, enemySpeedMult: 0.20 } },
  { id: 'quantum_split',  name: 'Quantum Split',  icon: '🔱', tier: 4, cost: 65, maxCount: 1, desc: '+1 Tia/Hạt cho MỌI chip vũ khí, -35% Sát thương.', mods: { bonusProj: 1, dmgMult: -0.35 } }
];

function createBaseStats() {
  return {
    maxHp: 100, maxHpMult: 0, armor: 0, regen: 0, lifestealChance: 0, selfDrain: 0,
    speed: 245, speedMult: 0, dashCd: 2.3, dashCdMult: 0,
    dmgMult: 0, atkSpeedMult: 0, critChance: 0.05, critDmg: 1.6,
    rangeMult: 0, areaMult: 0, bonusProj: 0, pickupRange: 155,
    enemyCountMult: 0, enemySpeedMult: 0, dataMult: 0
  };
}

function recalcStats(st) {
  const s = createBaseStats();
  for (const modId in st.ownedMods) {
    const count = st.ownedMods[modId];
    const def = MODULES.find(m => m.id === modId);
    if (!def || !count) continue;
    for (const k in def.mods) s[k] = (s[k] || 0) + def.mods[k] * count;
  }
  s.finalMaxHp = Math.max(30, Math.round(s.maxHp * Math.max(0.25, 1 + s.maxHpMult)));
  s.finalSpeed = Math.min(CAPS.MAX_MOVE_SPEED, Math.max(120, Math.round(s.speed * (1 + s.speedMult))));
  s.finalDashCd = Math.max(CAPS.MIN_DASH_CD, +(s.dashCd * Math.max(0.3, 1 + s.dashCdMult)).toFixed(2));
  s.finalDmgMult = Math.max(0.2, 1 + s.dmgMult);
  s.finalAtkSpeedMult = Math.min(CAPS.MAX_ATK_SPEED_MULT, Math.max(0.25, 1 + s.atkSpeedMult));
  s.finalRotSpeed = Math.min(CAPS.MAX_ROT_SPEED, CAPS.BASE_ROT_SPEED * (1 + Math.max(0, s.atkSpeedMult) * 0.6));
  s.finalCritChance = Math.min(CAPS.MAX_CRIT_CHANCE, Math.max(0, s.critChance));
  s.finalRangeMult = Math.min(1.8, Math.max(0.4, 1 + s.rangeMult));
  s.finalAreaMult = Math.min(1.8, Math.max(0.4, 1 + s.areaMult));
  s.finalDataMult = Math.min(CAPS.MAX_DATA_MULT, Math.max(0.5, 1 + s.dataMult));
  s.finalEnemyCountMult = Math.min(2.5, Math.max(0.5, 1 + s.enemyCountMult));
  st.stats = s;
}
