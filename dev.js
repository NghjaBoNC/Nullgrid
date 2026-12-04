let _devState = null, _devTier = 0, _devModFilter = -1;

const _origRenderShopAll = renderShopAll;
renderShopAll = function(state) {
  _devState = state;
  _origRenderShopAll(state);
  ensureDevUI();
};

function ensureDevUI() {
  const shop = document.getElementById('shopScreen');
  if (shop && !document.getElementById('devCornerBtn')) {
    const btn = document.createElement('button');
    btn.id = 'devCornerBtn';
    btn.type = 'button';
    btn.className = 'dev-corner-btn';
    btn.textContent = 'DEV 🛠';
    btn.onclick = () => {
      document.getElementById('devModal').classList.remove('hidden');
      renderDevModal();
    };
    shop.appendChild(btn);
  }
  if (!document.getElementById('devModal')) {
    const modal = document.createElement('div');
    modal.id = 'devModal';
    modal.className = 'overlay hidden';
    modal.innerHTML = `
      <div class="lobby-box dev-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <h3 style="color:#ff2a55;font-size:13px;letter-spacing:0.6px;">🛠 DEV CODE // TEST & CÂN BẰNG</h3>
          <span id="devStatusBadge" style="font-size:10px;color:#39ff14;font-weight:900;"></span>
        </div>
        <div id="devBody" class="dev-body"></div>
        <button id="closeDevBtn" class="btn-main" style="width:100%;">ĐÓNG DEV PANEL</button>
      </div>
    `;
    document.body.appendChild(modal);
    document.getElementById('closeDevBtn').onclick = () => modal.classList.add('hidden');
  }
}

function devGiveWeapon(id, tier) {
  if (!_devState) return;
  let idx = _devState.weapons.findIndex(w => !w);
  if (idx === -1) idx = (typeof selectedWeaponSlot === 'number' && selectedWeaponSlot >= 0) ? selectedWeaponSlot : 0;
  _devState.weapons[idx] = { id, tier };
  renderShopAll(_devState);
  renderDevModal();
}

function devToggleMod(id) {
  if (!_devState) return;
  const mod = MODULES.find(m => m.id === id);
  if (!mod) return;
  const cur = _devState.ownedMods[id] || 0;
  if (cur < mod.maxCount) _devState.ownedMods[id] = cur + 1;
  else delete _devState.ownedMods[id];
  renderShopAll(_devState);
  renderDevModal();
}

