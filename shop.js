let selectedStarter = 'shockwave';
let selectedWeaponSlot = null;

function initStarterPicker() {
  const wrap = document.getElementById('starterList');
  wrap.innerHTML = '';
  BASE_WEAPON_IDS.forEach(id => {
    const w = WEAPONS[id];
    const div = document.createElement('div');
    div.className = 'starter-card' + (selectedStarter === id ? ' active' : '');
    div.innerHTML = `
      <div style="font-size:24px;margin-bottom:4px;">${w.icon}</div>
      <div style="font-size:11px;font-weight:900;color:#00f3ff;">${w.name}</div>
      <div style="font-size:8.5px;color:#9fb0d1;margin-top:3px;line-height:1.25;">${w.desc}</div>
    `;
    div.onclick = () => { selectedStarter = id; initStarterPicker(); };
    wrap.appendChild(div);
  });
}

function rollShopTier(wave) {
  const r = Math.random() * 100;
  if (wave <= 2) return r < 82 ? 0 : 1;
  if (wave <= 4) return r < 55 ? 0 : r < 90 ? 1 : 2;
  if (wave <= 7) return r < 35 ? 0 : r < 70 ? 1 : r < 92 ? 2 : 3;
  if (wave <= 11) return r < 20 ? 0 : r < 50 ? 1 : r < 80 ? 2 : r < 95 ? 3 : 4;
  return r < 10 ? 0 : r < 35 ? 1 : r < 65 ? 2 : r < 88 ? 3 : 4;
}

function calcWavePrice(baseCost, tierMult, wave) {
  // Giá shop tăng dần theo wave (lạm phát +14%/wave + phụ phí wave)
  const waveScale = 1 + (wave - 1) * 0.14;
  return Math.round(baseCost * tierMult * waveScale + (wave - 1) * 2.5);
}

function generateSingleOffer(state) {
  const wave = state.wave;
  const maxTier = wave <= 2 ? 1 : wave <= 5 ? 2 : wave <= 8 ? 3 : 4;
  const availMods = MODULES.filter(m => m.tier <= maxTier && (state.ownedMods[m.id] || 0) < m.maxCount);

  const isWeapon = availMods.length === 0 || Math.random() < 0.45;
  if (isWeapon) {
    const id = BASE_WEAPON_IDS[Math.floor(Math.random() * BASE_WEAPON_IDS.length)];
    const tier = rollShopTier(wave);
    const w = WEAPONS[id];
    const cost = calcWavePrice(w.baseCost, TIERS[tier].costMult, wave);
    return { kind: 'weapon', id, tier, cost, bought: false, locked: false };
  } else {
    const mod = availMods[Math.floor(Math.random() * availMods.length)];
    const owned = state.ownedMods[mod.id] || 0;
    const cost = calcWavePrice(mod.cost, 1 + owned * 0.25, wave);
    return { kind: 'module', id: mod.id, tier: mod.tier, cost, bought: false, locked: false };
  }
}

function openShopUI(state) {
  state.mode = 'shop';
  selectedWeaponSlot = null;
  state.rerollCost = 6 + state.wave * 3;

  document.getElementById('hud').classList.add('hidden');
  document.getElementById('dashBtn').classList.add('hidden');
  document.getElementById('shopScreen').classList.remove('hidden');
  document.getElementById('shopTitle').textContent = `WAVE ${state.wave} HOÀN TẤT`;
  document.getElementById('nextWaveBtn').textContent = `VÀO WAVE ${state.wave + 1} ▶`;

  const nextOffers = [];
  for (let i = 0; i < 3; i++) {
    const old = state.shopOffers[i];
    if (old && old.locked && !old.bought) {
      nextOffers.push(old);
    } else {
      nextOffers.push(generateSingleOffer(state));
    }
  }
  state.shopOffers = nextOffers;
  renderShopAll(state);
}

function renderShopAll(state) {
  recalcStats(state);
  document.getElementById('shopData').textContent = state.data;
  document.getElementById('rerollBtn').textContent = `ĐỔI (${state.rerollCost})`;
  renderStatsDrawer(state);
  renderWeaponSlots(state);
  renderModuleStrip(state);
  renderShopCards(state);
}

