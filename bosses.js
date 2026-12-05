const BOSS_DEFS = {
  10: { id: 'boss_warden',   name: 'CORE WARDEN',         color: '#00f3ff', r: 64, speed: 74,  hpBase: 5400,  dmgBase: 44 },
  20: { id: 'boss_hivemind', name: 'HIVEMIND NEXUS',      color: '#00e5ff', r: 70, speed: 62,  hpBase: 12200, dmgBase: 64 },
  30: { id: 'boss_archon',   name: 'VOID ARCHON',         color: '#bf5af2', r: 67, speed: 78,  hpBase: 21800, dmgBase: 86 },
  40: { id: 'boss_reaper',   name: 'CRIMSON EXECUTIONER', color: '#ff1744', r: 70, speed: 84,  hpBase: 34200, dmgBase: 110 },
  50: { id: 'boss_omega',    name: 'OMEGA ARCHITECT',     color: '#ffae00', r: 78, speed: 72,  hpBase: 54000, dmgBase: 138 }
};

function createBossEntity(state, uid, forceElite) {
  const w = state.wave || 10;
  const key = w >= 50 ? 50 : (BOSS_DEFS[w] ? w : 10);
  const def = BOSS_DEFS[key];
  const teamSize = Math.max(1, Object.keys(NET.peers || {}).length);
  const endlessMult = w > 50 ? (1 + (w - 50) * 0.18) : 1;
  const isElite = (typeof forceElite === 'boolean') ? forceElite : (Math.random() < 0.22);

  const maxHp = Math.round(def.hpBase * endlessMult * (1 + (teamSize - 1) * 0.55) * (isElite ? 1.95 : 1.0));
  const dmg = Math.round(def.dmgBase * endlessMult * (isElite ? 1.40 : 1.0));
  const speed = Math.round(def.speed * (isElite ? 1.18 : 1.0));
  const r = Math.round(def.r * (isElite ? 1.22 : 1.0));

  const p = state.player;
  const ang = Math.random() * Math.PI * 2;
  const bx = Math.max(120, Math.min(CONFIG.ARENA_SIZE - 120, p.x + Math.cos(ang) * 460));
  const by = Math.max(120, Math.min(CONFIG.ARENA_SIZE - 120, p.y + Math.sin(ang) * 460));

  return {
    uid,
    isBoss: true,
    bossId: def.id,
    bossName: isElite ? `★ [TINH ANH] ${def.name}` : def.name,
    isElite,
    type: 'boss',
    x: bx, y: by, r,
    hp: maxHp, maxHp,
    speed, color: def.color, dmg,
    val: 25 + w * 2,
    aiState: 'idle',
    aiTimer: 1.5,
    subTimer: 0,
    aimAng: 0,
    slashLocked: false,
    orbitAng: 0,
    phase2: false,
    flash: 0, thornsCd: 0
  };
}

function initWaveBoss(state, helpers) {
  const hud = document.getElementById('bossHud');
  if (hud) hud.classList.add('hidden');
  if (!state || state.wave % 10 !== 0) return;
  if (NET.isActive() && !NET.isHost) return;

  const uid = helpers && helpers.allocUid ? helpers.allocUid() : Math.floor(Math.random() * 1e9);
  const boss = createBossEntity(state, uid);
  state.enemies.push(boss);
  state.rings.push({ x: boss.x, y: boss.y, r: 20, maxR: 160, color: boss.isElite ? '#ffae00' : boss.color, life: 0.45, maxLife: 0.45 });
  if (helpers && helpers.addFloatText) {
    helpers.addFloatText(boss.x, boss.y - boss.r - 16, boss.bossName, boss.isElite ? '#ffae00' : '#ff2a55');
  }
}

function tickBossSystem(state, dt, helpers) {
  const hud = document.getElementById('bossHud');
  const boss = state.enemies.find(e => !e.dead && e.isBoss);
  if (!boss) {
    if (hud && !hud.classList.contains('hidden')) hud.classList.add('hidden');
    return;
  }

  // Khóa đồng hồ wave & giảm bớt tốc độ đẻ quái rác khi Boss còn sống
  state.waveTime = Math.max(10, state.waveTime + dt);
  const wt = document.getElementById('waveTimer');
  if (wt) wt.textContent = 'BOSS';

  if (hud) {
    hud.classList.remove('hidden');
    const nameEl = document.getElementById('bossHudName');
    const hpText = document.getElementById('bossHudHpText');
    const hpFill = document.getElementById('bossHudFill');
    const pct = Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100));
    if (nameEl) {
      nameEl.textContent = boss.bossName || 'BOSS';
      nameEl.style.color = boss.isElite ? '#ffae00' : (boss.color || '#ff2a55');
    }
    if (hpText) hpText.textContent = `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`;
    if (hpFill) {
      hpFill.style.width = `${pct}%`;
      hpFill.style.background = boss.isElite
        ? 'linear-gradient(90deg, #ff2a55, #ffae00)'
        : `linear-gradient(90deg, ${boss.color || '#ff2a55'}, #ff2a55)`;
    }
  }
}

