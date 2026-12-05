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
    p.dashCharges = p.maxDash; p.dashActive = 0; p.invuln = 0.9; p.curseTimer = 0; p.curseStacks = 0;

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
    if (typeof initWaveBoss === 'function') initWaveBoss(state, { allocUid: () => nextEnemyUid++, addFloatText });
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
    for (const e of state.enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d <= maxRange) list.push({ e, d });
    }
    list.sort((a, b) => a.d - b.d);
    return list.slice(0, limit).map(item => item.e);
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function spawnLootOnDeath(e) {
    if (NET.isActive() && !NET.isHost) return;
    const exactDrop = e.val * state.stats.finalDataMult;
    const dropVal = Math.floor(exactDrop) + (Math.random() < (exactDrop % 1) ? 1 : 0);
    if (dropVal > 0) {
      if (state.shards.length >= 120) state.shards.shift();
      const sx = Math.round(e.x), sy = Math.round(e.y);
      state.shards.push({ sid: nextShardId++, x: sx, y: sy, sx, sy, val: dropVal, ttl: 28, magnetized: false });
    }
    const chestChance = e.isElite ? 0.075 : ((e.type === 'tank' || e.type === 'shooter' || e.type === 'slime') ? 0.009 : 0.005);
    if (Math.random() < chestChance && state.chests.length < 18) {
      const _r = Math.random() * 100, tier = _r < 50 ? 0 : _r < 76 ? 1 : _r < 89 ? 2 : _r < 96 ? 3 : _r < 99 ? 4 : 5;
      const cx = Math.round(e.x + 8), cy = Math.round(e.y - 8);
      state.chests.push({ cid: nextChestId++, x: cx, y: cy, cx, cy, tier, ttl: 45, magnetized: false });
    }
  }

  function dealDamage(e, rawDmg, color = '#fff', allowCrit = true) {
    if (!e || e.dead) return;
    const s = state.stats;
    let dmg = rawDmg, isCrit = false;
    if (allowCrit && Math.random() < s.finalCritChance) { isCrit = true; dmg *= Math.min(2.60, s.critDmg || 1.6); }
    dmg = Math.max(1, Math.round(dmg));
    e.hp -= dmg; e.flash = 0.07;
    if (e.hp > 0 && typeof onEnemyHit === 'function') onEnemyHit(e, state, { spawnParticles, addFloatText });
    addFloatText(e.x, e.y - e.r, isCrit ? `⚡${dmg}` : `${dmg}`, isCrit ? '#ffae00' : color);

    if (NET.isActive() && !NET.isHost && e.uid) {
      NET.sendToHost('hit_enemy', { uid: e.uid, dmg });
    }

    if (e.hp <= 0 && !e.dead) {
      e.dead = true; state.kills++;
      if (typeof onEnemyDeath === 'function') onEnemyDeath(e, state, { damagePlayer, spawnParticles, addFloatText, allocUid: () => nextEnemyUid++ });
      spawnParticles(e.x, e.y, e.color, 9, 150);
      spawnLootOnDeath(e);
      if (s.lifestealChance > 0 && Math.random() < s.lifestealChance) {
        const p = state.player;
        if (p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + 3); addFloatText(p.x, p.y - 22, '+3 HP', '#39ff14'); }
      }
    }
  }

  function explodeArea(x, y, radius, dmg, color) {
    state.rings.push({ x, y, r: 12, maxR: radius, color, life: 0.25, maxLife: 0.25 });
    spawnParticles(x, y, color, 8, 150);
    for (const e of state.enemies) {
      if (!e.dead && Math.hypot(e.x - x, e.y - y) <= radius + e.r) {
        dealDamage(e, dmg, color);
      }
    }
  }

  function fireChainLightning(startEnemy, dmg, jumps, chainRadius, color) {
    const visited = new Set([startEnemy]);
    let curr = startEnemy, currDmg = dmg;
    for (let j = 0; j < jumps; j++) {
      let next = null, bestD = chainRadius;
      for (const e of state.enemies) {
        if (e.dead || visited.has(e)) continue;
        const d = Math.hypot(e.x - curr.x, e.y - curr.y);
        if (d < bestD) { bestD = d; next = e; }
      }
      if (!next) break;
      visited.add(next);
      currDmg = Math.max(1, currDmg * 0.88);
      state.arcs.push({ x1: curr.x, y1: curr.y, x2: next.x, y2: next.y, color, life: 0.16 });
      dealDamage(next, currDmg, color);
      curr = next;
    }
  }

  function updateWeapons(dt) {
    const p = state.player, s = state.stats;
    if (p.downed) return;
    p.orbitAngle += s.finalRotSpeed * dt;
    p.sawAngle += s.finalRotSpeed * 1.65 * dt;
    p.gyroAngle += s.finalRotSpeed * dt;

    for (let slot = 0; slot < 6; slot++) {
      const wObj = state.weapons[slot];
      if (!wObj) continue;
      const def = WEAPONS[wObj.id], color = TIERS[wObj.tier].color;
      const typeMult = def.isMelee ? s.finalMeleeMult : s.finalRangedMult;
      const dmg = def.dmg * TIERS[wObj.tier].mult * s.finalDmgMult * typeMult;
      const cd = def.cd / s.finalAtkSpeedMult;
      const range = def.range * s.finalRangeMult;
      const area = (def.area || 1) * s.finalAreaMult;
      const projCount = Math.max(1, 1 + (s.bonusProj || 0));
      const pierceTotal = 1 + (s.pierceBonus || 0);
      wObj.timer = (wObj.timer || 0) - dt;

      if (wObj.id === 'orbital' && wObj.timer <= 0) {
        wObj.timer = jitterCd(cd);
        const slotRange = range + ((slot % 2) * 20 - 10), slotOffset = slot * 1.05;
        for (let k = 0; k < projCount; k++) {
          const ang = p.orbitAngle + slotOffset + (k * Math.PI * 2) / projCount;
          const ox = p.x + Math.cos(ang) * slotRange, oy = p.y + Math.sin(ang) * slotRange;
          for (const e of state.enemies) {
            if (!e.dead && Math.hypot(e.x - ox, e.y - oy) <= e.r + 13 * area) dealDamage(e, dmg, color);
          }
        }
      } else if (wObj.id === 'shockwave' && wObj.timer <= 0) {
        const radius = range * area;
        if (!getNearestEnemies(p.x, p.y, radius * 1.05, 1).length) continue;
        wObj.timer = jitterCd(cd);
        for (let k = 0; k < projCount; k++) {
          const rWave = radius * (1 + k * 0.18);
          state.rings.push({ x: p.x, y: p.y, r: 16, maxR: rWave, color, life: 0.28, maxLife: 0.28 });
          for (const e of state.enemies) {
            if (e.dead) continue;
            if (Math.hypot(e.x - p.x, e.y - p.y) <= rWave + e.r) {
              dealDamage(e, dmg, color);
              const pa = Math.atan2(e.y - p.y, e.x - p.x);
              e.x += Math.cos(pa) * 36 * area; e.y += Math.sin(pa) * 36 * area;
            }
          }
        }
      } else if (wObj.id === 'blade' && wObj.timer <= 0) {
        const slashR = range * area;
        const pool = getNearestEnemies(p.x, p.y, slashR * 1.1, 2);
        if (!pool.length) continue;
        wObj.timer = jitterCd(cd);
        const baseAng = Math.atan2(pool[0].y - p.y, pool[0].x - p.x);
        const arcHalf = 1.15;
        for (let k = 0; k < projCount; k++) {
          const ang = baseAng + (k * Math.PI * 2) / projCount;
          state.slashes.push({ x: p.x, y: p.y, r: slashR, ang, arcHalf, color, life: 0.2, maxLife: 0.2 });
          for (const e of state.enemies) {
            if (e.dead) continue;
            const d = Math.hypot(e.x - p.x, e.y - p.y);
            if (d <= slashR + e.r && Math.abs(angleDiff(Math.atan2(e.y - p.y, e.x - p.x), ang)) <= arcHalf) {
              dealDamage(e, dmg, color);
              const pa = Math.atan2(e.y - p.y, e.x - p.x);
              e.x += Math.cos(pa) * 24; e.y += Math.sin(pa) * 24;
            }
          }
        }
      } else if (wObj.id === 'saw' && wObj.timer <= 0) {
        wObj.timer = jitterCd(cd);
        const sawCount = 1 + projCount;
        const slotRange = range * 0.85 + (slot % 2) * 16;
        for (let k = 0; k < sawCount; k++) {
          const ang = p.sawAngle + slot * 0.8 + (k * Math.PI * 2) / sawCount;
          const sx = p.x + Math.cos(ang) * slotRange, sy = p.y + Math.sin(ang) * slotRange;
          for (const e of state.enemies) {
            if (!e.dead && Math.hypot(e.x - sx, e.y - sy) <= e.r + 15 * area) dealDamage(e, dmg, color);
          }
        }
      } else if (wObj.id === 'spear' && wObj.timer <= 0) {
        const pool = getNearestEnemies(p.x, p.y, range, 3);
        if (!pool.length) continue;
        wObj.timer = jitterCd(cd);
        const t = pool[slot % pool.length];
        const baseAng = jitterAngle(Math.atan2(t.y - p.y, t.x - p.x), 0.08);
        for (let k = 0; k < projCount; k++) {
          const ang = baseAng + (k - (projCount - 1) / 2) * 0.16;
          const ex = p.x + Math.cos(ang) * range, ey = p.y + Math.sin(ang) * range;
          state.beams.push({ x1: p.x, y1: p.y, x2: ex, y2: ey, color, width: 8 * area, life: 0.16, isSpear: true });
          for (const e of state.enemies) {
            if (!e.dead && distToSegment(e.x, e.y, p.x, p.y, ex, ey) <= e.r + 12 * area) dealDamage(e, dmg, color);
          }
        }
      } else if (wObj.id === 'laser' && wObj.timer <= 0) {
        const pool = getNearestEnemies(p.x, p.y, range, Math.max(projCount, 4));
        if (!pool.length) continue;
        wObj.timer = jitterCd(cd);
        for (let k = 0; k < projCount; k++) {
          const t = pool[(slot + k) % pool.length];
          const ang = jitterAngle(Math.atan2(t.y - p.y, t.x - p.x), 0.09);
          const ex = p.x + Math.cos(ang) * range, ey = p.y + Math.sin(ang) * range;
          state.beams.push({ x1: p.x, y1: p.y, x2: ex, y2: ey, color, width: 4 * area, life: 0.16 });
          for (const e of state.enemies) {
            if (!e.dead && distToSegment(e.x, e.y, p.x, p.y, ex, ey) <= e.r + 7 * area) dealDamage(e, dmg, color);
          }
        }
      } else if (wObj.id === 'pulse' && wObj.timer <= 0) {
        const pool = getNearestEnemies(p.x, p.y, range, 3);
        if (!pool.length) continue;
        wObj.timer = jitterCd(cd);
        const target = pool[slot % pool.length];
        const baseAng = jitterAngle(Math.atan2(target.y - p.y, target.x - p.x), 0.1);
        const pierce = pierceTotal + (wObj.tier >= 3 ? 1 : 0);
        for (let k = 0; k < projCount; k++) {
          const a = baseAng + (k - (projCount - 1) / 2) * 0.12, spd = 630 + (Math.random() - 0.5) * 60;
          state.bullets.push({ x: p.x, y: p.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, dmg, color, life: range / 620 + 0.1, pierce, hitSet: new Set() });
        }
      } else if (wObj.id === 'arc' && wObj.timer <= 0) {
        const pool = getNearestEnemies(p.x, p.y, range, 3);
        if (!pool.length) continue;
        wObj.timer = jitterCd(cd);
        const first = pool[slot % pool.length];
        state.arcs.push({ x1: p.x, y1: p.y, x2: first.x, y2: first.y, color, life: 0.18 });
        dealDamage(first, dmg, color);
        fireChainLightning(first, dmg, 3 + (s.bonusProj || 0), 175 * area, color);
      } else if (wObj.id === 'mortar' && wObj.timer <= 0) {
        const pool = getNearestEnemies(p.x, p.y, range, 3);
        if (!pool.length) continue;
        wObj.timer = jitterCd(cd);
        for (let k = 0; k < projCount; k++) {
          const t = pool[(slot + k) % pool.length];
          const ang = jitterAngle(Math.atan2(t.y - p.y, t.x - p.x), 0.12);
          const dist = Math.min(range, Math.hypot(t.x - p.x, t.y - p.y));
          const spd = 410;
          state.bullets.push({
            x: p.x, y: p.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
            dmg, color, life: Math.max(0.2, dist / spd), pierce: 1,
            isMortar: true, aoe: 78 * area, r: 7, hitSet: new Set()
          });
        }
      } else if (wObj.id === 'seeker' && wObj.timer <= 0) {
        const pool = getNearestEnemies(p.x, p.y, range, Math.max(projCount, 4));
        if (!pool.length) continue;
        wObj.timer = jitterCd(cd);
        for (let k = 0; k < projCount; k++) {
          const t = pool[k % pool.length];
          const baseAng = Math.atan2(t.y - p.y, t.x - p.x) + (k - (projCount - 1) / 2) * 0.35;
          const spd = 470;
          state.bullets.push({
            x: p.x, y: p.y, vx: Math.cos(baseAng) * spd, vy: Math.sin(baseAng) * spd,
            dmg, color, life: range / 440 + 0.25, pierce: pierceTotal,
            homing: true, speed: spd, r: 5.5, hitSet: new Set()
          });
        }
      } else if (wObj.id === 'fusion_gyro' && wObj.timer <= 0) {
        wObj.timer = cd;
        const gyroR = Math.min(175, range);
        const gyroDmg = dmg * (1 + Math.max(0, range - 175) / 175 * 0.35);
        const beamCount = 2 + (s.bonusProj || 0);
        const prevBase = (wObj.lastGyroAng !== undefined) ? wObj.lastGyroAng : p.gyroAngle;
        let sweep = p.gyroAngle - prevBase;
        if (sweep < 0) sweep += Math.PI * 2;
        sweep = Math.min(Math.PI * 1.9, Math.max(0, sweep));
        for (let k = 0; k < beamCount; k++) {
          const off = (k * Math.PI * 2) / beamCount;
          const a1 = prevBase + off, a2 = p.gyroAngle + off;
          const ex = p.x + Math.cos(a2) * gyroR, ey = p.y + Math.sin(a2) * gyroR;
          for (const e of state.enemies) {
            if (e.dead) continue;
            const d = Math.hypot(e.x - p.x, e.y - p.y);
            if (d > gyroR + e.r + 10) continue;
            let hit = distToSegment(e.x, e.y, p.x, p.y, ex, ey) <= e.r + 10;
            if (!hit && sweep > 0.001) {
              const eAng = Math.atan2(e.y - p.y, e.x - p.x);
              const rel = ((eAng - a1) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
              const pad = Math.asin(Math.min(1, (e.r + 10) / Math.max(1, d)));
              if (rel <= sweep + pad || rel >= Math.PI * 2 - pad) hit = true;
            }
            if (hit) {
              dealDamage(e, gyroDmg, '#ff2a55');
              if (Math.random() < 0.35) spawnParticles(e.x, e.y, '#ff2a55', 2, 80);
            }
          }
        }
        wObj.lastGyroAng = p.gyroAngle;
      } else if (wObj.id === 'fusion_prism' && wObj.timer <= 0) {
        const pool = getNearestEnemies(p.x, p.y, range, Math.max(projCount, 3));
        if (!pool.length) continue;
        wObj.timer = jitterCd(cd);
        for (let k = 0; k < projCount; k++) {
          const t = pool[(slot + k) % pool.length];
          const ang = jitterAngle(Math.atan2(t.y - p.y, t.x - p.x), 0.07);
          const ex = p.x + Math.cos(ang) * range, ey = p.y + Math.sin(ang) * range;
          state.beams.push({ x1: p.x, y1: p.y, x2: ex, y2: ey, color: '#ff2a55', width: 9, life: 0.22 });
          state.beams.push({ x1: p.x, y1: p.y, x2: ex, y2: ey, color: '#00f3ff', width: 4.5, life: 0.20 });
          state.beams.push({ x1: p.x, y1: p.y, x2: ex, y2: ey, color: '#ffffff', width: 1.8, life: 0.16 });
          state.rings.push({ x: t.x, y: t.y, r: 6, maxR: 32, color: '#00f3ff', life: 0.22, maxLife: 0.22 });
          for (const e of state.enemies) {
            if (!e.dead && distToSegment(e.x, e.y, p.x, p.y, ex, ey) <= e.r + 10) {
              dealDamage(e, dmg, '#ff2a55');
              fireChainLightning(e, dmg * 0.55, 3 + (s.bonusProj || 0), 190 * area, '#00f3ff');
            }
          }
        }
      } else if (wObj.id === 'fusion_singularity') {
        const pullRadius = Math.min(def.range * 2.0, range * area);
        for (const e of state.enemies) {
          if (e.dead) continue;
          const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
          if (d < pullRadius && d > 1) {
            const slowRatio = 0.80 * Math.max(0, Math.min(1, 1 - d / pullRadius));
            const baseSpd = e.speed || 100;
            const netPull = (d > 75 ? 145 : 0) - baseSpd * slowRatio;
            e.x += (dx / d) * netPull * dt;
            e.y += (dy / d) * netPull * dt;
          }
        }
        if (wObj.timer <= 0) {
          wObj.timer = jitterCd(cd);
          state.rings.push({ x: p.x, y: p.y, r: pullRadius, maxR: 22, color: '#ff2a55', life: 0.34, maxLife: 0.34 });
          state.rings.push({ x: p.x, y: p.y, r: pullRadius * 0.55, maxR: 16, color: '#bf5af2', life: 0.28, maxLife: 0.28 });
          for (const e of state.enemies) {
            if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) <= pullRadius + e.r) dealDamage(e, dmg, '#ff2a55');
          }
        }
      } else if (wObj.id === 'fusion_railgun' && wObj.timer <= 0) {
        const pool = getNearestEnemies(p.x, p.y, range, 3);
        if (!pool.length) continue;
        wObj.timer = jitterCd(cd);
        state.rings.push({ x: p.x, y: p.y, r: 10, maxR: 34, color: '#ff2a55', life: 0.18, maxLife: 0.18 });
        const baseAng = jitterAngle(Math.atan2(pool[0].y - p.y, pool[0].x - p.x), 0.06);
        const arenaMax = (typeof CONFIG !== 'undefined' && CONFIG.ARENA_SIZE) ? CONFIG.ARENA_SIZE : 1600;
        for (let k = 0; k < projCount; k++) {
          const ang = baseAng + (k - (projCount - 1) / 2) * 0.09;
          let cx = p.x, cy = p.y, rdx = Math.cos(ang), rdy = Math.sin(ang);
          for (let b = 0; b <= 3; b++) {
            const tx = rdx > 0 ? (arenaMax - cx) / rdx : (rdx < 0 ? -cx / rdx : 1e9);
            const ty = rdy > 0 ? (arenaMax - cy) / rdy : (rdy < 0 ? -cy / rdy : 1e9);
            const tHit = Math.max(10, Math.min(tx, ty, 1500));
            const nx = cx + rdx * tHit, ny = cy + rdy * tHit;
            const bCol = b === 0 ? '#ff2a55' : '#00f3ff';
            state.beams.push({ x1: cx, y1: cy, x2: nx, y2: ny, color: bCol, width: Math.max(4.5, 8 - b), life: 0.20 + b * 0.03 });
            state.beams.push({ x1: cx, y1: cy, x2: nx, y2: ny, color: '#ffffff', width: Math.max(1.5, 2.6 - b * 0.3), life: 0.16 + b * 0.02 });
            spawnParticles(nx, ny, bCol, 4, 110);
            const segDmg = dmg * (1 + b * 0.15);
            for (const e of state.enemies) {
              if (!e.dead && distToSegment(e.x, e.y, cx, cy, nx, ny) <= e.r + 12) dealDamage(e, segDmg, bCol);
            }
            if (tx < ty) rdx = -rdx; else rdy = -rdy;
            cx = nx + rdx * 2; cy = ny + rdy * 2;
          }
        }
      } else if (wObj.id === 'fusion_vortex') {
        const vortexR = range * area, orbitR = vortexR * 0.78;
        const blades = 5 + projCount;
        const curAng = p.sawAngle * 1.2;
        const prevAng = (wObj.lastVortexAng !== undefined) ? wObj.lastVortexAng : curAng;
        if (!wObj.hitTimes) wObj.hitTimes = new WeakMap();
        wObj.vortexClock = (wObj.vortexClock || 0) + dt;
        for (let k = 0; k < blades; k++) {
          const off = (k * Math.PI * 2) / blades;
          const vx1 = p.x + Math.cos(prevAng + off) * orbitR, vy1 = p.y + Math.sin(prevAng + off) * orbitR;
          const vx2 = p.x + Math.cos(curAng + off) * orbitR, vy2 = p.y + Math.sin(curAng + off) * orbitR;
          for (const e of state.enemies) {
            if (e.dead) continue;
            const lastHit = wObj.hitTimes.get(e) || -999;
            if (wObj.vortexClock - lastHit < cd) continue;
            if (distToSegment(e.x, e.y, vx1, vy1, vx2, vy2) <= e.r + 24 * area) {
              wObj.hitTimes.set(e, wObj.vortexClock);
              dealDamage(e, dmg, '#ff2a55');
              const kd = Math.hypot(e.x - p.x, e.y - p.y) || 1;
              e.x += ((e.x - p.x) / kd) * 14;
              e.y += ((e.y - p.y) / kd) * 14;
            }
          }
        }
        wObj.lastVortexAng = curAng;
      } else if (wObj.id === 'fusion_meteor' && wObj.timer <= 0) {
        const pool = getNearestEnemies(p.x, p.y, range, 4);
        if (!pool.length) continue;
        wObj.timer = jitterCd(cd);
        const count = 1 + projCount;
        for (let k = 0; k < count; k++) {
          const t = pool[k % pool.length];
          const ang = Math.atan2(t.y - p.y, t.x - p.x) + (k - (count - 1) / 2) * 0.3;
          const spd = 510;
          state.rings.push({ x: t.x, y: t.y, r: (t.r || 14) + 12, maxR: (t.r || 14) + 3, color: '#ff2a55', life: 0.24, maxLife: 0.24 });
          spawnParticles(p.x - Math.cos(ang) * 12, p.y - Math.sin(ang) * 12, '#ffae00', 3, 95);
          state.bullets.push({
            x: p.x, y: p.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
            dmg, color: '#ff2a55', life: range / 480 + 0.25, pierce: 1,
            homing: true, speed: spd, isMortar: true, aoe: 95 * area, r: 8, hitSet: new Set()
          });
        }
      } else if (wObj.id === 'fusion_quake' && wObj.timer <= 0) {
        const pool = getNearestEnemies(p.x, p.y, range, 3);
        if (!pool.length) continue;
        wObj.timer = jitterCd(cd);
        const baseAng = jitterAngle(Math.atan2(pool[0].y - p.y, pool[0].x - p.x), 0.06);
        for (let k = 0; k < projCount; k++) {
          const ang = baseAng + (k - (projCount - 1) / 2) * 0.16;
          const ex = p.x + Math.cos(ang) * range, ey = p.y + Math.sin(ang) * range;
          state.beams.push({ x1: p.x, y1: p.y, x2: ex, y2: ey, color: '#ff2a55', width: 10 * area, life: 0.18, isSpear: true });
          for (const e of state.enemies) {
            if (!e.dead && distToSegment(e.x, e.y, p.x, p.y, ex, ey) <= e.r + 14 * area) dealDamage(e, dmg, '#ff2a55');
          }
          for (let step = 1; step <= 3; step++) {
            const qx = p.x + Math.cos(ang) * (range * (step / 3));
            const qy = p.y + Math.sin(ang) * (range * (step / 3));
            explodeArea(qx, qy, 68 * area, dmg * 0.55, '#ff2a55');
          }
        }
      }
    }
  }

  function calcWaveHpScale(wave, teamSize) {
    let acc = 1.0;
    for (let k = 2; k <= wave; k++) {
      const delta = 0.24 + (k - 1) * 0.035;
      acc += (k % 10 === 0) ? (delta * 5) : delta;
    }
    return acc * (1 + (teamSize - 1) * 0.45);
  }

  let spawnTimer = 0;
  function spawnEnemy() {
    const p = state.player, s = state.stats, teamSize = Math.max(1, Object.keys(NET.peers).length);
    let x = p.x, y = p.y;
    for (let a = 0; a < 5; a++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = CONFIG.SPAWN_DIST_MIN + Math.random() * (CONFIG.SPAWN_DIST_MAX - CONFIG.SPAWN_DIST_MIN);
      x = Math.max(40, Math.min(CONFIG.ARENA_SIZE - 40, p.x + Math.cos(ang) * dist));
      y = Math.max(40, Math.min(CONFIG.ARENA_SIZE - 40, p.y + Math.sin(ang) * dist));
      if (Math.hypot(x - p.x, y - p.y) > 580) break;
    }
    const scale = calcWaveHpScale(state.wave, teamSize);
    const spdMult = Math.max(0.4, 1 + (s.enemySpeedMult || 0)), uid = nextEnemyUid++;
    if (typeof spawnWaveEnemy === 'function') { spawnWaveEnemy(state, x, y, scale, spdMult, uid); return; }
  }

  function spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      if (state.particles.length > 140) state.particles.shift();
      const a = Math.random() * Math.PI * 2, s = (0.3 + Math.random() * 0.7) * speed;
      state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color, life: 0.25 + Math.random() * 0.2, size: 3 });
    }
  }
  function addFloatText(x, y, text, color) {
    if (state.floatTexts.length > 35) state.floatTexts.shift();
    state.floatTexts.push({ x, y, text, color, life: 0.55 });
  }
  function damagePlayer(rawDmg) { rawDmg = Number(rawDmg); if (!Number.isFinite(rawDmg) || rawDmg <= 0) rawDmg = 10 + (state.wave || 1) * 2;
    const p = state.player, s = state.stats;
    if (p.downed || p.invuln > 0) return;
    const mitigated = Math.max(1, Math.round(rawDmg / (1 + Math.max(0, s.armor) * 0.12)));
    if (!Number.isFinite(mitigated) || mitigated <= 0) mitigated = 10; if (!Number.isFinite(p.hp)) p.hp = p.maxHp || 100; p.hp -= mitigated; p.invuln = 0.55; state.shake = 10;
    addFloatText(p.x, p.y - 24, `-${mitigated}`, '#ff2a55');
    spawnParticles(p.x, p.y, '#ff2a55', 14, 180);
    if (p.hp <= 0) {
      if (!NET.isActive()) { triggerTeamGameOver(); return; }
      p.hp = 0; p.downed = true; p.reviveProg = 0; updateDashUI();
      addFloatText(p.x, p.y - 26, 'GỤC! CHỜ ĐỒNG ĐỘI CỨU', '#ff2a55');
    }
  }

  function getAliveTargets() {
    const list = [];
    if (!state.player.downed) list.push({ id: NET.myId || 'local', x: state.player.x, y: state.player.y });
    if (NET.isActive()) {
      for (const id in NET.peers) {
        const pr = NET.peers[id];
        if (id !== NET.myId && !pr.downed) list.push({ id, x: pr.x, y: pr.y });
      }
    }
    return list;
  }

  function syncMyPeerObj() {
    if (!NET.myId || !NET.peers[NET.myId]) return;
    const p = state.player, me = NET.peers[NET.myId];
    me.x = Math.round(p.x); me.y = Math.round(p.y);
    me.vx = Math.round(p.vx || 0); me.vy = Math.round(p.vy || 0);
    me.hp = Math.ceil(p.hp); me.maxHp = p.maxHp;
    me.downed = p.downed; me.reviveProg = p.reviveProg;
    me.ready = state.myReady;
  }

  function updatePeerInterpolation(dt) {
    if (!NET.isActive()) return;
    for (const id in NET.peers) {
      if (id === NET.myId) continue;
      const pr = NET.peers[id], sm = peerSmooth[id];
      if (!sm || Math.hypot(pr.x - sm.x, pr.y - sm.y) > 260) { peerSmooth[id] = { x: pr.x, y: pr.y }; continue; }
      sm.x += (pr.vx || 0) * dt; sm.y += (pr.vy || 0) * dt;
      const blend = 1 - Math.exp(-18 * dt);
      sm.x += (pr.x - sm.x) * blend; sm.y += (pr.y - sm.y) * blend;
    }
  }

  function checkTeamConditions() {
    if (!NET.isActive() || !NET.isHost) return;
    const list = Object.values(NET.peers);
    if (state.mode === 'play' && list.length > 0 && list.every(pr => pr.downed)) {
      NET.broadcast('team_over', {}); triggerTeamGameOver();
    } else if (state.mode === 'shop' && list.length > 0 && list.every(pr => pr.ready)) {
      state.wave++;
      list.forEach(pr => { pr.ready = false; pr.downed = false; });
      NET.broadcast('next_wave', { wave: state.wave }); startWave();
    }
  }

  NET.on('start_game', data => { state.wave = data.wave || 1; startNewGame(true); });
  NET.on('open_shop', data => { if (state.mode === 'play') { state.wave = data.wave; beginPostWaveFlow(state); } });
  NET.on('next_wave', data => { if (state.mode !== 'play' || state.wave !== data.wave) { state.wave = data.wave; startWave(); } });
  NET.on('team_over', () => triggerTeamGameOver());

  NET.on('peer_state', (data, fromId) => {
    if (!NET.isHost || !NET.peers[fromId]) return;
    const target = NET.peers[fromId];
    if (target.justRevived && data.downed) { data.downed = false; data.hp = Math.round(target.maxHp * 0.5); }
    else target.justRevived = false;
    Object.assign(target, data); checkTeamConditions();
  });

  NET.on('hit_enemy', data => {
    if (!NET.isHost) return;
    const e = state.enemies.find(item => item.uid === data.uid);
    if (e && !e.dead) {
      e.hp -= data.dmg; e.flash = 0.07;
      if (e.hp <= 0) { e.dead = true; state.kills++;
      if (typeof onEnemyDeath === 'function') onEnemyDeath(e, state, { damagePlayer, spawnParticles, addFloatText, allocUid: () => nextEnemyUid++ }); spawnLootOnDeath(e); }
    }
  });

  NET.on('revive_ping', data => {
    if (!NET.isHost || !data.targetId) return;
    const target = NET.peers[data.targetId];
    if (!target || !target.downed) return;
    target.reviveProg = (target.reviveProg || 0) + (data.dt || 0.1);
    if (target.reviveProg >= 2.5) {
      target.downed = false; target.reviveProg = 0; target.justRevived = true;
      target.hp = Math.round((target.maxHp || 100) * 0.5);
      if (data.targetId === NET.myId) {
        state.player.downed = false; state.player.hp = target.hp; state.player.invuln = 1.5;
        updateDashUI(); addFloatText(state.player.x, state.player.y - 25, 'ĐÃ ĐƯỢC CỨU!', '#39ff14');
      }
    }
  });

  NET.on('world_snap', snap => {
    if (NET.isHost) return;
    if (snap.mode === 'shop' && state.mode === 'play') { state.wave = snap.wave; beginPostWaveFlow(state); }
    else if (snap.mode === 'play' && (state.mode === 'shop' || state.mode === 'reward' || state.wave !== snap.wave)) { state.wave = snap.wave; startWave(); }
    else if (snap.mode === 'over' && state.mode !== 'over') { triggerTeamGameOver(); }

    state.waveTime = snap.waveTime;
    const myOld = NET.peers[NET.myId];
    NET.peers = snap.peers;
    if (myOld && NET.peers[NET.myId]) {
      const serverMe = NET.peers[NET.myId];
      if (!serverMe.downed && state.player.downed) {
        state.player.downed = false; state.player.hp = serverMe.hp; state.player.invuln = 1.5;
        updateDashUI(); addFloatText(state.player.x, state.player.y - 25, 'ĐÃ ĐƯỢC CỨU!', '#39ff14');
      }
      state.player.reviveProg = serverMe.reviveProg || 0;
    }

    const localMap = new Map(state.enemies.map(e => [e.uid, e]));
    state.enemies = snap.enemies.map(se => {
      const loc = localMap.get(se.uid);
      return loc ? Object.assign(loc, { tx: se.x, ty: se.y, hp: se.hp, dead: se.dead }) : Object.assign({}, se, { tx: se.x, ty: se.y, flash: 0, thornsCd: 0 });
    });
    state.enemyBullets = snap.enemyBullets || [];

    const shardMap = new Map(state.shards.map(s => [s.sid, s]));
    state.shards = (snap.shards || []).filter(sh => !state.collectedSids.has(sh.sid)).map(sh => {
      const loc = shardMap.get(sh.sid);
      if (loc) { loc.val = sh.val; return loc; }
      return { sid: sh.sid, x: sh.x, y: sh.y, sx: sh.x, sy: sh.y, val: sh.val, magnetized: false };
    });

    const chestMap = new Map(state.chests.map(c => [c.cid, c]));
    state.chests = (snap.chests || []).filter(ch => !state.collectedCids.has(ch.cid)).map(ch => {
      const loc = chestMap.get(ch.cid);
      return loc || { cid: ch.cid, x: ch.x, y: ch.y, cx: ch.x, cy: ch.y, tier: ch.tier, magnetized: false };
    });
  });

  function update(dt) {
    if (NET.isActive()) {
      NET.syncAccum += dt;
      if (NET.syncAccum >= 0.04) {
        NET.syncAccum = 0; syncMyPeerObj();
        if (NET.isHost) {
          NET.broadcast('world_snap', {
            mode: state.mode, wave: state.wave, peers: NET.peers, waveTime: state.waveTime,
            enemies: state.enemies.map(e => ({ uid: e.uid, type: e.type, x: Math.round(e.x), y: Math.round(e.y), r: e.r, hp: e.hp, color: e.color, val: e.val, dead: !!e.dead })),
            enemyBullets: state.enemyBullets,
            shards: state.shards.map(sh => ({ sid: sh.sid, x: sh.sx ?? Math.round(sh.x), y: sh.sy ?? Math.round(sh.y), val: sh.val })),
            chests: state.chests.map(ch => ({ cid: ch.cid, x: ch.cx ?? Math.round(ch.x), y: ch.cy ?? Math.round(ch.y), tier: ch.tier }))
          });
          checkTeamConditions();
        } else { NET.sendToHost('peer_state', NET.peers[NET.myId]); }
      }
    }

    if (state.mode !== 'play') return;
    updatePeerInterpolation(dt);

    if (!NET.isActive() || NET.isHost) {
      state.waveTime -= dt; state.waveElapsed += dt;
      if (state.waveTime <= 0) {
        for (const id in NET.peers) NET.peers[id].downed = false;
        if (NET.isActive() && NET.isHost) NET.broadcast('open_shop', { wave: state.wave });
        beginPostWaveFlow(state); return;
      }
    }

    const p = state.player, s = state.stats;
    p.invuln = Math.max(0, p.invuln - dt);
    state.shake = Math.max(0, state.shake - dt * 35);

    if (!p.downed) {
      const netRegen = (s.regen || 0) - (s.selfDrain || 0);
      if (netRegen !== 0) p.hp = Math.min(p.maxHp, Math.max(netRegen < 0 ? 1 : 0, p.hp + netRegen * dt));
      if (p.dashCharges < p.maxDash) {
        p.dashRecharge += dt;
        if (p.dashRecharge >= s.finalDashCd) { p.dashRecharge = 0; p.dashCharges++; updateDashUI(); }
      }
      let mx = input.moveX, my = input.moveY;
      const kx = (input.keys['KeyD'] || input.keys['ArrowRight'] ? 1 : 0) - (input.keys['KeyA'] || input.keys['ArrowLeft'] ? 1 : 0);
      const ky = (input.keys['KeyS'] || input.keys['ArrowDown'] ? 1 : 0) - (input.keys['KeyW'] || input.keys['ArrowUp'] ? 1 : 0);
      if (kx || ky) { const kd = Math.hypot(kx, ky); mx = kx / kd; my = ky / kd; }
      if (p.dashActive > 0) { p.dashActive -= dt; p.vx = p.dashDirX * 720; p.vy = p.dashDirY * 720; }
      else {
        if (Math.hypot(mx, my) > 0.1) { p.dashDirX = mx; p.dashDirY = my; }
        p.vx = mx * s.finalSpeed; p.vy = my * s.finalSpeed;
      }
      p.x = Math.max(p.r, Math.min(CONFIG.ARENA_SIZE - p.r, p.x + p.vx * dt));
      p.y = Math.max(p.r, Math.min(CONFIG.ARENA_SIZE - p.r, p.y + p.vy * dt));
      if (Math.hypot(p.vx, p.vy) > 8) {
        const tAng = Math.atan2(p.vy, p.vx);
        p.angle = (p.angle === undefined) ? tAng : (p.angle + angleDiff(tAng, p.angle) * Math.min(1, 16 * dt));
      }

      if (NET.isActive()) {
        for (const id in NET.peers) {
          const other = NET.peers[id], sm = peerSmooth[id] || other;
          if (id !== NET.myId && other.downed && Math.hypot(sm.x - p.x, sm.y - p.y) <= 65) NET.sendToHost('revive_ping', { targetId: id, dt });
        }
      }
    } else { p.vx = 0; p.vy = 0; }

    if (!NET.isActive() || NET.isHost) {
      spawnTimer -= dt;
      const hasBoss = state.enemies.some(e => !e.dead && e.isBoss);
      const baseCap = Math.min(CONFIG.MAX_ENEMIES, Math.round(24 + (state.wave - 1) * 5.0));
      const activeCap = hasBoss ? Math.min(baseCap, 32) : baseCap;
      if (spawnTimer <= 0 && state.enemies.length < activeCap) {
        const baseInt = state.waveElapsed < 3 ? 0.95 : Math.max(0.20, 0.88 - (state.wave - 1) * 0.018);
        spawnTimer = (baseInt * (hasBoss ? 1.85 : 1.0)) / s.finalEnemyCountMult;
        const batch = state.waveElapsed < 3 ? 1 : (1 + Math.floor((state.wave - 1) / 5));
        for (let i = 0; i < batch && state.enemies.length < activeCap; i++) spawnEnemy();
      }
    }

    updateWeapons(dt);

    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      if (b.homing) {
        const near = getNearestEnemies(b.x, b.y, 420, 1)[0];
        if (near) {
          const desired = Math.atan2(near.y - b.y, near.x - b.x), curr = Math.atan2(b.vy, b.vx);
          const nextAng = curr + Math.max(-7.5 * dt, Math.min(7.5 * dt, angleDiff(desired, curr)));
          const spd = b.speed || Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(nextAng) * spd; b.vy = Math.sin(nextAng) * spd;
        }
      }
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0) {
        if (b.isMortar) explodeArea(b.x, b.y, b.aoe || 75, b.dmg, b.color);
        state.bullets.splice(i, 1); continue;
      }
      for (const e of state.enemies) {
        if (e.dead || b.hitSet.has(e)) continue;
        if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + (b.r || 6)) {
          b.hitSet.add(e);
          if (b.isMortar) { explodeArea(b.x, b.y, b.aoe || 75, b.dmg, b.color); state.bullets.splice(i, 1); break; }
          dealDamage(e, b.dmg, b.color);
          if (--b.pierce <= 0) { state.bullets.splice(i, 1); break; }
        }
      }
    }

    const targets = getAliveTargets();
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.dead) { state.enemies.splice(i, 1); continue; }
      e.flash = Math.max(0, e.flash - dt); e.thornsCd = Math.max(0, (e.thornsCd || 0) - dt);
      if (NET.isActive() && !NET.isHost && e.tx !== undefined) {
        const eBlend = 1 - Math.exp(-18 * dt);
        e.x += (e.tx - e.x) * eBlend; e.y += (e.ty - e.y) * eBlend;
      } else if (targets.length > 0) {
        let best = targets[0], bestD = Math.hypot(best.x - e.x, best.y - e.y);
        for (let k = 1; k < targets.length; k++) {
          const d = Math.hypot(targets[k].x - e.x, targets[k].y - e.y);
          if (d < bestD) { bestD = d; best = targets[k]; }
        }
        const dx = best.x - e.x, dy = best.y - e.y, dist = bestD || 1;
        if (typeof updateSpecialEnemyAI === 'function' && updateSpecialEnemyAI(e, best, dx, dy, dist, dt, state, { damagePlayer, spawnParticles, addFloatText, allocUid: () => nextEnemyUid++ })) {}
        else if (e.type === 'shooter' && dist < 330) {
          if ((e.shootCd -= dt) <= 0) {
            e.shootCd = 2.4;
            state.enemyBullets.push({ x: e.x, y: e.y, vx: (dx / dist) * 230, vy: (dy / dist) * 230, dmg: e.dmg, life: 2.5 });
          }
        } else { e.x += (dx / dist) * e.speed * dt; e.y += (dy / dist) * e.speed * dt; }
      }
      if (!p.downed && Math.hypot(p.x - e.x, p.y - e.y) < p.r + e.r) {
        damagePlayer(e.dmg);
        if (s.thornsDmg > 0 && e.thornsCd <= 0 && !e.dead) { e.thornsCd = 0.45; dealDamage(e, s.thornsDmg, '#ffae00', false); }
        if (state.mode === 'over') return;
      }
    }

    if (typeof separateEnemies === 'function') separateEnemies(state.enemies, CONFIG.ARENA_SIZE);
    if (typeof tickPlayerCurse === 'function') tickPlayerCurse(state, dt);
    for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
      const eb = state.enemyBullets[i];
      eb.x += eb.vx * dt; eb.y += eb.vy * dt; eb.life -= dt;
      if (eb.life <= 0) { state.enemyBullets.splice(i, 1); continue; }
      if (!p.downed && Math.hypot(eb.x - p.x, eb.y - p.y) < p.r + 5) {
        if (eb.isCurse && typeof applyPlayerCurse === 'function') applyPlayerCurse(state, { addFloatText, spawnParticles });
        damagePlayer(eb.dmg); state.enemyBullets.splice(i, 1);
        if (state.mode === 'over') return;
      }
    }

    for (let i = state.shards.length - 1; i >= 0; i--) {
      const sh = state.shards[i];
      if ((!NET.isActive() || NET.isHost) && sh.ttl !== undefined && (sh.ttl -= dt) <= 0) { state.shards.splice(i, 1); continue; }
      const dx = p.x - sh.x, dy = p.y - sh.y, dist = Math.hypot(dx, dy);
      if (!p.downed && (sh.magnetized || dist < s.pickupRange)) {
        sh.magnetized = true;
        const pullSpd = Math.max(480, s.finalSpeed + 180);
        sh.x += (dx / (dist || 1)) * pullSpd * dt; sh.y += (dy / (dist || 1)) * pullSpd * dt;
      }
      if (!p.downed && dist < p.r + 13) {
        state.data += sh.val; gainExp(sh.val);
        if (sh.sid) state.collectedSids.add(sh.sid);
        state.shards.splice(i, 1);
      }
    }

    for (let i = state.chests.length - 1; i >= 0; i--) {
      const ch = state.chests[i];
      if ((!NET.isActive() || NET.isHost) && ch.ttl !== undefined && (ch.ttl -= dt) <= 0) { state.chests.splice(i, 1); continue; }
      const dx = p.x - ch.x, dy = p.y - ch.y, dist = Math.hypot(dx, dy);
      if (!p.downed && (ch.magnetized || dist < s.pickupRange * 1.15)) {
        ch.magnetized = true;
        const pullSpd = Math.max(420, s.finalSpeed + 140);
        ch.x += (dx / (dist || 1)) * pullSpd * dt; ch.y += (dy / (dist || 1)) * pullSpd * dt;
      }
      if (!p.downed && dist < p.r + 14) {
        const ct = TIERS[ch.tier];
        state.pendingChests.push({ tier: ch.tier });
        if (ch.cid) state.collectedCids.add(ch.cid);
        addFloatText(ch.x, ch.y - 16, `+RƯƠNG ${ct.name.toUpperCase()}`, ct.color);
        spawnParticles(ch.x, ch.y, ct.color, 14, 170);
        const hudC = document.getElementById('hudChests');
        hudC.classList.remove('hidden'); hudC.textContent = `RƯƠNG: ${state.pendingChests.length}`;
        state.chests.splice(i, 1);
      }
    }

    for (let i = state.beams.length - 1; i >= 0; i--) if ((state.beams[i].life -= dt) <= 0) state.beams.splice(i, 1);
    for (let i = state.slashes.length - 1; i >= 0; i--) if ((state.slashes[i].life -= dt) <= 0) state.slashes.splice(i, 1);
    for (let i = state.rings.length - 1; i >= 0; i--) {
      const rg = state.rings[i]; rg.life -= dt;
      rg.r += (rg.maxR - rg.r) * Math.min(1, (1 - Math.max(0, rg.life / rg.maxLife)) * 0.45);
      if (rg.life <= 0) state.rings.splice(i, 1);
    }
    for (let i = state.arcs.length - 1; i >= 0; i--) if ((state.arcs[i].life -= dt) <= 0) state.arcs.splice(i, 1);
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i]; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
      if ((pt.life -= dt) <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floatTexts.length - 1; i >= 0; i--) {
      state.floatTexts[i].y -= 28 * dt;
      if ((state.floatTexts[i].life -= dt) <= 0) state.floatTexts.splice(i, 1);
    }

    document.getElementById('hpFill').style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
    document.getElementById('hpText').textContent = p.downed ? 'ĐANG GỤC' : `${Math.ceil(p.hp)} / ${p.maxHp}`;
    document.getElementById('expFill').style.width = `${Math.min(100, (state.exp / state.expNext) * 100)}%`;
    document.getElementById('expText').textContent = `LV.${state.level} • ${state.exp}/${state.expNext} EXP`;
    document.getElementById('hudData').textContent = state.data;
    document.getElementById('hudKills').textContent = state.kills;
    document.getElementById('hudSlots').textContent = `LÕI: ${state.weapons.filter(Boolean).length}/6`;
    document.getElementById('waveLabel').textContent = `WAVE ${state.wave}`;
    document.getElementById('waveTimer').textContent = Math.max(0, Math.ceil(state.waveTime));
  }

  function drawSawBlade(x, y, r, rot, color) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = color; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8, rad = i % 2 === 0 ? r : r * 0.62;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }

  function render() {
    ctx.fillStyle = '#05050a'; ctx.fillRect(0, 0, W, H);
    const p = state.player; if (!p.x) return;
    const s = state.stats;

    ctx.save();
    ctx.translate(W / 2 + (Math.random() - 0.5) * state.shake, H / 2 + (Math.random() - 0.5) * state.shake);
    ctx.scale(CONFIG.CAM_ZOOM, CONFIG.CAM_ZOOM);
    ctx.translate(-p.x, -p.y);

    ctx.strokeStyle = 'rgba(0, 243, 255, 0.07)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = 0; x <= CONFIG.ARENA_SIZE; x += CONFIG.GRID_STEP) { ctx.moveTo(x, 0); ctx.lineTo(x, CONFIG.ARENA_SIZE); }
    for (let y = 0; y <= CONFIG.ARENA_SIZE; y += CONFIG.GRID_STEP) { ctx.moveTo(0, y); ctx.lineTo(CONFIG.ARENA_SIZE, y); }
    ctx.stroke();
    ctx.strokeStyle = '#00f3ff'; ctx.lineWidth = 4; ctx.strokeRect(0, 0, CONFIG.ARENA_SIZE, CONFIG.ARENA_SIZE);

    ctx.fillStyle = '#39ff14';
    for (const sh of state.shards) {
      ctx.beginPath(); ctx.moveTo(sh.x, sh.y - 6); ctx.lineTo(sh.x + 5, sh.y); ctx.lineTo(sh.x, sh.y + 6); ctx.lineTo(sh.x - 5, sh.y); ctx.closePath(); ctx.fill();
    }

    for (const ch of state.chests) {
      const col = TIERS[ch.tier].color;
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.fillStyle = 'rgba(10, 14, 26, 0.9)';
      ctx.fillRect(ch.x - 10, ch.y - 8, 20, 16); ctx.strokeRect(ch.x - 10, ch.y - 8, 20, 16);
      ctx.fillStyle = col; ctx.fillRect(ch.x - 2, ch.y - 8, 4, 16); ctx.fillRect(ch.x - 10, ch.y - 2, 20, 4);
    }

    const _nowSec = performance.now() * 0.001;
    for (const e of state.enemies) {
      if (typeof drawEnemyShape === 'function') drawEnemyShape(ctx, e, _nowSec);
      else { ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill(); }
    }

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
        if (typeof drawPlayerCurse === 'function') drawPlayerCurse(ctx, p, _nowSec);
      } else {
        ctx.fillStyle = _flashW ? '#ffffff' : pCol; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      if (NET.isActive()) { ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.fillStyle = pCol; ctx.fillText(typeof getPilotName === 'function' ? getPilotName() : 'YOU', p.x, p.y - p.r - 10); }
    }
    ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
    for (const ft of state.floatTexts) { ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y); }
    ctx.restore();

    if (typeof drawBossOffscreenIndicator === 'function') drawBossOffscreenIndicator(ctx, state, W, H);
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
