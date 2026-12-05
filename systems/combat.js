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
    }
    else if (wObj.id === 'laser' && wObj.timer <= 0) {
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
    }
    else if (wObj.id === 'fusion_prism' && wObj.timer <= 0) {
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
    }
    else if (wObj.id === 'fusion_vortex') {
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

function updateBullets(dt) {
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
}

function updateEnemyBullets(dt) {
  const p = state.player;
  for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
    const eb = state.enemyBullets[i];
    eb.x += eb.vx * dt; eb.y += eb.vy * dt; eb.life -= dt;
    if (eb.life <= 0) { state.enemyBullets.splice(i, 1); continue; }
    if (!p.downed && Math.hypot(eb.x - p.x, eb.y - p.y) < p.r + 5) {
      if (eb.isCurse && typeof applyPlayerCurse === 'function') applyPlayerCurse(state, { addFloatText, spawnParticles });
      damagePlayer(eb.dmg); state.enemyBullets.splice(i, 1);
      if (state.mode === 'over') return true;
    }
  }
  return false;
}