function fireBossCrossSlash(e, angles, halfW, dmgMult, state, helpers) {
  const slashLen = 2400;
  const p = state.player;
  let hitPlayer = false;
  for (const ang of angles) {
    const x2 = e.x + Math.cos(ang) * slashLen;
    const y2 = e.y + Math.sin(ang) * slashLen;
    state.beams.push({ x1: e.x, y1: e.y, x2, y2, color: '#ff1744', width: halfW * 1.8, life: 0.30, maxLife: 0.30 });
    state.beams.push({ x1: e.x, y1: e.y, x2, y2, color: '#ffffff', width: 11, life: 0.22, maxLife: 0.22 });
    if (!p.downed && !hitPlayer) {
      const ldx = x2 - e.x, ldy = y2 - e.y, len2 = ldx * ldx + ldy * ldy;
      const t = Math.max(0, Math.min(1, ((p.x - e.x) * ldx + (p.y - e.y) * ldy) / len2));
      const dSeg = Math.hypot(p.x - (e.x + t * ldx), p.y - (e.y + t * ldy));
      if (dSeg <= halfW + p.r * 0.68) hitPlayer = true;
    }
  }
  if (hitPlayer && helpers && helpers.damagePlayer) {
    helpers.damagePlayer(Math.round(e.dmg * dmgMult));
  }
}

