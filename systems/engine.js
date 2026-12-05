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
  const ss = document.getElementById('startScreen'); ss.classList.add('hidden'); ss.style.display = 'none';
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
    if (e.hp <= 0) {
      e.dead = true; state.kills++;
      if (typeof onEnemyDeath === 'function') onEnemyDeath(e, state, { damagePlayer, spawnParticles, addFloatText, allocUid: () => nextEnemyUid++ });
      spawnLootOnDeath(e);
    }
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
  updateBullets(dt);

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
  if (updateEnemyBullets(dt)) return;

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
