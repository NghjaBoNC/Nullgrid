(() => {
  // ==========================================
  // 1. KHỞI TẠO CANVAS & TRẠNG THÁI CHÍNH
  // ==========================================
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
    mode: 'start', // start | play | shop | over
    wave: 1,
    waveTime: CONFIG.BASE_WAVE_TIME,
    waveElapsed: 0,
    kills: 0,
    data: 0,
    rerollCost: 5,
    shake: 0,
    weapons: Array(6).fill(null),
    ownedMods: {},
    shopOffers: [],
    stats: createBaseStats(),
    player: {},
    enemies: [],
    bullets: [],
    enemyBullets: [],
    shards: [],
    beams: [],
    rings: [],
    arcs: [],
    particles: [],
    floatTexts: []
  };

  function resetPlayer() {
    recalcStats(state);
    const s = state.stats;
    state.player = {
      x: CONFIG.ARENA_SIZE / 2,
      y: CONFIG.ARENA_SIZE / 2,
      r: 16,
      hp: s.finalMaxHp,
      maxHp: s.finalMaxHp,
      invuln: 0,
      dashCharges: 2,
      maxDash: 2,
      dashRecharge: 0,
      dashActive: 0,
      dashDirX: 1,
      dashDirY: 0,
      orbitAngle: 0,
      gyroAngle: 0
    };
  }

  // ==========================================
  // 2. ĐIỀU KHIỂN (VIRTUAL JOYSTICK + PHÍM)
  // ==========================================
  const input = {
    joyActive: false,
    joyId: null,
    startX: 0,
    startY: 0,
    moveX: 0,
    moveY: 0,
    keys: {}
  };

  window.addEventListener('keydown', e => {
    input.keys[e.code] = true;
    if (e.code === 'Space' && state.mode === 'play') triggerDash();
  });
  window.addEventListener('keyup', e => { input.keys[e.code] = false; });

  canvas.addEventListener('touchstart', e => {
    if (state.mode !== 'play') return;
    for (const t of e.changedTouches) {
      if (!input.joyActive && t.clientX < W * 0.65) {
        input.joyActive = true;
        input.joyId = t.identifier;
        input.startX = t.clientX;
        input.startY = t.clientY;
      }
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', e => {
    if (state.mode !== 'play') return;
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (input.joyActive && t.identifier === input.joyId) {
        const dx = t.clientX - input.startX;
        const dy = t.clientY - input.startY;
        const dist = Math.hypot(dx, dy);
        const maxR = 46;
        if (dist > 4) {
          const power = Math.min(dist, maxR) / maxR;
          input.moveX = (dx / dist) * power;
          input.moveY = (dy / dist) * power;
        } else {
          input.moveX = 0;
          input.moveY = 0;
        }
      }
    }
  }, { passive: false });

  function releaseTouch(e) {
    for (const t of e.changedTouches) {
      if (input.joyActive && t.identifier === input.joyId) {
        input.joyActive = false;
        input.joyId = null;
        input.moveX = 0;
        input.moveY = 0;
      }
    }
  }
  canvas.addEventListener('touchend', releaseTouch);
  canvas.addEventListener('touchcancel', releaseTouch);

  const dashBtn = document.getElementById('dashBtn');
  dashBtn.addEventListener('touchstart', e => {
    e.stopPropagation();
    if (state.mode === 'play') triggerDash();
  });
  dashBtn.addEventListener('click', () => {
    if (state.mode === 'play') triggerDash();
  });

  function triggerDash() {
    const p = state.player;
    if (p.dashCharges <= 0 || p.dashActive > 0) return;
    p.dashCharges--;
    p.dashActive = 0.2;
    p.invuln = Math.max(p.invuln, 0.34);

    const len = Math.hypot(input.moveX, input.moveY);
    if (len > 0.1) {
      p.dashDirX = input.moveX / len;
      p.dashDirY = input.moveY / len;
    }
    spawnParticles(p.x, p.y, '#00f3ff', 12, 180);
    updateDashUI();
  }

  function updateDashUI() {
    const p = state.player;
    dashBtn.classList.toggle('empty', p.dashCharges <= 0);
    document.getElementById('dashDots').textContent = '⚡'.repeat(p.dashCharges) || '...';
  }

  // ==========================================
  // 3. VÒNG ĐỜI GAME & WAVE
  // ==========================================
  function startNewGame() {
    state.wave = 1;
    state.kills = 0;
    state.data = 16; // Vốn khởi điểm để đủ mua sắm ngay sau Wave 1
    state.ownedMods = {};
    state.shopOffers = [];
    state.weapons = Array(6).fill(null);
    state.weapons[0] = { id: selectedStarter, tier: 0, timer: 0 };
    resetPlayer();
    startWave();
  }

  function startWave() {
    recalcStats(state);
    const s = state.stats;
    const p = state.player;

    state.mode = 'play';
    state.waveTime = Math.min(CONFIG.MAX_WAVE_TIME, CONFIG.BASE_WAVE_TIME + (state.wave - 1) * 2);
    state.waveElapsed = 0;

    state.enemies = [];
    state.bullets = [];
    state.enemyBullets = [];
    state.shards = [];
    state.beams = [];
    state.rings = [];
    state.arcs = [];
    state.particles = [];
    state.floatTexts = [];

    p.x = CONFIG.ARENA_SIZE / 2;
    p.y = CONFIG.ARENA_SIZE / 2;
    p.maxHp = s.finalMaxHp;
    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.15));
    p.dashCharges = p.maxDash;
    p.dashActive = 0;
    p.invuln = 0.8;

    // Lệch pha thời gian bắn ban đầu của 6 ô vũ khí
    state.weapons.forEach((w, idx) => {
      if (w) w.timer = 0.08 + idx * 0.14 + Math.random() * 0.18;
    });

    updateDashUI();
    document.getElementById('startScreen').classList.add('hidden');
    document.getElementById('shopScreen').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    dashBtn.classList.remove('hidden');
  }

  // ==========================================
  // 4. HỆ THỐNG VŨ KHÍ TÍCH HỢP (5 GỐC + 4 FUSION)
  // ==========================================
  function jitterCd(cd) {
    // Biến thiên ±16% tốc công mỗi phát bắn để tạo cảm giác hỗn loạn tự nhiên
    return cd * (0.84 + Math.random() * 0.32);
  }

  function jitterAngle(ang, spread = 0.08) {
    return ang + (Math.random() - 0.5) * spread;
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
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function dealDamage(e, rawDmg, color = '#fff', allowCrit = true) {
    if (!e || e.dead) return;
    const s = state.stats;
    let dmg = rawDmg;
    let isCrit = false;

    if (allowCrit && Math.random() < s.critChance) {
      isCrit = true;
      dmg *= s.critDmg;
    }
    dmg = Math.max(1, Math.round(dmg));
    e.hp -= dmg;
    e.flash = 0.07;

    addFloatText(e.x, e.y - e.r, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? '#ffae00' : color);

    if (e.hp <= 0 && !e.dead) {
      e.dead = true;
      state.kills++;
      spawnParticles(e.x, e.y, e.color, 9, 150);

      let dropVal = Math.max(1, Math.round(e.val * s.finalDataMult));
      if (s.extraDataChance > 0) {
        const guaranteed = Math.floor(s.extraDataChance);
        const rem = s.extraDataChance - guaranteed;
        dropVal += guaranteed + (Math.random() < rem ? 1 : 0);
      }

      if (state.shards.length >= CONFIG.MAX_SHARDS) {
        state.shards[0].val += dropVal;
      } else {
        state.shards.push({ x: e.x, y: e.y, val: dropVal });
      }

      if (s.lifestealChance > 0 && Math.random() < s.lifestealChance) {
        const p = state.player;
        if (p.hp < p.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + 3);
          addFloatText(p.x, p.y - 22, '+3 HP', '#39ff14');
        }
      }
    }
  }

  function fireChainLightning(startEnemy, dmg, jumps, chainRadius, color) {
    const visited = new Set([startEnemy]);
    let curr = startEnemy;
    let currDmg = dmg;

    for (let j = 0; j < jumps; j++) {
      let next = null;
      let bestD = chainRadius;
      for (const e of state.enemies) {
        if (e.dead || visited.has(e)) continue;
        const d = Math.hypot(e.x - curr.x, e.y - curr.y);
        if (d < bestD) {
          bestD = d;
          next = e;
        }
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
    const p = state.player;
    const s = state.stats;

    p.orbitAngle += dt * 3.1 * s.finalAtkSpeedMult;
    p.gyroAngle += dt * 2.4 * s.finalAtkSpeedMult;

    for (let slot = 0; slot < 6; slot++) {
      const wObj = state.weapons[slot];
      if (!wObj) continue;

      const def = WEAPONS[wObj.id];
      const tierInfo = TIERS[wObj.tier];
      const color = tierInfo.color;
      const dmg = def.dmg * tierInfo.mult * s.finalDmgMult;
      const cd = def.cd / s.finalAtkSpeedMult;
      const range = def.range * s.finalRangeMult;
      const area = (def.area || 1) * s.finalAreaMult;
      const projCount = Math.max(1, 1 + (s.bonusProj || 0));

      wObj.timer = (wObj.timer || 0) - dt;

      // 1. LASER (Xuyên thẳng, chia mục tiêu theo từng ô + lệch góc)
      if (wObj.id === 'laser') {
        if (wObj.timer <= 0) {
          const pool = getNearestEnemies(p.x, p.y, range, Math.max(projCount, 4));
          if (pool.length === 0) continue;
          wObj.timer = jitterCd(cd);

          for (let k = 0; k < projCount; k++) {
            const t = pool[(slot + k) % pool.length];
            const ang = jitterAngle(Math.atan2(t.y - p.y, t.x - p.x), 0.09);
            const ex = p.x + Math.cos(ang) * range;
            const ey = p.y + Math.sin(ang) * range;
            state.beams.push({ x1: p.x, y1: p.y, x2: ex, y2: ey, color, width: 4 * area, life: 0.16 });

            for (const e of state.enemies) {
              if (!e.dead && distToSegment(e.x, e.y, p.x, p.y, ex, ey) <= e.r + 7 * area) {
                dealDamage(e, dmg, color);
              }
            }
          }
        }
      }

      // 2. QUỸ ĐẠO (Mỗi ô quay lệch tầng bán kính & tốc độ)
      else if (wObj.id === 'orbital') {
        if (wObj.timer <= 0) {
          wObj.timer = jitterCd(cd);
          const slotSpeed = 1 + ((slot % 3) - 1) * 0.14;
          const slotRange = range + ((slot % 2) * 22 - 11);
          const slotOffset = slot * 1.05;
          for (let k = 0; k < projCount; k++) {
            const ang = p.orbitAngle * slotSpeed + slotOffset + (k * Math.PI * 2) / projCount;
            const ox = p.x + Math.cos(ang) * slotRange;
            const oy = p.y + Math.sin(ang) * slotRange;
            for (const e of state.enemies) {
              if (!e.dead && Math.hypot(e.x - ox, e.y - oy) <= e.r + 13 * area) {
                dealDamage(e, dmg, color);
              }
            }
          }
        }
      }

      // 3. SÓNG XUNG KÍCH (Đẩy lùi + nổ lan lệch nhịp)
      else if (wObj.id === 'shockwave') {
        if (wObj.timer <= 0) {
          const radius = range * area;
          const nearby = getNearestEnemies(p.x, p.y, radius * 1.05, 1);
          if (nearby.length === 0) continue;
          wObj.timer = jitterCd(cd);

          for (let k = 0; k < projCount; k++) {
            const rWave = radius * (1 + k * 0.18);
            state.rings.push({ x: p.x, y: p.y, r: 16, maxR: rWave, color, life: 0.28, maxLife: 0.28 });
            for (const e of state.enemies) {
              if (e.dead) continue;
              const d = Math.hypot(e.x - p.x, e.y - p.y);
              if (d <= rWave + e.r) {
                dealDamage(e, dmg, color);
                const pushAng = Math.atan2(e.y - p.y, e.x - p.x);
                e.x += Math.cos(pushAng) * 38 * area;
                e.y += Math.sin(pushAng) * 38 * area;
              }
            }
          }
        }
      }

      // 4. ĐẠN XUNG (Pulse Bullet xả quạt hỗn loạn)
      else if (wObj.id === 'pulse') {
        if (wObj.timer <= 0) {
          const pool = getNearestEnemies(p.x, p.y, range, 3);
          if (pool.length === 0) continue;
          wObj.timer = jitterCd(cd);

          const target = pool[slot % pool.length];
          const baseAng = jitterAngle(Math.atan2(target.y - p.y, target.x - p.x), 0.1);
          const pierce = wObj.tier >= 3 ? 2 : 1;
          for (let k = 0; k < projCount; k++) {
            const spread = (k - (projCount - 1) / 2) * 0.12;
            const a = baseAng + spread;
            const spd = 630 + (Math.random() - 0.5) * 60;
            state.bullets.push({
              x: p.x, y: p.y,
              vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
              dmg, color, life: range / 620 + 0.1, pierce, hitSet: new Set()
            });
          }
        }
      }

      // 5. HỒ QUANG SÉT (Arc Chain)
      else if (wObj.id === 'arc') {
        if (wObj.timer <= 0) {
          const pool = getNearestEnemies(p.x, p.y, range, 3);
          if (pool.length === 0) continue;
          wObj.timer = jitterCd(cd);

          const first = pool[slot % pool.length];
          state.arcs.push({ x1: p.x, y1: p.y, x2: first.x, y2: first.y, color, life: 0.18 });
          dealDamage(first, dmg, color);
          fireChainLightning(first, dmg, 3 + (s.bonusProj || 0), 175 * area, color);
        }
      }

      // 6. FUSION ĐỎ: TWIN GYRO (2 tia laser đối xứng quay quét)
      else if (wObj.id === 'fusion_gyro') {
        if (wObj.timer <= 0) {
          wObj.timer = cd;
          const beamCount = 2 + (s.bonusProj || 0);
          const slotOffset = slot * 0.4;
          for (let k = 0; k < beamCount; k++) {
            const ang = p.gyroAngle + slotOffset + (k * Math.PI * 2) / beamCount;
            const ex = p.x + Math.cos(ang) * range;
            const ey = p.y + Math.sin(ang) * range;
            for (const e of state.enemies) {
              if (!e.dead && distToSegment(e.x, e.y, p.x, p.y, ex, ey) <= e.r + 10) {
                dealDamage(e, dmg, '#ff2a55');
              }
            }
          }
        }
      }

      // 7. FUSION ĐỎ: PRISM STORM
      else if (wObj.id === 'fusion_prism') {
        if (wObj.timer <= 0) {
          const pool = getNearestEnemies(p.x, p.y, range, Math.max(projCount, 3));
          if (pool.length === 0) continue;
          wObj.timer = jitterCd(cd);

          for (let k = 0; k < projCount; k++) {
            const t = pool[(slot + k) % pool.length];
            const ang = jitterAngle(Math.atan2(t.y - p.y, t.x - p.x), 0.07);
            const ex = p.x + Math.cos(ang) * range;
            const ey = p.y + Math.sin(ang) * range;
            state.beams.push({ x1: p.x, y1: p.y, x2: ex, y2: ey, color: '#ff2a55', width: 6, life: 0.2 });

            for (const e of state.enemies) {
              if (!e.dead && distToSegment(e.x, e.y, p.x, p.y, ex, ey) <= e.r + 10) {
                dealDamage(e, dmg, '#ff2a55');
                fireChainLightning(e, dmg * 0.55, 3 + (s.bonusProj || 0), 190 * area, '#00f3ff');
              }
            }
          }
        }
      }

      // 8. FUSION ĐỎ: HỐ ĐEN
      else if (wObj.id === 'fusion_singularity') {
        const pullRadius = range * area;
        for (const e of state.enemies) {
          if (e.dead) continue;
          const dx = p.x - e.x, dy = p.y - e.y;
          const d = Math.hypot(dx, dy);
          if (d < pullRadius && d > 75) {
            e.x += (dx / d) * 145 * dt;
            e.y += (dy / d) * 145 * dt;
          }
        }
        if (wObj.timer <= 0) {
          wObj.timer = jitterCd(cd);
          state.rings.push({ x: p.x, y: p.y, r: pullRadius, maxR: 20, color: '#ff2a55', life: 0.3, maxLife: 0.3 });
          for (const e of state.enemies) {
            if (!e.dead && Math.hypot(e.x - p.x, e.y - p.y) <= pullRadius + e.r) {
              dealDamage(e, dmg, '#ff2a55');
            }
          }
        }
      }

      // 9. FUSION ĐỎ: RAILGUN
      else if (wObj.id === 'fusion_railgun') {
        if (wObj.timer <= 0) {
          const pool = getNearestEnemies(p.x, p.y, range, 3);
          if (pool.length === 0) continue;
          wObj.timer = jitterCd(cd);

          const target = pool[slot % pool.length];
          const baseAng = jitterAngle(Math.atan2(target.y - p.y, target.x - p.x), 0.06);
          for (let k = 0; k < projCount; k++) {
            const ang = baseAng + (k - (projCount - 1) / 2) * 0.09;
            const ex = p.x + Math.cos(ang) * range;
            const ey = p.y + Math.sin(ang) * range;
            state.beams.push({ x1: p.x, y1: p.y, x2: ex, y2: ey, color: '#ff2a55', width: 7, life: 0.14 });
            for (const e of state.enemies) {
              if (!e.dead && distToSegment(e.x, e.y, p.x, p.y, ex, ey) <= e.r + 12) {
                dealDamage(e, dmg, '#ff2a55');
              }
            }
          }
        }
      }
    }
  }

  // ==========================================
  // 5. SPAWN QUÁI & VÒNG LẶP UPDATE
  // ==========================================
  let spawnTimer = 0;

  function spawnEnemy() {
    const p = state.player;
    const s = state.stats;
    let x = p.x, y = p.y;

    for (let attempt = 0; attempt < 5; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = CONFIG.SPAWN_DIST_MIN + Math.random() * (CONFIG.SPAWN_DIST_MAX - CONFIG.SPAWN_DIST_MIN);
      x = Math.max(40, Math.min(CONFIG.ARENA_SIZE - 40, p.x + Math.cos(ang) * dist));
      y = Math.max(40, Math.min(CONFIG.ARENA_SIZE - 40, p.y + Math.sin(ang) * dist));
      if (Math.hypot(x - p.x, y - p.y) > 580) break;
    }

    // Đường cong tăng máu mượt hơn để không bị đè bẹp ở mid-game
    const scale = 1 + (state.wave - 1) * 0.24 + Math.pow(Math.max(0, state.wave - 1), 2) * 0.016;
    const spdMult = 1 + (s.enemySpeedMult || 0);
    const roll = Math.random();

    if (state.wave >= 4 && roll < 0.15) {
      state.enemies.push({
        type: 'shooter', x, y, r: 16,
        hp: Math.round(30 * scale), speed: 80 * spdMult,
        color: '#ffae00', dmg: Math.round(11 + state.wave * 1.1), val: 3, shootCd: 2.3, flash: 0
      });
    } else if (state.wave >= 3 && roll < 0.32) {
      state.enemies.push({
        type: 'tank', x, y, r: 22,
        hp: Math.round(62 * scale), speed: 66 * spdMult,
        color: '#ff00aa', dmg: Math.round(14 + state.wave * 1.3), val: 4, flash: 0
      });
    } else if (state.wave >= 2 && roll < 0.54) {
      state.enemies.push({
        type: 'swift', x, y, r: 12,
        hp: Math.round(14 * scale), speed: 150 * spdMult,
        color: '#39ff14', dmg: Math.round(8 + state.wave * 0.9), val: 2, flash: 0
      });
    } else {
      state.enemies.push({
        type: 'drone', x, y, r: 14,
        hp: Math.round(18 * scale), speed: (110 + Math.min(50, state.wave * 3.5)) * spdMult,
        color: '#ff2a55', dmg: Math.round(9 + state.wave * 0.9), val: 2, flash: 0
      });
    }
  }

  function spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      if (state.particles.length > 140) state.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * speed;
      state.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        color, life: 0.25 + Math.random() * 0.2, size: 3
      });
    }
  }

  function addFloatText(x, y, text, color) {
    if (state.floatTexts.length > 35) state.floatTexts.shift();
    state.floatTexts.push({ x, y, text, color, life: 0.55 });
  }

  function damagePlayer(rawDmg) {
    const p = state.player;
    const s = state.stats;
    if (p.invuln > 0) return;

    const mitigated = Math.max(1, Math.round(rawDmg / (1 + Math.max(0, s.armor) * 0.12)));
    p.hp -= mitigated;
    p.invuln = 0.55;
    state.shake = 10;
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

    state.waveTime -= dt;
    state.waveElapsed += dt;
    if (state.waveTime <= 0) {
      openShopUI(state);
      return;
    }

    const p = state.player;
    const s = state.stats;
    p.invuln = Math.max(0, p.invuln - dt);
    state.shake = Math.max(0, state.shake - dt * 35);

    const netRegen = (s.regen || 0) - (s.selfDrain || 0);
    if (netRegen !== 0) {
      p.hp += netRegen * dt;
      if (netRegen < 0 && p.hp < 1) p.hp = 1;
      if (p.hp > p.maxHp) p.hp = p.maxHp;
    }

    if (p.dashCharges < p.maxDash) {
      p.dashRecharge += dt;
      if (p.dashRecharge >= s.finalDashCd) {
        p.dashRecharge = 0;
        p.dashCharges++;
        updateDashUI();
      }
    }

    let mx = input.moveX;
    let my = input.moveY;
    const kx = (input.keys['KeyD'] || input.keys['ArrowRight'] ? 1 : 0) -
               (input.keys['KeyA'] || input.keys['ArrowLeft'] ? 1 : 0);
    const ky = (input.keys['KeyS'] || input.keys['ArrowDown'] ? 1 : 0) -
               (input.keys['KeyW'] || input.keys['ArrowUp'] ? 1 : 0);
    if (kx !== 0 || ky !== 0) {
      const kd = Math.hypot(kx, ky);
      mx = kx / kd;
      my = ky / kd;
    }

    if (p.dashActive > 0) {
      p.dashActive -= dt;
      p.x += p.dashDirX * 720 * dt;
      p.y += p.dashDirY * 720 * dt;
    } else {
      if (Math.hypot(mx, my) > 0.1) {
        p.dashDirX = mx;
        p.dashDirY = my;
      }
      p.x += mx * s.finalSpeed * dt;
      p.y += my * s.finalSpeed * dt;
    }
    p.x = Math.max(p.r, Math.min(CONFIG.ARENA_SIZE - p.r, p.x));
    p.y = Math.max(p.r, Math.min(CONFIG.ARENA_SIZE - p.r, p.y));

    // Nhịp spawn quái đều hơn để farm đủ từ đầu và không bị ngợp ở giữa game
    spawnTimer -= dt;
    if (spawnTimer <= 0 && state.enemies.length < CONFIG.MAX_ENEMIES) {
      const baseInterval = state.waveElapsed < 4
        ? 0.95
        : Math.max(0.30, 0.76 - state.wave * 0.032);
      spawnTimer = baseInterval / s.finalEnemyCountMult;
      const batch = state.waveElapsed < 4 ? 1 : (1 + Math.floor(state.wave / 5));
      for (let i = 0; i < batch; i++) spawnEnemy();
    }

    updateWeapons(dt);

    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) {
        state.bullets.splice(i, 1);
        continue;
      }
      for (const e of state.enemies) {
        if (e.dead || b.hitSet.has(e)) continue;
        if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + 6) {
          b.hitSet.add(e);
          dealDamage(e, b.dmg, b.color);
          spawnParticles(b.x, b.y, b.color, 3, 90);
          b.pierce--;
          if (b.pierce <= 0) {
            state.bullets.splice(i, 1);
            break;
          }
        }
      }
    }

    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.dead) {
        state.enemies.splice(i, 1);
        continue;
      }
      e.flash = Math.max(0, e.flash - dt);
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (e.type === 'shooter' && dist < 330) {
        e.shootCd -= dt;
        if (e.shootCd <= 0) {
          e.shootCd = 2.4;
          state.enemyBullets.push({
            x: e.x, y: e.y, vx: (dx / dist) * 230, vy: (dy / dist) * 230, dmg: e.dmg, life: 2.5
          });
        }
      } else {
        e.x += (dx / dist) * e.speed * dt;
        e.y += (dy / dist) * e.speed * dt;
      }

      if (dist < p.r + e.r) {
        damagePlayer(e.dmg);
        if (state.mode === 'over') return;
      }
    }

    for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
      const eb = state.enemyBullets[i];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      eb.life -= dt;
      if (eb.life <= 0) {
        state.enemyBullets.splice(i, 1);
        continue;
      }
      if (Math.hypot(eb.x - p.x, eb.y - p.y) < p.r + 5) {
        damagePlayer(eb.dmg);
        state.enemyBullets.splice(i, 1);
        if (state.mode === 'over') return;
      }
    }

    for (let i = state.shards.length - 1; i >= 0; i--) {
      const sh = state.shards[i];
      const dx = p.x - sh.x;
      const dy = p.y - sh.y;
      const dist = Math.hypot(dx, dy);
      if (dist < s.pickupRange) {
        sh.x += (dx / (dist || 1)) * 460 * dt;
        sh.y += (dy / (dist || 1)) * 460 * dt;
      }
      if (dist < p.r + 10) {
        state.data += sh.val;
        state.shards.splice(i, 1);
      }
    }

    for (let i = state.beams.length - 1; i >= 0; i--) {
      state.beams[i].life -= dt;
      if (state.beams[i].life <= 0) state.beams.splice(i, 1);
    }
    for (let i = state.rings.length - 1; i >= 0; i--) {
      const rg = state.rings[i];
      rg.life -= dt;
      const prog = 1 - Math.max(0, rg.life / rg.maxLife);
      rg.r = rg.r + (rg.maxR - rg.r) * Math.min(1, prog * 0.45);
      if (rg.life <= 0) state.rings.splice(i, 1);
    }
    for (let i = state.arcs.length - 1; i >= 0; i--) {
      state.arcs[i].life -= dt;
      if (state.arcs[i].life <= 0) state.arcs.splice(i, 1);
    }
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floatTexts.length - 1; i >= 0; i--) {
      state.floatTexts[i].y -= 28 * dt;
      state.floatTexts[i].life -= dt;
      if (state.floatTexts[i].life <= 0) state.floatTexts.splice(i, 1);
    }

    document.getElementById('hpFill').style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
    document.getElementById('hpText').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    document.getElementById('hudData').textContent = state.data;
    document.getElementById('hudKills').textContent = state.kills;
    document.getElementById('hudSlots').textContent = `LÕI: ${state.weapons.filter(Boolean).length}/6`;
    document.getElementById('waveLabel').textContent = `WAVE ${state.wave}`;
    document.getElementById('waveTimer').textContent = Math.ceil(state.waveTime);
  }

  // ==========================================
  // 6. RENDER NEON
  // ==========================================
  function render() {
    ctx.fillStyle = '#05050a';
    ctx.fillRect(0, 0, W, H);

    const p = state.player;
    if (!p.x) return;
    const s = state.stats;

    const shakeX = (Math.random() - 0.5) * state.shake;
    const shakeY = (Math.random() - 0.5) * state.shake;

    ctx.save();
    ctx.translate(W / 2 + shakeX, H / 2 + shakeY);
    ctx.scale(CONFIG.CAM_ZOOM, CONFIG.CAM_ZOOM);
    ctx.translate(-p.x, -p.y);

    ctx.strokeStyle = 'rgba(0, 243, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= CONFIG.ARENA_SIZE; x += CONFIG.GRID_STEP) {
      ctx.moveTo(x, 0); ctx.lineTo(x, CONFIG.ARENA_SIZE);
    }
    for (let y = 0; y <= CONFIG.ARENA_SIZE; y += CONFIG.GRID_STEP) {
      ctx.moveTo(0, y); ctx.lineTo(CONFIG.ARENA_SIZE, y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#00f3ff';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#00f3ff';
    ctx.shadowBlur = 16;
    ctx.strokeRect(0, 0, CONFIG.ARENA_SIZE, CONFIG.ARENA_SIZE);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#39ff14';
    for (const sh of state.shards) {
      ctx.beginPath();
      ctx.moveTo(sh.x, sh.y - 6);
      ctx.lineTo(sh.x + 5, sh.y);
      ctx.lineTo(sh.x, sh.y + 6);
      ctx.lineTo(sh.x - 5, sh.y);
      ctx.closePath();
      ctx.fill();
    }

    for (const e of state.enemies) {
      ctx.save();
      ctx.fillStyle = e.flash > 0 ? '#ffffff' : e.color;
      ctx.shadowColor = e.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      if (e.type === 'tank') {
        ctx.rect(e.x - e.r, e.y - e.r, e.r * 2, e.r * 2);
      } else if (e.type === 'shooter') {
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI * 2) / 3 - Math.PI / 2;
          const vx = e.x + Math.cos(a) * e.r;
          const vy = e.y + Math.sin(a) * e.r;
          if (k === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
      } else if (e.type === 'swift') {
        ctx.moveTo(e.x, e.y - e.r);
        ctx.lineTo(e.x + e.r, e.y);
        ctx.lineTo(e.x, e.y + e.r);
        ctx.lineTo(e.x - e.r, e.y);
        ctx.closePath();
      } else {
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }

    const projCount = Math.max(1, 1 + (s.bonusProj || 0));
    for (let slot = 0; slot < 6; slot++) {
      const wObj = state.weapons[slot];
      if (!wObj) continue;
      const def = WEAPONS[wObj.id];
      const color = TIERS[wObj.tier].color;
      const range = def.range * s.finalRangeMult;

      if (wObj.id === 'orbital') {
        const slotSpeed = 1 + ((slot % 3) - 1) * 0.14;
        const slotRange = range + ((slot % 2) * 22 - 11);
        const slotOffset = slot * 1.05;
        for (let k = 0; k < projCount; k++) {
          const ang = p.orbitAngle * slotSpeed + slotOffset + (k * Math.PI * 2) / projCount;
          const ox = p.x + Math.cos(ang) * slotRange;
          const oy = p.y + Math.sin(ang) * slotRange;
          ctx.save();
          ctx.fillStyle = color;
          ctx.shadowColor = color;
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(ox, oy, 9 * s.finalAreaMult, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (wObj.id === 'fusion_gyro') {
        const beamCount = 2 + (s.bonusProj || 0);
        const slotOffset = slot * 0.4;
        for (let k = 0; k < beamCount; k++) {
          const ang = p.gyroAngle + slotOffset + (k * Math.PI * 2) / beamCount;
          const ex = p.x + Math.cos(ang) * range;
          const ey = p.y + Math.sin(ang) * range;
          ctx.save();
          ctx.strokeStyle = '#ff2a55';
          ctx.shadowColor = '#ff2a55';
          ctx.shadowBlur = 18;
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
      } else if (wObj.id === 'fusion_singularity') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 42, 85, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, range * s.finalAreaMult, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    for (const rg of state.rings) {
      ctx.save();
      ctx.strokeStyle = rg.color;
      ctx.globalAlpha = Math.max(0, rg.life / rg.maxLife);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const bm of state.beams) {
      ctx.save();
      ctx.strokeStyle = bm.color;
      ctx.shadowColor = bm.color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = bm.width * (bm.life / 0.16);
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();
      ctx.restore();
    }

    for (const ac of state.arcs) {
      ctx.save();
      ctx.strokeStyle = ac.color;
      ctx.shadowColor = ac.color;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.5;
      const mx = (ac.x1 + ac.x2) / 2 + (Math.random() - 0.5) * 24;
      const my = (ac.y1 + ac.y2) / 2 + (Math.random() - 0.5) * 24;
      ctx.beginPath();
      ctx.moveTo(ac.x1, ac.y1);
      ctx.lineTo(mx, my);
      ctx.lineTo(ac.x2, ac.y2);
      ctx.stroke();
      ctx.restore();
    }

    for (const b of state.bullets) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const eb of state.enemyBullets) {
      ctx.fillStyle = '#ffae00';
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.fillStyle = (p.invuln > 0 && Math.floor(p.invuln * 20) % 2) ? '#ffffff' : '#00f3ff';
    ctx.shadowColor = '#00f3ff';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    for (const pt of state.particles) {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life * 2.5);
      ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    for (const ft of state.floatTexts) {
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }

    ctx.restore();

    if (input.joyActive && state.mode === 'play') {
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 243, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(input.startX, input.startY, 46, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(0, 243, 255, 0.5)';
      ctx.beginPath();
      ctx.arc(input.startX + input.moveX * 46, input.startY + input.moveY * 46, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // ==========================================
  // 7. GẮN SỰ KIỆN NÚT BẤM UI
  // ==========================================
  initStarterPicker();

  document.getElementById('startBtn').onclick = startNewGame;
  document.getElementById('restartBtn').onclick = startNewGame;

  document.getElementById('toggleStatsBtn').onclick = () => {
    document.getElementById('statsDrawer').classList.toggle('hidden');
  };

  document.getElementById('rerollBtn').onclick = () => {
    if (state.data < state.rerollCost) return;
    state.data -= state.rerollCost;
    state.rerollCost = Math.round(state.rerollCost * 1.4) + 3;
    for (let i = 0; i < 3; i++) {
      if (!state.shopOffers[i].locked || state.shopOffers[i].bought) {
        state.shopOffers[i] = generateSingleOffer(state.wave);
      }
    }
    renderShopAll(state);
  };

  document.getElementById('nextWaveBtn').onclick = () => {
    state.wave++;
    startWave();
  };
})();
