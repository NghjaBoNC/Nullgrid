const SHIPS = [
  { id: 'viper',   name: 'VIPER',   color: '#00f3ff', desc: 'Cân bằng chuẩn',    stats: {} },
  { id: 'aegis',   name: 'AEGIS',   color: '#39ff14', desc: '+25 HP • +2 Giáp',  stats: { maxHp: 25, armor: 2 } },
  { id: 'phantom', name: 'PHANTOM', color: '#bf5af2', desc: '+12% Tốc • +8% CM', stats: { speed: 30, critChance: 0.08 } },
  { id: 'nova',    name: 'NOVA',    color: '#ffae00', desc: '+12% TĐ • +10% Tầm',stats: { atkSpeed: 0.12, rangeMult: 0.10 } }
];

function getSelectedShipId() {
  const id = localStorage.getItem('ng_ship') || 'viper';
  return SHIPS.some(s => s.id === id) ? id : 'viper';
}
function setSelectedShipId(id) {
  if (SHIPS.some(s => s.id === id)) localStorage.setItem('ng_ship', id);
}
function getPilotName() {
  const raw = (localStorage.getItem('ng_pilot') || '').trim();
  return raw ? raw.slice(0, 12) : 'PILOT';
}
function setPilotName(name) {
  const clean = String(name || '').trim().slice(0, 12);
  localStorage.setItem('ng_pilot', clean || 'PILOT');
}

const _origRecalcStatsShip = recalcStats;
recalcStats = function(state) {
  _origRecalcStatsShip(state);
  const ship = SHIPS.find(x => x.id === (state.shipId || getSelectedShipId())) || SHIPS[0];
  if (!ship || !ship.stats) return;
  const st = ship.stats;
  if (st.maxHp) state.stats.finalMaxHp = Math.max(35, state.stats.finalMaxHp + st.maxHp);
  if (st.armor) state.stats.armor = (state.stats.armor || 0) + st.armor;
  if (st.speed) state.stats.finalSpeed = Math.min(420, state.stats.finalSpeed + st.speed);
  if (st.critChance) state.stats.finalCritChance = Math.min(0.75, +(state.stats.finalCritChance + st.critChance).toFixed(2));
  if (st.atkSpeed) state.stats.finalAtkSpeedMult = Math.min(2.5, +(state.stats.finalAtkSpeedMult + st.atkSpeed).toFixed(2));
  if (st.rangeMult) state.stats.finalRangeMult = +(state.stats.finalRangeMult + st.rangeMult).toFixed(2);
};

