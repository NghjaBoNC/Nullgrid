let _devState = null, _devTab = 'main', _devTier = 0, _devModFilter = -1, _devModPage = 0, _cdxPage = 0;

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
    btn.id = 'devCornerBtn'; btn.type = 'button'; btn.className = 'dev-corner-btn';
    btn.textContent = 'DEV 🛠';
    btn.onclick = () => { document.getElementById('devModal').classList.remove('hidden'); renderDevModal(); };
    shop.appendChild(btn);
  }
  if (!document.getElementById('devModal')) {
    const modal = document.createElement('div');
    modal.id = 'devModal'; modal.className = 'overlay hidden';
    modal.innerHTML = `
      <div class="lobby-box dev-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <h3 style="color:#ff2a55;font-size:12.5px;">🛠 DEV // TEST NHANH</h3>
          <span id="devStatusBadge" style="font-size:9.5px;color:#39ff14;font-weight:900;"></span>
        </div>
        <div id="devBody" class="dev-body"></div>
        <button id="closeDevBtn" class="btn-main" style="width:100%;padding:9px;">ĐÓNG</button>
      </div>`;
    document.body.appendChild(modal);
    document.getElementById('closeDevBtn').onclick = () => modal.classList.add('hidden');
  }
}

function devGiveWeapon(id, tier) {
  if (!_devState) return;
  let idx = _devState.weapons.findIndex(w => !w);
  if (idx === -1) idx = (typeof selectedWeaponSlot === 'number' && selectedWeaponSlot >= 0) ? selectedWeaponSlot : 0;
  _devState.weapons[idx] = { id, tier };
  renderShopAll(_devState); renderDevModal();
}

function devToggleMod(id) {
  if (!_devState) return;
  const mod = MODULES.find(m => m.id === id);
  if (!mod) return;
  const cur = _devState.ownedMods[id] || 0;
  if (cur < mod.maxCount) _devState.ownedMods[id] = cur + 1;
  else delete _devState.ownedMods[id];
  renderShopAll(_devState); renderDevModal();
}

