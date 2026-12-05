let selectedStarter = 'shockwave';
let selectedWeaponSlot = null;

const STARTER_META = {
  orbital:   { tag: 'CẬN CHIẾN • QUAY',  dmg: 60, spd: 85 },
  shockwave: { tag: 'CẬN CHIẾN • NỔ',    dmg: 85, spd: 35 },
  blade:     { tag: 'CẬN CHIẾN • CHÉM',  dmg: 88, spd: 60 },
  saw:       { tag: 'CẬN CHIẾN • XOÁY',  dmg: 52, spd: 96 },
  spear:     { tag: 'CẬN CHIẾN • ĐÂM',   dmg: 92, spd: 55 },
  laser:     { tag: 'ĐÁNH XA • XUYÊN',   dmg: 75, spd: 50 },
  pulse:     { tag: 'ĐÁNH XA • TỈA',     dmg: 55, spd: 95 },
  arc:       { tag: 'ĐÁNH XA • SÉT',     dmg: 65, spd: 65 },
  mortar:    { tag: 'ĐÁNH XA • PHÁO',    dmg: 95, spd: 32 },
  seeker:    { tag: 'ĐÁNH XA • ĐUỔI',    dmg: 62, spd: 75 }
};

function getWeaponSVG(id, color = '#00f3ff', size = 20) {
  const paths = {
    orbital:            '<circle cx="12" cy="12" r="2.5"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-30 12 12)"/>',
    shockwave:          '<circle cx="12" cy="12" r="2.5"/><circle cx="12" cy="12" r="6.5" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="10" stroke-dasharray="4 3"/>',
    blade:              '<path d="M4 19c4-9 11-14 16-15-1 5-6 12-15 16l-1-1z"/><path d="M5 15l4 4"/>',
    saw:                '<circle cx="12" cy="12" r="5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9l2.1 2.1m10 10l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/>',
    spear:              '<path d="M4 20L19 5M14 4h6v6M8 12l4 4"/>',
    laser:              '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
    pulse:              '<path d="M3 12h13m0 0l-4-4m4 4l-4 4M20 7v10"/>',
    arc:                '<path d="M3 17l5-9 4 6 8-11M16 3h4v4"/>',
    mortar:             '<circle cx="12" cy="13" r="6"/><path d="M12 7V3m-3 2l3-2 3 2M7 18l-2 3m12-3l2 3"/>',
    seeker:             '<path d="M12 2l4 7-4 13-4-13 4-7z"/><path d="M8 13l-4 3m12-3l4 3"/>',
    fusion_gyro:        '<circle cx="12" cy="12" r="3"/><path d="M3 3l18 18M21 3L3 21"/>',
    fusion_prism:       '<polygon points="12,2 21,9 17,21 7,21 3,9"/><circle cx="12" cy="12" r="2"/>',
    fusion_singularity: '<circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 3a9 9 0 0 1 9 9M12 21a9 9 0 0 1-9-9"/>',
    fusion_railgun:     '<path d="M2 9h16l4 3-4 3H2zm4 3h12"/>',
    fusion_vortex:      '<circle cx="12" cy="12" r="8" stroke-dasharray="5 3"/><path d="M12 2v20M2 12h20"/>',
    fusion_meteor:      '<path d="M19 5L5 19M15 4h5v5"/><circle cx="7" cy="17" r="4"/>',
    fusion_quake:       '<path d="M12 2v16M7 13l5 5 5-5M3 21h18"/>'
  };
  const body = paths[id] || '<circle cx="12" cy="12" r="7"/>';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 5px ${color});">${body}</svg>`;
}

