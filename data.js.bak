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

const WEAPONS = {
  // === 5 VŨ KHÍ CẬN CHIẾN (MELEE) ===
  orbital:   { name: 'Quỹ Đạo',      isMelee: true,  dmg: 14, cd: 0.22, range: 95,  area: 1.0, baseCost: 14, desc: 'Hạt plasma quay quanh lõi, chém liên tục quái áp sát.' },
  shockwave: { name: 'Xung Kích',    isMelee: true,  dmg: 22, cd: 1.55, range: 135, area: 1.0, baseCost: 15, desc: 'Phát sóng tròn quanh người, đẩy lùi và nổ lan diện rộng.' },
  blade:     { name: 'Kiếm Pha Lê',  isMelee: true,  dmg: 26, cd: 0.85, range: 145, area: 1.0, baseCost: 15, desc: 'Quét vòng cung năng lượng cực rộng trước mặt, chém gục đám đông.' },
  saw:       { name: 'Cưa Xung Từ',  isMelee: true,  dmg: 9,  cd: 0.16, range: 115, area: 1.0, baseCost: 16, desc: 'Lưỡi cưa xoay nghiền đa hit siêu tốc quanh người, cực hợp hút máu.' },
  spear:     { name: 'Thương Điện',  isMelee: true,  dmg: 28, cd: 0.95, range: 215, area: 1.0, baseCost: 15, desc: 'Đâm mũi thương năng lượng xuyên thẳng hàng quái cự ly gần-trung.' },

  // === 5 VŨ KHÍ ĐÁNH XA (RANGED) ===
  laser:     { name: 'Laser',        isMelee: false, dmg: 19, cd: 1.05, range: 430, area: 1.0, baseCost: 15, desc: 'Bắn tia laser xuyên thấu mọi mục tiêu trên đường thẳng.' },
  pulse:     { name: 'Đạn Xung',     isMelee: false, dmg: 11, cd: 0.34, range: 460, area: 1.0, baseCost: 14, desc: 'Bắn đạn năng lượng tốc độ cao, tỉa mục tiêu cực nhanh.' },
  arc:       { name: 'Hồ Quang',     isMelee: false, dmg: 15, cd: 0.92, range: 360, area: 1.0, baseCost: 16, desc: 'Giật sét mục tiêu gần nhất và nảy sang 3 quái lân cận.' },
  mortar:    { name: 'Pháo Plasma',  isMelee: false, dmg: 30, cd: 1.65, range: 520, area: 1.0, baseCost: 17, desc: 'Bắn cầu plasma nổ lan diện rộng vào cụm quái đông từ xa.' },
  seeker:    { name: 'Tên Lửa Mini', isMelee: false, dmg: 13, cd: 0.68, range: 580, area: 1.0, baseCost: 16, desc: 'Phóng loạt tên lửa tự tìm mục tiêu tầm siêu xa, rỉa quái cực chuẩn.' },

  // === 7 VŨ KHÍ FUSION ĐỎ (2 CHIP VÀNG) ===
  fusion_gyro:        { name: 'Twin Gyro',       isFusion: true, isMelee: true,  dmg: 24, cd: 0.10, range: 175, area: 1.2, baseCost: 50, desc: 'FUSION: 2 tia laser quay quét cận chiến (ĐK max 350px, tầm dư hóa sát thương).' },
  fusion_prism:       { name: 'Prism Storm',     isFusion: true, isMelee: false, dmg: 26, cd: 0.72, range: 460, area: 1.2, baseCost: 50, desc: 'FUSION: Tia laser xuyên thấu đồng thời phóng sét lan.' },
  fusion_singularity: { name: 'Hố Đen',          isFusion: true, isMelee: true,  dmg: 32, cd: 1.15, range: 230, area: 1.3, baseCost: 50, desc: 'FUSION: Hút quái (tầm max 200%), càng sát càng làm chậm tới 80% rồi kích nổ.' },
  fusion_railgun:     { name: 'Railgun',         isFusion: true, isMelee: false, dmg: 22, cd: 0.34, range: 500, area: 1.2, baseCost: 50, desc: 'FUSION: Tia xuyên giáp nảy bật 3 lần qua biên đấu trường (+15% ST mỗi lần nảy).' },
  fusion_vortex:      { name: 'Bão Kiếm Cưa',    isFusion: true, isMelee: true,  dmg: 18, cd: 0.14, range: 175, area: 1.3, baseCost: 50, desc: 'FUSION: Vòng xoáy kiếm cưa 360° nghiền nát mọi kẻ địch áp sát.' },
  fusion_meteor:      { name: 'Oanh Tạc Quỹ Đạo', isFusion: true, isMelee: false, dmg: 28, cd: 0.62, range: 580, area: 1.3, baseCost: 50, desc: 'FUSION: Dội tên lửa plasma tự tìm mục tiêu nổ lan diện rộng.' },
  fusion_quake:       { name: 'Thương Chấn Địa', isFusion: true, isMelee: true,  dmg: 36, cd: 0.82, range: 290, area: 1.3, baseCost: 50, desc: 'FUSION: Đâm thương xuyên thấu tạo chuỗi địa chấn nổ dọc đường.' }
};

