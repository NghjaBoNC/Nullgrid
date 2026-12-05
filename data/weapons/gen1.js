Object.assign(WEAPONS, {
  // === 5 VŨ KHÍ CẬN CHIẾN (MELEE) ===
  orbital:   { name: 'Quỹ Đạo',      isMelee: true,  dmg: 11, cd: 0.30, range: 86,  area: 1.0, baseCost: 14, desc: 'Hạt plasma quay quanh lõi, chém liên tục quái áp sát.' },
  shockwave: { name: 'Xung Kích',    isMelee: true,  dmg: 18, cd: 1.75, range: 114, area: 1.0, baseCost: 15, desc: 'Phát sóng tròn quanh người, đẩy lùi và nổ lan diện rộng.' },
  blade:     { name: 'Kiếm Pha Lê',  isMelee: true,  dmg: 21, cd: 0.98, range: 122, area: 1.0, baseCost: 15, desc: 'Quét vòng cung năng lượng cực rộng trước mặt, chém gục đám đông.' },
  saw:       { name: 'Cưa Xung Từ',  isMelee: true,  dmg: 7,  cd: 0.24, range: 98, area: 1.0, baseCost: 16, desc: 'Lưỡi cưa xoay nghiền đa hit siêu tốc quanh người, cực hợp hút máu.' },
  spear:     { name: 'Thương Điện',  isMelee: true,  dmg: 26, cd: 1.00, range: 205, area: 1.0, baseCost: 15, desc: 'Đâm mũi thương năng lượng xuyên thẳng hàng quái cự ly gần-trung.' },

  // === 5 VŨ KHÍ ĐÁNH XA (RANGED) ===
  laser:     { name: 'Laser',        isMelee: false, dmg: 17, cd: 1.18, range: 410, area: 1.0, baseCost: 15, desc: 'Bắn tia laser xuyên thấu mọi mục tiêu trên đường thẳng.' },
  pulse:     { name: 'Đạn Xung',     isMelee: false, dmg: 11, cd: 0.34, range: 460, area: 1.0, baseCost: 14, desc: 'Bắn đạn năng lượng tốc độ cao, tỉa mục tiêu cực nhanh.' },
  arc:       { name: 'Hồ Quang',     isMelee: false, dmg: 13, cd: 1.05, range: 340, area: 1.0, baseCost: 16, desc: 'Giật sét mục tiêu gần nhất và nảy sang 3 quái lân cận.' },
  mortar:    { name: 'Pháo Plasma',  isMelee: false, dmg: 25, cd: 1.85, range: 490, area: 1.0, baseCost: 17, desc: 'Bắn cầu plasma nổ lan diện rộng vào cụm quái đông từ xa.' },
  seeker:    { name: 'Tên Lửa Mini', isMelee: false, dmg: 13, cd: 0.68, range: 580, area: 1.0, baseCost: 16, desc: 'Phóng loạt tên lửa tự tìm mục tiêu tầm siêu xa, rỉa quái cực chuẩn.' },

  // === 7 VŨ KHÍ FUSION ĐỎ (2 CHIP VÀNG) ===
  fusion_gyro:        { name: 'Twin Gyro',       isFusion: true, isMelee: true,  dmg: 24, cd: 0.10, range: 175, area: 1.2, baseCost: 50, desc: 'FUSION: 2 tia laser quay quét cận chiến (ĐK max 350px, tầm dư hóa sát thương).' },
  fusion_prism:       { name: 'Prism Storm',     isFusion: true, isMelee: false, dmg: 26, cd: 0.72, range: 460, area: 1.2, baseCost: 50, desc: 'FUSION: Tia laser xuyên thấu đồng thời phóng sét lan.' },
  fusion_singularity: { name: 'Hố Đen',          isFusion: true, isMelee: true,  dmg: 32, cd: 1.15, range: 230, area: 1.3, baseCost: 50, desc: 'FUSION: Hút quái (tầm max 200%), càng sát càng làm chậm tới 80% rồi kích nổ.' },
  fusion_railgun:     { name: 'Railgun',         isFusion: true, isMelee: false, dmg: 22, cd: 0.34, range: 500, area: 1.2, baseCost: 50, desc: 'FUSION: Tia xuyên giáp nảy bật 3 lần qua biên đấu trường (+15% ST mỗi lần nảy).' },
  fusion_vortex:      { name: 'Bão Kiếm Cưa',    isFusion: true, isMelee: true,  dmg: 18, cd: 0.14, range: 175, area: 1.3, baseCost: 50, desc: 'FUSION: Vòng xoáy kiếm cưa 360° nghiền nát mọi kẻ địch áp sát.' },
  fusion_meteor:      { name: 'Oanh Tạc Quỹ Đạo', isFusion: true, isMelee: false, dmg: 28, cd: 0.62, range: 580, area: 1.3, baseCost: 50, desc: 'FUSION: Dội tên lửa plasma tự tìm mục tiêu nổ lan diện rộng.' },
  fusion_quake:       { name: 'Thương Chấn Địa', isFusion: true, isMelee: true,  dmg: 36, cd: 0.82, range: 290, area: 1.3, baseCost: 50, desc: 'FUSION: Đâm thương xuyên thấu tạo chuỗi địa chấn nổ dọc đường.' }
});

const GEN1_BASE_WEAPONS = ['orbital', 'shockwave', 'blade', 'saw', 'spear', 'laser', 'pulse', 'arc', 'mortar', 'seeker'];
BASE_WEAPON_IDS.push(...GEN1_BASE_WEAPONS);

FUSION_RECIPES.push(
  { a: 'laser',     b: 'orbital',   result: 'fusion_gyro' },
  { a: 'laser',     b: 'arc',       result: 'fusion_prism' },
  { a: 'shockwave', b: 'orbital',   result: 'fusion_singularity' },
  { a: 'pulse',     b: 'laser',     result: 'fusion_railgun' },
  { a: 'blade',     b: 'saw',       result: 'fusion_vortex' },
  { a: 'mortar',    b: 'seeker',    result: 'fusion_meteor' },
  { a: 'spear',     b: 'shockwave', result: 'fusion_quake' }
);

GEN1_BASE_WEAPONS.forEach(id => {
  if (WEAPONS[id]) WEAPONS[id].dmg = Math.round(WEAPONS[id].dmg * 1.22);
});