function updateBossAI(e, best, dx, dy, dist, dt, state, helpers) {
  const cdMult = e.isElite ? 0.75 : 1.0;
  const p = state.player;
  e.orbitAng = (e.orbitAng || 0) + (e.phase2 ? 1.85 : 1.25) * dt;

  // Kích hoạt Phase 2 cho Boss Cuối Wave 50 khi dưới 50% HP
  if (e.bossId === 'boss_omega' && !e.phase2 && e.hp <= e.maxHp * 0.5) {
    e.phase2 = true;
    e.speed = Math.round(e.speed * 1.25);
    e.aiState = 'idle';
    e.aiTimer = 0.6;
    state.rings.push({ x: e.x, y: e.y, r: e.r, maxR: 320, color: '#ffae00', life: 0.45, maxLife: 0.45 });
    if (helpers && helpers.addFloatText) helpers.addFloatText(e.x, e.y - e.r - 20, 'PHASE 2: QUÁ TẢI HỆ THỐNG!', '#ffae00');
    if (!p.downed && dist < 280) {
      const kd = dist || 1;
      p.x = Math.max(p.r, Math.min(CONFIG.ARENA_SIZE - p.r, p.x + ((p.x - e.x) / kd) * 140));
      p.y = Math.max(p.r, Math.min(CONFIG.ARENA_SIZE - p.r, p.y + ((p.y - e.y) / kd) * 140));
    }
  }

  // Laser quỹ đạo xoay quanh Boss Cuối (OMEGA ARCHITECT)
  if (e.bossId === 'boss_omega') {
    const beamCnt = e.phase2 ? (e.isElite ? 5 : 4) : 3;
    const beamLen = e.phase2 ? 245 : 205;
    e.laserHitCd = Math.max(0, (e.laserHitCd || 0) - dt);
    if (!p.downed && e.laserHitCd <= 0) {
      for (let k = 0; k < beamCnt; k++) {
        const ang = e.orbitAng + (k * Math.PI * 2) / beamCnt;
        const lx2 = e.x + Math.cos(ang) * beamLen, ly2 = e.y + Math.sin(ang) * beamLen;
        const ldx = lx2 - e.x, ldy = ly2 - e.y, l2 = ldx * ldx + ldy * ldy;
        const t = Math.max(0, Math.min(1, ((p.x - e.x) * ldx + (p.y - e.y) * ldy) / l2));
        if (Math.hypot(p.x - (e.x + t * ldx), p.y - (e.y + t * ldy)) <= p.r + 9) {
          e.laserHitCd = 0.45;
          if (helpers && helpers.damagePlayer) helpers.damagePlayer(Math.round(e.dmg * 0.85));
          break;
        }
      }
    }
  }

  // Xử lý trạng thái đang tụ lực / lướt
  if (e.aiState === 'dash_charge') {
    e.aiTimer -= dt;
    if (e.aiTimer <= 0) {
      e.aiState = 'dash_move';
      e.aiTimer = 0.42;
      e.dashVx = Math.cos(e.aimAng) * 650;
      e.dashVy = Math.sin(e.aimAng) * 650;
      state.rings.push({ x: e.x, y: e.y, r: e.r, maxR: e.r + 60, color: e.color, life: 0.25, maxLife: 0.25 });
    }
    return true;
  }
  if (e.aiState === 'dash_move') {
    e.aiTimer -= dt;
    e.x = Math.max(e.r, Math.min(CONFIG.ARENA_SIZE - e.r, e.x + e.dashVx * dt));
    e.y = Math.max(e.r, Math.min(CONFIG.ARENA_SIZE - e.r, e.y + e.dashVy * dt));
    if (e.aiTimer <= 0) { e.aiState = 'idle'; e.aiTimer = 1.4 * cdMult; }
    return true;
  }
  if (e.aiState === 'slash_charge') {
    e.aiTimer -= dt;
    const desired = Math.atan2(best.y - e.y, best.x - e.x);
    if (e.aiTimer > 0.45) {
      const diff = Math.atan2(Math.sin(desired - e.aimAng), Math.cos(desired - e.aimAng));
      e.aimAng += diff * Math.min(1, 3.0 * dt);
      e.slashLocked = false;
    } else {
      e.slashLocked = true;
    }
    if (e.aiTimer <= 0) {
      const angles = e.slashOffsets.map(off => e.aimAng + off);
      fireBossCrossSlash(e, angles, e.isElite ? 56 : 46, 1.45, state, helpers);
      e.aiState = 'idle';
      e.aiTimer = (e.phase2 ? 1.5 : 2.1) * cdMult;
      e.slashLocked = false;
    }
    return true;
  }

  // Di chuyển đuổi theo mục tiêu
  if (dist > e.r + 35) {
    e.x = Math.max(e.r, Math.min(CONFIG.ARENA_SIZE - e.r, e.x + (dx / dist) * e.speed * dt));
    e.y = Math.max(e.r, Math.min(CONFIG.ARENA_SIZE - e.r, e.y + (dy / dist) * e.speed * dt));
  }

  e.aiTimer -= dt;
  if (e.aiTimer > 0) return true;

  // Chọn chiêu thức theo từng Boss
  const roll = Math.random();
  if (e.bossId === 'boss_warden') {
    if (roll < 0.5) {
      const cnt = e.isElite ? 18 : 14;
      for (let k = 0; k < cnt; k++) {
        const a = e.orbitAng + (k * Math.PI * 2) / cnt;
        state.enemyBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, dmg: Math.round(e.dmg * 0.75), life: 3.2 });
      }
      state.rings.push({ x: e.x, y: e.y, r: e.r, maxR: e.r + 55, color: e.color, life: 0.25, maxLife: 0.25 });
      e.aiTimer = 2.0 * cdMult;
    } else {
      e.aiState = 'dash_charge';
      e.aiTimer = 0.75;
      e.aimAng = Math.atan2(best.y - e.y, best.x - e.x);
    }
  } else if (e.bossId === 'boss_hivemind') {
    if (roll < 0.52) {
      const w = state.wave || 20;
      const cnt = e.isElite ? 6 : 4;
      for (let k = 0; k < cnt; k++) {
        if (state.enemies.length >= CONFIG.MAX_ENEMIES - 4) break;
        const a = (k * Math.PI * 2) / cnt;
        const sx = Math.max(40, Math.min(CONFIG.ARENA_SIZE - 40, e.x + Math.cos(a) * (e.r + 24)));
        const sy = Math.max(40, Math.min(CONFIG.ARENA_SIZE - 40, e.y + Math.sin(a) * (e.r + 24)));
        const mhp = Math.round(95 + w * 14);
        state.enemies.push({
          uid: helpers && helpers.allocUid ? helpers.allocUid() : Math.floor(Math.random() * 1e9),
          type: 'swarmling', x: sx, y: sy, r: 12, hp: mhp, maxHp: mhp, speed: 165,
          color: '#00e5ff', dmg: Math.round(e.dmg * 0.55), val: 1, flash: 0.08, thornsCd: 0
        });
      }
      state.rings.push({ x: e.x, y: e.y, r: e.r, maxR: e.r + 75, color: '#00e5ff', life: 0.3, maxLife: 0.3 });
      e.aiTimer = 2.6 * cdMult;
    } else {
      const baseA = Math.atan2(best.y - e.y, best.x - e.x);
      const fan = e.isElite ? 9 : 7;
      for (let k = 0; k < fan; k++) {
        const a = baseA + (k - (fan - 1) / 2) * 0.16;
        state.enemyBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 290, vy: Math.sin(a) * 290, dmg: Math.round(e.dmg * 0.72), life: 2.8 });
      }
      e.aiTimer = 1.8 * cdMult;
    }
  } else if (e.bossId === 'boss_archon') {
    if (roll < 0.45) {
      const oldX = e.x, oldY = e.y;
      const a = Math.random() * Math.PI * 2;
      e.x = Math.max(90, Math.min(CONFIG.ARENA_SIZE - 90, p.x + Math.cos(a) * 320));
      e.y = Math.max(90, Math.min(CONFIG.ARENA_SIZE - 90, p.y + Math.sin(a) * 320));
      state.arcs.push({ x1: oldX, y1: oldY, x2: e.x, y2: e.y, color: '#bf5af2', life: 0.25 });
      state.rings.push({ x: e.x, y: e.y, r: 16, maxR: e.r + 70, color: '#bf5af2', life: 0.3, maxLife: 0.3 });
      e.aiTimer = 1.5 * cdMult;
    } else {
      const cnt = e.isElite ? 16 : 12;
      for (let k = 0; k < cnt; k++) {
        const a = e.orbitAng + (k * Math.PI * 2) / cnt;
        state.enemyBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 265, vy: Math.sin(a) * 265, dmg: Math.round(e.dmg * 0.7), life: 3.0, isCurse: true });
      }
      e.aiTimer = 1.9 * cdMult;
    }
  } else if (e.bossId === 'boss_reaper') {
    if (roll < 0.65) {
      e.aiState = 'slash_charge';
      e.aiTimer = 1.25;
      e.aimAng = Math.atan2(best.y - e.y, best.x - e.x);
      e.slashOffsets = e.isElite ? [-0.42, -0.14, 0.14, 0.42] : [-0.34, 0, 0.34];
      e.slashLocked = false;
    } else {
      e.aiState = 'dash_charge';
      e.aiTimer = 0.65;
      e.aimAng = Math.atan2(best.y - e.y, best.x - e.x);
    }
  } else {
    // BOSS CUỐI: OMEGA ARCHITECT (WAVE 50)
    if (roll < 0.52) {
      e.aiState = 'slash_charge';
      e.aiTimer = e.phase2 ? 1.15 : 1.3;
      e.aimAng = Math.atan2(best.y - e.y, best.x - e.x);
      e.slashOffsets = e.phase2
        ? [0, (Math.PI * 2) / 5, (Math.PI * 4) / 5, (Math.PI * 6) / 5, (Math.PI * 8) / 5]
        : [-0.35, 0, 0.35];
      e.slashLocked = false;
    } else if (roll < 0.80) {
      const cnt = e.phase2 ? 22 : 16;
      for (let k = 0; k < cnt; k++) {
        const a = e.orbitAng * 1.5 + (k * Math.PI * 2) / cnt;
        state.enemyBullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 285, vy: Math.sin(a) * 285, dmg: Math.round(e.dmg * 0.72), life: 3.2, isCurse: e.phase2 });
      }
      e.aiTimer = 1.7 * cdMult;
    } else {
      e.aiState = 'dash_charge';
      e.aiTimer = 0.65;
      e.aimAng = Math.atan2(best.y - e.y, best.x - e.x);
    }
  }
  return true;
}