function drawSpaceship(ctx, x, y, r, angle, shipId, color, isMoving, tSec) {
  const id = shipId || 'viper';
  const col = color || '#00f3ff';
  const scale = r / 15;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Luồng lửa động cơ phía đuôi
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const flameLen = (isMoving ? 15 : 8) + Math.sin((tSec || 0) * 32) * 3.5;
  const drawFlame = (ox, oy, w, len) => {
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.moveTo(ox, oy - w); ctx.lineTo(ox - len, oy); ctx.lineTo(ox, oy + w); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.moveTo(ox, oy - w * 0.45); ctx.lineTo(ox - len * 0.55, oy); ctx.lineTo(ox, oy + w * 0.45); ctx.closePath(); ctx.fill();
  };
  if (id === 'nova' || id === 'phantom') {
    drawFlame(-10, -6.5, 3.2, flameLen * 0.9);
    drawFlame(-10, 6.5, 3.2, flameLen * 0.9);
  } else {
    drawFlame(-11, 0, 4.5, flameLen);
  }
  ctx.restore();

  // Khung thân tàu theo từng mẫu
  ctx.fillStyle = '#070b18';
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (id === 'aegis') {
    ctx.moveTo(16, 0); ctx.lineTo(7, -13); ctx.lineTo(-9, -14); ctx.lineTo(-13, -6);
    ctx.lineTo(-10, 0); ctx.lineTo(-13, 6); ctx.lineTo(-9, 14); ctx.lineTo(7, 13);
  } else if (id === 'phantom') {
    ctx.moveTo(19, 0); ctx.lineTo(2, -5); ctx.lineTo(10, -15); ctx.lineTo(-12, -9);
    ctx.lineTo(-8, 0); ctx.lineTo(-12, 9); ctx.lineTo(10, 15); ctx.lineTo(2, 5);
  } else if (id === 'nova') {
    ctx.moveTo(16, 0); ctx.lineTo(6, -6); ctx.lineTo(4, -15); ctx.lineTo(-5, -15);
    ctx.lineTo(-12, -8); ctx.lineTo(-12, 8); ctx.lineTo(-5, 15); ctx.lineTo(4, 15); ctx.lineTo(6, 6);
  } else {
    // VIPER
    ctx.moveTo(18, 0); ctx.lineTo(-4, -13); ctx.lineTo(-12, -10); ctx.lineTo(-9, 0);
    ctx.lineTo(-12, 10); ctx.lineTo(-4, 13);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Buồng lái phát sáng
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(3, 0, 5.2, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemyShape(ctx, e, tSec) {
  const isFlash = e.flash > 0;
  const col = isFlash ? '#ffffff' : e.color;
  const r = e.r;
  ctx.save();
  ctx.translate(e.x, e.y);

  if (e.type === 'tank') {
    // Lục giác bọc giáp kép
    ctx.fillStyle = isFlash ? '#ffffff' : '#140812';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = isFlash ? '#ffffff' : col + '88';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-r * 0.42, -r * 0.42, r * 0.84, r * 0.84);
  } else if (e.type === 'shooter') {
    // Kim cương pháo binh + vòng ngắm xoay
    ctx.rotate((tSec || 0) * 1.4);
    ctx.fillStyle = isFlash ? '#ffffff' : '#181005';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.12); ctx.lineTo(r * 1.12, 0); ctx.lineTo(0, r * 1.12); ctx.lineTo(-r * 1.12, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2); ctx.fill();
  } else if ((e.speed || 0) >= 135) {
    // Quái nhanh: Phi tiêu 3 cánh xoay tốc độ cao
    ctx.rotate((tSec || 0) * 4.5);
    ctx.fillStyle = isFlash ? '#ffffff' : '#09151c';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const rad = (i % 2 === 0) ? r * 1.15 : r * 0.46;
      const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    // Quái thường: Ngũ giác neon xoay nhẹ + lõi sáng
    ctx.rotate((tSec || 0) * 1.8 + (e.uid || 0));
    ctx.fillStyle = isFlash ? '#ffffff' : '#12081a';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const px = Math.cos(a) * r * 1.05, py = Math.sin(a) * r * 1.05;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function separateEnemies(enemies, arenaSize) {
  const n = enemies.length;
  if (n < 2) return;
  const cell = 56;
  const grid = new Map();
  for (let i = 0; i < n; i++) {
    const e = enemies[i];
    if (e.dead) continue;
    const gx = Math.floor(e.x / cell), gy = Math.floor(e.y / cell);
    const key = (gx << 16) ^ gy;
    let bucket = grid.get(key);
    if (!bucket) { bucket = []; grid.set(key, bucket); }
    bucket.push(e);
  }
  for (let i = 0; i < n; i++) {
    const a = enemies[i];
    if (a.dead) continue;
    const gx = Math.floor(a.x / cell), gy = Math.floor(a.y / cell);
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const bucket = grid.get(((gx + ox) << 16) ^ (gy + oy));
        if (!bucket) continue;
        for (let j = 0; j < bucket.length; j++) {
          const b = bucket[j];
          if (b === a || b.dead) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const minDist = (a.r + b.r) * 0.80; // Cho phép đè tối đa 20% đường kính
          const dSq = dx * dx + dy * dy;
          if (dSq < minDist * minDist) {
            const d = Math.sqrt(dSq) || 0.01;
            const push = (minDist - d) * 0.5;
            const nx = (dx / d) * push, ny = (dy / d) * push;
            a.x -= nx; a.y -= ny;
            b.x += nx; b.y += ny;
          }
        }
      }
    }
    a.x = Math.max(a.r, Math.min(arenaSize - a.r, a.x));
    a.y = Math.max(a.r, Math.min(arenaSize - a.r, a.y));
  }
}

function initShipLobbyUI() {
  const nameInput = document.getElementById('pilotNameInput');
  if (nameInput) {
    nameInput.value = getPilotName();
    nameInput.oninput = () => setPilotName(nameInput.value);
  }
  const grid = document.getElementById('shipGrid');
  if (!grid) return;
  const curId = getSelectedShipId();
  grid.innerHTML = SHIPS.map(sh => `
    <div class="ship-card ${sh.id === curId ? 'active' : ''}" data-ship="${sh.id}" style="border-color:${sh.id === curId ? sh.color : 'rgba(255,255,255,0.14)'}">
      <canvas class="ship-ico" width="132" height="96" style="width:44px;height:32px" data-ship-cv="${sh.id}" data-ship-col="${sh.color}"></canvas>
      <div class="ship-name" style="color:${sh.color}">${sh.name}</div>
      <div class="ship-desc">${sh.desc}</div>
    </div>
  `).join('');
  grid.querySelectorAll('canvas[data-ship-cv]').forEach(cv => {
    const c = cv.getContext('2d'); c.scale(3, 3);
    drawSpaceship(c, 22, 16, 11, 0, cv.dataset.shipCv, cv.dataset.shipCol, true, 0.5);
  });
  grid.querySelectorAll('.ship-card').forEach(card => {
    card.onclick = () => {
      setSelectedShipId(card.dataset.ship);
      initShipLobbyUI();
    };
  });
}
window.addEventListener('DOMContentLoaded', initShipLobbyUI);