function renderDevModal() {
  const body = document.getElementById('devBody'), badge = document.getElementById('devStatusBadge');
  if (!body || !_devState) return;
  badge.textContent = `W${_devState.wave} • LV.${_devState.level} • ${_devState.data} DATA`;

  const tabsHtml = `
    <div class="dev-tabs">
      <button class="dev-tab ${_devTab === 'main' ? 'active' : ''}" onclick="_devTab='main';renderDevModal()">1. WAVE & RƯƠNG</button>
      <button class="dev-tab ${_devTab === 'weapons' ? 'active' : ''}" onclick="_devTab='weapons';renderDevModal()">2. VŨ KHÍ</button>
      <button class="dev-tab ${_devTab === 'mods' ? 'active' : ''}" onclick="_devTab='mods';renderDevModal()">3. MODULE</button>
    </div>`;

  let content = '';
  if (_devTab === 'main') {
    content = `
      <div class="dev-sec">
        <div class="dev-sec-title">DATA • CẤP ĐỘ • NHẢY WAVE</div>
        <div class="dev-grid">
          <button class="dev-btn" style="border-color:#39ff14;color:#39ff14" onclick="_devState.data+=500;renderShopAll(_devState);renderDevModal()">+500 DATA</button>
          <button class="dev-btn" style="border-color:#39ff14;color:#39ff14" onclick="_devState.data+=5000;renderShopAll(_devState);renderDevModal()">+5000 DATA</button>
          <button class="dev-btn" onclick="_devState.data=0;renderShopAll(_devState);renderDevModal()">Reset 0</button>
          <button class="dev-btn" style="border-color:#00f3ff;color:#00f3ff" onclick="_devState.wave+=1;document.getElementById('shopTitle').textContent='WAVE '+_devState.wave+' XONG';renderDevModal()">Wave +1</button>
          <button class="dev-btn" style="border-color:#00f3ff;color:#00f3ff" onclick="_devState.wave=9;document.getElementById('shopTitle').textContent='WAVE 9 XONG (TIẾP W10)';renderDevModal()">Tới Wave 10 (Boss)</button>
          <button class="dev-btn" style="border-color:#00e5ff;color:#00e5ff" onclick="_devState.wave=19;document.getElementById('shopTitle').textContent='WAVE 19 XONG (TIẾP BOSS W20)';renderDevModal()">Boss W20</button>
          <button class="dev-btn" style="border-color:#bf5af2;color:#bf5af2" onclick="_devState.wave=29;document.getElementById('shopTitle').textContent='WAVE 29 XONG (TIẾP BOSS W30)';renderDevModal()">Boss W30</button>
          <button class="dev-btn" style="border-color:#ff1744;color:#ff1744" onclick="_devState.wave=39;document.getElementById('shopTitle').textContent='WAVE 39 XONG (TIẾP BOSS W40)';renderDevModal()">Boss W40</button>
          <button class="dev-btn" style="border-color:#00f3ff;color:#00f3ff" onclick="_devState.wave=14;document.getElementById('shopTitle').textContent='WAVE 14 XONG (TIẾP W15)';renderDevModal()">Tới Wave 15</button>
          <button class="dev-btn" style="border-color:#00e5ff;color:#00e5ff" onclick="_devState.wave=16;document.getElementById('shopTitle').textContent='WAVE 16 XONG (TIẾP W17)';renderDevModal()">Tới Wave 17</button>
          <button class="dev-btn" style="border-color:#e879f9;color:#e879f9" onclick="_devState.wave=21;document.getElementById('shopTitle').textContent='WAVE 21 XONG (TIẾP W22)';renderDevModal()">Tới Wave 22</button>
          <button class="dev-btn" style="border-color:#ff1744;color:#ff1744" onclick="_devState.wave=27;document.getElementById('shopTitle').textContent='WAVE 27 XONG (TIẾP W28)';renderDevModal()">Tới Wave 28</button>
          <button class="dev-btn" style="border-color:#ffae00;color:#ffae00" onclick="_devState.wave=49;document.getElementById('shopTitle').textContent='WAVE 49 XONG (TIẾP W50)';renderDevModal()">Tới Wave 50</button>
          <button class="dev-btn" style="border-color:#ffae00;color:#ffae00" onclick="_devState.pendingLevelUps=(_devState.pendingLevelUps||0)+1;document.getElementById('devModal').classList.add('hidden');if(typeof beginPostWaveFlow==='function')beginPostWaveFlow(_devState)">+1 Buff Lên Cấp</button>
        </div>
      </div>
      <div class="dev-sec">
        <div class="dev-sec-title">RƯƠNG THEO PHẨM (50 / 26 / 13 / 7 / 3 / 1%)</div>
        <div class="dev-grid">
          ${TIERS.map((t, i) => `<button class="dev-btn" style="border-color:${t.color};color:${t.color}" onclick="_devState.pendingChests.push({tier:${i}});renderDevModal()">+Rương ${t.name}</button>`).join('')}
          <button class="dev-btn" style="border-color:#39ff14;background:rgba(57,255,20,0.2);color:#39ff14" onclick="if(_devState.pendingChests.length){document.getElementById('devModal').classList.add('hidden');if(typeof beginPostWaveFlow==='function')beginPostWaveFlow(_devState);}">MỞ RƯƠNG (${_devState.pendingChests.length})</button>
        </div>
      </div>`;
  } else if (_devTab === 'weapons') {
    const tierBtns = TIERS.map((t, i) => `<button class="dev-btn" style="border-color:${t.color};color:${_devTier === i ? '#05070f' : t.color};background:${_devTier === i ? t.color : 'rgba(0,0,0,0.4)'}" onclick="_devTier=${i};renderDevModal()">${t.name}</button>`).join('');
    const baseW = BASE_WEAPON_IDS.map(id => `<button class="dev-btn" style="border-color:${TIERS[_devTier].color}66" onclick="devGiveWeapon('${id}',${_devTier})">+ ${WEAPONS[id].name}</button>`).join('');
    const fuseW = FUSION_RECIPES.map(r => `<button class="dev-btn" style="border-color:#ff2a55;color:#ff8fa3" onclick="devGiveWeapon('${r.result}',5)">★ ${WEAPONS[r.result].name}</button>`).join('');
    content = `
      <div class="dev-sec">
        <div class="dev-sec-title" style="display:flex;justify-content:space-between;"><span>CHỌN PHẨM & LẮP VŨ KHÍ</span><span style="color:#ff2a55" onclick="_devState.weapons=[null,null,null,null,null,null];renderShopAll(_devState);renderDevModal()">[XÓA HẾT]</span></div>
        <div class="dev-grid" style="margin-bottom:6px;">${tierBtns}</div>
        <div class="dev-grid" style="margin-bottom:6px;">${baseW}</div>
        <div class="dev-grid">${fuseW}</div>
      </div>`;
  } else {
    const pool = _devModFilter === -1 ? MODULES : MODULES.filter(m => m.tier === _devModFilter);
    const perPage = 15, maxPage = Math.max(0, Math.ceil(pool.length / perPage) - 1);
    if (_devModPage > maxPage) _devModPage = maxPage;
    const slice = pool.slice(_devModPage * perPage, (_devModPage + 1) * perPage);
    const filters = [{ t: -1, n: 'ALL', c: '#00f3ff' }].concat(TIERS.map((t, i) => ({ t: i, n: t.name.toUpperCase(), c: t.color })))
      .map(p => `<button class="cdx-pill" style="${_devModFilter === p.t ? `border-color:${p.c};background:${p.c}26;color:${p.c}` : ''}" onclick="_devModFilter=${p.t};_devModPage=0;renderDevModal()">${p.n}</button>`).join('');
    const grid = slice.map(m => {
      const owned = _devState.ownedMods[m.id] || 0, col = TIERS[m.tier].color;
      return `<button class="dev-btn" style="border-color:${owned ? col : 'rgba(255,255,255,0.16)'};color:${owned ? col : '#cfd8dc'}" onclick="devToggleMod('${m.id}')">${m.icon} ${m.name} (${owned}/${m.maxCount})</button>`;
    }).join('');
    content = `
      <div class="dev-sec">
        <div class="dev-sec-title" style="display:flex;justify-content:space-between;"><span>MODULE (BẤM CÀI / GỠ)</span><span style="color:#ff2a55" onclick="_devState.ownedMods={};renderShopAll(_devState);renderDevModal()">[GỠ HẾT]</span></div>
        <div class="dev-grid" style="margin-bottom:6px;">${filters}</div>
        <div class="dev-mod-grid">${grid}</div>
        <div class="pager-bar">
          <button class="dev-btn" onclick="_devModPage=Math.max(0,_devModPage-1);renderDevModal()">◀ TRANG TRƯỚC</button>
          <span style="font-size:10px;color:#9ab0d6;font-weight:900;">TRANG ${_devModPage + 1} / ${maxPage + 1}</span>
          <button class="dev-btn" onclick="_devModPage=Math.min(${maxPage},_devModPage+1);renderDevModal()">TRANG SAU ▶</button>
        </div>
      </div>`;
  }
  body.innerHTML = tabsHtml + content;
}

