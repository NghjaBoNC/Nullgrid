// ==========================================
// 1. CẤU HÌNH HỆ THỐNG & 6 PHẨM CHẤT
// ==========================================
const CONFIG = {
  ARENA_SIZE: 1600,
  GRID_STEP: 80,
  CAM_ZOOM: 0.65,
  BASE_WAVE_TIME: 22,
  MAX_WAVE_TIME: 42,
  MAX_ENEMIES: 120,
  MAX_SHARDS: 90,
  SPAWN_DIST_MIN: 760,
  SPAWN_DIST_MAX: 960
};

const TIERS = [
  { id: 0, name: 'Trắng',      color: '#e6f1ff', mult: 1.0, costMult: 1.0 },
  { id: 1, name: 'Xanh lá',    color: '#39ff14', mult: 1.45, costMult: 1.6 },
  { id: 2, name: 'Xanh dương', color: '#00f3ff', mult: 2.1, costMult: 2.5 },
  { id: 3, name: 'Tím',        color: '#bf5af2', mult: 3.0, costMult: 4.0 },
  { id: 4, name: 'Vàng',       color: '#ffae00', mult: 4.3, costMult: 6.5 },
  { id: 5, name: 'Đỏ',         color: '#ff2a55', mult: 6.4, costMult: 10.5 }
];

// ==========================================
// 2. VŨ KHÍ GỐC (5 LOẠI) + VŨ KHÍ FUSION (4 LOẠI)
// ==========================================
const WEAPONS = {
  // --- 5 CHIP VŨ KHÍ CƠ BẢN ---
  laser: {
    id: 'laser', name: 'Laser', icon: '⚡', isFusion: false, baseCost: 11,
    desc: 'Bắn tia laser xuyên thấu mọi mục tiêu trên đường thẳng.',
    dmg: 18, cd: 0.95, range: 430, area: 1
  },
  orbital: {
    id: 'orbital', name: 'Quỹ Đạo', icon: '🪐', isFusion: false, baseCost: 11,
    desc: 'Tạo hạt plasma quay quanh lõi, chém liên tục quái áp sát.',
    dmg: 14, cd: 0.28, range: 130, area: 1
  },
  shockwave: {
    id: 'shockwave', name: 'Xung Kích', icon: '🌀', isFusion: false, baseCost: 12,
    desc: 'Phát sóng tròn quanh người, đẩy lùi và nổ lan diện rộng.',
    dmg: 22, cd: 1.45, range: 185, area: 1
  },
  pulse: {
    id: 'pulse', name: 'Đạn Xung', icon: '🔫', isFusion: false, baseCost: 10,
    desc: 'Bắn đạn năng lượng tốc độ cao, tỉa mục tiêu cực nhanh.',
    dmg: 14, cd: 0.36, range: 460, area: 1
  },
  arc: {
    id: 'arc', name: 'Hồ Quang', icon: '⛓️', isFusion: false, baseCost: 12,
    desc: 'Giật sét mục tiêu gần nhất và nảy sang 3 quái lân cận.',
    dmg: 15, cd: 0.78, range: 380, area: 1
  },

  // --- 4 CHIP FUSION ĐỎ (GHÉP TỪ 2 VŨ KHÍ VÀNG) ---
  fusion_gyro: {
    id: 'fusion_gyro', name: 'Twin Gyro', icon: '☢️', isFusion: true, baseCost: 80,
    desc: '[FUSION] 2 tia laser đối xứng 180° quay quét liên tục quanh lõi.',
    dmg: 52, cd: 0.14, range: 340, area: 1
  },
  fusion_prism: {
    id: 'fusion_prism', name: 'Prism Storm', icon: '💎', isFusion: true, baseCost: 80,
    desc: '[FUSION] Tia laser siêu cấp tóe 4 tia sét giật lan khi trúng địch.',
    dmg: 95, cd: 0.75, range: 500, area: 1.3
  },
  fusion_singularity: {
    id: 'fusion_singularity', name: 'Hố Đen', icon: '🕳️', isFusion: true, baseCost: 80,
    desc: '[FUSION] Vòng quỹ đạo hút quái vào tâm rồi kích nổ sóng cực đại.',
    dmg: 85, cd: 1.1, range: 240, area: 1.4
  },
  fusion_railgun: {
    id: 'fusion_railgun', name: 'Railgun', icon: '☄️', isFusion: true, baseCost: 80,
    desc: '[FUSION] Xả liên thanh chùm tia laser xuyên giáp siêu tốc.',
    dmg: 68, cd: 0.32, range: 560, area: 1.2
  }
};

const BASE_WEAPON_IDS = ['laser', 'orbital', 'shockwave', 'pulse', 'arc'];

const FUSION_RECIPES = [
  { a: 'laser',     b: 'orbital',   result: 'fusion_gyro' },
  { a: 'laser',     b: 'arc',       result: 'fusion_prism' },
  { a: 'shockwave', b: 'orbital',   result: 'fusion_singularity' },
  { a: 'pulse',     b: 'laser',     result: 'fusion_railgun' }
];

function findFusionRecipe(id1, id2) {
  return FUSION_RECIPES.find(r => (r.a === id1 && r.b === id2) || (r.a === id2 && r.b === id1)) || null;
}