function handleBossDeath(e, state, helpers) {
  const hud = document.getElementById('bossHud');
  if (hud) hud.classList.add('hidden');

  state.shake = 22;
  state.rings.push({ x: e.x, y: e.y, r: 20, maxR: 260, color: '#ffae00', life: 0.55, maxLife: 0.55 });
  state.rings.push({ x: e.x, y: e.y, r: 15, maxR: 180, color: '#ff2a55', life: 0.45, maxLife: 0.45 });
  if (helpers && helpers.spawnParticles) helpers.spawnParticles(e.x, e.y, '#ffae00', 32, 260);
  if (helpers && helpers.addFloatText) helpers.addFloatText(e.x, e.y - 20, `TIÊU DIỆT ${e.bossName}!`, '#ffae00');

  // Thưởng rương Đỏ / Vàng trực tiếp vào hàng chờ mở rương
  if (!NET.isActive() || NET.isHost) {
    state.pendingChests.push({ tier: e.isElite ? 5 : 4 });
    if (e.bossId === 'boss_omega' || e.isElite) state.pendingChests.push({ tier: 5 });
    const hudC = document.getElementById('hudChests');
    if (hudC) {
      hudC.classList.remove('hidden');
      hudC.textContent = `RƯƠNG: ${state.pendingChests.length}`;
    }
  }

  // Nếu hạ Boss Cuối Wave 50 lần đầu -> hiện màn hình Chiến Thắng!
  if (state.wave === 50 && !state.victoryShown) {
    state.victoryShown = true;
    state.mode = 'victory';
    const vic = document.getElementById('victoryScreen');
    const stEl = document.getElementById('victoryStats');
    if (stEl) stEl.textContent = `ĐÃ HẠ OMEGA ARCHITECT • KILL: ${state.kills} • DATA: ${state.data}`;
    if (vic) vic.classList.remove('hidden');
    return;
  }

  // Kết thúc Wave Boss sau 0.25s để sang phần thưởng & Shop
  state.waveTime = Math.min(state.waveTime, 0.25);
}

