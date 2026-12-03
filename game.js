(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, DPR = 1;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  const state = {
    mode: 'start', wave: 1, waveTime: CONFIG.BASE_WAVE_TIME, waveElapsed: 0,
    kills: 0, data: 0, rerollCost: 6, shake: 0,
    weapons: Array(6).fill(null), ownedMods: {}, shopOffers: [],
    stats: createBaseStats(), player: {},
    enemies: [], bullets: [], enemyBullets: [], shards: [],
    beams: [], rings: [], arcs: [], particles: [], floatTexts: []
  };

  function resetPlayer() {
    recalcStats(state);
    const s = state.stats;
    state.player = {
      x: CONFIG.ARENA_SIZE / 2, y: CONFIG.ARENA_SIZE / 2, r: 16,
      hp: s.finalMaxHp, maxHp: s.finalMaxHp, invuln: 0,
      dashCharges: 2, maxDash: 2, dashRecharge: 0, dashActive: 0,
      dashDirX: 1, dashDirY: 0, orbitAngle: 0, gyroAngle: 0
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
          input.moveX = (dx / dist) * power;
          input.moveY = (dy / dist) * power;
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
    if (p.dashCharges <= 0 || p.dashActive > 0) return;
    p.dashCharges--; p.dashActive = 0.2; p.invuln = Math.max(p.invuln, 0.34);
    const len = Math.hypot(input.moveX, input.moveY);
    if (len > 0.1) { p.dashDirX = input.moveX / len; p.dashDirY = input.moveY / len; }
    spawnParticles(p.x, p.y, '#00f3ff', 12, 180);
    updateDashUI();
  }

  function updateDashUI() {
    const p = state.player;
    dashBtn.classList.toggle('empty', p.dashCharges <= 0);
    document.getElementById('dashDots').textContent = '⚡'.repeat(p.dashCharges) || '...';
  }

  function startNewGame() {
    state.wave = 1; state.kills = 0; state.data = 12;
    state.ownedMods = {}; state.shopOffers = [];
    state.weapons = Array(6).fill(null);
    state.weapons[0] = { id: selectedStarter, tier: 0, timer: 0 };
    resetPlayer();
    startWave();
  }

  function startWave() {
    recalcStats(state);
    const s = state.stats, p = state.player;
    state.mode = 'play';
    state.waveTime = Math.min(CONFIG.MAX_WAVE_TIME, CONFIG.BASE_WAVE_TIME + (state.wave - 1) * 2);
    state.waveElapsed = 0;
    state.enemies = []; state.bullets = []; state.enemyBullets = []; state.shards = [];
    state.beams = []; state.rings = []; state.arcs = []; state.particles = []; state.floatTexts = [];

    p.x = CONFIG.ARENA_SIZE / 2; p.y = CONFIG.ARENA_SIZE / 2;
    p.maxHp = s.finalMaxHp;
    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.12));
    p.dashCharges = p.maxDash; p.dashActive = 0; p.invuln = 0.8;

    state.weapons.forEach((w, idx) => { if (w) w.timer = 0.08 + idx * 0.14 + Math.random() * 0.18; });

    updateDashUI();
    document.getElementById('startScreen').classList.add('hidden');
    document.getElementById('shopScreen').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    dashBtn.classList.remove('hidden');
  }

  function jitterCd(cd) { return cd * (0.84 + Math.random() * 0.32); }
  function jitterAngle(ang, spread = 0.08) { return ang + (Math.random() - 0.5) * spread; }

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

  function dealDamage(e, rawDmg, color = '#fff', allowCrit = true) {
    if (!e || e.dead) return;
    const s = state.stats;
    let dmg = rawDmg, isCrit = false;
    if (allowCrit && Math.random() < s.finalCritChance) { isCrit = true; dmg *= s.critDmg; }
    dmg = Math.max(1, Math.round(dmg));
    e.hp -= dmg; e.flash = 0.07;
    addFloatText(e.x, e.y - e.r, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? '#ffae00' : color);

    if (e.hp <= 0 && !e.dead) {
      e.dead = true; state.kills++;
      spawnParticles(e.x, e.y, e.color, 9, 150);

      // Nerf DATA: chỉ nhân % trên giá trị gốc (1 hoặc 2), không cộng thẳng
      const exactDrop = e.val * s.finalDataMult;
      const dropVal = Math.floor(exactDrop) + (Math.random() < (exactDrop % 1) ? 1 : 0);
      if (dropVal > 0) {
        if (state.shards.length >= CONFIG.MAX_SHARDS) state.shards[0].val += dropVal;
        else state.shards.push({ x: e.x, y: e.y, val: dropVal });
      }

      if (s.lifestealChance > 0 && Math.random() < s.lifestealChance) {
        const p = state.player;
        if (p.hp < p.maxHp) { p.hp = Math.min(p.maxHp, p.hp + 3); addFloatText(p.x, p.y - 22, '+3 HP', '#39ff14'); }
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
    p.orbitAngle += s.finalRotSpeed * dt;
    p.gyroAngle += s.finalRotSpeed * dt;

    for (let slot = 0; slot < 6; slot++) {
      const wObj = state.weapons[slot];
      if (!wObj) continue;
      const def = WEAPONS[wObj.id], color = TIERS[wObj.tier].color;
      const dmg = def.dmg * TIERS[wObj.tier].mult * s.finalDmgMult;
      const cd = def.cd / s.finalAtkSpeedMult;
      const range = def.range * s.finalRangeMult;
      const area = (def.area || 1) * s.finalAreaMult;
      const projCount = Math.max(1, 1 + (s.bonusProj || 0));
      wObj.timer = (wObj.timer || 0) - dt;

      if (wObj.id === 'laser' && wObj.timer <= 0) {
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
      } else if (wObj.id === 'orbital' && wObj.timer <= 0) {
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
      } else if (wObj.id === 'pulse' && wObj.timer <= 0) {
        const pool = getNearestEnemies(p.x, p.y, range, 3);
        if (!pool.length) continue;
        wObj.timer = jitterCd(cd);
        const target = pool[slot % pool.length];
        const baseAng = jitterAngle(Math.atan2(target.y - p.y, target.x - p.x), 0.1);
        const pierce = wObj.tier >= 3 ? 2 : 1;
        for (let k = 0; k < projCount; k++) {
          const a = baseAng + (k - (projCount - 1) / 2) * 0.12;
          const spd = 630 + (Math.random() - 0.5) * 60;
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
      } else if (wObj.id === 'fusion_gyro' && wObj.timer <= 0) {
        wObj.timer = cd;
        const beamCount = 2 + (s.bonusProj || 0);
        for (let k = 0; k < beamCount; k++) {
          const ang = p.gyroAngle + (k * Math.PI * 2) / beamCount;
          const ex = p.x + Math.cos(ang) * range, ey = p.y + Math.sin(ang) * range;
          for (const e of state.enemies) {
            if (!e.dead && distToSegment(e.x, e.y, p.x, p.y, ex, ey) <= e.r + 10) dealDamage(e, dmg, '#ff2a55');
          }
        }
      } else if (wObj.id === 'fusion_prism' && wObj.timer <= 0) {
        const pool = getNearestEnemies(p.x, p.y, range, Math.max(projCount, 3));
        if (!pool.length) continue;
        wObj.timer = jitterCd(cd);
        for (let k = 0; k < projCount; k++) {
          const t = pool[(slot + k) % pool.length];
          const ang = jitterAngle(Math.atan2(t.y - p.y, t.x - p.x), 0.07);
          const ex = p.x + Math.cos(ang) * range, ey = p.y + Math.sin(ang) * range;
          state.beams.push({ x1: p.x, y1: p.y, x2: ex, y2: ey, color: '#ff2a55', width: 6, life: 0.2 });
          for (const e of state.enemies) {
            if (!e.dead && distToSegment(e.x, e.y, p.x, p.y, ex, ey) <= e.r + 10) {
              dealDamage(e, dmg, '#ff2a55');
              fireChainLightning(e, dmg * 0.55, 3 + (s.bonusProj || 0), 190 * area, '#00f3ff');
            }
          }
        }
      } else if (wObj.id === 'fusion_singularity') {
        const pullRadius = range * area;
        for (const e of state.enemies) {
          if (e.dead) continue;
          const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
          if (d < pullRadius && d > 75) { e.x += (dx / d) * 140 * dt; e.y += (dy / d) * 140 * dt; }
        }
        if (wObj.timer <= 0) {
          wObj.timer = jitterCd(cd);
          state.rings.push({ x: p.x, y: p.y, r: pullRadius, maxR: 20, color: '#ff2a55', life: 0.3, maxLife: 0.3 });
          for (const e of state.enemies) {
            if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) <= pullRadius + e.r) dealDamage(e, dmg, '#ff2a55');
          }
        }
      } else if (wObj.id === 'fusion_railgun' && wObj.timer <= 0) {
        const pool = getNearestEnemies(p.x, p.y, range, 3);
        if (!pool.length) continue;
        wObj.timer = jitterCd(cd);
        const baseAng = jitterAngle(Math.atan2(pool[0].y - p.y, pool[0].x - p.x), 0.06);
        for (let k = 0; k < projCount; k++) {
          const ang = baseAng + (k - (projCount - 1) / 2) * 0.09;
          const ex = p.x + Math.cos(ang) * range, ey = p.y + Math.sin(ang) * range;
          state.beams.push({ x1: p.x, y1: p.y, x2: ex, y2: ey, color: '#ff2a55', width: 7, life: 0.14 });
          for (const e of state.enemies) {
            if (!e.dead && distToSegment(e.x, e.y, p.x, p.y, ex, ey) <= e.r + 12) dealDamage(e, dmg, '#ff2a55');
          }
        }
      }
    }
  }

  let spawnTimer = 0;
  function spawnEnemy() {
    const p = state.player, s = state.stats;
    let x = p.x, y = p.y;
    for (let a = 0; a < 5; a++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = CONFIG.SPAWN_DIST_MIN + Math.random() * (CONFIG.SPAWN_DIST_MAX - CONFIG.SPAWN_DIST_MIN);
      x = Math.max(40, Math.min(CONFIG.ARENA_SIZE - 40, p.x + Math.cos(ang) * dist));
      y = Math.max(40, Math.min(CONFIG.ARENA_SIZE - 40, p.y + Math.sin(ang) * dist));
      if (Math.hypot(x - p.x, y - p.y) > 580) break;
    }
    const scale = 1 + (state.wave - 1) * 0.28 + Math.pow(Math.max(0, state.wave - 1), 2) * 0.022;
    const spdMult = 1 + (s.enemySpeedMult || 0), roll = Math.random();
    if (state.wave >= 4 && roll < 0.15) state.enemies.push({ type: 'shooter', x, y, r: 16, hp: Math.round(32 * scale), speed: 80 * spdMult, color: '#ffae00', dmg: Math.round(12 + state.wave * 1.2), val: 2, shootCd: 2.3, flash: 0 });
    else if (state.wave >= 3 && roll < 0.32) state.enemies.push({ type: 'tank', x, y, r: 22, hp: Math.round(68 * scale), speed: 66 * spdMult, color: '#ff00aa', dmg: Math.round(15 + state.wave * 1.4), val: 2, flash: 0 });
    else if (state.wave >= 2 && roll < 0.54) state.enemies.push({ type: 'swift', x, y, r: 12, hp: Math.round(16 * scale), speed: 150 * spdMult, color: '#39ff14', dmg: Math.round(9 + state.wave), val: 1, flash: 0 });
    else state.enemies.push({ type: 'drone', x, y, r: 14, hp: Math.round(20 * scale), speed: (110 + Math.min(50, state.wave * 3.5)) * spdMult, color: '#ff2a55', dmg: Math.round(10 + state.wave), val: 1, flash: 0 });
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
  function damagePlayer(rawDmg) {
    const p = state.player, s = state.stats;
    if (p.invuln > 0) return;
    const mitigated = Math.max(1, Math.round(rawDmg / (1 + Math.max(0, s.armor) * 0.12)));
    p.hp -= mitigated; p.invuln = 0.55; state.shake = 10;
    addFloatText(p.x, p.y - 24, `-${mitigated}`, '#ff2a55');
    spawnParticles(p.x, p.y, '#ff2a55', 14, 180);
    if (p.hp <= 0) {
      state.mode = 'over';
      document.getElementById('hud').classList.add('hidden');
      dashBtn.classList.add('hidden');
      document.getElementById('gameOverScreen').classList.remove('hidden');
      document.getElementById('overStats').textContent = `WAVE: ${state.wave} | KILLS: ${state.kills}`;
    }
  }

  function update(dt) {
    if (state.mode !== 'play') return;
    state.waveTime -= dt; state.waveElapsed += dt;
    if (state.waveTime <= 0) { openShopUI(state); return; }

    const p = state.player, s = state.stats;
    p.invuln = Math.max(0, p.invuln - dt);
    state.shake = Math.max(0, state.shake - dt * 35);

    const netRegen = (s.regen || 0) - (s.selfDrain || 0);
    if (netRegen !== 0) {
      p.hp = Math.min(p.maxHp, Math.max(netRegen < 0 ? 1 : 0, p.hp + netRegen * dt));
    }
    if (p.dashCharges < p.maxDash) {
      p.dashRecharge += dt;
      if (p.dashRecharge >= s.finalDashCd) { p.dashRecharge = 0; p.dashCharges++; updateDashUI(); }
    }

    let mx = input.moveX, my = input.moveY;
    const kx = (input.keys['KeyD'] || input.keys['ArrowRight'] ? 1 : 0) - (input.keys['KeyA'] || input.keys['ArrowLeft'] ? 1 : 0);
    const ky = (input.keys['KeyS'] || input.keys['ArrowDown'] ? 1 : 0) - (input.keys['KeyW'] || input.keys['ArrowUp'] ? 1 : 0);
    if (kx || ky) { const kd = Math.hypot(kx, ky); mx = kx / kd; my = ky / kd; }

    if (p.dashActive > 0) {
      p.dashActive -= dt; p.x += p.dashDirX * 720 * dt; p.y += p.dashDirY * 720 * dt;
    } else {
      if (Math.hypot(mx, my) > 0.1) { p.dashDirX = mx; p.dashDirY = my; }
      p.x += mx * s.finalSpeed * dt; p.y += my * s.finalSpeed * dt;
    }
    p.x = Math.max(p.r, Math.min(CONFIG.ARENA_SIZE - p.r, p.x));
    p.y = Math.max(p.r, Math.min(CONFIG.ARENA_SIZE - p.r, p.y));

    spawnTimer -= dt;
    if (spawnTimer <= 0 && state.enemies.length < CONFIG.MAX_ENEMIES) {
      const baseInt = state.waveElapsed < 4 ? 0.95 : Math.max(0.28, 0.75 - state.wave * 0.032);
      spawnTimer = baseInt / s.finalEnemyCountMult;
      const batch = state.waveElapsed < 4 ? 1 : (1 + Math.floor(state.wave / 5));
      for (let i = 0; i < batch; i++) spawnEnemy();
    }

    updateWeapons(dt);

    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0) { state.bullets.splice(i, 1); continue; }
      for (const e of state.enemies) {
        if (e.dead || b.hitSet.has(e)) continue;
        if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 6) {
          b.hitSet.add(e); dealDamage(e, b.dmg, b.color);
          if (--b.pierce <= 0) { state.bullets.splice(i, 1); break; }
        }
      }
    }

    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.dead) { state.enemies.splice(i, 1); continue; }
      e.flash = Math.max(0, e.flash - dt);
      const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy) || 1;
      if (e.type === 'shooter' && dist < 330) {
        if ((e.shootCd -= dt) <= 0) {
          e.shootCd = 2.4;
          state.enemyBullets.push({ x: e.x, y: e.y, vx: (dx / dist) * 230, vy: (dy / dist) * 230, dmg: e.dmg, life: 2.5 });
        }
      } else { e.x += (dx / dist) * e.speed * dt; e.y += (dy / dist) * e.speed * dt; }
      if (dist < p.r + e.r) { damagePlayer(e.dmg); if (state.mode === 'over') return; }
    }

    for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
      const eb = state.enemyBullets[i];
      eb.x += eb.vx * dt; eb.y += eb.vy * dt; eb.life -= dt;
      if (eb.life <= 0) { state.enemyBullets.splice(i, 1); continue; }
      if (Math.hypot(eb.x - p.x, eb.y - p.y) < p.r + 5) { damagePlayer(eb.dmg); state.enemyBullets.splice(i, 1); if (state.mode === 'over') return; }
    }

    for (let i = state.shards.length - 1; i >= 0; i--) {
      const sh = state.shards[i], dx = p.x - sh.x, dy = p.y - sh.y, dist = Math.hypot(dx, dy);
      if (dist < s.pickupRange) { sh.x += (dx / (dist || 1)) * 460 * dt; sh.y += (dy / (dist || 1)) * 460 * dt; }
      if (dist < p.r + 10) { state.data += sh.val; state.shards.splice(i, 1); }
    }

    for (let i = state.beams.length - 1; i >= 0; i--) if ((state.beams[i].life -= dt) <= 0) state.beams.splice(i, 1);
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
    document.getElementById('hpText').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    document.getElementById('hudData').textContent = state.data;
    document.getElementById('hudKills').textContent = state.kills;
    document.getElementById('hudSlots').textContent = `LÕI: ${state.weapons.filter(Boolean).length}/6`;
    document.getElementById('waveLabel').textContent = `WAVE ${state.wave}`;
    document.getElementById('waveTimer').textContent = Math.ceil(state.waveTime);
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

    for (const e of state.enemies) {
      ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
      ctx.beginPath();
      if (e.type === 'tank') ctx.rect(e.x - e.r, e.y - e.r, e.r * 2, e.r * 2);
      else ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const projCount = Math.max(1, 1 + (s.bonusProj || 0));
    for (let slot = 0; slot < 6; slot++) {
      const wObj = state.weapons[slot]; if (!wObj) continue;
      const def = WEAPONS[wObj.id], color = TIERS[wObj.tier].color, range = def.range * s.finalRangeMult;
      if (wObj.id === 'orbital') {
        const slotRange = range + ((slot % 2) * 20 - 10), slotOffset = slot * 1.05;
        for (let k = 0; k < projCount; k++) {
          const ang = p.orbitAngle + slotOffset + (k * Math.PI * 2) / projCount;
          ctx.fillStyle = color; ctx.beginPath();
          ctx.arc(p.x + Math.cos(ang) * slotRange, p.y + Math.sin(ang) * slotRange, 9 * s.finalAreaMult, 0, Math.PI * 2); ctx.fill();
        }
      } else if (wObj.id === 'fusion_gyro') {
        const beamCount = 2 + (s.bonusProj || 0);
        for (let k = 0; k < beamCount; k++) {
          const ang = p.gyroAngle + (k * Math.PI * 2) / beamCount;
          ctx.strokeStyle = '#ff2a55'; ctx.lineWidth = 7; ctx.beginPath();
          ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(ang) * range, p.y + Math.sin(ang) * range); ctx.stroke();
        }
      } else if (wObj.id === 'fusion_singularity') {
        ctx.strokeStyle = 'rgba(255, 42, 85, 0.25)'; ctx.lineWidth = 2; ctx.beginPath();
        ctx.arc(p.x, p.y, range * s.finalAreaMult, 0, Math.PI * 2); ctx.stroke();
      }
    }

    for (const rg of state.rings) {
      ctx.strokeStyle = rg.color; ctx.globalAlpha = Math.max(0, rg.life / rg.maxLife); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const bm of state.beams) {
      ctx.strokeStyle = bm.color; ctx.lineWidth = bm.width * (bm.life / 0.16);
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
    }
    for (const ac of state.arcs) {
      ctx.strokeStyle = ac.color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(ac.x1, ac.y1);
      ctx.lineTo((ac.x1 + ac.x2) / 2 + (Math.random() - 0.5) * 24, (ac.y1 + ac.y2) / 2 + (Math.random() - 0.5) * 24);
      ctx.lineTo(ac.x2, ac.y2); ctx.stroke();
    }
    for (const b of state.bullets) { ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI * 2); ctx.fill(); }
    for (const eb of state.enemyBullets) { ctx.fillStyle = '#ffae00'; ctx.beginPath(); ctx.arc(eb.x, eb.y, 5.5, 0, Math.PI * 2); ctx.fill(); }

    ctx.fillStyle = (p.invuln > 0 && Math.floor(p.invuln * 20) % 2) ? '#ffffff' : '#00f3ff';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();

    for (const pt of state.particles) { ctx.fillStyle = pt.color; ctx.fillRect(pt.x, pt.y, pt.size, pt.size); }
    ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
    for (const ft of state.floatTexts) { ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y); }
    ctx.restore();

    if (input.joyActive && state.mode === 'play') {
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
  document.getElementById('startBtn').onclick = startNewGame;
  document.getElementById('restartBtn').onclick = startNewGame;
  document.getElementById('toggleStatsBtn').onclick = () => document.getElementById('statsDrawer').classList.toggle('hidden');
  document.getElementById('rerollBtn').onclick = () => {
    if (state.data < state.rerollCost) return;
    state.data -= state.rerollCost;
    state.rerollCost = Math.round(state.rerollCost * 1.4) + 3;
    for (let i = 0; i < 3; i++) {
      if (!state.shopOffers[i].locked || state.shopOffers[i].bought) state.shopOffers[i] = generateSingleOffer(state);
    }
    renderShopAll(state);
  };
  document.getElementById('nextWaveBtn').onclick = () => { state.wave++; startWave(); };
})();