// ==========================================
// 3. 15 MODULE BỊ ĐỘNG (CỘNG DỒN & MỞ RỘNG CHỈ SỐ)
// ==========================================
const MODULES = [
  { id: 'nano_plating',   name: 'Nano Plating',   icon: '🛡️', tier: 0, cost: 9,  desc: '+20 Máu tối đa, +1 Giáp.', mods: { maxHp: 20, armor: 1 } },
  { id: 'data_scraper',   name: 'Data Scraper',   icon: '🧲', tier: 0, cost: 10, desc: '+15% tỉ lệ quái rơi thêm +1 DATA.', mods: { extraDataChance: 0.15 } },
  { id: 'overclock_coil', name: 'Overclock Coil', icon: '⚙️', tier: 0, cost: 10, desc: '+12% Tốc đánh, -5% Tầm bắn.', mods: { atkSpeedMult: 0.12, rangeMult: -0.05 } },
  { id: 'thruster_node',  name: 'Thruster Node',  icon: '💨', tier: 0, cost: 9,  desc: '+10% Tốc chạy, -10% Hồi Dash.', mods: { speedMult: 0.10, dashCdMult: -0.10 } },

  { id: 'kinetic_amp',    name: 'Kinetic Amp',    icon: '🔺', tier: 1, cost: 15, desc: '+18% Sát thương tổng.', mods: { dmgMult: 0.18 } },
  { id: 'swarm_beacon',   name: 'Swarm Beacon',   icon: '📡', tier: 1, cost: 16, desc: '+25% Số lượng quái, +15% Tổng DATA.', mods: { enemyCountMult: 0.25, dataMult: 0.15 } },
  { id: 'optic_lens',     name: 'Optic Lens',     icon: '🎯', tier: 1, cost: 15, desc: '+12% Chí mạng, +15% Tầm bắn.', mods: { critChance: 0.12, rangeMult: 0.15 } },
  { id: 'auto_patcher',   name: 'Auto-Patcher',   icon: '💉', tier: 1, cost: 14, desc: '+2 Hồi máu/giây, +10 Máu tối đa.', mods: { regen: 2, maxHp: 10 } },

  { id: 'siphon_daemon',  name: 'Siphon Daemon',  icon: '🩸', tier: 2, cost: 22, desc: '+8% tỉ lệ hồi 3 HP khi diệt quái, -15 Máu tối đa.', mods: { lifestealChance: 0.08, maxHp: -15 } },
  { id: 'crypto_miner',   name: 'Crypto Miner',   icon: '💎', tier: 2, cost: 24, desc: '+25% Tổng DATA, +20% tỉ lệ rơi thêm DATA.', mods: { dataMult: 0.25, extraDataChance: 0.20 } },
  { id: 'shock_cap',      name: 'Shock Cap',      icon: '💥', tier: 2, cost: 22, desc: '+25% Phạm vi nổ/lan, +10% Sát thương.', mods: { areaMult: 0.25, dmgMult: 0.10 } },

  { id: 'glass_cannon',   name: 'Glass Cannon',   icon: '☠️', tier: 3, cost: 34, desc: '+45% Sát thương, +50% DMG chí mạng, -25% Máu tối đa.', mods: { dmgMult: 0.45, critDmg: 0.50, maxHpMult: -0.25 } },
  { id: 'chaos_beacon',   name: 'Chaos Beacon',   icon: '☣️', tier: 3, cost: 36, desc: '+50% Số lượng quái, +35% Tốc đánh, +30% Tổng DATA.', mods: { enemyCountMult: 0.50, atkSpeedMult: 0.35, dataMult: 0.30 } },

  { id: 'uranium_core',   name: 'Uranium Core',   icon: '☢️', tier: 4, cost: 52, desc: '+85% Sát thương, tự rút 1.5 HP/s & +20% Tốc quái.', mods: { dmgMult: 0.85, selfDrain: 1.5, enemySpeedMult: 0.20 } },
  { id: 'quantum_split',  name: 'Quantum Split',  icon: '🔱', tier: 4, cost: 58, desc: '+1 Tia/Hạt cho MỌI chip vũ khí, -30% Sát thương.', mods: { bonusProj: 1, dmgMult: -0.30 } }
];

// ==========================================
// 4. HỆ THỐNG TÍNH TOÁN CHỈ SỐ TẬP TRUNG
// ==========================================
function createBaseStats() {
  return {
    maxHp: 100,
    maxHpMult: 0,
    armor: 0,
    regen: 0,
    lifestealChance: 0,
    selfDrain: 0,
    speed: 245,
    speedMult: 0,
    dashCd: 2.3,
    dashCdMult: 0,
    dmgMult: 0,
    atkSpeedMult: 0,
    critChance: 0.05,
    critDmg: 1.6,
    rangeMult: 0,
    areaMult: 0,
    bonusProj: 0,
    pickupRange: 155,
    enemyCountMult: 0,
    enemySpeedMult: 0,
    dataMult: 0,
    extraDataChance: 0
  };
}

function recalcStats(st) {
  const s = createBaseStats();
  for (const modId in st.ownedMods) {
    const count = st.ownedMods[modId];
    const def = MODULES.find(m => m.id === modId);
    if (!def || !count) continue;
    for (const k in def.mods) {
      s[k] = (s[k] || 0) + def.mods[k] * count;
    }
  }
  s.finalMaxHp = Math.max(30, Math.round(s.maxHp * Math.max(0.25, 1 + s.maxHpMult)));
  s.finalSpeed = Math.max(120, Math.round(s.speed * (1 + s.speedMult)));
  s.finalDashCd = Math.max(0.7, +(s.dashCd * Math.max(0.3, 1 + s.dashCdMult)).toFixed(2));
  s.finalDmgMult = Math.max(0.2, 1 + s.dmgMult);
  s.finalAtkSpeedMult = Math.max(0.25, 1 + s.atkSpeedMult);
  s.finalRangeMult = Math.max(0.4, 1 + s.rangeMult);
  s.finalAreaMult = Math.max(0.4, 1 + s.areaMult);
  s.finalDataMult = Math.max(0.5, 1 + s.dataMult);
  s.finalEnemyCountMult = Math.max(0.5, 1 + s.enemyCountMult);
  st.stats = s;
}
