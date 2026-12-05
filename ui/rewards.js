// ==========================================
// LEVEL-UP BUFFS & 6-TIER CHEST SYSTEM (BROTATO STYLE)
// ==========================================
const BUFF_POOL = [
  { id: 'b_dmg',    name: 'Cường Hóa Hỏa Lực', key: 'dmgMult',     vals: [0.06, 0.11, 0.17, 0.24, 0.34, 0.48], icon: '⚔️', fmt: v => `+${Math.round(v * 100)}% Sát thương` },
  { id: 'b_aspd',   name: 'Ép Xung Nhịp Bắn',   key: 'atkSpeed',    vals: [0.06, 0.11, 0.16, 0.23, 0.32, 0.45], icon: '⚡', fmt: v => `+${Math.round(v * 100)}% Tốc đánh` },
  { id: 'b_hp',     name: 'Gia Cố Khung Giáp',   key: 'maxHp',       vals: [12, 22, 35, 52, 75, 110],            icon: '❤️', fmt: v => `+${v} Máu tối đa` },
  { id: 'b_armor',  name: 'Tấm Chắn Nano',       key: 'armor',       vals: [1, 2, 3, 5, 7, 10],                  icon: '🛡️', fmt: v => `+${v} Giáp` },
  { id: 'b_regen',  name: 'Tái Tạo Mạch',        key: 'regen',       vals: [1, 2, 3.5, 5, 7.5, 11],              icon: '💚', fmt: v => `+${v} Hồi máu/giây` },
  { id: 'b_lifest', name: 'Hút Năng Lượng',      key: 'lifesteal',   vals: [0.02, 0.04, 0.06, 0.09, 0.13, 0.18], icon: '🩸', fmt: v => `+${Math.round(v * 100)}% Hút máu` },
  { id: 'b_spd',    name: 'Động Cơ Xung',        key: 'speed',       vals: [12, 22, 34, 48, 65, 85],             icon: '👟', fmt: v => `+${v} Tốc chạy` },
  { id: 'b_critc',  name: 'Kính Ngắm Tử Thần',   key: 'critChance',  vals: [0.04, 0.07, 0.11, 0.16, 0.22, 0.30], icon: '🎯', fmt: v => `+${Math.round(v * 100)}% Chí mạng` },
  { id: 'b_critd',  name: 'Lõi Khuếch Đại CM',   key: 'critDmg',     vals: [0.10, 0.16, 0.22, 0.30, 0.40, 0.55], icon: '💥', fmt: v => `+${Math.round(v * 100)}% Sát thương CM` },
  { id: 'b_range',  name: 'Mở Rộng Tầm Quét',    key: 'rangeMult',   vals: [0.07, 0.13, 0.20, 0.28, 0.38, 0.52], icon: '📡', fmt: v => `+${Math.round(v * 100)}% Tầm đánh` },
  { id: 'b_area',   name: 'Bùng Nổ Diện Rộng',   key: 'areaMult',    vals: [0.07, 0.13, 0.20, 0.28, 0.38, 0.52], icon: '🌀', fmt: v => `+${Math.round(v * 100)}% Phạm vi vùng` },
  { id: 'b_data',   name: 'Thuật Toán Khai Thác',key: 'dataMult',    vals: [0.08, 0.15, 0.23, 0.32, 0.44, 0.60], icon: '💎', fmt: v => `+${Math.round(v * 100)}% DATA & EXP` },
  { id: 'b_magnet', name: 'Nam Châm Từ Trường',  key: 'pickupRange', vals: [22, 40, 62, 88, 120, 155],           icon: '🧲', fmt: v => `+${v} Tầm hút vật phẩm` }
];

// Bảng tỉ lệ phẩm Module mở ra theo từng phẩm Rương (0: Trắng -> 5: Đỏ)
// Kể cả Rương Đỏ (tier 5) vẫn có 5% tỉ lệ ra Module Trắng!
const CHEST_LOOT_TABLE = [
  [62, 26,  9, 2.5, 0.4, 0.1], // Rương Trắng
  [32, 44, 17, 5.5, 1.2, 0.3], // Rương Xanh lá
  [16, 28, 38,  13,   4,   1], // Rương Xanh dương
  [ 9, 15, 26,  35,  12,   3], // Rương Tím
  [ 6,  9, 16,  27,  32,  10], // Rương Vàng
  [ 5,  6, 10,  19,  28,  32]  // Rương Đỏ (vẫn có 5% nổ ra đồ Trắng!)
];

function calcExpNext(level) {
  return Math.round(14 + (level - 1) * 9 + Math.pow(level - 1, 1.45) * 3);
}