function renderStatsDrawer(state) {
  const s = state.stats;
  const rotSec = ((Math.PI * 2) / s.finalRotSpeed).toFixed(1);
  document.getElementById('statsDrawer').innerHTML = `
    <div class="stat-item"><span>Máu / Giáp:</span><b>${s.finalMaxHp} / ${s.armor}</b></div>
    <div class="stat-item"><span>Hồi / Hút máu:</span><b>+${s.regen}/s / ${Math.round(s.lifestealChance * 100)}%</b></div>
    <div class="stat-item"><span>Sát thương:</span><b>${Math.round(s.finalDmgMult * 100)}%</b></div>
    <div class="stat-item"><span>Tốc đánh (Max 220%):</span><b>${Math.round(s.finalAtkSpeedMult * 100)}%</b></div>
    <div class="stat-item"><span>Tốc chạy (Max 380):</span><b>${s.finalSpeed}</b></div>
    <div class="stat-item"><span>Vòng quay (Min 3.0s):</span><b>${rotSec}s/vòng</b></div>
    <div class="stat-item"><span>Chí mạng (Max 65%):</span><b>${Math.round(s.finalCritChance * 100)}% (x${s.critDmg.toFixed(1)})</b></div>
    <div class="stat-item"><span>DATA / Quái:</span><b>${Math.round(s.finalDataMult * 100)}% / ${Math.round(s.finalEnemyCountMult * 100)}%</b></div>
  `;
}

function canFusePair(state, itemA, itemB) {
  if (!itemA || !itemB || itemA.tier !== 4 || itemB.tier !== 4) return null;
  const recipe = findFusionRecipe(itemA.id, itemB.id);
  if (!recipe) return null;
  const fusions = state.weapons.filter(w => w && WEAPONS[w.id].isFusion);
  if (fusions.length >= 2) return null;
  if (fusions.some(w => w.id === recipe.result)) return null;
  return recipe;
}

function renderWeaponSlots(state) {
  const wrap = document.getElementById('weaponSlots');
  wrap.innerHTML = '';

  for (let i = 0; i < 6; i++) {
    const item = state.weapons[i];
    const div = document.createElement('div');
    let canMerge = false;
    if (item) {
      canMerge = state.weapons.some((other, j) => {
        if (i === j || !other) return false;
        if (item.id === other.id && item.tier === other.tier && item.tier < 5) return true;
        if (canFusePair(state, item, other)) return true;
        return false;
      });
    }

    div.className = 'w-slot' + (item ? ' filled' : '') +
      (selectedWeaponSlot === i ? ' selected' : '') + (canMerge ? ' can-merge' : '');

    if (item) {
      const w = WEAPONS[item.id];
      const t = TIERS[item.tier];
      div.style.borderColor = t.color;
      div.style.background = `${t.color}18`;
      div.innerHTML = `<div class="w-slot-icon">${w.icon}</div><div class="w-slot-name" style="color:${t.color}">${w.name}</div>`;
    } else {
      div.innerHTML = `<span style="color:#384663;font-size:12px;">+</span>`;
    }
    div.onclick = () => { selectedWeaponSlot = (selectedWeaponSlot === i) ? null : i; renderWeaponSlots(state); };
    wrap.appendChild(div);
  }
  updateSlotActionBar(state);
}

function updateSlotActionBar(state) {
  const infoEl = document.getElementById('slotInfo');
  const mergeBtn = document.getElementById('mergeBtn');
  const fusionBtn = document.getElementById('fusionBtn');
  const sellBtn = document.getElementById('sellBtn');

  mergeBtn.classList.add('hidden');
  fusionBtn.classList.add('hidden');
  sellBtn.classList.add('hidden');

  const fusionCount = state.weapons.filter(w => w && WEAPONS[w.id].isFusion).length;
  if (selectedWeaponSlot === null || !state.weapons[selectedWeaponSlot]) {
    infoEl.textContent = `Fusion đang dùng: ${fusionCount}/2 (Tối đa 1 loại/trận). Chạm chip để ghép hoặc bán.`;
    return;
  }

  const idx = selectedWeaponSlot;
  const item = state.weapons[idx];
  const w = WEAPONS[item.id];
  const t = TIERS[item.tier];
  const dmgEst = Math.round(w.dmg * t.mult * state.stats.finalDmgMult);
  infoEl.innerHTML = `<b style="color:${t.color}">${w.name} [${t.name}]</b> • DMG: ${dmgEst}`;

  const sameIdx = state.weapons.findIndex((o, j) => j !== idx && o && o.id === item.id && o.tier === item.tier && o.tier < 5);
  if (sameIdx !== -1) {
    mergeBtn.textContent = `GHÉP ${TIERS[item.tier + 1].name.toUpperCase()}`;
    mergeBtn.classList.remove('hidden');
    mergeBtn.onclick = () => {
      state.weapons[idx].tier += 1;
      state.weapons[sameIdx] = null;
      selectedWeaponSlot = idx;
      renderShopAll(state);
    };
  }

  if (item.tier === 4) {
    const fuseIdx = state.weapons.findIndex((o, j) => j !== idx && canFusePair(state, item, o));
    if (fuseIdx !== -1) {
      const recipe = findFusionRecipe(item.id, state.weapons[fuseIdx].id);
      fusionBtn.textContent = `FUSION: ${WEAPONS[recipe.result].name.toUpperCase()}`;
      fusionBtn.classList.remove('hidden');
      fusionBtn.onclick = () => {
        state.weapons[idx] = { id: recipe.result, tier: 5 };
        state.weapons[fuseIdx] = null;
        selectedWeaponSlot = idx;
        renderShopAll(state);
      };
    }
  }

  const sellVal = Math.max(3, Math.round(w.baseCost * t.costMult * 0.45));
  sellBtn.textContent = `BÁN +${sellVal}`;
  sellBtn.classList.remove('hidden');
  sellBtn.onclick = () => {
    state.data += sellVal;
    state.weapons[idx] = null;
    selectedWeaponSlot = null;
    renderShopAll(state);
  };
}

