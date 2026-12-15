// Chibi Raid — Battle Royale (Surviv.io style) client renderer, HUD & input.
'use strict';

window.BR = (() => {
  const cv = $('brCv'), ctx = cv.getContext('2d');
  const LOOT_KEYS = ['pistol', 'smg', 'shotgun', 'ar', 'sniper', 'ammo', 'bandage', 'medkit', 'soda', 'vest1', 'vest2', 'vest3'];
  const LOOT_LBL = {
    pistol: ['M9', '#ffd43b'], smg: ['MP5', '#4dabf7'], shotgun: ['M870', '#ff6b6b'], ar: ['AK-47', '#cc5de8'], sniper: ['AWM', '#ff922b'],
    ammo: ['Đạn', '#fab005'], bandage: ['Băng', '#fff'], medkit: ['Cứu thương', '#ff6b6b'], soda: ['Tăng lực', '#3bc9db'],
    vest1: ['Giáp 1', '#a7b1bf'], vest2: ['Giáp 2', '#4fa8ff'], vest3: ['Giáp 3', '#ffd43b'],
  };
  let W = 0, H = 0, dpr = 1, zoom = 1, S = null, now = 0, cam = { x: 1300, y: 1300 };
  const disp = new Map(), parts = [], tracers = [], banners = [], nums = [];
  const keys = {};
  let mouse = { x: 0, y: 0, down: false, moved: -1e9 }, aim = 0, hurtFlash = 0;
  const touch = { joy: null, ox: 0, oy: 0, x: 0, y: 0, fire: null };

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    zoom = Math.max(TOUCH ? 0.72 : 0.65, Math.min(1.25, Math.min(W / 1200, H / 720)));
  }
  addEventListener('resize', resize);

  function reset() {
    S = null; disp.clear(); parts.length = tracers.length = banners.length = nums.length = 0;
    hurtFlash = 0;
  }

  function onSnap(s) {
    for (const f of s.fx) fx(f);
    window.__br = s;
    S = s;
  }

  function burst(x, y, col, n, sp = 160, sz = 4) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random());
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45 + Math.random() * 0.25, max: 0.7, col, sz });
    }
  }
  function fx(f) {
    if (f.k === 'shot') {
      const p = S && S.p.find(q => q.i === f.id);
      if (p) tracers.push({ x: p.x + Math.cos(f.a) * 24, y: p.y + Math.sin(f.a) * 24, a: f.a, t: 0 });
    } else if (f.k === 'ohit') burst(f.x, f.y, f.k2 === 4 ? '#ffd43b' : f.k2 === 1 ? '#51cf66' : '#c08552', 6, 120, 3);
    else if (f.k === 'obreak') burst(f.x, f.y, f.k2 === 4 ? '#ffd43b' : f.k2 === 1 ? '#51cf66' : '#a0693b', 18, 200, 5);
    else if (f.k === 'hit') {
      burst(f.x, f.y, '#ff6b6b', 7, 130, 3);
      nums.push({ x: f.x, y: f.y - 24, v: '-' + f.v, col: '#ff8787', t: 0 });
      const m = me(); if (m && Math.hypot(m.x - f.x, m.y - f.y) < 30) hurtFlash = 0.3;
    } else if (f.k === 'heal') nums.push({ x: f.x, y: f.y - 28, v: '+' + f.v, col: '#51cf66', t: 0 });
    else if (f.k === 'boost') nums.push({ x: f.x, y: f.y - 28, v: '+Tăng lực', col: '#3bc9db', t: 0 });
    else if (f.k === 'die') burst(f.x, f.y, '#ff4d6d', 24, 220, 5);
    else if (f.k === 'banner') banners.push({ text: f.text, t: 0, T: 3 });
  }

  // ---- input (PC + Touch)
  const KEYMAP = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'] };
  addEventListener('keydown', e => {
    if (st.screen !== 'br') return;
    if (e.repeat) return;
    keys[e.code] = true;
    if (e.code === 'KeyR') send({ t: 'br_act', a: 'reload' });
    if (e.code === 'KeyF') send({ t: 'br_act', a: 'pick' });
    if (e.code === 'Digit1') send({ t: 'br_act', a: 'slot', i: 0 });
    if (e.code === 'Digit2') send({ t: 'br_act', a: 'slot', i: 1 });
    if (e.code === 'Digit3' || e.code === 'KeyH' || e.code === 'KeyE') send({ t: 'br_act', a: 'heal' });
    if (e.code === 'Digit4' || e.code === 'KeyQ' || e.code === 'KeyG') send({ t: 'br_act', a: 'soda' });
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  cv.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = performance.now(); });
  cv.addEventListener('mousedown', e => { mouse.moved = performance.now(); if (e.button === 0) mouse.down = true; if (e.button === 2) send({ t: 'br_act', a: 'reload' }); });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
  cv.addEventListener('wheel', () => { const m = me(); if (m) send({ t: 'br_act', a: 'slot', i: 1 - m.s }); }, { passive: true });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  function btns() {
    const r = Math.max(32, Math.min(46, Math.min(W, H) * 0.1));
    const ax = W - r - 22, ay = H - r - 22;
    return {
      fire: { x: ax, y: ay, r },
      rel:  { x: ax - r * 2.15, y: ay + r * 0.15, r: r * 0.65 },
      pick: { x: ax - r * 1.5, y: ay - r * 1.5, r: r * 0.65 },
      swap: { x: ax - r * 0.05, y: ay - r * 2.15, r: r * 0.65 },
      heal: { x: 165, y: H - 48, r: 28 },
      soda: { x: 230, y: H - 48, r: 28 },
    };
  }
  const near = (t, o) => Math.hypot(t.clientX - o.x, t.clientY - o.y) < o.r * 1.35;
  cv.addEventListener('touchstart', e => {
    e.preventDefault();
    const b = btns();
    for (const t of e.changedTouches) {
      if (near(t, b.fire)) touch.fire = t.identifier;
      else if (near(t, b.rel)) send({ t: 'br_act', a: 'reload' });
      else if (near(t, b.pick)) send({ t: 'br_act', a: 'pick' });
      else if (near(t, b.swap)) { const m = me(); if (m) send({ t: 'br_act', a: 'slot', i: 1 - m.s }); }
      else if (near(t, b.heal)) send({ t: 'br_act', a: 'heal' });
      else if (near(t, b.soda)) send({ t: 'br_act', a: 'soda' });
      else if (touch.joy === null && t.clientX < W * 0.55) { touch.joy = t.identifier; touch.ox = touch.x = t.clientX; touch.oy = touch.y = t.clientY; }
    }
  }, { passive: false });
  cv.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === touch.joy) { touch.x = t.clientX; touch.y = t.clientY; }
  }, { passive: false });
  const tEnd = e => { for (const t of e.changedTouches) { if (t.identifier === touch.joy) touch.joy = null; if (t.identifier === touch.fire) touch.fire = null; } };
  cv.addEventListener('touchend', tEnd); cv.addEventListener('touchcancel', tEnd);

  function me() { return S && S.p.find(p => p.i === st.id); }

  setInterval(() => {
    if (st.screen !== 'br' || !S) return;
    const p = me(); if (!p) return;
    let mx = 0, my = 0;
    const k = c => KEYMAP[c].some(x => keys[x]);
    if (k('up')) my -= 1; if (k('down')) my += 1; if (k('left')) mx -= 1; if (k('right')) mx += 1;
    if (touch.joy !== null) {
      const dx = touch.x - touch.ox, dy = touch.y - touch.oy, L = Math.hypot(dx, dy);
      if (L > 8) { mx = dx / L; my = dy / L; }
    }
    const d = disp.get(p.i) || p;
    if (!TOUCH && performance.now() - mouse.moved < 3000) {
      const wx = cam.x + (mouse.x - W / 2) / zoom, wy = cam.y + (mouse.y - H / 2) / zoom;
      aim = Math.atan2(wy - d.y, wx - d.x);
    } else {
      // auto-aim nearest enemy on mobile
      let best = null, bd = 540 * 540;
      for (const q of S.p) { if (q.i === p.i) continue; const dd = (q.x - d.x) ** 2 + (q.y - d.y) ** 2; if (dd < bd) { bd = dd; best = q; } }
      if (best) aim = Math.atan2(best.y - d.y, best.x - d.x);
      else if (mx || my) aim = Math.atan2(my, mx);
    }
    send({ t: 'br_in', mx, my, a: +aim.toFixed(3), f: (mouse.down || touch.fire !== null) ? 1 : 0 });
  }, 33);

  function smooth(id, x, y, dt) {
    let d = disp.get(id);
    if (!d) { d = { x, y }; disp.set(id, d); }
    if (Math.hypot(x - d.x, y - d.y) > 200) { d.x = x; d.y = y; }
    const f = 1 - Math.exp(-dt * 18);
    d.x += (x - d.x) * f; d.y += (y - d.y) * f;
    return d;
  }

  // ---- Surviv.io-style drawing
  function drawSurvivor(p, d) {
    const isMe = p.i === st.id;
    const wk = p.s === 0 ? p.s0 : p.s1;
    ctx.save(); ctx.translate(d.x, d.y);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(0, 4, 19, 14, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.rotate(p.a);
    // gun + Surviv.io hands
    if (wk === 'fist') {
      ctx.fillStyle = ART.SKIN; ctx.strokeStyle = '#3b2a3a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(16, -11, 6.5, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(16, 11, 6.5, 0, 7); ctx.fill(); ctx.stroke();
    } else {
      const len = wk === 'sniper' ? 38 : wk === 'ar' ? 30 : wk === 'shotgun' ? 28 : wk === 'smg' ? 24 : 20;
      const w = wk === 'shotgun' ? 7 : wk === 'sniper' ? 6 : 5;
      ctx.fillStyle = '#2b2d42'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5;
      ART.rr(ctx, 8, -w / 2, len, w, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = st.brcfg.weapons[wk].color; ctx.fillRect(12, -w / 2 + 1, len * 0.35, w - 2);
      ctx.fillStyle = ART.SKIN; ctx.strokeStyle = '#3b2a3a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(14, 6, 5.5, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(22, -4, 5, 0, 7); ctx.fill(); ctx.stroke();
    }
    // vest ring
    if (p.v > 0) {
      ctx.strokeStyle = ['#', '#a7b1bf', '#4fa8ff', '#ffd43b'][p.v]; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.stroke();
    }
    // body circle (Surviv.io chibi top-down!)
    ctx.fillStyle = p.ht ? '#ff8787' : ART.SKIN; ctx.strokeStyle = '#2b2340'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill(); ctx.stroke();
    // hair cap on back of head
    ctx.fillStyle = p.h || '#ff7a59';
    ctx.beginPath(); ctx.arc(0, 0, 15.5, Math.PI * 0.55, Math.PI * 1.45); ctx.closePath(); ctx.fill();
    ctx.restore();
    // name + hp bar
    ctx.font = '900 12px Nunito, sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,15,35,.8)'; ctx.fillStyle = isMe ? '#ffe066' : '#fff';
    ctx.strokeText(p.n, 0, -26); ctx.fillText(p.n, 0, -26);
    if (!isMe && p.hp < 100) {
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(-18, -22, 36, 4);
      ctx.fillStyle = '#ff6b6b'; ctx.fillRect(-18, -22, 36 * p.hp / 100, 4);
    }
    ctx.restore();
  }

  function drawObstacle(o, myPos) {
    const [, ki, x, y, r, hpPct] = o;
    const sc = ki === 3 || ki === 4 || ki === 1 ? 0.72 + 0.28 * (hpPct / 100) : 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    if (ki === 0) { // rock
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.arc(4, 5, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#868e96'; ctx.strokeStyle = '#495057'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#adb5bd'; ctx.beginPath(); ctx.arc(-r * 0.22, -r * 0.22, r * 0.55, 0, 7); ctx.fill();
    } else if (ki === 1) { // tree
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.arc(6, 8, r * 1.35, 0, 7); ctx.fill();
      ctx.fillStyle = '#8b5a2b'; ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(47,158,68,.92)'; ctx.strokeStyle = '#2b8a3e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.35, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(81,207,102,.6)'; ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.3, r * 0.75, 0, 7); ctx.fill();
    } else if (ki === 2) { // bush (translucent if player inside)
      const inside = myPos && Math.hypot(myPos.x - x, myPos.y - y) < r + 14;
      ctx.globalAlpha = inside ? 0.35 : 0.92;
      ctx.fillStyle = '#37b24d'; ctx.strokeStyle = '#2b8a3e'; ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) { const a = i * 1.25; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35, r * 0.65, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#ff6b6b'; ctx.beginPath(); ctx.arc(-8, -6, 3.5, 0, 7); ctx.arc(10, 5, 3.5, 0, 7); ctx.fill();
    } else { // crate (3) or goldcrate (4)
      const s = r * 1.8, gold = ki === 4;
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(-s / 2 + 4, -s / 2 + 4, s, s);
      ctx.fillStyle = gold ? '#f59f00' : '#b5651d'; ctx.strokeStyle = gold ? '#fff3bf' : '#5c3310'; ctx.lineWidth = 3.5;
      ART.rr(ctx, -s / 2, -s / 2, s, s, 6); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = gold ? '#ffe066' : '#7a4419'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-s / 2 + 6, -s / 2 + 6); ctx.lineTo(s / 2 - 6, s / 2 - 6);
      ctx.moveTo(s / 2 - 6, -s / 2 + 6); ctx.lineTo(-s / 2 + 6, s / 2 - 6); ctx.stroke();
      if (gold) { ctx.fillStyle = '#fff9db'; ctx.font = '900 18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★', 0, 7); }
    }
    ctx.restore();
  }

  function drawLoot(l) {
    const [, ki, x, y] = l;
    const k = LOOT_KEYS[ki], [lbl, col] = LOOT_LBL[k] || ['?', '#fff'];
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(20,15,35,.65)'; ctx.strokeStyle = col; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col; ctx.font = '900 9.5px Nunito, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(lbl, 0, 3.5);
    ctx.restore();
  }

  // ---- frame
  let lastT = performance.now() / 1000;
  function frame() {
    requestAnimationFrame(frame);
    const t = performance.now() / 1000, dt = Math.min(0.05, t - lastT); lastT = t; now = t;
    if (st.screen !== 'br' || !S || !st.brcfg) return;
    const C = st.brcfg;
    const m = me();
    const md = m ? smooth(m.i, m.x, m.y, dt) : null;
    if (md) { cam.x += (md.x - cam.x) * (1 - Math.exp(-dt * 12)); cam.y += (md.y - cam.y) * (1 - Math.exp(-dt * 12)); }
    hurtFlash = Math.max(0, hurtFlash - dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#3b6e4c'; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-cam.x, -cam.y);
    // grass + Surviv.io grid
    ctx.fillStyle = '#7ec876'; ctx.fillRect(0, 0, C.w, C.h);
    ctx.strokeStyle = 'rgba(0,0,0,.06)'; ctx.lineWidth = 2;
    const gx0 = Math.max(0, Math.floor((cam.x - W / zoom) / 100) * 100), gx1 = Math.min(C.w, cam.x + W / zoom);
    const gy0 = Math.max(0, Math.floor((cam.y - H / zoom) / 100) * 100), gy1 = Math.min(C.h, cam.y + H / zoom);
    ctx.beginPath();
    for (let x = gx0; x <= gx1; x += 100) { ctx.moveTo(x, gy0); ctx.lineTo(x, gy1); }
    for (let y = gy0; y <= gy1; y += 100) { ctx.moveTo(gx0, y); ctx.lineTo(gx1, y); }
    ctx.stroke();
    ctx.strokeStyle = '#2b543a'; ctx.lineWidth = 8; ctx.strokeRect(0, 0, C.w, C.h);
    // floor loot
    for (const l of S.l) drawLoot(l);
    // solid obstacles (rocks, crates) under players
    for (const o of S.o) if (o[1] === 0 || o[1] === 3 || o[1] === 4) drawObstacle(o, md);
    // muzzle flashes
    for (let i = tracers.length - 1; i >= 0; i--) {
      const tr = tracers[i]; tr.t += dt; if (tr.t > 0.08) { tracers.splice(i, 1); continue; }
      ctx.save(); ctx.translate(tr.x, tr.y); ctx.rotate(tr.a);
      ctx.fillStyle = '#fff3bf'; ctx.beginPath(); ctx.ellipse(8, 0, 12, 5, 0, 0, 7); ctx.fill(); ctx.restore();
    }
    // projectiles
    for (const pr of S.pr) {
      const [, x, y, a, col, sn] = pr;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.strokeStyle = col; ctx.lineWidth = sn ? 4.5 : 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sn ? -36 : -18, 0); ctx.lineTo(4, 0); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(4, 0, sn ? 3 : 2, 0, 7); ctx.fill();
      ctx.restore();
    }
    // survivors
    for (const p of S.p) {
      const d = p.i === st.id ? md : smooth(p.i, p.x, p.y, dt);
      // hide enemies inside bushes unless close
      if (p.i !== st.id && md && Math.hypot(d.x - md.x, d.y - md.y) > 150) {
        if (S.o.some(o => o[1] === 2 && Math.hypot(o[2] - d.x, o[3] - d.y) < o[4])) continue;
      }
      drawSurvivor(p, d);
    }
    // trees & bushes OVER players (so you can hide under them!)
    for (const o of S.o) if (o[1] === 1 || o[1] === 2) drawObstacle(o, md);
    // particles & damage numbers
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i]; q.life -= dt; if (q.life <= 0) { parts.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; ctx.globalAlpha = q.life / q.max;
      ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x, q.y, q.sz, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (let i = nums.length - 1; i >= 0; i--) {
      const n = nums[i]; n.t += dt; if (n.t > 0.7) { nums.splice(i, 1); continue; }
      ctx.globalAlpha = 1 - n.t / 0.7; ctx.font = '900 15px Nunito, sans-serif';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,15,35,.8)'; ctx.fillStyle = n.col;
      ctx.strokeText(n.v, n.x, n.y - n.t * 40); ctx.fillText(n.v, n.x, n.y - n.t * 40);
    }
    ctx.globalAlpha = 1;
    // Red Zone (everything outside safe circle is tinted red!)
    const [zx, zy, zr, nx, ny, nr] = S.z;
    ctx.save();
    ctx.beginPath(); ctx.rect(-2000, -2000, C.w + 4000, C.h + 4000);
    ctx.arc(zx, zy, Math.max(1, zr), 0, Math.PI * 2, true);
    ctx.fillStyle = 'rgba(220,30,50,.32)'; ctx.fill();
    ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(zx, zy, Math.max(1, zr), 0, 7); ctx.stroke();
    if (nr > 0) {
      ctx.setLineDash([14, 10]); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(nx, ny, nr, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    ctx.restore();
    drawHUD(m, dt);
  }

  function panel(x, y, w, h, a = 0.6) { ctx.fillStyle = `rgba(20,18,35,${a})`; ART.rr(ctx, x, y, w, h, 12); ctx.fill(); }
  function txt(s, x, y, sz, col = '#fff', align = 'left') {
    ctx.font = `900 ${sz}px Nunito, sans-serif`; ctx.textAlign = align;
    ctx.lineWidth = Math.max(2, sz / 6); ctx.strokeStyle = 'rgba(15,12,28,.85)'; ctx.strokeText(s, x, y);
    ctx.fillStyle = col; ctx.fillText(s, x, y);
  }

  function drawHUD(m, dt) {
    const C = st.brcfg, hs = Math.max(0.55, Math.min(1, Math.min(W / 1100, H / 640)));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (hurtFlash > 0) { ctx.fillStyle = `rgba(255,30,60,${hurtFlash * 0.7})`; ctx.fillRect(0, 0, W, H); }
    ctx.setTransform(dpr * hs, 0, 0, dpr * hs, 0, 0);
    const VW = W / hs, VH = H / hs;
    // top-left: minimap + zone timer
    const ms = 148, mx = 14, my = 14;
    panel(mx - 4, my - 4, ms + 8, ms + 28);
    ctx.fillStyle = 'rgba(126,200,118,.4)'; ctx.fillRect(mx, my, ms, ms);
    const sc = ms / C.w, [zx, zy, zr, nx, ny, nr, shrinking, zt] = S.z;
    ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mx + zx * sc, my + zy * sc, Math.max(1, zr * sc), 0, 7); ctx.stroke();
    if (nr > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(mx + nx * sc, my + ny * sc, nr * sc, 0, 7); ctx.stroke(); }
    if (m) { ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(mx + m.x * sc, my + m.y * sc, 4, 0, 7); ctx.fill(); }
    txt(shrinking ? `⚠ Vòng bo thu hẹp (${zt}s)` : `Vòng bo sau ${zt}s`, mx + ms / 2, my + ms + 18, 12, shrinking ? '#ff8787' : '#fff', 'center');
    // top-right: alive + kills + kill feed
    panel(VW - 200, 14, 186, 46);
    txt(`Còn sống: ${S.al}`, VW - 186, 44, 18, '#ffe066');
    if (m) txt(`☠ ${m.k}`, VW - 26, 44, 18, '#ff8787', 'right');
    (S.kf || []).forEach((k, i) => txt(k, VW - 18, 82 + i * 20, 12, '#fff', 'right'));
    // countdown
    if (S.ph === 'countdown') {
      txt('🔫 CHẾ ĐỘ SINH TỒN', VW / 2, VH / 2 - 70, 34, '#ffe066', 'center');
      txt(String(Math.ceil(S.tm)), VW / 2, VH / 2 + 20, 110, '#fff', 'center');
      txt('Đập thùng nhặt súng · Tránh vòng bo · Sống sót cuối cùng!', VW / 2, VH / 2 + 70, 18, '#fff', 'center');
    }
    // banners
    for (let i = banners.length - 1; i >= 0; i--) { banners[i].t += dt; if (banners[i].t > banners[i].T) banners.splice(i, 1); }
    banners.slice(-2).forEach((b, i) => {
      ctx.globalAlpha = Math.max(0, Math.min(1, b.t * 4, (b.T - b.t) * 2));
      txt(b.text, VW / 2, 110 + i * 36, 24, '#ffe066', 'center');
      ctx.globalAlpha = 1;
    });
    if (!m) return;
    // reload / heal progress ring near center
    if (m.rl > 0 || m.uk) {
      const lbl = m.rl > 0 ? 'Đang nạp đạn…' : (m.uk === 'soda' ? 'Đang uống tăng lực…' : 'Đang hồi máu…');
      const frac = m.rl > 0 ? 1 - m.rl : m.uf;
      panel(VW / 2 - 90, VH / 2 + 54, 180, 34);
      ctx.fillStyle = m.rl > 0 ? '#ffd43b' : '#51cf66'; ART.rr(ctx, VW / 2 - 82, VH / 2 + 76, 164 * frac, 6, 3); ctx.fill();
      txt(lbl, VW / 2, VH / 2 + 71, 13, '#fff', 'center');
    }
    // nearby gun pickup hint
    const nearGun = S.l.find(l => l[1] < 5 && Math.hypot(l[2] - m.x, l[3] - m.y) < 54);
    if (nearGun) txt(`[F] Đổi lấy ${C.weapons[LOOT_KEYS[nearGun[1]]].name}`, VW / 2, VH - (TOUCH ? 120 : 122), 16, '#ffe066', 'center');
    // bottom HP + boost + weapons
    const bw = 320, bx = VW / 2 - bw / 2, by = TOUCH ? 14 : VH - 94;
    panel(bx - 10, by - 8, bw + 20, TOUCH ? 44 : 88);
    // boost bar
    ctx.fillStyle = '#252136'; ART.rr(ctx, bx, by, bw, 7, 4); ctx.fill();
    ctx.fillStyle = '#3bc9db'; ART.rr(ctx, bx, by, bw * m.bo / 100, 7, 4); ctx.fill();
    // hp bar
    ctx.fillStyle = '#3b1f2b'; ART.rr(ctx, bx, by + 11, bw, 20, 8); ctx.fill();
    ctx.fillStyle = m.hp > 35 ? '#51cf66' : '#ff6b6b'; ART.rr(ctx, bx, by + 11, Math.max(18, bw * m.hp / 100), 20, 8); ctx.fill();
    txt(`${m.hp} / 100` + (m.v ? `  ·  🛡 Giáp ${m.v}` : ''), VW / 2, by + 26, 13, '#fff', 'center');
    if (!TOUCH) {
      // weapon slots 1 & 2 + ammo + consumables
      const drawSlot = (i, k, mag, x) => {
        const wd = C.weapons[k], act = m.s === i;
        ctx.fillStyle = act ? 'rgba(255,224,102,.22)' : 'rgba(255,255,255,.08)';
        ctx.strokeStyle = act ? '#ffe066' : 'rgba(255,255,255,.25)'; ctx.lineWidth = 2;
        ART.rr(ctx, x, by + 37, 108, 36, 8); ctx.fill(); ctx.stroke();
        txt(`${i + 1}. ${wd.short}`, x + 8, by + 53, 12, wd.color);
        txt(wd.melee ? '∞' : `${mag}/${m.am}`, x + 8, by + 68, 12, '#fff');
      };
      drawSlot(0, m.s0, m.m0, bx);
      drawSlot(1, m.s1, m.m1, bx + 114);
      txt(`[3] 🩹${m.ba + m.me}`, bx + 232, by + 53, 12, '#8ce99a');
      txt(`[4] 🥤${m.so}`, bx + 232, by + 69, 12, '#66d9e8');
    } else {
      drawTouch(m);
    }
  }

  function drawTouch(m) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const b = btns();
    const jx = touch.joy !== null ? touch.ox : 96, jy = touch.joy !== null ? touch.oy : H - 96;
    ctx.globalAlpha = touch.joy !== null ? 0.55 : 0.28;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(jx, jy, 56, 0, 7); ctx.fill();
    ctx.globalAlpha = 0.85;
    let kx = jx, ky = jy;
    if (touch.joy !== null) {
      const dx = touch.x - touch.ox, dy = touch.y - touch.oy, L = Math.hypot(dx, dy), dm = Math.min(L, 46);
      if (L > 0) { kx += dx / L * dm; ky += dy / L * dm; }
    }
    ctx.fillStyle = '#5c7cfa'; ctx.beginPath(); ctx.arc(kx, ky, 24, 0, 7); ctx.fill();
    const btn = (o, lbl, col) => {
      ctx.globalAlpha = 0.8; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.globalAlpha = 1;
      txt(lbl, o.x, o.y + 4, Math.round(o.r * 0.34), '#fff', 'center');
    };
    const wk = m.s === 0 ? m.s0 : m.s1, wd = st.brcfg.weapons[wk];
    btn(b.fire, wd.melee ? 'ĐẤM' : 'BẮN', '#ff6b9d');
    btn(b.rel, 'Nạp', '#fcc419');
    btn(b.pick, 'Nhặt', '#20c997');
    btn(b.swap, wd.short, '#845ef7');
    btn(b.heal, `🩹${m.ba + m.me}`, '#51cf66');
    btn(b.soda, `🥤${m.so}`, '#3bc9db');
  }

  requestAnimationFrame(frame);
  return { onSnap, reset, resize };
})();