function initStarterPicker() {
  const wrap = document.getElementById('starterList');
  wrap.innerHTML = '';
  BASE_WEAPON_IDS.forEach(id => {
    const w = WEAPONS[id], m = STARTER_META[id];
    const accent = w.isMelee ? '#ffae00' : '#00f3ff';
    const div = document.createElement('div');
    div.className = 'starter-card' + (selectedStarter === id ? ' active' : '');
    div.innerHTML = `
      <div class="sc-top">
        <div class="sc-icon-box" style="border-color:${accent}55;background:${accent}14">${getWeaponSVG(id, accent, 18)}</div>
        <div><div class="sc-title">${w.name}</div><div class="sc-tag ${w.isMelee ? 'melee' : 'ranged'}">${m.tag}</div></div>
      </div>
      <div class="sc-desc">${w.desc}</div>
      <div class="sc-bars">
        <div class="sc-bar-wrap">DMG<div class="sc-bar"><i style="width:${m.dmg}%;background:${accent}"></i></div></div>
        <div class="sc-bar-wrap">TỐC<div class="sc-bar"><i style="width:${m.spd}%;background:#39ff14"></i></div></div>
      </div>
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
  return r < 10 ? 0 : r < 32 ? 1 : r < 60 ? 2 : r < 84 ? 3 : r < 96 ? 4 : 5;
}

function calcWavePrice(baseCost, tierMult, wave) {
  return Math.round(baseCost * tierMult * (1 + (wave - 1) * 0.14) + (wave - 1) * 2.5);
}

function generateSingleOffer(state) {
  const wave = state.wave;
  const maxTier = wave <= 2 ? 1 : wave <= 4 ? 2 : wave <= 7 ? 3 : wave <= 10 ? 4 : 5;
  const availMods = MODULES.filter(m => m.tier <= maxTier && (state.ownedMods[m.id] || 0) < m.maxCount);
  if (availMods.length === 0 || Math.random() < 0.44) {
    const id = BASE_WEAPON_IDS[Math.floor(Math.random() * BASE_WEAPON_IDS.length)];
    const tier = Math.min(4, rollShopTier(wave));
    return { kind: 'weapon', id, tier, cost: calcWavePrice(WEAPONS[id].baseCost, TIERS[tier].costMult, wave), bought: false, locked: false };
  }
  const mod = availMods[Math.floor(Math.random() * availMods.length)];
  const owned = state.ownedMods[mod.id] || 0;
  return { kind: 'module', id: mod.id, tier: mod.tier, cost: calcWavePrice(mod.cost, 1 + owned * 0.25, wave), bought: false, locked: false };
}

function openShopUI(state) {
  state.mode = 'shop';
  selectedWeaponSlot = null;
  state.rerollCost = 6 + state.wave * 3;
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('dashBtn').classList.add('hidden');
  document.getElementById('rewardModal').classList.add('hidden');
  document.getElementById('shopScreen').classList.remove('hidden');
  document.getElementById('shopTitle').textContent = `WAVE ${state.wave} • SHOP`;
  document.getElementById('nextWaveBtn').textContent = NET.isActive() ? `SẴN SÀNG WAVE ${state.wave + 1} ▶` : `VÀO WAVE ${state.wave + 1} ▶`;

  state.shopOffers = [0, 1, 2].map(i => {
    const old = state.shopOffers[i];
    return (old && old.locked && !old.bought) ? old : generateSingleOffer(state);
  });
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
  const s = state.stats, rotSec = ((Math.PI * 2) / s.finalRotSpeed).toFixed(1);
  document.getElementById('statsDrawer').innerHTML = `
    <div class="stat-item"><span>Cấp độ / Máu:</span><b>LV.${state.level} / ${s.finalMaxHp} HP</b></div>
    <div class="stat-item"><span>Giáp / Hồi / Hút:</span><b>${s.armor} / +${s.regen}/s / ${Math.round(s.lifestealChance * 100)}%</b></div>
    <div class="stat-item"><span>ST Chung / Cận / Xa:</span><b>${Math.round(s.finalDmgMult * 100)}% / ${Math.round(s.finalMeleeMult * 100)}% / ${Math.round(s.finalRangedMult * 100)}%</b></div>
    <div class="stat-item"><span>Tốc đánh (Max 250%):</span><b>${Math.round(s.finalAtkSpeedMult * 100)}%</b></div>
    <div class="stat-item"><span>Tốc chạy / Phản đòn:</span><b>${s.finalSpeed} / ${s.thornsDmg} DMG</b></div>
    <div class="stat-item"><span>Vòng quay / Xuyên:</span><b>${rotSec}s / +${s.pierceBonus}</b></div>
    <div class="stat-item"><span>Chí mạng (Max 75%):</span><b>${Math.round(s.finalCritChance * 100)}% (x${s.critDmg.toFixed(1)})</b></div>
    <div class="stat-item"><span>DATA & EXP / Quái:</span><b>${Math.round(s.finalDataMult * 100)}% / ${Math.round(s.finalEnemyCountMult * 100)}%</b></div>
  `;
}

function canFusePair(state, itemA, itemB) {
  if (!itemA || !itemB || itemA.tier !== 4 || itemB.tier !== 4) return null;
  const recipe = findFusionRecipe(itemA.id, itemB.id);
  if (!recipe) return null;
  const fusions = state.weapons.filter(w => w && WEAPONS[w.id].isFusion);
  return (fusions.length < 2 && !fusions.some(w => w.id === recipe.result)) ? recipe : null;
}

function renderWeaponSlots(state) {
  const wrap = document.getElementById('weaponSlots');
  wrap.innerHTML = '';
  for (let i = 0; i < 6; i++) {
    const item = state.weapons[i];
    const div = document.createElement('div');
    const canMerge = item && state.weapons.some((o, j) => i !== j && o && ((item.id === o.id && item.tier === o.tier && item.tier < 5) || canFusePair(state, item, o)));
    div.className = 'w-slot' + (item ? ' filled' : '') + (selectedWeaponSlot === i ? ' selected' : '') + (canMerge ? ' can-merge' : '');
    if (item) {
      const w = WEAPONS[item.id], t = TIERS[item.tier];
      div.style.borderColor = t.color; div.style.background = `${t.color}18`;
      div.innerHTML = `<div class="w-slot-icon">${getWeaponSVG(item.id, t.color, 18)}</div><div class="w-slot-name" style="color:${t.color}">${w.name}</div>`;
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
  const mergeBtn = document.getElementById('mergeBtn'), fusionBtn = document.getElementById('fusionBtn'), sellBtn = document.getElementById('sellBtn');
  mergeBtn.classList.add('hidden'); fusionBtn.classList.add('hidden'); sellBtn.classList.add('hidden');

  const fusionCount = state.weapons.filter(w => w && WEAPONS[w.id].isFusion).length;
  if (selectedWeaponSlot === null || !state.weapons[selectedWeaponSlot]) {
    infoEl.textContent = `Fusion: ${fusionCount}/2 • Bấm 🔓 KHÓA trên thẻ để giữ đồ sang wave sau.`;
    return;
  }

  const idx = selectedWeaponSlot, item = state.weapons[idx], w = WEAPONS[item.id], t = TIERS[item.tier];
  const typeMult = w.isMelee ? state.stats.finalMeleeMult : state.stats.finalRangedMult;
  const estDmg = Math.round(w.dmg * t.mult * state.stats.finalDmgMult * typeMult);
  infoEl.innerHTML = `<b style="color:${t.color}">${w.name} [${t.name}]</b> (${w.isMelee ? 'Cận' : 'Xa'}) • DMG: ${estDmg}`;

  const sameIdx = state.weapons.findIndex((o, j) => j !== idx && o && o.id === item.id && o.tier === item.tier && o.tier < 5);
  if (sameIdx !== -1) {
    mergeBtn.textContent = `GHÉP ${TIERS[item.tier + 1].name.toUpperCase()}`;
    mergeBtn.classList.remove('hidden');
    mergeBtn.onclick = () => { state.weapons[idx].tier += 1; state.weapons[sameIdx] = null; selectedWeaponSlot = idx; renderShopAll(state); };
  }

  if (item.tier === 4) {
    const fuseIdx = state.weapons.findIndex((o, j) => j !== idx && canFusePair(state, item, o));
    if (fuseIdx !== -1) {
      const recipe = findFusionRecipe(item.id, state.weapons[fuseIdx].id);
      fusionBtn.textContent = `FUSION: ${WEAPONS[recipe.result].name.toUpperCase()}`;
      fusionBtn.classList.remove('hidden');
      fusionBtn.onclick = () => { state.weapons[idx] = { id: recipe.result, tier: 5 }; state.weapons[fuseIdx] = null; selectedWeaponSlot = idx; renderShopAll(state); };
    }
  }

  const sellVal = Math.max(3, Math.round(w.baseCost * t.costMult * 0.45));
  sellBtn.textContent = `BÁN +${sellVal}`;
  sellBtn.classList.remove('hidden');
  sellBtn.onclick = () => { state.data += sellVal; state.weapons[idx] = null; selectedWeaponSlot = null; renderShopAll(state); };
}

function renderModuleStrip(state) {
  const drawer = document.getElementById('modsDrawer');
  let total = 0, html = '';
  for (const id in state.ownedMods) {
    const cnt = state.ownedMods[id];
    if (!cnt) continue;
    total += cnt;
    const mod = MODULES.find(m => m.id === id), t = TIERS[mod.tier];
    html += `<div class="mod-drawer-item" style="border-color:${t.color}66"><div class="mod-drawer-top" style="color:${t.color}"><span>${mod.icon} ${mod.name}</span><span>${cnt}/${mod.maxCount}</span></div><div class="mod-drawer-desc">${mod.desc}</div></div>`;
  }
  const countEl = document.getElementById('modCount');
  if (countEl) countEl.textContent = total;
  if (drawer) {
    drawer.innerHTML = total ? `<div style="font-size:10px;font-weight:900;color:#bf5af2;margin-bottom:6px;">MODULE ĐÃ CÀI (${total})</div><div class="mod-drawer-grid">${html}</div>` : `<div style="font-size:10.5px;color:#9ab0d6;text-align:center;padding:8px;">Chưa cài module nào. Mua thẻ Module bên dưới để kích hoạt!</div>`;
  }
  const modBtn = document.getElementById('toggleModsBtn');
  if (modBtn && !modBtn.dataset.bound) {
    modBtn.dataset.bound = '1';
    modBtn.onclick = () => {
      const sd = document.getElementById('statsDrawer');
      if (sd) sd.classList.add('hidden');
      if (drawer) drawer.classList.toggle('hidden');
    };
    const statBtn = document.getElementById('toggleStatsBtn');
    if (statBtn) statBtn.addEventListener('click', () => { if (drawer) drawer.classList.add('hidden'); });
  }
}

function renderShopCards(state) {
  const wrap = document.getElementById('shopCards');
  wrap.innerHTML = '';
  state.shopOffers.forEach(off => {
    const def = off.kind === 'weapon' ? WEAPONS[off.id] : MODULES.find(m => m.id === off.id);
    const t = TIERS[off.tier];
    const isModMax = off.kind === 'module' && (state.ownedMods[off.id] || 0) >= def.maxCount;
    const iconHTML = off.kind === 'weapon' ? getWeaponSVG(off.id, t.color, 24) : def.icon;
    const isLocked = off.locked && !off.bought && !isModMax;
    const tagText = off.kind === 'weapon' ? (def.isMelee ? 'CẬN CHIẾN' : 'ĐÁNH XA') : `MOD ${state.ownedMods[off.id] || 0}/${def.maxCount}`;
    const card = document.createElement('div');
    card.className = 'card' + ((off.bought || isModMax) ? ' bought' : '') + (isLocked ? ' is-locked' : '');
    card.style.borderColor = isLocked ? '#ffae00' : t.color;
    card.innerHTML = `
      <div class="card-top-row">
        <span class="card-tag" style="background:${t.color}22;color:${t.color}">${tagText}</span>
        <button class="lock-btn ${isLocked ? 'locked' : ''}">${isLocked ? '🔒 GIỮ' : '🔓 KHÓA'}</button>
      </div>
      <div class="card-icon">${iconHTML}</div>
      <div class="card-name" style="color:${t.color}">${def.name}</div>
      <div class="card-desc">${def.desc}</div>
      <div class="card-buy">${isModMax ? 'ĐÃ TỐI ĐA' : off.bought ? 'ĐÃ MUA' : off.cost + ' DATA'}</div>
    `;
    card.querySelector('.lock-btn').onclick = e => {
      e.stopPropagation();
      if (off.bought || isModMax) return;
      off.locked = !off.locked;
      renderShopCards(state);
    };
    card.onclick = () => {
      if (off.bought || isModMax || state.data < off.cost) return;
      if (off.kind === 'weapon') {
        const emptyIdx = state.weapons.findIndex(w => w === null);
        if (emptyIdx === -1) {
          const mergeIdx = state.weapons.findIndex(w => w && w.id === off.id && w.tier === off.tier && w.tier < 5);
          if (mergeIdx === -1) { document.getElementById('slotInfo').innerHTML = `<span style="color:#ff2a55">Lõi 6/6 đã đầy! Hãy ghép phẩm hoặc bán bớt.</span>`; return; }
          state.data -= off.cost; off.bought = true; off.locked = false; state.weapons[mergeIdx].tier += 1;
          renderShopAll(state); return;
        }
        state.data -= off.cost; off.bought = true; off.locked = false; state.weapons[emptyIdx] = { id: off.id, tier: off.tier };
      } else {
        state.data -= off.cost; off.bought = true; off.locked = false; state.ownedMods[off.id] = (state.ownedMods[off.id] || 0) + 1;
      }
      renderShopAll(state);
    };
    wrap.appendChild(card);
  });
}

function openWeaponInfo(id) {
  let modal = document.getElementById('weaponInfoModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'weaponInfoModal';
    modal.className = 'overlay hidden';
    document.body.appendChild(modal);
  }
  const w = WEAPONS[id], meta = STARTER_META[id];
  const accent = w.isMelee ? '#ffae00' : '#00f3ff';
  const isPicked = selectedStarter === id;
  modal.innerHTML = `
    <div class="wi-box" style="border-color:${accent}">
      <div class="wi-head">
        <div class="wi-ico" style="border-color:${accent}66;background:${accent}18">${getWeaponSVG(id, accent, 24)}</div>
        <div>
          <div style="font-size:14px;font-weight:900;color:#fff;">${w.name}</div>
          <div class="sc-tag ${w.isMelee ? 'melee' : 'ranged'}">${meta.tag}</div>
        </div>
      </div>
      <div class="wi-desc">${w.desc}</div>
      <div class="wi-grid">
        <div class="wi-stat"><span>Sát thương:</span><b>${w.dmg}</b></div>
        <div class="wi-stat"><span>Hồi chiêu:</span><b>${w.cd}s</b></div>
        <div class="wi-stat"><span>Tầm đánh:</span><b>${w.range}</b></div>
        <div class="wi-stat"><span>Giá shop:</span><b>${w.baseCost} DATA</b></div>
      </div>
      <div class="sc-bars">
        <div class="sc-bar-wrap">SÁT THƯƠNG<div class="sc-bar"><i style="width:${meta.dmg}%;background:${accent}"></i></div></div>
        <div class="sc-bar-wrap">TỐC ĐỘ<div class="sc-bar"><i style="width:${meta.spd}%;background:#39ff14"></i></div></div>
      </div>
      <div class="wi-actions">
        <button id="wiCloseBtn" class="cyber-btn cyan" style="flex:1;padding:10px;">ĐÓNG</button>
        <button id="wiPickBtn" class="btn-main" style="flex:2;padding:10px;font-size:11.5px;">${isPicked ? 'ĐANG CHỌN ✓' : 'CHỌN VŨ KHÍ NÀY'}</button>
      </div>
    </div>
  `;
  modal.classList.remove('hidden');
  document.getElementById('wiCloseBtn').onclick = () => modal.classList.add('hidden');
  document.getElementById('wiPickBtn').onclick = () => {
    selectedStarter = id;
    modal.classList.add('hidden');
    initStarterPicker();
  };
}

initStarterPicker = function() {
  const wrap = document.getElementById('starterList');
  if (!wrap) return;
  wrap.innerHTML = '';
  BASE_WEAPON_IDS.forEach(id => {
    const w = WEAPONS[id], meta = STARTER_META[id];
    const accent = w.isMelee ? '#ffae00' : '#00f3ff';
    const active = selectedStarter === id;
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'w-mini-tile' + (active ? ' active' : '');
    tile.style.borderColor = active ? accent : `${accent}44`;
    if (active) tile.style.boxShadow = `0 0 10px ${accent}55, inset 0 0 6px ${accent}22`;
    tile.innerHTML = `
      <div class="wmt-top">
        ${getWeaponSVG(id, active ? accent : '#c8d8f8', 15)}
        <span class="wmt-type" style="color:${accent};background:${accent}1a">${w.isMelee ? 'CẬN' : 'XA'}</span>
      </div>
      <div class="wmt-name" style="color:${active ? accent : '#fff'}">${w.name}</div>
      <div class="wmt-bars">
        <div class="wmt-bar"><i style="width:${meta.dmg}%;background:${accent}"></i></div>
        <div class="wmt-bar"><i style="width:${meta.spd}%;background:#39ff14"></i></div>
      </div>
    `;
    tile.onclick = () => openWeaponInfo(id);
    wrap.appendChild(tile);
  });
};
