// Chibi Raid — Chế độ Sinh Tồn: lush 2D art, expressive chibi survivors, detailed weapons & storm FX.
'use strict';

window.BR = (() => {
  const cv = $('brCv'), ctx = cv.getContext('2d');
  const LOOT_KEYS = [
    'pistol', 'smg', 'vector', 'shotgun', 'spas', 'ar', 'm249', 'sniper',
    'ammo', 'bandage', 'medkit', 'soda', 'frag',
    'vest1', 'vest2', 'vest3', 'helm1', 'helm2', 'helm3',
    'scope2', 'scope4', 'scope8',
  ];
  const LOOT_LBL = {
    pistol: ['M9', '#ffd43b'], smg: ['MP5', '#4dabf7'], vector: ['Vector', '#3bc9db'],
    shotgun: ['M870', '#ff6b6b'], spas: ['SPAS-12', '#fa5252'], ar: ['AK-47', '#cc5de8'],
    m249: ['M249', '#00f5d4'], sniper: ['AWM-S', '#ff922b'],
    ammo: ['Đạn', '#fab005'], bandage: ['Băng', '#f8f9fa'], medkit: ['Cứu thương', '#ff6b6b'],
    soda: ['Tăng lực', '#3bc9db'], frag: ['Lựu đạn', '#ff4d6d'],
    vest1: ['Giáp 1', '#ced4da'], vest2: ['Giáp 2', '#4fa8ff'], vest3: ['Giáp 3', '#ffd43b'],
    helm1: ['Mũ 1', '#ced4da'], helm2: ['Mũ 2', '#4fa8ff'], helm3: ['Mũ 3', '#ffd43b'],
    scope2: ['Ngắm 2x', '#69db7c'], scope4: ['Ngắm 4x', '#4dabf7'], scope8: ['Ngắm 8x', '#ff4f8b'],
  };

  let W = 0, H = 0, dpr = 1, zoom = 1, curZoom = 1, S = null, now = 0, cam = { x: 1800, y: 1800 }, bg = null;
  const disp = new Map(), parts = [], flashes = [], shells = [], banners = [], nums = [], obsHit = new Map(), lootBorn = new Map(), rings = [];
  const keys = {};
  let mouse = { x: 0, y: 0, down: false, moved: -1e9 }, aim = 0, hurtFlash = 0, shakeT = 0;
  const touch = { joy: null, ox: 0, oy: 0, x: 0, y: 0, fire: null };

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    zoom = Math.max(TOUCH ? 0.72 : 0.68, Math.min(1.25, Math.min(W / 1200, H / 720)));
  }
  addEventListener('resize', resize);

  function reset() {
    S = null; disp.clear(); obsHit.clear(); lootBorn.clear(); bg = null;
    parts.length = flashes.length = shells.length = banners.length = nums.length = rings.length = 0;
    hurtFlash = shakeT = 0;
  }

  function onSnap(s) {
    for (const f of s.fx) fx(f);
    window.__br = s;
    S = s;
  }

  function burst(x, y, col, n, sp = 180, sz = 4, rect = false) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = sp * (0.35 + Math.random());
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.4 + Math.random() * 0.35, max: 0.75, col, sz: sz * (0.6 + Math.random() * 0.8), rect, rot: Math.random() * 6 });
    }
  }

  function fx(f) {
    if (f.k === 'shot') {
      const p = S && S.p.find(q => q.i === f.id);
      if (p) {
        const ca = Math.cos(f.a), sa = Math.sin(f.a);
        const len = f.w === 'sniper' ? 36 : f.w === 'ar' ? 30 : 24;
        flashes.push({ x: p.x + ca * len, y: p.y - 14 + sa * len, a: f.a, t: 0, big: f.w === 'shotgun' || f.w === 'sniper' });
        // eject brass shell casing
        const ea = f.a + Math.PI / 2 + (Math.random() - 0.5) * 0.5;
        shells.push({ x: p.x + ca * 10, y: p.y - 12 + sa * 10, vx: Math.cos(ea) * (70 + Math.random() * 50), vy: Math.sin(ea) * (70 + Math.random() * 50) - 50, life: 0.9, rot: Math.random() * 6 });
        if (f.id === st.id) shakeT = Math.max(shakeT, f.w === 'sniper' ? 0.22 : f.w === 'shotgun' ? 0.16 : 0.05);
      }
    } else if (f.k === 'punch') {
      const p = S && S.p.find(q => q.i === f.id);
      if (p) burst(p.x + Math.cos(f.a) * 26, p.y - 12 + Math.sin(f.a) * 26, '#fff3bf', 5, 90, 3);
    } else if (f.k === 'ohit') {
      obsHit.set(`${f.x},${f.y}`, now);
      burst(f.x, f.y - 8, f.k2 === 4 ? '#ffe066' : f.k2 === 1 ? '#69db7c' : '#d08c4e', 7, 140, 3.5, true);
    } else if (f.k === 'obreak') {
      burst(f.x, f.y - 8, f.k2 === 4 ? '#ffd43b' : f.k2 === 1 ? '#51cf66' : '#a0693b', 22, 230, 5.5, true);
      burst(f.x, f.y - 8, '#fff3bf', 8, 120, 3);
      shakeT = Math.max(shakeT, 0.12);
    } else if (f.k === 'hit') {
      burst(f.x, f.y - 14, f.hs ? '#ffd43b' : '#ff6b6b', f.hs ? 14 : 9, 160, 3.8);
      nums.push({ x: f.x + (Math.random() - 0.5) * 14, y: f.y - 36, v: (f.hs ? '💥 ' : '-') + f.v, col: f.hs ? '#ffd43b' : '#ff8787', t: 0 });
      const m = me(); if (m && Math.hypot(m.x - f.x, m.y - f.y) < 30) { hurtFlash = 0.35; shakeT = Math.max(shakeT, 0.15); }
    } else if (f.k === 'boom') {
      rings.push({ x: f.x, y: f.y, r0: 14, r1: f.r || 155, t: 0, T: 0.42, col: '#ff6b6b' });
      rings.push({ x: f.x, y: f.y, r0: 8, r1: (f.r || 155) * 0.7, t: 0, T: 0.35, col: '#ffe066' });
      burst(f.x, f.y - 10, '#ff922b', 28, 300, 5.5);
      burst(f.x, f.y - 10, '#fff3bf', 14, 220, 4);
      shakeT = Math.max(shakeT, 0.3);
    } else if (f.k === 'heal') {
      nums.push({ x: f.x, y: f.y - 40, v: '+' + f.v, col: '#51cf66', t: 0 });
      burst(f.x, f.y - 18, '#8ce99a', 12, 110, 4);
    } else if (f.k === 'boost') {
      nums.push({ x: f.x, y: f.y - 40, v: '+Tăng lực!', col: '#3bc9db', t: 0 });
      burst(f.x, f.y - 18, '#66d9e8', 12, 120, 4);
    } else if (f.k === 'die') {
      burst(f.x, f.y - 12, '#ff4d6d', 28, 240, 5);
      burst(f.x, f.y - 12, '#ffe066', 12, 160, 4);
    } else if (f.k === 'lvl') {
      rings.push({ x: f.x, y: f.y - 16, r0: 14, r1: 88, t: 0, T: 0.55, col: '#ffe066' });
      burst(f.x, f.y - 20, '#ffe066', 18, 170, 4.5);
      nums.push({ x: f.x, y: f.y - 46, v: `⭐ CẤP ${f.lv}! (+Công +Máu)`, col: '#ffe066', t: 0 });
    } else if (f.k === 'banner') banners.push({ text: f.text, t: 0, T: 3 });
  }

  // ---- pre-rendered lush meadow + dirt crossroads + central stone plaza
  function makeMap(MW, MH) {
    const c = document.createElement('canvas');
    c.width = MW; c.height = MH;
    const g = c.getContext('2d');
    let seed = 1337;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const gr = g.createLinearGradient(0, 0, MW, MH);
    gr.addColorStop(0, '#88d483'); gr.addColorStop(0.5, '#76c779'); gr.addColorStop(1, '#92db87');
    g.fillStyle = gr; g.fillRect(0, 0, MW, MH);
    // soft meadow light/shadow patches
    for (let i = 0; i < 65; i++) {
      const x = rnd() * MW, y = rnd() * MH, r = 90 + rnd() * 200;
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, rnd() < 0.5 ? 'rgba(180,242,150,.32)' : 'rgba(65,155,80,.24)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    // sandy dirt crossroads & central plaza
    g.fillStyle = 'rgba(228,204,158,.58)';
    g.fillRect(MW / 2 - 58, 80, 116, MH - 160);
    g.fillRect(80, MH / 2 - 58, MW - 160, 116);
    g.beginPath(); g.arc(MW / 2, MH / 2, 230, 0, 7); g.fill();
    // stone plaza ring
    g.strokeStyle = 'rgba(180,165,135,.55)'; g.lineWidth = 6;
    g.beginPath(); g.arc(MW / 2, MH / 2, 180, 0, 7); g.stroke();
    g.fillStyle = 'rgba(245,235,212,.5)';
    for (let i = 0; i < 36; i++) {
      const a = i / 36 * Math.PI * 2;
      g.beginPath(); g.ellipse(MW / 2 + Math.cos(a) * 205, MH / 2 + Math.sin(a) * 205, 16, 10, a, 0, 7); g.fill();
    }
    // subtle pebbles on dirt roads
    g.fillStyle = 'rgba(160,135,100,.35)';
    for (let i = 0; i < 180; i++) {
      const horiz = rnd() < 0.5;
      const x = horiz ? 100 + rnd() * (MW - 200) : MW / 2 + (rnd() - 0.5) * 100;
      const y = horiz ? MH / 2 + (rnd() - 0.5) * 100 : 100 + rnd() * (MH - 200);
      g.beginPath(); g.ellipse(x, y, 3 + rnd() * 4, 2 + rnd() * 3, rnd() * 3, 0, 7); g.fill();
    }
    // grass tufts
    g.strokeStyle = 'rgba(38,125,60,.42)'; g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 1200; i++) {
      const x = rnd() * MW, y = rnd() * MH;
      if (Math.abs(x - MW / 2) < 62 || Math.abs(y - MH / 2) < 62) continue;
      g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x - 5, y - 6); g.moveTo(x, y); g.lineTo(x, y - 8); g.moveTo(x + 3, y); g.lineTo(x + 5, y - 6); g.stroke();
    }
    // pastel wildflowers
    const fc = ['#ff8fab', '#ffd166', '#ffffff', '#b388ff', '#7bdff2'];
    for (let i = 0; i < 520; i++) {
      const x = rnd() * MW, y = rnd() * MH;
      if (Math.abs(x - MW / 2) < 65 || Math.abs(y - MH / 2) < 65) continue;
      g.fillStyle = fc[(rnd() * fc.length) | 0];
      for (let k = 0; k < 5; k++) { const a = k * 1.2566; g.beginPath(); g.arc(x + Math.cos(a) * 3, y + Math.sin(a) * 3, 2.3, 0, 7); g.fill(); }
      g.fillStyle = '#ffe066'; g.beginPath(); g.arc(x, y, 1.7, 0, 7); g.fill();
    }
    // border fence
    g.strokeStyle = '#3b2f2f'; g.lineWidth = 10; g.strokeRect(5, 5, MW - 10, MH - 10);
    return c;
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
    if (e.code === 'Digit4' || e.code === 'KeyQ') send({ t: 'br_act', a: 'soda' });
    if (e.code === 'Digit5' || e.code === 'KeyG') send({ t: 'br_act', a: 'frag' });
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
      aim = Math.atan2(wy - (d.y - 16), wx - d.x);
    } else {
      let best = null, bd = 540 * 540;
      for (const q of S.p) { if (q.i === p.i) continue; const dd = (q.x - d.x) ** 2 + (q.y - d.y) ** 2; if (dd < bd) { bd = dd; best = q; } }
      if (best) aim = Math.atan2(best.y - d.y, best.x - d.x);
      else if (mx || my) aim = Math.atan2(my, mx);
    }
    send({ t: 'br_in', mx, my, a: +aim.toFixed(3), f: (mouse.down || touch.fire !== null) ? 1 : 0 });
  }, 33);

  function smooth(id, x, y, dt) {
    let d = disp.get(id);
    if (!d) { d = { x, y, px: x, py: y }; disp.set(id, d); }
    if (Math.hypot(x - d.x, y - d.y) > 200) { d.x = x; d.y = y; }
    const f = 1 - Math.exp(-dt * 18);
    d.px = d.x; d.py = d.y;
    d.x += (x - d.x) * f; d.y += (y - d.y) * f;
    return d;
  }

  // ---- detailed gun renderer (used both in chibi hands & on floor loot!)
  function drawGun(wk, scale = 1) {
    ctx.save(); ctx.scale(scale, scale);
    if (wk === 'pistol') {
      ctx.fillStyle = '#495057'; ART.rr(ctx, 2, -3.5, 16, 6, 2); ctx.fill();
      ctx.fillStyle = '#ffd43b'; ctx.fillRect(6, -2.5, 8, 2.5);
      ctx.fillStyle = '#2b2d42'; ART.rr(ctx, 1, 1, 5, 7, 1.5); ctx.fill();
    } else if (wk === 'smg') {
      ctx.fillStyle = '#343a40'; ART.rr(ctx, -2, -4, 24, 7.5, 2); ctx.fill();
      ctx.fillStyle = '#4dabf7'; ctx.fillRect(4, -3, 10, 3);
      ctx.fillStyle = '#212529'; ART.rr(ctx, 10, 3, 4, 8, 1); ctx.fill();
      ctx.fillStyle = '#495057'; ctx.fillRect(22, -2, 6, 3.5);
    } else if (wk === 'shotgun') {
      ctx.fillStyle = '#8b5a2b'; ART.rr(ctx, -8, -3, 12, 6, 2); ctx.fill();
      ctx.fillStyle = '#343a40'; ART.rr(ctx, 2, -4, 28, 6.5, 2); ctx.fill();
      ctx.fillStyle = '#ff6b6b'; ART.rr(ctx, 12, 0.5, 10, 4, 1.5); ctx.fill();
    } else if (wk === 'ar') {
      ctx.fillStyle = '#a0522d'; ART.rr(ctx, -10, -3.5, 12, 6.5, 2); ctx.fill();
      ctx.fillStyle = '#2b2d42'; ART.rr(ctx, 1, -4.5, 22, 7.5, 2); ctx.fill();
      ctx.fillStyle = '#cc5de8'; ctx.fillRect(4, -3.5, 12, 3);
      ctx.fillStyle = '#a0522d'; ctx.fillRect(14, -2.5, 9, 4.5);
      ctx.fillStyle = '#212529'; ctx.fillRect(23, -2, 9, 3);
      ctx.beginPath(); ctx.moveTo(10, 3); ctx.quadraticCurveTo(14, 11, 11, 13); ctx.lineTo(7, 11); ctx.lineTo(7, 3); ctx.fill();
    } else if (wk === 'sniper') {
      ctx.fillStyle = '#2f9e44'; ART.rr(ctx, -10, -3.5, 24, 7, 2); ctx.fill();
      ctx.fillStyle = '#212529'; ctx.fillRect(14, -2, 24, 3.5);
      ctx.fillStyle = '#ff922b'; ART.rr(ctx, 2, -8, 13, 4, 1.5); ctx.fill(); // scope!
      ctx.fillStyle = '#74c0fc'; ctx.fillRect(13, -7.5, 2, 3);
    }
    ctx.restore();
  }

  // ---- cute expressive chibi survivor
  function drawSurvivor(p, d) {
    const isMe = p.i === st.id;
    const wk = p.s === 0 ? p.s0 : p.s1;
    const moving = Math.hypot(d.x - d.px, d.y - d.py) > 0.35;
    const bob = moving ? Math.abs(Math.sin(now * 12 + p.i)) * 2.6 : Math.sin(now * 3 + p.i) * 0.7;
    const face = Math.cos(p.a) < 0 ? -1 : 1;
    const aimUp = Math.sin(p.a) < -0.35;
    const hair = p.h || '#ff7a59';
    const suit = isMe ? '#5c7cfa' : '#495057';
    const suit2 = isMe ? '#3b5bdb' : '#343a40';

    ctx.save(); ctx.translate(d.x, d.y);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.24)'; ctx.beginPath(); ctx.ellipse(0, 2, 17, 6, 0, 0, 7); ctx.fill();
    // adrenaline aura
    if (p.bo > 0) {
      ctx.strokeStyle = `rgba(59,201,219,${0.3 + Math.sin(now * 8) * 0.15})`; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(0, 1, 22, 9, 0, 0, 7); ctx.stroke();
    }
    ctx.translate(0, -bob);

    const drawHeld = () => {
      ctx.save(); ctx.translate(0, -18); ctx.rotate(p.a);
      if (wk === 'fist') {
        ctx.fillStyle = ART.SKIN; ctx.strokeStyle = '#3b2a3a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(14, 7, 5, 0, 7); ctx.fill(); ctx.stroke();
      } else {
        ctx.translate(8, 0);
        drawGun(wk, 1.0);
        ctx.fillStyle = ART.SKIN; ctx.strokeStyle = '#3b2a3a'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(4, 3, 4, 0, 7); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    };
    if (aimUp) drawHeld();

    ctx.save(); ctx.scale(face, 1);
    // tactical backpack
    ctx.fillStyle = '#5c4033'; ctx.strokeStyle = '#3b2820'; ctx.lineWidth = 1.5;
    ART.rr(ctx, -16, -26, 9, 17, 4); ctx.fill(); ctx.stroke();
    // legs
    const step = moving ? Math.sin(now * 12 + p.i) * 3 : 0;
    ctx.fillStyle = '#343a40';
    ART.rr(ctx, -8, -11 + step * 0.3, 6, 11, 3); ctx.fill();
    ART.rr(ctx, 2, -11 - step * 0.3, 6, 11, 3); ctx.fill();
    // body
    const bg2 = ctx.createLinearGradient(0, -29, 0, -6); bg2.addColorStop(0, suit); bg2.addColorStop(1, suit2);
    ctx.fillStyle = bg2;
    ctx.beginPath(); ctx.moveTo(-10, -28); ctx.lineTo(10, -28); ctx.lineTo(13, -8); ctx.quadraticCurveTo(0, -4, -13, -8); ctx.closePath(); ctx.fill();
    // armor vest overlay!
    if (p.v > 0) {
      const vc = ['', '#ced4da', '#4fa8ff', '#ffd43b'][p.v];
      ctx.fillStyle = vc; ctx.strokeStyle = '#2b2340'; ctx.lineWidth = 1.5;
      ART.rr(ctx, -11, -27, 22, 16, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2b2340'; ctx.font = '900 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(p.v, 0, -16);
    }
    // head
    ctx.fillStyle = p.ht ? '#ffc9c9' : ART.SKIN;
    ctx.beginPath(); ctx.arc(0, -39, 17, 0, 7); ctx.fill();
    // cute chibi eyes
    for (const ex of [1, 10.5]) {
      ctx.fillStyle = '#2b2233'; ctx.beginPath(); ctx.ellipse(ex, -37.5, 3.4, 4.6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = isMe ? '#3b5bdb' : '#495057'; ctx.beginPath(); ctx.ellipse(ex, -36.5, 2.3, 3.2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex - 1, -39.5, 1.4, 0, 7); ctx.fill();
    }
    // rosy cheeks & smile
    ctx.fillStyle = 'rgba(255,120,150,.45)';
    ctx.beginPath(); ctx.ellipse(-2.5, -31.5, 3, 1.7, 0, 0, 7); ctx.ellipse(13.5, -31.5, 2.8, 1.7, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#7a3b48'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(5.5, -31.5, 2.5, 0.2, Math.PI - 0.2); ctx.stroke();
    // stylized chibi hair + headband
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.arc(0, -42, 18, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(17, -37); ctx.quadraticCurveTo(8, -45, 2, -39); ctx.quadraticCurveTo(-6, -46, -12, -37); ctx.closePath(); ctx.fill();
    if (p.hl > 0) { // tactical helmet rim (Lv 1-3!)
      ctx.fillStyle = ['', '#ced4da', '#4fa8ff', '#ffd43b'][p.hl];
      ctx.strokeStyle = '#2b2340'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, -44, 18.5, Math.PI * 1.05, Math.PI * 1.95); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();

    if (!aimUp) drawHeld();
    ctx.restore();

    // name + hp bar
    ctx.font = '900 12px Nunito, sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(20,15,35,.85)'; ctx.fillStyle = isMe ? '#ffe066' : '#fff';
    ctx.strokeText(p.n, d.x, d.y - 66); ctx.fillText(p.n, d.x, d.y - 66);
    if (!isMe && p.hp < (p.mhp || 100)) {
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(d.x - 19, d.y - 61, 38, 4.5);
      ctx.fillStyle = '#ff6b6b'; ctx.fillRect(d.x - 19, d.y - 61, 38 * p.hp / (p.mhp || 100), 4.5);
    }
  }

  // ---- detailed obstacles
  function drawObstacle(o, myPos) {
    const [id, ki, x, y, r, hpPct] = o;
    const hitAge = now - (obsHit.get(`${x},${y}`) || -9);
    const wob = hitAge < 0.14 ? Math.sin(hitAge * 60) * 3 : 0;
    const sc = ki === 3 || ki === 4 || ki === 1 ? 0.78 + 0.22 * (hpPct / 100) : 1;
    ctx.save(); ctx.translate(x + wob, y); ctx.scale(sc, sc);

    if (ki === 0) { // faceted boulder with moss
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(4, 8, r * 1.02, r * 0.85, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#747d8c'; ctx.strokeStyle = '#495057'; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + (id % 5) * 0.1, rr2 = r * (0.9 + ((id + i * 7) % 3) * 0.06);
        if (i === 0) ctx.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2); else ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a4b0be'; ctx.beginPath(); ctx.ellipse(-r * 0.22, -r * 0.22, r * 0.48, r * 0.36, -0.4, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(81,207,102,.55)'; ctx.beginPath(); ctx.arc(r * 0.32, r * 0.22, r * 0.22, 0, 7); ctx.fill();
    } else if (ki === 1) { // lush layered canopy tree with gentle wind sway
      const sw = Math.sin(now * 1.8 + id) * 2.5;
      ctx.fillStyle = 'rgba(0,0,0,.24)'; ctx.beginPath(); ctx.ellipse(10, 14, r * 1.35, r * 1.1, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#7a4b2a'; ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, 7); ctx.fill();
      ctx.translate(sw, -4);
      const drawLeaves = (rad, col, offX, offY) => {
        ctx.fillStyle = col;
        for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7 + id; ctx.beginPath(); ctx.arc(offX + Math.cos(a) * rad * 0.45, offY + Math.sin(a) * rad * 0.45, rad * 0.62, 0, 7); ctx.fill(); }
      };
      drawLeaves(r * 1.28, '#2b8a3e', 2, 3);
      drawLeaves(r * 1.15, '#37b24d', 0, 0);
      drawLeaves(r * 0.78, '#69db7c', -r * 0.22, -r * 0.22);
      if (id % 3 === 0) { // pink blossoms
        ctx.fillStyle = '#ffdeeb';
        for (let i = 0; i < 4; i++) { const a = i * 1.6 + id; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, 3.5, 0, 7); ctx.fill(); }
      }
    } else if (ki === 2) { // berry bush
      const inside = myPos && Math.hypot(myPos.x - x, myPos.y - y) < r + 14;
      ctx.globalAlpha = inside ? 0.32 : 0.94;
      ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.ellipse(2, 6, r * 0.95, r * 0.75, 0, 0, 7); ctx.fill();
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + id; ctx.fillStyle = i % 2 ? '#2f9e44' : '#40c057'; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.32, r * 0.56, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#8ce99a'; ctx.beginPath(); ctx.arc(-r * 0.18, -r * 0.2, r * 0.32, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff6b6b';
      for (const [bx, by, br] of [[-10, -4, 3.5], [11, 6, 3.5], [2, -12, 3]]) { ctx.beginPath(); ctx.arc(bx, by, br, 0, 7); ctx.fill(); }
    } else if (ki === 5) { // Explosive Red Barrel!
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(2, 6, r, r * 0.72, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#e03131'; ctx.strokeStyle = '#7a1212'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.68, 0, 7); ctx.stroke();
      ctx.fillStyle = '#ffe066'; ctx.font = '900 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('☢', 0, 5);
    } else if (ki === 6) { // Glowing Supply Air Drop!
      const s = r * 1.9;
      ctx.fillStyle = `rgba(0,245,212,${0.25 + Math.sin(now * 6) * 0.1})`;
      ctx.beginPath(); ctx.arc(0, 0, s * 0.9, 0, 7); ctx.fill();
      ctx.fillStyle = '#1864ab'; ctx.strokeStyle = '#00f5d4'; ctx.lineWidth = 3.5;
      ART.rr(ctx, -s / 2, -s / 2, s, s, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff4d6d'; ctx.fillRect(-s / 2 + 4, -5, s - 8, 10);
      ctx.fillStyle = '#fff'; ctx.font = '900 15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★', 0, 5);
    } else { // detailed supply crate (3) or golden airdrop chest (4)
      const s = r * 1.85, gold = ki === 4;
      if (gold) {
        const g2 = ctx.createRadialGradient(0, 0, 10, 0, 0, s * 0.95);
        g2.addColorStop(0, `rgba(255,224,102,${0.45 + Math.sin(now * 5) * 0.15})`); g2.addColorStop(1, 'rgba(255,212,59,0)');
        ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(0, 0, s * 0.95, 0, 7); ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ART.rr(ctx, -s / 2 + 4, -s / 2 + 6, s, s, 8); ctx.fill();
      const cg = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
      if (gold) { cg.addColorStop(0, '#ffd43b'); cg.addColorStop(1, '#e67700'); }
      else { cg.addColorStop(0, '#cc8443'); cg.addColorStop(1, '#8d4f1e'); }
      ctx.fillStyle = cg; ctx.strokeStyle = gold ? '#fff3bf' : '#5c3310'; ctx.lineWidth = 3;
      ART.rr(ctx, -s / 2, -s / 2, s, s, 7); ctx.fill(); ctx.stroke();
      // wood planks & diagonal brace
      ctx.strokeStyle = gold ? 'rgba(255,249,219,.6)' : 'rgba(92,51,16,.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-s / 2 + 5, -s / 6); ctx.lineTo(s / 2 - 5, -s / 6); ctx.moveTo(-s / 2 + 5, s / 6); ctx.lineTo(s / 2 - 5, s / 6); ctx.stroke();
      ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-s / 2 + 7, -s / 2 + 7); ctx.lineTo(s / 2 - 7, s / 2 - 7); ctx.stroke();
      // metal corners
      ctx.fillStyle = gold ? '#ff4f8b' : '#495057';
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) ctx.fillRect(sx * (s / 2 - 6) - 3, sy * (s / 2 - 6) - 3, 6, 6);
      if (gold) {
        ctx.fillStyle = '#fff9db'; ctx.font = '900 20px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★', 0, 7);
      }
    }
    if (hitAge < 0.09) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  // ---- animated floor loot icons (pop-in bounce, rotating starlight, sheen, sparkle)
  function drawLoot(l, myPos) {
    const [id, ki, x, y] = l;
    const k = LOOT_KEYS[ki], [lbl, col] = LOOT_LBL[k] || ['?', '#fff'];
    if (!lootBorn.has(id)) lootBorn.set(id, now);
    const age = now - lootBorn.get(id);
    const pop = age < 0.45 ? Math.abs(Math.sin(age / 0.45 * Math.PI)) * 22 * (1 - age / 0.45) : 0;
    const scIn = age < 0.2 ? 0.4 + 0.6 * (age / 0.2) : 1;
    const bob = Math.sin(now * 4.2 + id) * 3.2;
    const nearMe = myPos && Math.hypot(myPos.x - x, myPos.y - y) < 85;
    const pulse = (nearMe ? 1.12 : 1) + Math.sin(now * 6 + id) * 0.05;
    const rare = ki === 3 || ki === 4 || k === 'vest3' || k === 'medkit';

    ctx.save(); ctx.translate(x, y);
    // ground shadow shrinks as item bounces
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(0, 14, 13 - pop * 0.2, 5, 0, 0, 7); ctx.fill();
    ctx.translate(0, -pop + bob); ctx.scale(scIn * pulse, scIn * pulse);
    // rotating light rays behind high-tier gear
    if (rare || ki < 5) {
      ctx.save(); ctx.rotate(now * (rare ? 1.4 : 0.7) + id);
      ctx.fillStyle = col + (rare ? '44' : '22');
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-4, -26); ctx.lineTo(4, -26); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    const rg = ctx.createRadialGradient(0, 0, 4, 0, 0, rare ? 28 : 22);
    rg.addColorStop(0, col + '66'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, rare ? 28 : 22, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(20,16,38,.78)'; ctx.strokeStyle = col; ctx.lineWidth = nearMe ? 3 : 2.2;
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill(); ctx.stroke();
    if (ki < 5) {
      ctx.save(); ctx.translate(-9, 0); ctx.rotate(-0.35 + Math.sin(now * 3 + id) * 0.08); drawGun(k, 0.74); ctx.restore();
    } else if (k === 'medkit') {
      ctx.fillStyle = '#fff'; ART.rr(ctx, -8, -6, 16, 12, 3); ctx.fill();
      ctx.fillStyle = '#e03131'; ctx.fillRect(-2, -4, 4, 8); ctx.fillRect(-4, -2, 8, 4);
    } else if (k === 'bandage') {
      ctx.fillStyle = '#fff'; ART.rr(ctx, -8, -4, 16, 8, 4); ctx.fill();
      ctx.fillStyle = '#ff8787'; ctx.fillRect(-2, -4, 4, 8);
    } else if (k === 'soda') {
      ctx.fillStyle = '#3bc9db'; ART.rr(ctx, -5, -8, 10, 16, 3); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(-5, -2, 10, 4);
    } else if (k === 'ammo') {
      ctx.fillStyle = '#fab005'; ART.rr(ctx, -7, -6, 14, 12, 2); ctx.fill();
      ctx.fillStyle = '#2b2d42'; ctx.fillRect(-7, -2, 14, 3);
    } else if (k.startsWith('vest')) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-7, -7); ctx.lineTo(-3, -9); ctx.lineTo(0, -5); ctx.lineTo(3, -9); ctx.lineTo(7, -7); ctx.lineTo(6, 8); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
    }
    // twinkling star sparkle
    const sp = Math.max(0, Math.sin(now * 5 + id * 1.7));
    if (sp > 0.4) {
      const sx = 10, sy = -11, ss = sp * 4.5;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(sx, sy - ss); ctx.lineTo(sx + ss * 0.35, sy); ctx.lineTo(sx, sy + ss); ctx.lineTo(sx - ss * 0.35, sy); ctx.fill();
      ctx.beginPath(); ctx.moveTo(sx - ss, sy); ctx.lineTo(sx, sy + ss * 0.35); ctx.lineTo(sx + ss, sy); ctx.lineTo(sx, sy - ss * 0.35); ctx.fill();
    }
    ctx.font = '900 10px Nunito, sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(15,12,28,.9)'; ctx.fillStyle = '#fff';
    ctx.strokeText(lbl, 0, 26); ctx.fillText(lbl, 0, 26);
    ctx.restore();
  }

  // ---- frame
  let lastT = performance.now() / 1000;
  function frame() {
    requestAnimationFrame(frame);
    const t = performance.now() / 1000, dt = Math.min(0.05, t - lastT); lastT = t; now = t;
    if (st.screen !== 'br' || !S || !st.brcfg) return;
    const C = st.brcfg;
    if (!bg) bg = makeMap(C.w, C.h);
    const m = me();
    const md = m ? smooth(m.i, m.x, m.y, dt) : null;
    if (md) { cam.x += (md.x - cam.x) * (1 - Math.exp(-dt * 12)); cam.y += (md.y - 14 - cam.y) * (1 - Math.exp(-dt * 12)); }
    hurtFlash = Math.max(0, hurtFlash - dt);
    shakeT = Math.max(0, shakeT - dt);
    const sh = shakeT * 18;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#2d5a3c'; ctx.fillRect(0, 0, W, H);
    ctx.save();
    const scFactor = (m && C.scopes && C.scopes[m.sc || 1]) || 1.0;
    const targetZ = zoom * scFactor;
    curZoom += (targetZ - curZoom) * (1 - Math.exp(-dt * 6));
    ctx.translate(W / 2 + (Math.random() - 0.5) * sh, H / 2 + (Math.random() - 0.5) * sh);
    ctx.scale(curZoom, curZoom); ctx.translate(-cam.x, -cam.y);

    // pre-rendered lush map
    ctx.drawImage(bg, 0, 0);
    // floor loot
    for (const l of S.l) drawLoot(l, md);
    // spent brass shells
    for (let i = shells.length - 1; i >= 0; i--) {
      const sh2 = shells[i]; sh2.life -= dt; if (sh2.life <= 0) { shells.splice(i, 1); continue; }
      sh2.x += sh2.vx * dt; sh2.y += sh2.vy * dt; sh2.vx *= 0.9; sh2.vy = sh2.vy * 0.9 + 180 * dt;
      ctx.save(); ctx.translate(sh2.x, sh2.y); ctx.rotate(sh2.rot + sh2.life * 10);
      ctx.fillStyle = '#ffd43b'; ctx.fillRect(-3, -1.2, 6, 2.4); ctx.restore();
    }
    // y-sorted rocks, crates, barrels, airdrops, and survivors
    const ents = [];
    for (const o of S.o) if (o[1] === 0 || o[1] >= 3) ents.push([o[3], 0, o, null]);
    for (const p of S.p) {
      const d = p.i === st.id ? md : smooth(p.i, p.x, p.y, dt);
      if (p.i !== st.id && md && Math.hypot(d.x - md.x, d.y - md.y) > 160) {
        if (S.o.some(o => o[1] === 2 && Math.hypot(o[2] - d.x, o[3] - d.y) < o[4])) continue;
      }
      ents.push([d.y, 1, p, d]);
    }
    ents.sort((a, b) => a[0] - b[0]);
    for (const [, typ, e, d] of ents) {
      if (typ === 0) drawObstacle(e, md); else drawSurvivor(e, d);
    }
    // muzzle flash stars
    for (let i = flashes.length - 1; i >= 0; i--) {
      const fl = flashes[i]; fl.t += dt; if (fl.t > 0.08) { flashes.splice(i, 1); continue; }
      ctx.save(); ctx.translate(fl.x, fl.y); ctx.rotate(fl.a);
      const sc = fl.big ? 1.5 : 1;
      ctx.fillStyle = '#fff9db'; ctx.shadowColor = '#ffa94d'; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.moveTo(18 * sc, 0); ctx.lineTo(4, -7 * sc); ctx.lineTo(6, -2); ctx.lineTo(-2, 0); ctx.lineTo(6, 2); ctx.lineTo(4, 7 * sc); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // glowing bullet tracers
    for (const pr of S.pr) {
      const [, x, y, a, col, sn] = pr;
      ctx.save(); ctx.translate(x, y - 14); ctx.rotate(a);
      const len = sn ? 46 : 24;
      const tg = ctx.createLinearGradient(-len, 0, 4, 0);
      tg.addColorStop(0, 'rgba(255,255,255,0)'); tg.addColorStop(0.6, col); tg.addColorStop(1, '#fff');
      ctx.strokeStyle = tg; ctx.lineWidth = sn ? 5 : 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(4, 0); ctx.stroke();
      ctx.restore();
    }
    // bouncing Frag Grenades with danger fuse ring
    for (const nd of (S.nd || [])) {
      const [, nx2, ny2, nt] = nd;
      ctx.save(); ctx.translate(nx2, ny2);
      ctx.fillStyle = `rgba(255,45,85,${0.18 + Math.sin(now * 24) * 0.1})`;
      ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 26 + (1.65 - nt) * 18, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2b2d42'; ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -4, 8, 0, 7); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // trees & bushes OVER players
    for (const o of S.o) if (o[1] === 1 || o[1] === 2) drawObstacle(o, md);
    // level-up rings
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.t += dt; if (r.t > r.T) { rings.splice(i, 1); continue; }
      const f = r.t / r.T; ctx.save(); ctx.globalAlpha = 1 - f; ctx.strokeStyle = r.col; ctx.lineWidth = 5 * (1 - f) + 1;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r0 + (r.r1 - r.r0) * f, 0, 7); ctx.stroke(); ctx.restore();
    }
    // particles
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i]; q.life -= dt; if (q.life <= 0) { parts.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.94; q.vy *= 0.94;
      ctx.save(); ctx.globalAlpha = Math.min(1, q.life / q.max * 1.4); ctx.fillStyle = q.col;
      if (q.rect) { ctx.translate(q.x, q.y); ctx.rotate(q.rot + q.life * 8); ctx.fillRect(-q.sz, -q.sz * 0.5, q.sz * 2, q.sz); }
      else { ctx.beginPath(); ctx.arc(q.x, q.y, q.sz, 0, 7); ctx.fill(); }
      ctx.restore();
    }
    // damage / heal numbers
    ctx.textAlign = 'center';
    for (let i = nums.length - 1; i >= 0; i--) {
      const n = nums[i]; n.t += dt; if (n.t > 0.75) { nums.splice(i, 1); continue; }
      ctx.globalAlpha = 1 - n.t / 0.75; ctx.font = '900 16px Nunito, sans-serif';
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(20,15,35,.85)'; ctx.fillStyle = n.col;
      ctx.strokeText(n.v, n.x, n.y - n.t * 44); ctx.fillText(n.v, n.x, n.y - n.t * 44);
    }
    ctx.globalAlpha = 1;
    // Red Storm Zone with glowing rim
    const [zx, zy, zr, nx, ny, nr] = S.z;
    ctx.save();
    ctx.beginPath(); ctx.rect(-2000, -2000, C.w + 4000, C.h + 4000);
    ctx.arc(zx, zy, Math.max(1, zr), 0, Math.PI * 2, true);
    ctx.fillStyle = `rgba(195,25,65,${0.34 + Math.sin(now * 3) * 0.04})`; ctx.fill();
    ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 8; ctx.shadowColor = '#ff2d55'; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.arc(zx, zy, Math.max(1, zr), 0, 7); ctx.stroke(); ctx.shadowBlur = 0;
    if (nr > 0) {
      ctx.setLineDash([14, 10]); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(nx, ny, nr, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    ctx.restore();
    drawHUD(m, dt);
  }

  function panel(x, y, w, h, a = 0.62) { ctx.fillStyle = `rgba(22,18,40,${a})`; ART.rr(ctx, x, y, w, h, 14); ctx.fill(); }
  function txt(s, x, y, sz, col = '#fff', align = 'left') {
    ctx.font = `900 ${sz}px Nunito, sans-serif`; ctx.textAlign = align;
    ctx.lineWidth = Math.max(2, sz / 6); ctx.strokeStyle = 'rgba(15,12,28,.85)'; ctx.strokeText(s, x, y);
    ctx.fillStyle = col; ctx.fillText(s, x, y);
  }

  function drawHUD(m, dt) {
    const C = st.brcfg, hs = Math.max(0.55, Math.min(1, Math.min(W / 1100, H / 640)));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // subtle atmospheric vignette + damage flash
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.hypot(W, H) * 0.62);
    vg.addColorStop(0, 'rgba(10,8,24,0)'); vg.addColorStop(1, 'rgba(10,8,24,.3)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (hurtFlash > 0) { ctx.fillStyle = `rgba(255,30,60,${hurtFlash * 0.7})`; ctx.fillRect(0, 0, W, H); }
    ctx.setTransform(dpr * hs, 0, 0, dpr * hs, 0, 0);
    const VW = W / hs, VH = H / hs;
    // minimap
    const ms = 148, mx = 14, my = 14;
    // draw Scope / Helmet / Grenade quick pill next to minimap
    if (m) {
      panel(mx + ms + 10, my, 240, 34, 0.72);
      txt(`🔭 ${m.sc || 1}x · 🛡G${m.v} · 🪖M${m.hl || 0} · 💣${m.fg || 0} (G)`, mx + ms + 20, my + 22, 13, '#ffe066');
    }
    panel(mx - 4, my - 4, ms + 8, ms + 28);
    ctx.fillStyle = 'rgba(118,199,121,.45)'; ctx.fillRect(mx, my, ms, ms);
    const sc = ms / C.w, [zx, zy, zr, nx, ny, nr, shrinking, zt] = S.z;
    ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mx + zx * sc, my + zy * sc, Math.max(1, zr * sc), 0, 7); ctx.stroke();
    if (nr > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(mx + nx * sc, my + ny * sc, nr * sc, 0, 7); ctx.stroke(); }
    if (m) { ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(mx + m.x * sc, my + m.y * sc, 4, 0, 7); ctx.fill(); }
    txt(shrinking ? `⚠ Vòng bo thu hẹp (${zt}s)` : `Vòng bo sau ${zt}s`, mx + ms / 2, my + ms + 18, 12, shrinking ? '#ff8787' : '#fff', 'center');
    // alive + kills + kill feed
    panel(VW - 200, 14, 186, 46);
    txt(`Còn sống: ${S.al}`, VW - 186, 44, 18, '#ffe066');
    if (m) txt(`☠ ${m.k}`, VW - 26, 44, 18, '#ff8787', 'right');
    (S.kf || []).forEach((k, i) => txt(k, VW - 18, 82 + i * 20, 12, '#fff', 'right'));
    // countdown
    if (S.ph === 'countdown') {
      txt('🔫 ĐẤU TRƯỜNG SINH TỒN', VW / 2, VH / 2 - 70, 34, '#ffe066', 'center');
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
    if (m.rl > 0 || m.uk) {
      const lbl = m.rl > 0 ? 'Đang nạp đạn…' : (m.uk === 'soda' ? 'Đang uống tăng lực…' : 'Đang hồi máu…');
      const frac = m.rl > 0 ? 1 - m.rl : m.uf;
      panel(VW / 2 - 90, VH / 2 + 54, 180, 34);
      ctx.fillStyle = m.rl > 0 ? '#ffd43b' : '#51cf66'; ART.rr(ctx, VW / 2 - 82, VH / 2 + 76, 164 * frac, 6, 3); ctx.fill();
      txt(lbl, VW / 2, VH / 2 + 71, 13, '#fff', 'center');
    }
    const nearGun = S.l.find(l => l[1] < 5 && Math.hypot(l[2] - m.x, l[3] - m.y) < 54);
    if (nearGun) txt(`[F] Đổi lấy ${C.weapons[LOOT_KEYS[nearGun[1]]].name}`, VW / 2, VH - (TOUCH ? 120 : 122), 16, '#ffe066', 'center');
    // bottom HUD
    const bw = 320, bx = VW / 2 - bw / 2, by = TOUCH ? 14 : VH - 94;
    panel(bx - 10, by - 8, bw + 20, TOUCH ? 44 : 88);
    ctx.fillStyle = '#252136'; ART.rr(ctx, bx, by, bw, 7, 4); ctx.fill();
    ctx.fillStyle = '#3bc9db'; ART.rr(ctx, bx, by, bw * m.bo / 100, 7, 4); ctx.fill();
    const mhp = m.mhp || 100;
    ctx.fillStyle = '#3b1f2b'; ART.rr(ctx, bx, by + 11, bw, 20, 8); ctx.fill();
    ctx.fillStyle = m.hp / mhp > 0.35 ? '#51cf66' : '#ff6b6b'; ART.rr(ctx, bx, by + 11, Math.max(18, bw * m.hp / mhp), 20, 8); ctx.fill();
    txt(`Cấp ${m.lv || 1} · ${m.hp}/${mhp}` + (m.v ? ` · 🛡${m.v}` : ''), VW / 2, by + 26, 13, '#fff', 'center');
    if (!TOUCH) {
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
      ctx.globalAlpha = 0.82; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 7); ctx.fill();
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