function rollSixTier(wave, luckBonus = 0) {
  const w = Math.min(18, wave + luckBonus);
  const weights = [
    Math.max(12, 58 - w * 2.5), // Trắng
    26 + w * 0.3,               // Xanh lá
    10 + w * 0.9,               // Xanh dương
    4 + w * 0.7,                // Tím
    1.5 + w * 0.4,              // Vàng
    0.5 + w * 0.2               // Đỏ
  ];
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < 6; i++) {
    if ((r -= weights[i]) <= 0) return i;
  }
  return 0;
}

function rollModuleTierFromChest(chestTier) {
  const row = CHEST_LOOT_TABLE[Math.max(0, Math.min(5, chestTier))];
  let r = Math.random() * 100;
  for (let t = 0; t < 6; t++) {
    if ((r -= row[t]) <= 0) return t;
  }
  return 0;
}

function pickModuleForChest(state, chestTier) {
  const targetTier = rollModuleTierFromChest(chestTier);
  const availAll = MODULES.filter(m => (state.ownedMods[m.id] || 0) < m.maxCount);
  if (availAll.length === 0) return null;

  let pool = availAll.filter(m => m.tier === targetTier);
  if (pool.length === 0) {
    // Tìm module có phẩm gần nhất với targetTier
    availAll.sort((a, b) => Math.abs(a.tier - targetTier) - Math.abs(b.tier - targetTier));
    const bestDiff = Math.abs(availAll[0].tier - targetTier);
    pool = availAll.filter(m => Math.abs(m.tier - targetTier) === bestDiff);
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateBuffChoices(wave) {
  const pool = [...BUFF_POOL];
  const picks = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const buff = pool.splice(idx, 1)[0];
    const tier = rollSixTier(wave);
    picks.push({ buff, tier, val: buff.vals[tier] });
  }
  return picks;
}

// Gắn chỉ số Buff vĩnh viễn vào hàm recalcStats gốc
const _baseRecalcStats = recalcStats;
recalcStats = function(state) {
  _baseRecalcStats(state);
  if (!state.buffStats) state.buffStats = {};
  const b = state.buffStats, s = state.stats;
  if (b.maxHp) s.finalMaxHp = Math.round(s.finalMaxHp + b.maxHp);
  if (b.armor) s.armor = (s.armor || 0) + b.armor;
  if (b.regen) s.regen = +( (s.regen || 0) + b.regen ).toFixed(1);
  if (b.lifesteal) s.lifestealChance = Math.min(0.6, +( (s.lifestealChance || 0) + b.lifesteal ).toFixed(2));
  if (b.dmgMult) s.finalDmgMult = +(s.finalDmgMult + b.dmgMult).toFixed(2);
  if (b.atkSpeed) s.finalAtkSpeedMult = Math.min(2.2, +(s.finalAtkSpeedMult + b.atkSpeed).toFixed(2));
  if (b.speed) s.finalSpeed = Math.min(380, Math.round(s.finalSpeed + b.speed));
  if (b.critChance) s.finalCritChance = Math.min(0.65, +(s.finalCritChance + b.critChance).toFixed(2));
  if (b.critDmg) s.critDmg = Math.min(2.60, +(s.critDmg + b.critDmg).toFixed(2));
  if (b.rangeMult) s.finalRangeMult = +(s.finalRangeMult + b.rangeMult).toFixed(2);
  if (b.areaMult) s.finalAreaMult = +(s.finalAreaMult + b.areaMult).toFixed(2);
  if (b.dataMult) s.finalDataMult = +(s.finalDataMult + b.dataMult).toFixed(2);
  if (b.pickupRange) s.pickupRange = Math.round((s.pickupRange || 90) + b.pickupRange);
};

// Luồng kết thúc đợt: 1. Tăng cấp (Buff) -> 2. Mở Rương (Module) -> 3. Shop
function beginPostWaveFlow(state) {
  state.mode = 'reward';
  state.myReady = false;
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('dashBtn').classList.add('hidden');
  document.getElementById('shopScreen').classList.add('hidden');

  if (state.pendingLevelUps > 0) {
    renderLevelUpStep(state);
  } else if (state.pendingChests.length > 0) {
    renderChestStep(state);
  } else {
    document.getElementById('rewardModal').classList.add('hidden');
    openShopUI(state);
  }
}

function renderLevelUpStep(state) {
  const modal = document.getElementById('rewardModal');
  modal.classList.remove('hidden');
  document.getElementById('rewardStepBadge').textContent = `ƯU TIÊN 1 • CÒN ${state.pendingLevelUps} CẤP`;
  document.getElementById('rewardData').textContent = state.data;
  document.getElementById('rewardTitle').textContent = `TĂNG CẤP! CHỌN 1 BUFF CHỈ SỐ`;
  document.getElementById('rewardSub').textContent = `Buff cộng thẳng vào chỉ số gốc (6 phẩm Trắng ➔ Đỏ), không tốn ô Module.`;

  const body = document.getElementById('rewardBody');
  const actions = document.getElementById('rewardActions');
  body.innerHTML = '';
  actions.innerHTML = '';

  const choices = generateBuffChoices(state.wave);
  choices.forEach(ch => {
    const t = TIERS[ch.tier];
    const card = document.createElement('div');
    card.className = 'buff-card';
    card.style.borderColor = t.color;
    card.style.background = `linear-gradient(135deg, ${t.color}1a, rgba(14,20,38,0.96))`;
    card.innerHTML = `
      <div class="buff-ico" style="background:${t.color}24;border:1px solid ${t.color}">${ch.buff.icon}</div>
      <div class="buff-info">
        <div class="buff-tier" style="color:${t.color}">PHẨM ${t.name}</div>
        <div class="buff-name">${ch.buff.name}</div>
        <div class="buff-val" style="color:${t.color}">${ch.buff.fmt(ch.val)}</div>
      </div>
    `;
    card.onclick = () => {
      state.buffStats[ch.buff.key] = (state.buffStats[ch.buff.key] || 0) + ch.val;
      recalcStats(state);
      state.pendingLevelUps--;
      beginPostWaveFlow(state);
    };
    body.appendChild(card);
  });

  const rerollCost = 4 + state.wave * 2;
  const rerollBtn = document.createElement('button');
  rerollBtn.className = 'btn-reroll';
  rerollBtn.style.width = '100%';
  rerollBtn.textContent = `ĐỔI 3 BUFF KHÁC (${rerollCost} DATA)`;
  rerollBtn.onclick = () => {
    if (state.data < rerollCost) return;
    state.data -= rerollCost;
    renderLevelUpStep(state);
  };
  actions.appendChild(rerollBtn);
}

function renderChestStep(state) {
  const modal = document.getElementById('rewardModal');
  modal.classList.remove('hidden');
  const chest = state.pendingChests[0];
  const ct = TIERS[chest.tier];
  document.getElementById('rewardStepBadge').textContent = `ƯU TIÊN 2 • RƯƠNG (${state.pendingChests.length} CÒN LẠI)`;
  document.getElementById('rewardData').textContent = state.data;
  document.getElementById('rewardTitle').textContent = `MỞ RƯƠNG ${ct.name.toUpperCase()}`;
  document.getElementById('rewardSub').textContent = `Chọn LẤY module vào kho hoặc TIÊU HỦY để thu hồi DATA.`;

  const body = document.getElementById('rewardBody');
  const actions = document.getElementById('rewardActions');
  body.innerHTML = '';
  actions.innerHTML = '';

  const mod = pickModuleForChest(state, chest.tier);
  if (!mod) {
    const bonusData = 15 + chest.tier * 8;
    body.innerHTML = `<div class="chest-reveal" style="border-color:${ct.color}"><div class="chest-mod-name">ĐÃ MAX TOÀN BỘ MODULE!</div><div class="chest-mod-desc">Quy đổi rương thành +${bonusData} DATA.</div></div>`;
    const okBtn = document.createElement('button');
    okBtn.className = 'btn-take';
    okBtn.textContent = `NHẬN +${bonusData} DATA`;
    okBtn.onclick = () => { state.data += bonusData; state.pendingChests.shift(); beginPostWaveFlow(state); };
    actions.appendChild(okBtn);
    return;
  }

  const mt = TIERS[mod.tier];
  const owned = state.ownedMods[mod.id] || 0;
  const recycleVal = Math.max(4, Math.round(mod.cost * 0.55));

  body.innerHTML = `
    <div class="chest-reveal" style="border-color:${mt.color};box-shadow:0 0 20px ${mt.color}33">
      <div class="chest-badge" style="background:${ct.color}25;color:${ct.color};border:1px solid ${ct.color}">RƯƠNG ${ct.name.toUpperCase()} ➔ MODULE ${mt.name.toUpperCase()}</div>
      <div class="chest-mod-icon">${mod.icon}</div>
      <div class="chest-mod-name" style="color:${mt.color}">${mod.name}</div>
      <div class="chest-mod-desc">${mod.desc}</div>
      <div class="chest-mod-own">Đang sở hữu: ${owned} / ${mod.maxCount}</div>
    </div>
  `;

  const takeBtn = document.createElement('button');
  takeBtn.className = 'btn-take';
  takeBtn.textContent = `LẤY MODULE ✓`;
  takeBtn.onclick = () => {
    state.ownedMods[mod.id] = (state.ownedMods[mod.id] || 0) + 1;
    recalcStats(state);
    state.pendingChests.shift();
    beginPostWaveFlow(state);
  };

  const recBtn = document.createElement('button');
  recBtn.className = 'btn-recycle';
  recBtn.textContent = `TIÊU HỦY (+${recycleVal} DATA)`;
  recBtn.onclick = () => {
    state.data += recycleVal;
    state.pendingChests.shift();
    beginPostWaveFlow(state);
  };

  actions.appendChild(takeBtn);
  actions.appendChild(recBtn);
}
