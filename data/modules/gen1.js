MODULES.push(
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

  // TIER 2: XANH DƯƠNG (5 đầu)
  { id: 'm21', name: 'Lõi Khuếch Đại III',  tier: 2, maxCount: 3, cost: 28, icon: '💥', desc: '+28% Sát thương, -10 Máu tối đa', stats: { dmgMult: 0.28, maxHp: -10 } },
  { id: 'm22', name: 'Mô-tơ Quỹ Đạo',       tier: 2, maxCount: 3, cost: 26, icon: '🪐', desc: '+35% Tốc độ xoay Quỹ đạo/Gyro', stats: { rotSpeedMult: 0.35 } },
  { id: 'm23', name: 'Lõi Chí Mạng Nặng',   tier: 2, maxCount: 3, cost: 29, icon: '💢', desc: '+12% Chí mạng, +25% ST Chí mạng', stats: { critChance: 0.12, critDmg: 0.25 } },
  { id: 'm24', name: 'Áo Giáp Titan',       tier: 2, maxCount: 3, cost: 28, icon: '🧱', desc: '+45 Máu, +3 Giáp, -15 Tốc chạy', stats: { maxHp: 45, armor: 3, speed: -15 } },
  { id: 'm25', name: 'Bơm Sinh Học',        tier: 2, maxCount: 3, cost: 27, icon: '🧪', desc: '+3.5 Hồi máu/giây, -8% Sát thương', stats: { regen: 3.5, dmgMult: -0.08 } },
  // TIER 2: XANH DƯƠNG (5 sau)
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
);