function renderModuleStrip(state) {
  const strip = document.getElementById('moduleStrip');
  strip.innerHTML = '';
  let total = 0;
  for (const id in state.ownedMods) {
    const cnt = state.ownedMods[id];
    if (!cnt) continue;
    total += cnt;
    const mod = MODULES.find(m => m.id === id);
    const t = TIERS[mod.tier];
    const badge = document.createElement('div');
    badge.className = 'mod-badge';
    badge.style.borderColor = t.color;
    badge.style.color = t.color;
    badge.textContent = `${mod.icon} ${mod.name} ${cnt}/${mod.maxCount}`;
    strip.appendChild(badge);
  }
  document.getElementById('modCount').textContent = total;
}

function renderShopCards(state) {
  const wrap = document.getElementById('shopCards');
  wrap.innerHTML = '';

  state.shopOffers.forEach(off => {
    const def = off.kind === 'weapon' ? WEAPONS[off.id] : MODULES.find(m => m.id === off.id);
    const t = TIERS[off.tier];
    const isModMax = off.kind === 'module' && (state.ownedMods[off.id] || 0) >= def.maxCount;
    const tagText = off.kind === 'weapon' ? 'CHIP' : `MOD ${state.ownedMods[off.id] || 0}/${def.maxCount}`;

    const card = document.createElement('div');
    card.className = 'card' + ((off.bought || isModMax) ? ' bought' : '');
    card.style.borderColor = t.color;

    card.innerHTML = `
      <div class="card-top-row">
        <span class="card-tag" style="background:${t.color}22;color:${t.color}">${tagText}</span>
        <button class="lock-btn ${off.locked ? 'locked' : ''}">${off.locked ? '🔒' : '🔓'}</button>
      </div>
      <div class="card-icon">${def.icon}</div>
      <div class="card-name" style="color:${t.color}">${def.name}</div>
      <div class="card-desc">${def.desc}</div>
      <div class="card-buy">${isModMax ? 'ĐÃ TỐI ĐA' : off.bought ? 'ĐÃ MUA' : off.cost + ' DATA'}</div>
    `;

    card.querySelector('.lock-btn').onclick = e => {
      e.stopPropagation();
      off.locked = !off.locked;
      renderShopCards(state);
    };

    card.onclick = () => {
      if (off.bought || isModMax || state.data < off.cost) return;
      if (off.kind === 'weapon') {
        let emptyIdx = state.weapons.findIndex(w => w === null);
        if (emptyIdx === -1) {
          const mergeIdx = state.weapons.findIndex(w => w && w.id === off.id && w.tier === off.tier && w.tier < 5);
          if (mergeIdx === -1) {
            document.getElementById('slotInfo').innerHTML = `<span style="color:#ff2a55">Lõi 6/6 đã đầy! Hãy ghép phẩm hoặc bán bớt.</span>`;
            return;
          }
          state.data -= off.cost;
          off.bought = true;
          off.locked = false;
          state.weapons[mergeIdx].tier += 1;
          renderShopAll(state);
          return;
        }
        state.data -= off.cost;
        off.bought = true;
        off.locked = false;
        state.weapons[emptyIdx] = { id: off.id, tier: off.tier };
      } else {
        state.data -= off.cost;
        off.bought = true;
        off.locked = false;
        state.ownedMods[off.id] = (state.ownedMods[off.id] || 0) + 1;
      }
      renderShopAll(state);
    };
    wrap.appendChild(card);
  });
}