const BASE_WEAPON_IDS = ['orbital', 'shockwave', 'blade', 'saw', 'spear', 'laser', 'pulse', 'arc', 'mortar', 'seeker'];

const FUSION_RECIPES = [
  { a: 'laser',     b: 'orbital',   result: 'fusion_gyro' },
  { a: 'laser',     b: 'arc',       result: 'fusion_prism' },
  { a: 'shockwave', b: 'orbital',   result: 'fusion_singularity' },
  { a: 'pulse',     b: 'laser',     result: 'fusion_railgun' },
  { a: 'blade',     b: 'saw',       result: 'fusion_vortex' },
  { a: 'mortar',    b: 'seeker',    result: 'fusion_meteor' },
  { a: 'spear',     b: 'shockwave', result: 'fusion_quake' }
];

function findFusionRecipe(id1, id2) {
  return FUSION_RECIPES.find(r => (r.a === id1 && r.b === id2) || (r.a === id2 && r.b === id1)) || null;
}

// === 50 MODULE ĐỦ 6 PHẨM ===
const MODULES = [
  // TIER 0: TRẮNG (10)
  { id: 'm01', name: 'Chip Ép Xung I',       tier: 0, maxCount: 5, cost: 10, icon: '⚡', desc: '+10% Tốc đánh', stats: { atkSpeed: 0.10 } },
  { id: 'm02', name: 'Lõi Khuếch Đại I',    tier: 0, maxCount: 5, cost: 11, icon: '🔺', desc: '+12% Sát thương', stats: { dmgMult: 0.12 } },
  { id: 'm03', name: 'Giáp Sợi Carbon',     tier: 0, maxCount: 5, cost: 10, icon: '❤️', desc: '+20 Máu tối đa', stats: { maxHp: 20 } },
  { id: 'm04', name: 'Đệm Chống Sốc',       tier: 0, maxCount: 5, cost: 11, icon: '🛡️', desc: '+2 Giáp', stats: { armor: 2 } },
  { id: 'm05', name: 'Mạch Hồi Phục I',     tier: 0, maxCount: 4, cost: 12, icon: '💚', desc: '+1.5 Hồi máu/giây', stats: { regen: 1.5 } },
  { id: 'm06', name: 'Giày Phản Lực I',     tier: 0, maxCount: 4, cost: 11, icon: '👟', desc: '+24 Tốc chạy', stats: { speed: 24 } },
  { id: 'm07', name: 'Ống Kính Hội Tụ',     tier: 0, maxCount: 5, cost: 11, icon: '🎯', desc: '+8% Chí mạng', stats: { critChance: 0.08 } },
  { id: 'm08', name: 'Nam Châm Mini',       tier: 0, maxCount: 4, cost: 9,  icon: '🧲', desc: '+45 Tầm hút vật phẩm', stats: { pickupRange: 45 } },
  { id: 'm09', name: 'Bộ Lọc DATA I',       tier: 0, maxCount: 4, cost: 12, icon: '💎', desc: '+12% DATA & EXP nhận được', stats: { dataMult: 0.12 } },
  { id: 'm10', name: 'Đá Mài Sơ Cấp',       tier: 0, maxCount: 4, cost: 11, icon: '🗡️', desc: '+16% ST Cận chiến, -5% Tầm đánh', stats: { meleeDmgMult: 0.16, rangeMult: -0.05 } },

  // TIER 1: XANH LÁ (10)
  { id: 'm11', name: 'Nòng Súng Nối Dài',   tier: 1, maxCount: 4, cost: 17, icon: '🔫', desc: '+16% ST Đánh xa, -1 Giáp', stats: { rangedDmgMult: 0.16, armor: -1 } },
  { id: 'm12', name: 'Lõi Khuếch Đại II',   tier: 1, maxCount: 4, cost: 18, icon: '🔥', desc: '+20% Sát thương', stats: { dmgMult: 0.20 } },
  { id: 'm13', name: 'Chip Ép Xung II',      tier: 1, maxCount: 4, cost: 18, icon: '⚙️', desc: '+16% Tốc đánh', stats: { atkSpeed: 0.16 } },
  { id: 'm14', name: 'Tụ Năng Lượng Rộng',  tier: 1, maxCount: 4, cost: 17, icon: '🌀', desc: '+18% Phạm vi vùng nổ/quét', stats: { areaMult: 0.18 } },
  { id: 'm15', name: 'Ăng-ten Radar',       tier: 1, maxCount: 4, cost: 16, icon: '📡', desc: '+20% Tầm đánh', stats: { rangeMult: 0.20 } },
  { id: 'm16', name: 'Tế Bào Hút Năng',     tier: 1, maxCount: 4, cost: 19, icon: '🩸', desc: '+6% Hút máu khi hạ quái', stats: { lifesteal: 0.06 } },
  { id: 'm17', name: 'Gai Nano Phản Đòn',   tier: 1, maxCount: 4, cost: 17, icon: '🌵', desc: '+18 Phản sát thương khi chạm quái', stats: { thornsDmg: 18 } },
  { id: 'm18', name: 'Mũi Khoan Xuyên',     tier: 1, maxCount: 3, cost: 20, icon: '📌', desc: '+1 Xuyên thấu cho đạn', stats: { pierceBonus: 1 } },
  { id: 'm19', name: 'Tụ Dash Nhanh',       tier: 1, maxCount: 3, cost: 18, icon: '💨', desc: '-18% Hồi chiêu Dash', stats: { dashCdMult: -0.18 } },
  { id: 'm20', name: 'Còi Dụ Quái',         tier: 1, maxCount: 3, cost: 16, icon: '📢', desc: '+18% Mật độ quái, +15% DATA & EXP', stats: { enemyCountMult: 0.18, dataMult: 0.15 } },

  // TIER 2: XANH DƯƠNG (10)
  { id: 'm21', name: 'Lõi Khuếch Đại III',  tier: 2, maxCount: 3, cost: 28, icon: '💥', desc: '+28% Sát thương, -10 Máu tối đa', stats: { dmgMult: 0.28, maxHp: -10 } },
  { id: 'm22', name: 'Mô-tơ Quỹ Đạo',       tier: 2, maxCount: 3, cost: 26, icon: '🪐', desc: '+35% Tốc độ xoay Quỹ đạo/Gyro', stats: { rotSpeedMult: 0.35 } },
  { id: 'm23', name: 'Lõi Chí Mạng Nặng',   tier: 2, maxCount: 3, cost: 29, icon: '💢', desc: '+12% Chí mạng, +25% ST Chí mạng', stats: { critChance: 0.12, critDmg: 0.25 } },
  { id: 'm24', name: 'Áo Giáp Titan',       tier: 2, maxCount: 3, cost: 28, icon: '🧱', desc: '+45 Máu, +3 Giáp, -15 Tốc chạy', stats: { maxHp: 45, armor: 3, speed: -15 } },
  { id: 'm25', name: 'Bơm Sinh Học',        tier: 2, maxCount: 3, cost: 27, icon: '🧪', desc: '+3.5 Hồi máu/giây, -8% Sát thương', stats: { regen: 3.5, dmgMult: -0.08 } },
  { id: 'm26', name: 'Đấu Sĩ Thép',         tier: 2, maxCount: 3, cost: 28, icon: '⚔️', desc: '+28% ST Cận chiến, +2 Giáp, -12% Tầm', stats: { meleeDmgMult: 0.28, armor: 2, rangeMult: -0.12 } },
  { id: 'm27', name: 'Xạ Thủ Bóng Đêm',     tier: 2, maxCount: 3, cost: 28, icon: '🏹', desc: '+28% ST Đánh xa, +15% Tầm, -15 Máu', stats: { rangedDmgMult: 0.28, rangeMult: 0.15, maxHp: -15 } },
  { id: 'm28', name: 'Trường Trọng Lực',    tier: 2, maxCount: 3, cost: 27, icon: '❄️', desc: '-16% Tốc chạy của quái', stats: { enemySpeedMult: -0.16 } },
  { id: 'm29', name: 'Khai Thác Chuyên Sâu',tier: 2, maxCount: 3, cost: 26, icon: '⛏️', desc: '+28% DATA & EXP, +20% Mật độ quái', stats: { dataMult: 0.28, enemyCountMult: 0.20 } },
  { id: 'm30', name: 'Giày Phản Lực II',    tier: 2, maxCount: 3, cost: 27, icon: '🚀', desc: '+42 Tốc chạy, +8% Chí mạng', stats: { speed: 42, critChance: 0.08 } },

  // TIER 3: TÍM (8)
  { id: 'm31', name: 'Bộ Chia Đa Tia',      tier: 5, maxCount: 1, cost: 94, icon: '🔱', desc: '+1 Tia/Đạn/Lưỡi kiếm, +25% Sát thương, +15% Tốc đánh', stats: { bonusProj: 1, dmgMult: 0.25, atkSpeed: 0.15 } },
  { id: 'm32', name: 'Pin Dash Dự Phòng',   tier: 3, maxCount: 2, cost: 42, icon: '🔋', desc: '+1 Lần lướt Dash tối đa, -12% Hồi Dash', stats: { maxDashBonus: 1, dashCdMult: -0.12 } },
  { id: 'm33', name: 'Lò Phản Ứng Mini',    tier: 3, maxCount: 2, cost: 45, icon: '⚛️', desc: '+38% Sát thương, +18% Tốc đánh, -20 Máu', stats: { dmgMult: 0.38, atkSpeed: 0.18, maxHp: -20 } },
  { id: 'm34', name: 'Ma Cà Rồng Mạng',     tier: 3, maxCount: 2, cost: 43, icon: '🦇', desc: '+12% Hút máu, +4 Hồi máu/s, -3 Giáp', stats: { lifesteal: 0.12, regen: 4, armor: -3 } },
  { id: 'm35', name: 'Giáp Gai Siêu Cấp',   tier: 3, maxCount: 2, cost: 42, icon: '🦔', desc: '+55 Phản sát thương, +5 Giáp', stats: { thornsDmg: 55, armor: 5 } },
  { id: 'm36', name: 'Động Cơ Vĩnh Hằng',   tier: 3, maxCount: 2, cost: 44, icon: '♾️', desc: '+65 Tốc chạy, +25% Tốc đánh, -2 Giáp', stats: { speed: 65, atkSpeed: 0.25, armor: -2 } },
  { id: 'm37', name: 'Vụ Nổ Hạt Nhân',      tier: 3, maxCount: 2, cost: 43, icon: '☢️', desc: '+38% Phạm vi vùng, +25% Tầm đánh', stats: { areaMult: 0.38, rangeMult: 0.25 } },
  { id: 'm38', name: 'Thuật Toán Tham Lam', tier: 3, maxCount: 2, cost: 41, icon: '💰', desc: '+42% DATA & EXP, +30% Quái, +12% Tốc quái', stats: { dataMult: 0.42, enemyCountMult: 0.30, enemySpeedMult: 0.12 } },

  // TIER 4: VÀNG (7)
  { id: 'm39', name: 'Pháo Đài Di Động',    tier: 4, maxCount: 1, cost: 65, icon: '🏰', desc: '+90 Máu, +7 Giáp, +5 Hồi máu/s, -25 Tốc chạy', stats: { maxHp: 90, armor: 7, regen: 5, speed: -25 } },
  { id: 'm40', name: 'Lưỡi Hái Tử Thần',    tier: 4, maxCount: 1, cost: 66, icon: '💀', desc: '+55% ST Cận chiến, +15% Chí mạng, +10% Hút máu', stats: { meleeDmgMult: 0.55, critChance: 0.15, lifesteal: 0.10 } },
  { id: 'm41', name: 'Vệ Tinh Hủy Diệt',    tier: 4, maxCount: 1, cost: 66, icon: '🛰️', desc: '+55% ST Đánh xa, +2 Xuyên thấu, +30% Tầm đánh', stats: { rangedDmgMult: 0.55, pierceBonus: 2, rangeMult: 0.30 } },
  { id: 'm42', name: 'Lõi Uranium Bất Ổn',  tier: 4, maxCount: 1, cost: 64, icon: '☣️', desc: '+75% Sát thương, tự rút 2.5 Máu/giây', stats: { dmgMult: 0.75, selfDrain: 2.5 } },
  { id: 'm43', name: 'Mắt Thần Hư Không',   tier: 4, maxCount: 1, cost: 65, icon: '👁️', desc: '+22% Chí mạng, +45% Sát thương Chí mạng', stats: { critChance: 0.22, critDmg: 0.45 } },
  { id: 'm44', name: 'Bão Đạn Lượng Tử',    tier: 4, maxCount: 1, cost: 68, icon: '🌪️', desc: '+1 Tia/Đạn/Lưỡi kiếm, +30% Tốc đánh', stats: { bonusProj: 1, atkSpeed: 0.30 } },
  { id: 'm45', name: 'Nam Châm Hố Đen',     tier: 4, maxCount: 1, cost: 62, icon: '🌌', desc: '+160 Tầm hút vật phẩm, +35% DATA & EXP', stats: { pickupRange: 160, dataMult: 0.35 } },

  // TIER 5: ĐỎ (5)
  { id: 'm46', name: 'Trái Tim Chúa Hư Không', tier: 5, maxCount: 1, cost: 92, icon: '🫀', desc: '+95% Sát thương, +35% Tốc đánh, -35 Máu tối đa', stats: { dmgMult: 0.95, atkSpeed: 0.35, maxHp: -35 } },
  { id: 'm47', name: 'Ma Trận Đa Xạ',        tier: 5, maxCount: 1, cost: 95, icon: '👑', desc: '+2 Tia/Đạn/Lưỡi kiếm, -18% Sát thương', stats: { bonusProj: 2, dmgMult: -0.18 } },
  { id: 'm48', name: 'Thần Giáp Bất Tử',    tier: 5, maxCount: 1, cost: 90, icon: '⚜️', desc: '+140 Máu, +10 Giáp, +8 Hồi máu/s, +90 Phản đòn', stats: { maxHp: 140, armor: 10, regen: 8, thornsDmg: 90 } },
  { id: 'm49', name: 'Vạn Nhu Công',        tier: 5, maxCount: 1, cost: 92, icon: '☯️', desc: '+85% Tốc đánh, +25% Chí mạng, -35% Sát thương', stats: { atkSpeed: 0.85, critChance: 0.25, dmgMult: -0.35 } },
  { id: 'm50', name: 'Khế Ước Tận Thế',     tier: 5, maxCount: 1, cost: 96, icon: '🩸', desc: '+120% Sát thương, +65% DATA, +45% Quái, rút 4 HP/s', stats: { dmgMult: 1.20, dataMult: 0.65, enemyCountMult: 0.45, selfDrain: 4.0 } }
];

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

BASE_WEAPON_IDS.forEach(id => {
  if (WEAPONS[id]) WEAPONS[id].dmg = Math.round(WEAPONS[id].dmg * 1.22);
});
