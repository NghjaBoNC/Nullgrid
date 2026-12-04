let codexTab = 'weapons';
let codexTierFilter = -1;

function openCodex(tab = 'weapons') {
  codexTab = tab;
  const modal = document.getElementById('guideModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  renderCodex();
}

function renderCodex() {
  const tabsEl = document.getElementById('codexTabs');
  const filterEl = document.getElementById('codexFilters');
  const bodyEl = document.getElementById('codexBody');
  if (!tabsEl || !bodyEl) return;

  const tabs = [
    { id: 'weapons', label: `VŨ KHÍ (${BASE_WEAPON_IDS.length})` },
    { id: 'fusions', label: `FUSION ĐỎ (${FUSION_RECIPES.length})` },
    { id: 'modules', label: `MODULE (${MODULES.length})` }
  ];
  tabsEl.innerHTML = tabs.map(t =>
    `<button class="cdx-tab ${codexTab === t.id ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`
  ).join('');
  tabsEl.querySelectorAll('.cdx-tab').forEach(btn => {
    btn.onclick = () => { codexTab = btn.dataset.tab; renderCodex(); };
  });

  if (codexTab === 'modules') {
    filterEl.classList.remove('hidden');
    const pills = [{ tier: -1, name: 'TẤT CẢ', color: '#00f3ff' }]
      .concat(TIERS.map((t, idx) => ({ tier: idx, name: t.name.toUpperCase(), color: t.color })));
    filterEl.innerHTML = pills.map(p => {
      const active = codexTierFilter === p.tier;
      const st = active ? `border-color:${p.color};background:${p.color}26;color:${p.color};` : '';
      return `<button class="cdx-pill ${active ? 'active' : ''}" style="${st}" data-tier="${p.tier}">${p.name}</button>`;
    }).join('');
    filterEl.querySelectorAll('.cdx-pill').forEach(btn => {
      btn.onclick = () => { codexTierFilter = Number(btn.dataset.tier); renderCodex(); };
    });
  } else {
    filterEl.classList.add('hidden');
  }

  if (codexTab === 'weapons') {
    bodyEl.innerHTML = BASE_WEAPON_IDS.map(id => {
      const w = WEAPONS[id];
      const accent = w.isMelee ? '#ffae00' : '#00f3ff';
      const typeTxt = w.isMelee ? 'CẬN CHIẾN' : 'ĐÁNH XA';
      return `
        <div class="cdx-item" style="border-left:3px solid ${accent};">
          <div class="cdx-row">
            <div class="cdx-ico" style="border-color:${accent}55;background:${accent}14">${getWeaponSVG(id, accent, 20)}</div>
            <div class="cdx-main">
              <div class="cdx-title-row">
                <b style="color:#fff">${w.name}</b>
                <span class="cdx-badge" style="color:${accent};border-color:${accent}66">${typeTxt}</span>
              </div>
              <div class="cdx-desc">${w.desc}</div>
              <div class="cdx-stats">DMG: <b>${w.dmg}</b> • CD: <b>${w.cd}s</b> • TẦM: <b>${w.range}</b> • GIÁ: <b>${w.baseCost}</b></div>
            </div>
          </div>
        </div>`;
    }).join('');
  } else if (codexTab === 'fusions') {
    bodyEl.innerHTML = FUSION_RECIPES.map(r => {
      const wa = WEAPONS[r.a], wb = WEAPONS[r.b], wf = WEAPONS[r.result];
      return `
        <div class="cdx-item" style="border-left:3px solid #ff2a55;">
          <div class="cdx-formula">
            <span>${getWeaponSVG(r.a, '#ffae00', 15)} ${wa.name}</span>
            <b style="color:#ffae00">+</b>
            <span>${getWeaponSVG(r.b, '#ffae00', 15)} ${wb.name}</span>
            <b style="color:#ff2a55">➔</b>
            <b style="color:#ff2a55">${getWeaponSVG(r.result, '#ff2a55', 16)} ${wf.name}</b>
          </div>
          <div class="cdx-desc">${wf.desc}</div>
          <div class="cdx-stats">DMG ĐỎ: <b style="color:#ff2a55">${Math.round(wf.dmg * TIERS[5].mult)}</b> • CD: <b>${wf.cd}s</b> • TẦM: <b>${wf.range}</b></div>
        </div>`;
    }).join('');
  } else {
    const list = codexTierFilter === -1 ? MODULES : MODULES.filter(m => m.tier === codexTierFilter);
    bodyEl.innerHTML = list.map(m => {
      const t = TIERS[m.tier];
      return `
        <div class="cdx-item" style="border-left:3px solid ${t.color};">
          <div class="cdx-row">
            <div class="cdx-emoji">${m.icon}</div>
            <div class="cdx-main">
              <div class="cdx-title-row">
                <b style="color:${t.color}">${m.name}</b>
                <span class="cdx-badge" style="color:${t.color};border-color:${t.color}66">${t.name.toUpperCase()} • MAX ${m.maxCount}</span>
              </div>
              <div class="cdx-desc">${m.desc}</div>
              <div class="cdx-stats">GIÁ GỐC: <b>${m.cost} DATA</b></div>
            </div>
          </div>
        </div>`;
    }).join('');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const b1 = document.getElementById('openGuideBtn');
  const b2 = document.getElementById('shopCodexBtn');
  const closeBtn = document.getElementById('closeGuideBtn');
  if (b1) b1.onclick = () => openCodex('weapons');
  if (b2) b2.onclick = () => openCodex('weapons');
  if (closeBtn) closeBtn.onclick = () => document.getElementById('guideModal').classList.add('hidden');
});