function drawBossShape(ctx, e, tSec) {
  const isFlash = e.flash > 0;
  const col = isFlash ? '#ffffff' : e.color;
  const r = e.r;

  // 1. Vẽ vùng cảnh báo chém xuyên map của Boss
  if (e.aiState === 'slash_charge' && Array.isArray(e.slashOffsets)) {
    const slashLen = 2400;
    const halfW = e.isElite ? 56 : 46;
    const maxT = e.phase2 ? 1.15 : 1.3;
    const prog = 1 - Math.max(0, Math.min(1, e.aiTimer / maxT));
    const innerW = halfW * (1 - prog);
    for (const off of e.slashOffsets) {
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate((e.aimAng || 0) + off);
      ctx.fillStyle = e.slashLocked ? 'rgba(255, 23, 68, 0.24)' : 'rgba(255, 23, 68, 0.13)';
      ctx.fillRect(0, -halfW, slashLen, halfW * 2);
      ctx.strokeStyle = e.slashLocked ? 'rgba(255, 200, 210, 0.9)' : 'rgba(255, 23, 68, 0.65)';
      ctx.lineWidth = e.slashLocked ? 2.6 : 1.6;
      ctx.strokeRect(0, -halfW, slashLen, halfW * 2);
      ctx.strokeStyle = e.slashLocked ? '#ffffff' : '#ff5252';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -innerW); ctx.lineTo(slashLen, -innerW);
      ctx.moveTo(0, innerW); ctx.lineTo(slashLen, innerW);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. Vẽ đường ngắm lướt của Boss
  if (e.aiState === 'dash_charge') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 42, 85, 0.78)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + Math.cos(e.aimAng || 0) * 380, e.y + Math.sin(e.aimAng || 0) * 380);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Laser quỹ đạo của Boss Cuối Wave 50 (OMEGA ARCHITECT)
  if (e.bossId === 'boss_omega') {
    const beamCnt = e.phase2 ? (e.isElite ? 5 : 4) : 3;
    const beamLen = e.phase2 ? 245 : 205;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let k = 0; k < beamCnt; k++) {
      const ang = (e.orbitAng || 0) + (k * Math.PI * 2) / beamCnt;
      const lx2 = e.x + Math.cos(ang) * beamLen, ly2 = e.y + Math.sin(ang) * beamLen;
      ctx.strokeStyle = 'rgba(255, 42, 85, 0.35)'; ctx.lineWidth = 16;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(lx2, ly2); ctx.stroke();
      ctx.strokeStyle = '#ff2a55'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(lx2, ly2); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(lx2, ly2); ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Hào quang & Thân Boss bát giác khổng lồ
  if (e.isElite) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 174, 0, 0.85)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r + 9 + Math.sin((tSec || 0) * 8) * 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate((tSec || 0) * 0.9);
  ctx.fillStyle = isFlash ? '#ffffff' : '#090614';
  ctx.strokeStyle = col;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = (i % 2 === 0) ? r * 1.08 : r * 0.88;
    const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // Vòng giáp trong xoay ngược
  ctx.rotate(-(tSec || 0) * 2.1);
  ctx.strokeStyle = e.isElite ? '#ffae00' : '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(-r * 0.48, -r * 0.48, r * 0.96, r * 0.96);

  // Lõi năng lượng trung tâm
  ctx.fillStyle = e.phase2 ? '#ff2a55' : col;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Vương miện Boss / Boss Tinh Anh
  const cy = e.y - r - 12;
  ctx.save();
  ctx.fillStyle = e.isElite ? '#ffae00' : '#ff2a55';
  ctx.beginPath();
  ctx.moveTo(e.x - 11, cy + 6);
  ctx.lineTo(e.x - 11, cy - 3);
  ctx.lineTo(e.x - 4, cy + 2);
  ctx.lineTo(e.x, cy - 7);
  ctx.lineTo(e.x + 4, cy + 2);
  ctx.lineTo(e.x + 11, cy - 3);
  ctx.lineTo(e.x + 11, cy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

  // 5. Thanh máu trực tiếp trên đầu Boss
  const barW = Math.max(108, r * 2.15), barH = 9;
  const bx = e.x - barW / 2, by = cy - 16;
  const hpPct = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
  ctx.save();
  ctx.fillStyle = 'rgba(5, 7, 16, 0.88)';
  ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
  ctx.fillStyle = e.isElite ? '#ffae00' : (e.color || '#ff2a55');
  ctx.fillRect(bx, by, barW * hpPct, barH);
  if (e.bossId === 'boss_omega') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx + barW * 0.5 - 1, by, 2, barH);
  }
  ctx.strokeStyle = e.isElite ? '#ffae00' : 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(bx - 1, by - 1, barW + 2, barH + 2);
  ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${Math.max(0, Math.ceil(e.hp))}`, e.x, by - 4);
  ctx.restore();
}

function drawBossOffscreenIndicator(ctx, state, W, H) {
  if (!state || !state.enemies || !state.player) return;
  const boss = state.enemies.find(e => !e.dead && e.isBoss);
  if (!boss) return;
  const p = state.player, zoom = (typeof CONFIG !== 'undefined' && CONFIG.CAM_ZOOM) ? CONFIG.CAM_ZOOM : 0.72;
  const sx = W / 2 + (boss.x - p.x) * zoom;
  const sy = H / 2 + (boss.y - p.y) * zoom;
  const pad = 34;
  if (sx >= pad && sx <= W - pad && sy >= pad && sy <= H - pad) return;
  const cx = W / 2, cy = H / 2;
  const dx = sx - cx, dy = sy - cy;
  const ang = Math.atan2(dy, dx);
  const tx = dx !== 0 ? ((dx > 0 ? (W - pad - cx) : (pad - cx)) / dx) : 1e9;
  const ty = dy !== 0 ? ((dy > 0 ? (H - pad - cy) : (pad - cy)) / dy) : 1e9;
  const t = Math.min(Math.abs(tx), Math.abs(ty));
  const ix = cx + dx * t, iy = cy + dy * t;
  const col = boss.isElite ? '#ffae00' : '#ff2a55';
  const pulse = 1 + 0.14 * Math.sin(performance.now() * 0.012);
  ctx.save();
  ctx.translate(ix, iy);
  ctx.save(); ctx.rotate(ang); ctx.scale(pulse, pulse);
  ctx.fillStyle = col; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(15, 0); ctx.lineTo(-10, -10); ctx.lineTo(-5, 0); ctx.lineTo(-10, 10);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  const distM = Math.round(Math.hypot(boss.x - p.x, boss.y - p.y) / 10);
  ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
  ctx.fillStyle = col;
  ctx.fillText(`BOSS ${distM}m`, 0, dy > 0 ? -14 : 21);
  ctx.restore();
}

window.addEventListener('DOMContentLoaded', () => {
  const contBtn = document.getElementById('victoryContinueBtn');
  const homeBtn = document.getElementById('victoryHomeBtn');
  if (contBtn) {
    contBtn.onclick = () => {
      const vic = document.getElementById('victoryScreen');
      if (vic) vic.classList.add('hidden');
      const rBtn = document.getElementById('restartBtn');
      // Chuyển sang màn Shop sau Wave 50 để chơi tiếp Vô Tận
      if (state) { state.mode = 'play'; state.waveTime = 0.05; } else if (typeof _devState !== 'undefined' if (typeof _devState !== 'undefined' && _devState) {if (typeof _devState !== 'undefined' && _devState) { _devState) {
        _devState.waveTime = 0.05;
        _devState.mode = 'play';
      } else {
        location.reload();
      }
    };
  }
  if (homeBtn) homeBtn.onclick = () => location.reload();
});