function renderDevModal() {
  const body = document.getElementById('devBody');
  const badge = document.getElementById('devStatusBadge');
  if (!body || !_devState) return;
  badge.textContent = `W${_devState.wave} • LV.${_devState.level} • ${_devState.data} DATA`;

  const tierBtns = TIERS.map((t, i) => {
    const on = _devTier === i;
    return `<button class="dev-btn" style="border-color:${t.color};color:${on ? '#05070f' : t.color};background:${on ? t.color : 'rgba(0,0,0,0.4)'}" onclick="_devTier=${i};renderDevModal()">${t.name}</button>`;
  }).join('');

  const baseWeaponsHtml = BASE_WEAPON_IDS.map(id =>
    `<button class="dev-btn" style="border-color:${TIERS[_devTier].color}66" onclick="devGiveWeapon('${id}',${_devTier})">+ ${WEAPONS[id].name}</button>`
  ).join('');

  const fusionsHtml = FUSION_RECIPES.map(r =>
    `<button class="dev-btn" style="border-color:#ff2a55;color:#ff8fa3" onclick="devGiveWeapon('${r.result}',5)">★ ${WEAPONS[r.result].name}</button>`
  ).join('');

  const modFilters = [{ t: -1, n: 'TẤT CẢ', c: '#00f3ff' }]
    .concat(TIERS.map((t, i) => ({ t: i, n: t.name.toUpperCase(), c: t.color })))
    .map(p => `<button class="cdx-pill" style="${_devModFilter === p.t ? `border-color:${p.c};background:${p.c}26;color:${p.c}` : ''}" onclick="_devModFilter=${p.t};renderDevModal()">${p.n}</button>`)
    .join('');

  const modsList = (_devModFilter === -1 ? MODULES : MODULES.filter(m => m.tier === _devModFilter)).map(m => {
    const owned = _devState.ownedMods[m.id] || 0;
    const col = TIERS[m.tier].color;
    return `<button class="dev-btn" style="border-color:${owned ? col : 'rgba(255,255,255,0.16)'};color:${owned ? col : '#cfd8dc'}" onclick="devToggleMod('${m.id}')">${m.icon} ${m.name} (${owned}/${m.maxCount})</button>`;
  }).join('');

  body.innerHTML = `
    <div class="dev-sec">
      <div class="dev-sec-title">1. DATA • CẤP ĐỘ • NHẢY WAVE</div>
      <div class="dev-grid">
        <button class="dev-btn" style="border-color:#39ff14;color:#39ff14" onclick="_devState.data+=500;renderShopAll(_devState);renderDevModal()">+500 DATA</button>
        <button class="dev-btn" style="border-color:#39ff14;color:#39ff14" onclick="_devState.data+=5000;renderShopAll(_devState);renderDevModal()">+5000 DATA</button>
        <button class="dev-btn" onclick="_devState.data=0;renderShopAll(_devState);renderDevModal()">Reset 0</button>
        <button class="dev-btn" style="border-color:#00f3ff;color:#00f3ff" onclick="_devState.wave+=1;document.getElementById('shopTitle').textContent='WAVE '+_devState.wave+' XONG';renderDevModal()">Wave +1</button>
        <button class="dev-btn" style="border-color:#00f3ff;color:#00f3ff" onclick="_devState.wave=9;document.getElementById('shopTitle').textContent='WAVE 9 XONG (TIẾP W10)';renderDevModal()">Tới Wave 10</button>
        <button class="dev-btn" style="border-color:#00f3ff;color:#00f3ff" onclick="_devState.wave=14;document.getElementById('shopTitle').textContent='WAVE 14 XONG (TIẾP W15)';renderDevModal()">Tới Wave 15</button>
        <button class="dev-btn" style="border-color:#ffae00;color:#ffae00" onclick="_devState.pendingLevelUps=(_devState.pendingLevelUps||0)+1;document.getElementById('devModal').classList.add('hidden');if(typeof beginPostWaveFlow==='function')beginPostWaveFlow(_devState)">+1 Buff Lên Cấp</button>
      </div>
    </div>
    <div class="dev-sec">
      <div class="dev-sec-title">2. TEST RƯƠNG THEO PHẨM (50 / 26 / 13 / 7 / 3 / 1%)</div>
      <div class="dev-grid">
        ${TIERS.map((t, i) => `<button class="dev-btn" style="border-color:${t.color};color:${t.color}" onclick="_devState.pendingChests.push({tier:${i}});renderDevModal()">+Rương ${t.name}</button>`).join('')}
        <button class="dev-btn" style="border-color:#39ff14;background:rgba(57,255,20,0.18);color:#39ff14" onclick="if(_devState.pendingChests.length){document.getElementById('devModal').classList.add('hidden');if(typeof beginPostWaveFlow==='function')beginPostWaveFlow(_devState);}">MỞ RƯƠNG (${_devState.pendingChests.length})</button>
      </div>
    </div>
    <div class="dev-sec">
      <div class="dev-sec-title" style="display:flex;justify-content:space-between;"><span>3. LẮP VŨ KHÍ & FUSION ĐỎ</span><span style="color:#ff2a55;cursor:pointer" onclick="_devState.weapons=[null,null,null,null,null,null];renderShopAll(_devState);renderDevModal()">[XÓA HẾT]</span></div>
      <div class="dev-grid" style="margin-bottom:6px;">${tierBtns}</div>
      <div class="dev-grid" style="margin-bottom:6px;">${baseWeaponsHtml}</div>
      <div class="dev-grid">${fusionsHtml}</div>
    </div>
    <div class="dev-sec">
      <div class="dev-sec-title" style="display:flex;justify-content:space-between;"><span>4. CÀI / GỠ 50 MODULE (BẤM ĐỂ CỘNG / RESET)</span><span style="color:#ff2a55;cursor:pointer" onclick="_devState.ownedMods={};renderShopAll(_devState);renderDevModal()">[GỠ HẾT]</span></div>
      <div class="dev-grid" style="margin-bottom:6px;">${modFilters}</div>
      <div class="dev-grid">${modsList}</div>
    </div>
  `;
}
