(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, DPR = 1, nextEnemyUid = 1, nextShardId = 1, nextChestId = 1;
  const peerSmooth = {};

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  const state = {
    mode: 'start', wave: 1, waveTime: CONFIG.BASE_WAVE_TIME, waveElapsed: 0,
    kills: 0, data: 0, rerollCost: 6, shake: 0, myReady: false,
    level: 1, exp: 0, expNext: calcExpNext(1), pendingLevelUps: 0,
    weapons: Array(6).fill(null), ownedMods: {}, buffStats: {}, shopOffers: [],
    stats: createBaseStats(), player: {},
    enemies: [], bullets: [], enemyBullets: [],
    shards: [], collectedSids: new Set(),
    chests: [], collectedCids: new Set(), pendingChests: [],
    beams: [], rings: [], arcs: [], slashes: [], particles: [], floatTexts: []
  };

  function gainExp(amount) {
    state.exp += amount;
    let leveled = false;
    while (state.exp >= state.expNext) {
      state.exp -= state.expNext;
      state.level++;
      state.pendingLevelUps++;
      state.expNext = calcExpNext(state.level);
      leveled = true;
    }
    if (leveled && state.player.x) {
      addFloatText(state.player.x, state.player.y - 34, `LEVEL UP! LV.${state.level}`, '#00f3ff');
      spawnParticles(state.player.x, state.player.y, '#00f3ff', 18, 200);
    }
  }

  function resetPlayer() {
    recalcStats(state);
    const s = state.stats;
    state.player = {
      x: CONFIG.ARENA_SIZE / 2 + (Math.random() - 0.5) * 80,
      y: CONFIG.ARENA_SIZE / 2 + (Math.random() - 0.5) * 80,
      vx: 0, vy: 0, r: 16,
      hp: s.finalMaxHp, maxHp: s.finalMaxHp, invuln: 0,
      downed: false, reviveProg: 0,
      dashCharges: s.finalMaxDash, maxDash: s.finalMaxDash, dashRecharge: 0, dashActive: 0,
      dashDirX: 1, dashDirY: 0,
      orbitAngle: 0, sawAngle: 0, gyroAngle: 0
    };
  }

  const input = { joyActive: false, joyId: null, startX: 0, startY: 0, moveX: 0, moveY: 0, keys: {} };
  window.addEventListener('keydown', e => {
    input.keys[e.code] = true;
    if (e.code === 'Space' && state.mode === 'play') triggerDash();
  });
  window.addEventListener('keyup', e => { input.keys[e.code] = false; });

  canvas.addEventListener('touchstart', e => {
    if (state.mode !== 'play') return;
    for (const t of e.changedTouches) {
      if (!input.joyActive && t.clientX < W * 0.65) {
        input.joyActive = true; input.joyId = t.identifier;
        input.startX = t.clientX; input.startY = t.clientY;
      }
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', e => {
    if (state.mode !== 'play') return;
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (input.joyActive && t.identifier === input.joyId) {
        const dx = t.clientX - input.startX, dy = t.clientY - input.startY;
        const dist = Math.hypot(dx, dy), maxR = 46;
        if (dist > 4) {
          const power = Math.min(dist, maxR) / maxR;
          input.moveX = (dx / dist) * power; input.moveY = (dy / dist) * power;
        } else { input.moveX = 0; input.moveY = 0; }
      }
    }
  }, { passive: false });

  function releaseTouch(e) {
    for (const t of e.changedTouches) {
      if (input.joyActive && t.identifier === input.joyId) {
        input.joyActive = false; input.joyId = null; input.moveX = 0; input.moveY = 0;
      }
    }
  }
  canvas.addEventListener('touchend', releaseTouch);
  canvas.addEventListener('touchcancel', releaseTouch);

  const dashBtn = document.getElementById('dashBtn');
  dashBtn.addEventListener('touchstart', e => { e.stopPropagation(); if (state.mode === 'play') triggerDash(); });
  dashBtn.addEventListener('click', () => { if (state.mode === 'play') triggerDash(); });

  function triggerDash() {
    const p = state.player;
    if (p.downed || p.dashCharges <= 0 || p.dashActive > 0) return;
    p.dashCharges--; p.dashActive = 0.2; p.invuln = Math.max(p.invuln, 0.34);
    const len = Math.hypot(input.moveX, input.moveY);
    if (len > 0.1) { p.dashDirX = input.moveX / len; p.dashDirY = input.moveY / len; }
    spawnParticles(p.x, p.y, NET.myColor || '#00f3ff', 12, 180);
    updateDashUI();
  }

  function updateDashUI() {
    const p = state.player;
    dashBtn.classList.toggle('empty', p.dashCharges <= 0 || p.downed);
    document.getElementById('dashDots').textContent = '⚡'.repeat(p.dashCharges) || '...';
  }

  function startNewGame(fromNet = false) {
    if (NET.isActive() && !NET.isHost && !fromNet) return;
    state.wave = 1; state.kills = 0; state.data = 12;
    state.level = 1; state.exp = 0; state.expNext = calcExpNext(1); state.pendingLevelUps = 0;
    state.ownedMods = {}; state.buffStats = {}; state.shopOffers = [];
    state.weapons = Array(6).fill(null);
    state.weapons[0] = { id: selectedStarter, tier: 0, timer: 0 };
    state.shipId = (typeof getSelectedShipId === 'function') ? getSelectedShipId() : 'viper';
    state.player.angle = -Math.PI / 2;
    resetPlayer();
    if (NET.isActive() && NET.isHost) {
      for (const id in NET.peers) {
        NET.peers[id].downed = false; NET.peers[id].reviveProg = 0; NET.peers[id].ready = false;
      }
      NET.broadcast('start_game', { wave: 1 });
    }
    startWave();
  }

  function startWave() {
    recalcStats(state);
    const s = state.stats, p = state.player;
    state.mode = 'play'; state.myReady = false;
    state.waveTime = Math.min(CONFIG.MAX_WAVE_TIME, CONFIG.BASE_WAVE_TIME + (state.wave - 1) * 2);
    state.waveElapsed = 0;
    state.enemies = []; state.bullets = []; state.enemyBullets = [];
    state.shards = []; state.collectedSids = new Set();
    state.chests = []; state.collectedCids = new Set(); state.pendingChests = [];
    state.beams = []; state.rings = []; state.arcs = []; state.slashes = [];
    state.particles = []; state.floatTexts = [];

    p.x = CONFIG.ARENA_SIZE / 2 + (Math.random() - 0.5) * 90;
    p.y = CONFIG.ARENA_SIZE / 2 + (Math.random() - 0.5) * 90;
    p.vx = 0; p.vy = 0;
    p.maxHp = s.finalMaxHp;
    p.maxDash = s.finalMaxDash;
    p.downed = false; p.reviveProg = 0;
    p.hp = Math.min(p.maxHp, Math.max(Math.round(p.maxHp * 0.5), p.hp + Math.round(p.maxHp * 0.12)));
    p.dashCharges = p.maxDash; p.dashActive = 0; p.invuln = 0.9;

    for (const id in NET.peers) {
      NET.peers[id].downed = false; NET.peers[id].reviveProg = 0;
      NET.peers[id].ready = false; NET.peers[id].justRevived = false;
      delete peerSmooth[id];
    }

    state.weapons.forEach((w, idx) => { if (w) w.timer = 0.08 + idx * 0.14 + Math.random() * 0.18; });
    document.getElementById('nextWaveBtn').disabled = false;
    document.getElementById('hudChests').classList.add('hidden');
    updateDashUI();
    const ss=document.getElementById('startScreen');ss.classList.add('hidden');ss.style.display='none';
    document.getElementById('rewardModal').classList.add('hidden');
    document.getElementById('shopScreen').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    dashBtn.classList.remove('hidden');
  }

  function triggerTeamGameOver() {
    state.mode = 'over';
    document.getElementById('hud').classList.add('hidden');
    dashBtn.classList.add('hidden');
    document.getElementById('rewardModal').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.remove('hidden');
    document.getElementById('overStats').textContent = `WAVE: ${state.wave} | LV.${state.level} | KILLS: ${state.kills}`;
  }

  function jitterCd(cd) { return cd * (0.84 + Math.random() * 0.32); }
  function jitterAngle(ang, spread = 0.08) { return ang + (Math.random() - 0.5) * spread; }
  function angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function getNearestEnemies(x, y, maxRange, limit = 4) {
    const list = [];
    const _nowSec = performance.now() * 0.001;
    for (const e of state.enemies) {
      if (typeof drawEnemyShape === 'function') drawEnemyShape(ctx, e, _nowSec);
      else { ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill(); }
    }
      p.y = Math.max(p.r, Math.min(CONFIG.ARENA_SIZE - p.r, p.y + p.vy * dt));
      if (Math.hypot(p.vx, p.vy) > 8) {
        const tAng = Math.atan2(p.vy, p.vx);
        p.angle = (p.angle === undefined) ? tAng : (p.angle + angleDiff(tAng, p.angle) * Math.min(1, 16 * dt));
      }
    if (typeof separateEnemies === 'function') separateEnemies(state.enemies, CONFIG.ARENA_SIZE);
    for (let i = state.enemyBullets.length - 1; i >= 0; i--) {

    if (NET.isActive()) {
      for (const id in NET.peers) {
        if (id === NET.myId) continue;
        const pr = NET.peers[id], sm = peerSmooth[id] || pr;
        ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
        if (pr.downed) {
          ctx.strokeStyle = '#ff2a55'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sm.x, sm.y, 48, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#39ff14'; ctx.lineWidth = 4; ctx.beginPath();
          ctx.arc(sm.x, sm.y, 48, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, (pr.reviveProg || 0) / 2.5)); ctx.stroke();
          ctx.fillStyle = '#ff2a55'; ctx.fillText(`CỨU ${pr.name}`, sm.x, sm.y - 54);
        } else {
          const pAng = Math.hypot(pr.vx || 0, pr.vy || 0) > 8 ? Math.atan2(pr.vy, pr.vx) : -Math.PI / 2;
          if (typeof drawSpaceship === 'function') drawSpaceship(ctx, sm.x, sm.y, 16, pAng, pr.ship || 'viper', pr.color, Math.hypot(pr.vx || 0, pr.vy || 0) > 8, _nowSec);
          else { ctx.fillStyle = pr.color; ctx.beginPath(); ctx.arc(sm.x, sm.y, 16, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillText(pr.name, sm.x, sm.y - 24);
        }
      }
    }

    if (!p.downed) {
      const projCount = Math.max(1, 1 + (s.bonusProj || 0));
      for (let slot = 0; slot < 6; slot++) {
        const wObj = state.weapons[slot]; if (!wObj) continue;
        const def = WEAPONS[wObj.id], color = TIERS[wObj.tier].color;
        const range = def.range * s.finalRangeMult, area = (def.area || 1) * s.finalAreaMult;
        const isRed = (wObj.tier === 5);
        if (wObj.id === 'orbital') {
          const slotRange = range + ((slot % 2) * 20 - 10), slotOffset = slot * 1.05;
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
          for (let k = 0; k < projCount; k++) {
            const ang = p.orbitAngle + slotOffset + (k * Math.PI * 2) / projCount;
            const ox = p.x + Math.cos(ang) * slotRange, oy = p.y + Math.sin(ang) * slotRange;
            ctx.strokeStyle = isRed ? 'rgba(255,42,85,0.22)' : color + '33'; ctx.lineWidth = isRed ? 14 : 9;
            ctx.beginPath(); ctx.arc(p.x, p.y, slotRange, ang - (isRed ? 1.15 : 0.65), ang); ctx.stroke();
            ctx.strokeStyle = isRed ? 'rgba(255,90,130,0.55)' : color + '77'; ctx.lineWidth = isRed ? 6 : 4;
            ctx.beginPath(); ctx.arc(p.x, p.y, slotRange, ang - (isRed ? 0.65 : 0.35), ang); ctx.stroke();
            ctx.fillStyle = isRed ? 'rgba(255,42,85,0.35)' : color + '44'; ctx.beginPath(); ctx.arc(ox, oy, (isRed ? 18 : 14) * area, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = color; ctx.beginPath(); ctx.arc(ox, oy, 9 * area, 0, Math.PI * 2); ctx.fill();
            if (isRed) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ox, oy, 4.5 * area, 0, Math.PI * 2); ctx.fill(); }
          }
          ctx.restore();
        } else if (wObj.id === 'saw') {
          const sawCount = 1 + projCount, slotRange = range * 0.85 + (slot % 2) * 16;
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
          if (isRed) { ctx.strokeStyle = 'rgba(255,42,85,0.24)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(p.x, p.y, slotRange, 0, Math.PI * 2); ctx.stroke(); }
          for (let k = 0; k < sawCount; k++) {
            const ang = p.sawAngle + slot * 0.8 + (k * Math.PI * 2) / sawCount;
            const sx = p.x + Math.cos(ang) * slotRange, sy = p.y + Math.sin(ang) * slotRange;
            ctx.strokeStyle = isRed ? 'rgba(255,42,85,0.35)' : color + '44'; ctx.lineWidth = isRed ? 11 : 7;
            ctx.beginPath(); ctx.arc(p.x, p.y, slotRange, ang - (isRed ? 0.85 : 0.45), ang); ctx.stroke();
            drawSawBlade(sx, sy, 13 * area, -p.sawAngle * 3, color);
            if (isRed) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx, sy, 4.5 * area, 0, Math.PI * 2); ctx.fill(); }
          }
          ctx.restore();
        } else if (wObj.id === 'fusion_vortex') {
          const vortexR = range * area, orbitR = vortexR * 0.78, blades = 5 + projCount;
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(255,42,85,0.20)'; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(p.x, p.y, orbitR, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,150,180,0.65)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(p.x, p.y, orbitR, 0, Math.PI * 2); ctx.stroke();
          for (let k = 0; k < blades; k++) {
            const ang = p.sawAngle * 1.2 + (k * Math.PI * 2) / blades;
            const bx = p.x + Math.cos(ang) * orbitR, by = p.y + Math.sin(ang) * orbitR;
            ctx.strokeStyle = 'rgba(255,42,85,0.38)'; ctx.lineWidth = 16;
            ctx.beginPath(); ctx.arc(p.x, p.y, orbitR, ang - 0.72, ang); ctx.stroke();
            drawSawBlade(bx, by, 24 * area, p.sawAngle * 4, '#ff2a55');
            ctx.fillStyle = 'rgba(255,42,85,0.45)'; ctx.beginPath(); ctx.arc(bx, by, 14 * area, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(bx, by, 6.5 * area, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        } else if (wObj.id === 'fusion_gyro') {
          const gyroR = Math.min(175, range), beamCount = 2 + (s.bonusProj || 0);
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
          for (let k = 0; k < beamCount; k++) {
            const ang = p.gyroAngle + (k * Math.PI * 2) / beamCount;
            const gx = p.x + Math.cos(ang) * gyroR, gy = p.y + Math.sin(ang) * gyroR;
            ctx.fillStyle = 'rgba(255,42,85,0.11)'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.arc(p.x, p.y, gyroR, ang - 0.85, ang); ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(255,42,85,0.18)'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.arc(p.x, p.y, gyroR, ang - 0.42, ang); ctx.closePath(); ctx.fill();
            ctx.fillStyle = 'rgba(255,110,150,0.24)'; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.arc(p.x, p.y, gyroR, ang - 0.16, ang); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(255,42,85,0.34)'; ctx.lineWidth = 20; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(gx, gy); ctx.stroke();
            ctx.strokeStyle = '#ff2a55'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(gx, gy); ctx.stroke();
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(gx, gy); ctx.stroke();
            ctx.fillStyle = 'rgba(255,42,85,0.55)'; ctx.beginPath(); ctx.arc(gx, gy, 12, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(gx, gy, 4.8, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        } else if (wObj.id === 'fusion_singularity') {
          const singR = Math.min(def.range * 2.0, range * area);
          ctx.fillStyle = 'rgba(4, 4, 12, 0.55)'; ctx.beginPath(); ctx.arc(p.x, p.y, singR, 0, Math.PI * 2); ctx.fill();
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(255,42,85,0.22)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(p.x, p.y, singR, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,130,170,0.65)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(p.x, p.y, singR, 0, Math.PI * 2); ctx.stroke();
          for (let a = 0; a < 3; a++) {
            const spin = -p.gyroAngle * (1.35 + a * 0.25) + a * 2.09;
            ctx.strokeStyle = a === 0 ? 'rgba(255,42,85,0.68)' : (a === 1 ? 'rgba(191,90,242,0.68)' : 'rgba(0,243,255,0.55)');
            ctx.lineWidth = 4.2 - a * 0.6;
            ctx.beginPath(); ctx.arc(p.x, p.y, singR * (0.35 + a * 0.24), spin, spin + 2.2); ctx.stroke();
          }
          ctx.restore();
        }
      }
    }

    const drawRibbon = (pts, maxW, col, alpha) => {
      const n = pts.length; if (n < 2) return;
      ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const f = i / (n - 1), p0 = pts[i > 0 ? i - 1 : i], p1 = pts[i < n - 1 ? i + 1 : i];
        let dx = p1.x - p0.x, dy = p1.y - p0.y; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
        const hw = maxW * f, lx = pts[i].x - dy * hw, ly = pts[i].y + dx * hw;
        if (i === 0) ctx.moveTo(lx, ly); else ctx.lineTo(lx, ly);
      }
      for (let i = n - 1; i >= 0; i--) {
        const f = i / (n - 1), p0 = pts[i > 0 ? i - 1 : i], p1 = pts[i < n - 1 ? i + 1 : i];
        let dx = p1.x - p0.x, dy = p1.y - p0.y; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
        const hw = maxW * f;
        ctx.lineTo(pts[i].x + dy * hw, pts[i].y - dx * hw);
      }
      ctx.closePath(); ctx.fill();
    };

    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const sl of state.slashes) {
      const prog = 1 - Math.max(0, Math.min(1, sl.life / sl.maxLife));
      const ease = 1 - Math.pow(1 - prog, 2.6), alpha = Math.pow(1 - prog, 1.35);
      const curR = sl.r * (0.80 + 0.24 * ease), isRed = sl.color === '#ff2a55';
      ctx.globalAlpha = alpha * 0.25; ctx.fillStyle = sl.color;
      ctx.beginPath(); ctx.moveTo(sl.x, sl.y); ctx.arc(sl.x, sl.y, curR, sl.ang - sl.arcHalf, sl.ang + sl.arcHalf); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = alpha * 0.45; ctx.strokeStyle = sl.color; ctx.lineWidth = (isRed ? 18 : 12) * (1 - prog * 0.4);
      ctx.beginPath(); ctx.arc(sl.x, sl.y, curR, sl.ang - sl.arcHalf, sl.ang + sl.arcHalf); ctx.stroke();
      ctx.globalAlpha = alpha; ctx.strokeStyle = isRed ? '#ffffff' : sl.color; ctx.lineWidth = isRed ? 3.5 : 4;
      ctx.beginPath(); ctx.arc(sl.x, sl.y, curR, sl.ang - sl.arcHalf, sl.ang + sl.arcHalf); ctx.stroke();
    }
    for (const rg of state.rings) {
      if (rg.startR === undefined) rg.startR = rg.r;
      const prog = 1 - Math.max(0, Math.min(1, rg.life / rg.maxLife));
      const ease = 1 - Math.pow(1 - prog, 3), alpha = Math.pow(1 - prog, 1.3);
      const curR = (rg.maxR !== undefined) ? (rg.startR + (rg.maxR - rg.startR) * ease) : (rg.startR * (0.65 + 0.4 * ease));
      ctx.globalAlpha = alpha * 0.34; ctx.strokeStyle = rg.color; ctx.lineWidth = 11 * (1 - prog * 0.5);
      ctx.beginPath(); ctx.arc(rg.x, rg.y, Math.max(2, curR), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = alpha; ctx.strokeStyle = rg.color === '#ff2a55' ? '#ffb3c6' : rg.color; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, Math.max(2, curR), 0, Math.PI * 2); ctx.stroke();
    }
    for (const bm of state.beams) {
      if (!bm.maxLife) bm.maxLife = Math.max(0.22, bm.life);
      const prog = 1 - Math.max(0, Math.min(1, bm.life / bm.maxLife));
      const fade = Math.pow(1 - prog, 1.5), w = bm.width * (0.3 + 0.7 * fade);
      ctx.globalAlpha = fade * 0.30; ctx.strokeStyle = bm.color; ctx.lineWidth = w * 3.0;
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
      ctx.globalAlpha = fade * 0.85; ctx.strokeStyle = bm.color; ctx.lineWidth = w * 1.2;
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
      ctx.globalAlpha = fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.4, w * 0.44);
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
      ctx.fillStyle = bm.color; ctx.beginPath(); ctx.arc(bm.x2, bm.y2, w * 1.35, 0, Math.PI * 2); ctx.fill();
      if (bm.isSpear) {
        const ang = Math.atan2(bm.y2 - bm.y1, bm.x2 - bm.x1);
        ctx.fillStyle = '#ffffff'; ctx.beginPath();
        ctx.moveTo(bm.x2 + Math.cos(ang) * 16, bm.y2 + Math.sin(ang) * 16);
        ctx.lineTo(bm.x2 + Math.cos(ang + 2.4) * 13, bm.y2 + Math.sin(ang + 2.4) * 13);
        ctx.lineTo(bm.x2 + Math.cos(ang - 2.4) * 13, bm.y2 + Math.sin(ang - 2.4) * 13);
        ctx.closePath(); ctx.fill();
      }
    }
    for (const ac of state.arcs) {
      if (ac.mx1 === undefined) {
        ac.mx1 = ac.x1 + (ac.x2 - ac.x1) * 0.35 + (Math.random() - 0.5) * 26;
        ac.my1 = ac.y1 + (ac.y2 - ac.y1) * 0.35 + (Math.random() - 0.5) * 26;
        ac.mx2 = ac.x1 + (ac.x2 - ac.x1) * 0.70 + (Math.random() - 0.5) * 26;
        ac.my2 = ac.y1 + (ac.y2 - ac.y1) * 0.70 + (Math.random() - 0.5) * 26;
      }
      ctx.globalAlpha = 0.35; ctx.strokeStyle = ac.color; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(ac.x1, ac.y1); ctx.lineTo(ac.mx1, ac.my1); ctx.lineTo(ac.mx2, ac.my2); ctx.lineTo(ac.x2, ac.y2); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(ac.x1, ac.y1); ctx.lineTo(ac.mx1, ac.my1); ctx.lineTo(ac.mx2, ac.my2); ctx.lineTo(ac.x2, ac.y2); ctx.stroke();
    }
    for (const b of state.bullets) {
      if (!b.trail) b.trail = [];
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 11) b.trail.shift();
      const r = b.r || 5, isRed = b.color === '#ff2a55';
      drawRibbon(b.trail, r * (isRed ? 1.35 : 1.05), b.isMortar ? '#ffae00' : b.color, isRed ? 0.52 : 0.38);
      if (isRed || b.homing) drawRibbon(b.trail.slice(-6), r * 0.5, '#ffffff', 0.65);
      ctx.globalAlpha = 0.38; ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(b.x, b.y, r * 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
      if (isRed || b.homing) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.48, 0, Math.PI * 2); ctx.fill(); }
    }
    for (const eb of state.enemyBullets) {
      ctx.globalAlpha = 0.35; ctx.fillStyle = '#ffae00'; ctx.beginPath(); ctx.arc(eb.x, eb.y, 10.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = '#ffae00'; ctx.beginPath(); ctx.arc(eb.x, eb.y, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(eb.x, eb.y, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 0.42;
    for (const pt of state.particles) { ctx.fillStyle = pt.color; ctx.fillRect(pt.x - pt.size * 0.6, pt.y - pt.size * 0.6, pt.size * 2.2, pt.size * 2.2); }
    ctx.globalAlpha = 0.95; ctx.fillStyle = '#ffffff';
    for (const pt of state.particles) { ctx.fillRect(pt.x, pt.y, pt.size, pt.size); }
    ctx.restore();

    if (p.downed) {
      ctx.strokeStyle = '#ff2a55'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, 48, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,42,85,0.4)'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    } else {
      const pCol = NET.myColor || '#00f3ff';
      if (!p.trail) p.trail = [];
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 14) p.trail.shift();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      drawRibbon(p.trail, p.r * 0.92, pCol, 0.34);
      drawRibbon(p.trail.slice(-6), p.r * 0.42, '#ffffff', 0.45);
      ctx.globalAlpha = 0.28; ctx.fillStyle = pCol; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      const _flashW = (p.invuln > 0 && Math.floor(p.invuln * 20) % 2);
      if (typeof drawSpaceship === 'function') {
        drawSpaceship(ctx, p.x, p.y, p.r, p.angle ?? -Math.PI / 2, state.shipId || 'viper', _flashW ? '#ffffff' : pCol, Math.hypot(p.vx, p.vy) > 10, _nowSec);
      } else {
        ctx.fillStyle = _flashW ? '#ffffff' : pCol; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      if (NET.isActive()) { ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = pCol; ctx.fillText(typeof getPilotName === 'function' ? getPilotName() : 'YOU', p.x, p.y - p.r - 10); }
    }
    ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
    for (const ft of state.floatTexts) { ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y); }
    ctx.restore();

    if (input.joyActive && state.mode === 'play' && !p.downed) {
      ctx.strokeStyle = 'rgba(0, 243, 255, 0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(input.startX, input.startY, 46, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(0, 243, 255, 0.5)'; ctx.beginPath(); ctx.arc(input.startX + input.moveX * 46, input.startY + input.moveY * 46, 18, 0, Math.PI * 2); ctx.fill();
    }
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now; update(dt); render(); requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  initStarterPicker();
  document.getElementById('startBtn').onclick = () => startNewGame(false);
  document.getElementById('restartBtn').onclick = () => startNewGame(false);
  document.getElementById('toggleStatsBtn').onclick = () => document.getElementById('statsDrawer').classList.toggle('hidden');
  document.getElementById('rerollBtn').onclick = () => {
    if (state.data < state.rerollCost) return;
    state.data -= state.rerollCost; state.rerollCost = Math.round(state.rerollCost * 1.4) + 3;
    for (let i = 0; i < 3; i++) {
      if (!state.shopOffers[i].locked || state.shopOffers[i].bought) state.shopOffers[i] = generateSingleOffer(state);
    }
    renderShopAll(state);
  };
  document.getElementById('nextWaveBtn').onclick = () => {
    if (!NET.isActive()) { state.wave++; startWave(); return; }
    state.myReady = !state.myReady;
    document.getElementById('nextWaveBtn').textContent = state.myReady ? 'ĐÃ SẴN SÀNG ✓ (CHỜ TEAM)' : `SẴN SÀNG WAVE ${state.wave + 1} ▶`;
  };
})();