function paginateCodexList() {
  const list = document.querySelector('.cdx-list');
  if (!list) return;
  const items = Array.from(list.children).filter(el => !el.classList.contains('cdx-pager'));
  if (items.length <= 6) return;
  const per = 6, maxP = Math.ceil(items.length / per) - 1;
  if (_cdxPage > maxP) _cdxPage = 0;
  items.forEach((el, idx) => { el.style.display = (idx >= _cdxPage * per && idx < (_cdxPage + 1) * per) ? '' : 'none'; });
  let pager = list.querySelector('.cdx-pager');
  if (!pager) { pager = document.createElement('div'); pager.className = 'pager-bar cdx-pager'; list.appendChild(pager); }
  pager.innerHTML = `
    <button type="button" class="dev-btn" id="cdxPrevBtn">◀ TRƯỚC</button>
    <span style="font-size:10px;color:#00f3ff;font-weight:900;">TRANG ${_cdxPage + 1} / ${maxP + 1}</span>
    <button type="button" class="dev-btn" id="cdxNextBtn">SAU ▶</button>`;
  document.getElementById('cdxPrevBtn').onclick = () => { _cdxPage = Math.max(0, _cdxPage - 1); paginateCodexList(); };
  document.getElementById('cdxNextBtn').onclick = () => { _cdxPage = Math.min(maxP, _cdxPage + 1); paginateCodexList(); };
}
document.addEventListener('click', e => {
  if (e.target.closest('#openCodexBtn, #shopCodexBtn, .cdx-tab, .cdx-pill')) { _cdxPage = 0; setTimeout(paginateCodexList, 30); }
});
