// Chibi Raid — Slotbound Mode (3x3 Slot-Machine Roguelike Defense & Autobattler)
'use strict';

window.SLOT = (() => {
  const $ = id => document.getElementById(id);

  // 6 Slot Symbols (5 summonable Chibi classes + Gold Chest)
  const SYMS = [
    { id: 'sword',    icon: '⚔️', name: 'Kiếm Sĩ',  col: '#4fa8ff', char: 'sword',    hair: '#ff7a59', hp: 280, atk: 30, aspd: 1.15, range: 155, aoe: 62,  crit: 0.15,
      promos: [
        { id: 'blade_saint', name: '🌟 Kiếm Thánh', desc: 'Chém phóng 3 luồng kiếm khí tầm xa +40% ATK' },
        { id: 'iron_guard',  name: '🛡️ Thiết Vệ',   desc: '+80% Máu, phản choáng & sóng xung kích diện rộng' },
      ] },
    { id: 'archer',   icon: '🏹', name: 'Cung Thủ', col: '#51cf66', char: 'archer',   hair: '#8ce99a', hp: 165, atk: 24, aspd: 1.55, range: 295, aoe: 0,   crit: 0.22,
      promos: [
        { id: 'crossbow',  name: '🎯 Nỏ Thần',   desc: 'Tên xuyên thủng toàn bộ hàng quái +45% ATK' },
        { id: 'patroller', name: '🌪️ Thợ Săn',   desc: 'Bắn cùng lúc 3 mũi tên +35% Tốc Đánh' },
      ] },
    { id: 'mage',     icon: '🔮', name: 'Pháp Sư',  col: '#b46bff', char: 'mage',     hair: '#b388ff', hp: 160, atk: 38, aspd: 0.85, range: 255, aoe: 88,  crit: 0.12,
      promos: [
        { id: 'pyrolord', name: '☄️ Hỏa Hoàng', desc: 'Gọi thiên thạch nổ siêu rộng +55% ATK' },
        { id: 'healer',   name: '✨ Tư Tế',     desc: 'Hồi máu liên tục cho tướng đồng minh, buff +30% ATK & hồi +1 ♥/đợt' },
      ] },
    { id: 'assassin', icon: '🗡️', name: 'Sát Thủ',  col: '#ff4f8b', char: 'assassin', hair: '#495057', hp: 205, atk: 28, aspd: 1.85, range: 145, aoe: 0,   crit: 0.42,
      promos: [
        { id: 'phantom', name: '⚡ Bóng Ma',  desc: 'Liên trảm chớp giật 3 mục tiêu +50% Chí Mạng' },
        { id: 'venom',   name: '☠️ Độc Sát',  desc: 'Đòn đánh nổ mây độc gây sát thương theo giây' },
      ] },
    { id: 'cryo',     icon: '❄️', name: 'Băng Sư',  col: '#3bc9db', char: 'cryo',     hair: '#a5d8ff', hp: 175, atk: 22, aspd: 1.05, range: 240, aoe: 74,  crit: 0.14,
      promos: [
        { id: 'blizzard',  name: '🌨️ Bão Tuyết',  desc: 'Đóng băng làm chậm 65% trên vùng cực rộng' },
        { id: 'icelance',  name: '💎 Thương Băng', desc: 'Bắn thương băng vỡ giáp (+35% sát thương nhận vào)' },
      ] },
    { id: 'gold',     icon: '💰', name: 'Kho Báu',  col: '#ffd43b', isGold: true },
  ];
  const SYM_MAP = Object.fromEntries(SYMS.map(s => [s.id, s]));

  // 8 Paylines on 3x3 grid (indices 0..8)
  const PAYLINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // 3 rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // 3 cols
    [0, 4, 8], [2, 4, 6],            // 2 diagonals
  ];

  // Wide 2-side battlefield inside logical 1280x560 arena canvas (Left: Hero Grid | Center: Clash Zone | Right: Monster Territory!)
  const AW = 1280, AH = 560;
  const COLS = 4, ROWS = 4;
  const GRID_X = 96, GRID_Y = 78, CELL_W = 104, CELL_H = 104;
  const UNIT_CAP = 6;
  const MAX_WAVES = 20;
  const BOSS_KEYS = ['pumpkin', 'slime', 'lava', 'demon', 'dragon', 'thunder', 'void', 'seraph', 'cosmos'];
  // Absorbing different hero classes grants distinct permanent stat bonuses to the Carry!
  const ABSORB_BONUS = {
    sword:    { hpPct: 0.22, atkPct: 0.12, aspdPct: 0,    crit: 0,    range: 0,  aoe: 0,  txt: '+22% Máu, +12% Công' },
    archer:   { hpPct: 0,    atkPct: 0,    aspdPct: 0.20, crit: 0,    range: 28, aoe: 0,  txt: '+20% Tốc Đánh, +28 Tầm' },
    mage:     { hpPct: 0,    atkPct: 0.25, aspdPct: 0,    crit: 0,    range: 0,  aoe: 18, txt: '+25% Công, +18 AoE' },
    assassin: { hpPct: 0,    atkPct: 0,    aspdPct: 0.15, crit: 0.14, range: 0,  aoe: 0,  txt: '+14% Chí Mạng, +15% Tốc Đánh' },
    cryo:     { hpPct: 0.16, atkPct: 0.12, aspdPct: 0,    crit: 0,    range: 18, aoe: 0,  txt: '+16% Máu, +12% Công, +18 Tầm' },
  };
  const DIFFS = {
    normal: {
      id: 'normal', name: '🟢 Ải Thường', short: 'Thường',
      hpMul: 1.0, dmgMul: 1.0, spdMul: 1.0, goldMul: 1.0, rewardMul: 1.0, tkMul: 1,
      startGold: 45, startHearts: 10, bg: ['#182436', '#1f3640', '#1a2a2e'],
      wall: '#2d3748', portal: 'rgba(138,77,255,.18)', next: 'hard', nextLabel: '🔥 Chinh Phục Ải Khó (20 Màn)!',
    },
    hard: {
      id: 'hard', name: '🔥 Ải Khó', short: 'Khó',
      hpMul: 2.25, dmgMul: 1.7, spdMul: 1.15, goldMul: 1.1, rewardMul: 1.25, tkMul: 1,
      startGold: 55, startHearts: 10, bg: ['#2b1414', '#3d1c16', '#241218'],
      wall: '#4a2525', portal: 'rgba(255,107,0,.26)', next: 'hell', nextLabel: '💀 Thử Thách Ải Địa Ngục (20 Màn)!',
    },
    hell: {
      id: 'hell', name: '💀 Ải Địa Ngục', short: 'Địa Ngục',
      hpMul: 4.8, dmgMul: 2.8, spdMul: 1.28, goldMul: 1.2, rewardMul: 1.5, tkMul: 2,
      startGold: 70, startHearts: 8, bg: ['#1c0924', '#380920', '#14051a'],
      wall: '#3b1026', portal: 'rgba(255,30,80,.36)', next: null, nextLabel: '',
    },
  };
  let curDiff = 'normal';
  let drag = null; // { uid, x, y, startX, startY, moved, hoverCol, hoverRow }

  let active = false, raf = 0, lastT = 0, now = 0;
  let sendFn = null, onExitFn = null, toastFn = null;
  let cv = null, ctx = null, dpr = 1;

  // Game State
  let st = null;

  function makeState(diffId = curDiff) {
    curDiff = DIFFS[diffId] ? diffId : 'normal';
    const D = DIFFS[curDiff];
    return {
      diff: curDiff,
      wave: 1,
      inWave: false,
      gold: D.startGold,
      freeSpins: 1,
      spinCountWave: 0,
      hearts: D.startHearts,
      maxHearts: D.startHearts,
      speed: 1,
      autoWave: false,
      autoWaveTimer: 0,
      grid: Array.from({ length: 9 }, () => SYMS[Math.floor(Math.random() * SYMS.length)].id),
      spinning: false,
      spinTimer: 0,
      winLines: [],
      breaksLeft: 1,
      breakMode: false,
      dropCells: new Set(),
      units: [],        // { id, cls, col, row, lv, xp, locked, promo, cd, atkAnim, a }
      nextUid: 1,
      selId: null,
      mobs: [],         // { id, kind, x, y, hp, mhp, spd, dmg, r, isBoss, bossKey, slowT, vulnT, poisonT, poisonDps, stunT, hitT, gold }
      nextMid: 1,
      spawnQ: [],       // { delay, kind, isBoss, bossKey, elite }
      spawnT: 0,
      projs: [],        // { x, y, vx, vy, tx, ty, col, r, dmg, aoe, crit, pierce, slow, vuln, poison, hitSet, kind }
      vfx: [],          // { kind, x, y, x2, y2, r, col, t, T, txt }
      promoQueue: [],   // unit ids awaiting Lv 5 promotion
      ended: false,
      won: false,
      rewarded: false,
      judgmentFlash: 0,
    };
  }

  function spinCost() {
    if (st.freeSpins > 0) return 0;
    return 10 + st.spinCountWave * 5;
  }

  function cellCenter(col, row) {
    return { x: GRID_X + col * CELL_W + CELL_W / 2, y: GRID_Y + row * CELL_H + CELL_H / 2 + 12 };
  }
  function unitPos(u) {
    if (st && st.inWave && typeof u.cx === 'number' && typeof u.cy === 'number') return { x: u.cx, y: u.cy };
    return cellCenter(u.col, u.row);
  }
  // Unit rarity on summon: Common (98.9% -> 1 stat slot), Rare (1% -> 2 stat slots), Mythic (0.1% -> 3 stat slots)
  const RARITY_CFG = {
    common: { name: 'Thường',    maxSlots: 1, col: '#ced4da', tag: '⚪ Thường' },
    rare:   { name: 'Hiếm',      maxSlots: 2, col: '#cc5de8', tag: '★ HIẾM' },
    mythic: { name: 'Siêu Hiếm', maxSlots: 3, col: '#00f5d4', tag: '👑 SIÊU HIẾM' },
  };
  function rollUnitRarity() {
    const r = Math.random();
    if (r < 0.001) return 'mythic'; // 0.1%
    if (r < 0.011) return 'rare';   // 1.0%
    return 'common';                // 98.9%
  }
  function grantAbsorbBonus(target, food) {
    const ab = ABSORB_BONUS[food.cls];
    if (!ab) return { opened: false, txt: '' };
    if (!target.absSlots) target.absSlots = [];
    const maxS = target.maxSlots || 1;
    // If all absorb stat slots are already filled -> only XP/Level increases, no new stat slot!
    if (target.absSlots.length >= maxS) {
      return { opened: false, txt: 'Đã đầy ô chỉ số — chỉ tăng XP/Cấp' };
    }
    if (!target.abs) target.abs = { hpPct: 0, atkPct: 0, aspdPct: 0, crit: 0, range: 0, aoe: 0 };
    const mul = 1 + (food.lv - 1) * 0.45;
    target.abs.hpPct += ab.hpPct * mul;
    target.abs.atkPct += ab.atkPct * mul;
    target.abs.aspdPct += ab.aspdPct * mul;
    target.abs.crit += ab.crit * mul;
    target.abs.range += Math.round(ab.range * mul);
    target.abs.aoe += Math.round(ab.aoe * mul);
    target.absSlots.push({ cls: food.cls, icon: SYM_MAP[food.cls].icon, name: SYM_MAP[food.cls].name, txt: ab.txt });
    return { opened: true, txt: `${SYM_MAP[food.cls].icon} ${ab.txt}` };
  }

  function getSynergies() {
    const counts = { sword: 0, archer: 0, mage: 0, assassin: 0, cryo: 0 };
    for (const u of st.units) counts[u.cls] = (counts[u.cls] || 0) + 1;
    const unique = Object.values(counts).filter(v => v > 0).length;
    return {
      critBonus: (counts.sword + counts.assassin >= 2) ? 0.25 : 0,
      aspdBonus: (counts.archer + counts.cryo >= 2) ? 0.25 : 0,
      aoeBonus:  (counts.mage >= 2) ? 0.30 : 0,
      allBonus:  (unique >= 4) ? 0.20 : 0,
      counts, unique,
    };
  }

  function unitStats(u, syn) {
    const base = SYM_MAP[u.cls];
    const lvMul = 1 + (u.lv - 1) * 0.36;
    const promoAtk = u.promo === 'blade_saint' ? 1.4 : u.promo === 'crossbow' ? 1.45 : u.promo === 'pyrolord' ? 1.55 : 1;
    const promoAspd = u.promo === 'patroller' ? 1.35 : 1;
    const promoHp = u.promo === 'iron_guard' ? 1.8 : 1;
    // Check nearby Healer/Tư Tế buff
    let healerBuff = 0;
    for (const other of st.units) {
      if (other.id !== u.id && other.hp > 0 && other.promo === 'healer' && Math.abs(other.col - u.col) <= 1 && Math.abs(other.row - u.row) <= 1) {
        healerBuff = 0.30; break;
      }
    }
    const abs = u.abs || { hpPct: 0, atkPct: 0, aspdPct: 0, crit: 0, range: 0, aoe: 0 };
    const mhp = Math.round((base.hp || 180) * (1 + (u.lv - 1) * 0.32) * promoHp * (1 + syn.allBonus * 0.5 + abs.hpPct));
    const atk = Math.round(base.atk * lvMul * promoAtk * (1 + syn.allBonus + healerBuff + abs.atkPct) * (base.aoe > 0 ? (1 + syn.aoeBonus) : 1));
    const aspd = base.aspd * (1 + (u.lv - 1) * 0.10) * promoAspd * (1 + syn.aspdBonus + syn.allBonus * 0.5 + healerBuff + abs.aspdPct);
    const crit = Math.min(0.95, base.crit + syn.critBonus + (u.promo === 'phantom' ? 0.35 : 0) + abs.crit);
    const range = base.range + (u.promo === 'blade_saint' ? 110 : 0) + abs.range;
    const aoe = (base.aoe + abs.aoe) * (u.promo === 'iron_guard' ? 1.6 : u.promo === 'blizzard' ? 1.5 : u.promo === 'pyrolord' ? 1.45 : 1);
    return { mhp, atk, aspd, crit, range, aoe };
  }

  function findFreeTile() {
    // Prefer front columns (cols 3, 2, 1, 0) closest to the center clash zone
    const colOrder = [3, 2, 1, 0];
    for (const c of colOrder) {
      for (let r = 0; r < ROWS; r++) {
        if (!st.units.some(u => u.col === c && u.row === r)) return { col: c, row: r };
      }
    }
    return null;
  }

  function spawnUnit(clsId) {
    if (st.units.length >= UNIT_CAP) {
      toastFn && toastFn(`⚠️ Đã đầy ${UNIT_CAP}/${UNIT_CAP} tướng! Hãy Hấp Thụ hoặc Bán bớt để quay tiếp.`);
      return null;
    }
    const tile = findFreeTile();
    if (!tile) return null;
    const baseHp = SYM_MAP[clsId].hp || 180;
    const rarity = rollUnitRarity();
    const rcfg = RARITY_CFG[rarity];
    const homePt = cellCenter(tile.col, tile.row);
    const u = {
      id: st.nextUid++, cls: clsId, col: tile.col, row: tile.row, cx: homePt.x, cy: homePt.y, moving: false,
      lv: 1, xp: 0, hp: baseHp, mhp: baseHp,
      hitT: 0, healCd: 0, locked: false, promo: null, cd: 0, atkAnim: 0, a: 0,
      rarity, maxSlots: rcfg.maxSlots, absSlots: [],
    };
    st.units.push(u);
    const pt = cellCenter(u.col, u.row);
    st.vfx.push({ kind: 'ring', x: pt.x, y: pt.y - 12, r: rarity === 'mythic' ? 88 : (rarity === 'rare' ? 68 : 52), col: rarity === 'common' ? SYM_MAP[clsId].col : rcfg.col, t: 0, T: 0.5 });
    const spawnTxt = rarity === 'mythic' ? `👑 SIÊU HIẾM ${SYM_MAP[clsId].name}!` : (rarity === 'rare' ? `★ HIẾM ${SYM_MAP[clsId].name}!` : `+ ${SYM_MAP[clsId].name}!`);
    st.vfx.push({ kind: 'txt', x: pt.x, y: pt.y - 44, txt: spawnTxt, col: rarity === 'common' ? '#ffe066' : rcfg.col, t: 0, T: 1.1 });
    if (rarity !== 'common') {
      toastFn && toastFn(`🎉 TRIỆU HỒI TƯỚNG ${rcfg.name.toUpperCase()} (${rcfg.maxSlots} ô chỉ số): ${SYM_MAP[clsId].icon} ${SYM_MAP[clsId].name}!`);
    }
    if (!st.selId) st.selId = u.id;
    return u;
  }

  function levelUpUnit(u, gainLv = 1) {
    const oldLv = u.lv;
    u.lv += gainLv;
    const us = unitStats(u, getSynergies());
    u.mhp = us.mhp;
    u.hp = u.mhp; // full heal on level up!
    const pt = cellCenter(u.col, u.row);
    st.vfx.push({ kind: 'ring', x: pt.x, y: pt.y - 14, r: 64, col: '#ffd43b', t: 0, T: 0.5 });
    st.vfx.push({ kind: 'txt', x: pt.x, y: pt.y - 52, txt: `⬆ LV.${u.lv}!`, col: '#ffd43b', t: 0, T: 1.1 });
    if (oldLv < 5 && u.lv >= 5 && !u.promo && !st.promoQueue.includes(u.id)) {
      st.promoQueue.push(u.id);
      checkPromoModal();
    }
  }

  // ---------------- 3x3 Slot Machine Spin ----------------
  function doSpin() {
    if (!active || st.ended || st.spinning) return;
    if (st.units.length >= UNIT_CAP) {
      toastFn && toastFn(`🔒 Đội hình đầy (${UNIT_CAP}/${UNIT_CAP})! Hấp Thụ hoặc Bán tướng trước khi quay!`);
      return;
    }
    const cost = spinCost();
    if (st.gold < cost) {
      toastFn && toastFn(`Không đủ vàng (cần ${cost} vàng)! Hãy bắt đầu đợt quái để kiếm vàng.`);
      return;
    }
    if (st.freeSpins > 0) st.freeSpins--;
    else { st.gold -= cost; st.spinCountWave++; }

    st.spinning = true;
    st.spinTimer = 0.52;
    st.winLines = [];
    st.breakMode = false;
    st.dropCells = new Set();
    renderUI();
  }

  function toggleBreakMode() {
    if (!active || st.ended || st.spinning) return;
    if (st.breaksLeft <= 0) {
      toastFn && toastFn('Bạn đã dùng lượt 🔨 Phá Ô ở đợt này rồi! Qua đợt mới sẽ hồi lại 1 lượt.');
      return;
    }
    if (st.units.length >= UNIT_CAP) {
      toastFn && toastFn(`🔒 Đội hình đầy (${UNIT_CAP}/${UNIT_CAP})! Hấp Thụ hoặc Bán tướng trước.`);
      return;
    }
    st.breakMode = !st.breakMode;
    if (st.breakMode) toastFn && toastFn('🔨 Chọn 1 ô trên máy 3×3 để phá — các biểu tượng phía trên sẽ tụt xuống!');
    renderUI();
  }

  function breakCell(idx) {
    if (!active || st.ended || st.spinning || !st.breakMode || st.breaksLeft <= 0) return;
    const pool = ['sword', 'archer', 'mage', 'assassin', 'cryo', 'gold'];
    const col = idx % 3, row = Math.floor(idx / 3);
    const affected = new Set();
    // Shift icons above (col, row) downward by 1, and drop a new random icon at the top!
    for (let r = row; r > 0; r--) {
      st.grid[r * 3 + col] = st.grid[(r - 1) * 3 + col];
      affected.add(r * 3 + col);
    }
    st.grid[col] = pool[Math.floor(Math.random() * pool.length)];
    affected.add(col);
    st.breaksLeft = 0;
    st.breakMode = false;
    st.dropCells = affected;

    // Check 8 paylines after gravity drop!
    const wins = [];
    for (let i = 0; i < PAYLINES.length; i++) {
      const [a, b, c] = PAYLINES[i];
      if (st.grid[a] === st.grid[b] && st.grid[b] === st.grid[c]) wins.push({ idx: i, cells: [a, b, c], sym: st.grid[a] });
    }
    st.winLines = wins;
    if (wins.length === 0) {
      toastFn && toastFn('🔨 Đã phá ô & tụt biểu tượng xuống (chưa thẳng hàng 3).');
    } else {
      for (const w of wins) {
        if (w.sym === 'gold') {
          st.gold += 35; st.freeSpins += 1;
          toastFn && toastFn('🔨💰 PHÁ Ô TRÚNG KHO BÁU: +35 vàng & +1 quay miễn phí!');
        } else {
          const u = spawnUnit(w.sym);
          if (u) toastFn && toastFn(`🔨✨ PHÁ Ô TẠO HÀNG 3 — Triệu hồi thêm ${SYM_MAP[w.sym].name}!`);
          else st.gold += 15;
        }
      }
    }
    renderUI();
    setTimeout(() => { if (st) { st.dropCells = new Set(); } }, 320);
  }

  function finishSpin() {
    st.spinning = false;
    // Slightly favorable RNG (Slotbound-style fun odds!)
    const pool = ['sword', 'archer', 'mage', 'assassin', 'cryo', 'gold'];
    const g = Array.from({ length: 9 }, () => pool[Math.floor(Math.random() * pool.length)]);
    // ~60% miss rate ("không thẳng hàng") so spin economy & inflation matter!
    const hasHit = () => PAYLINES.some(([a, b, c]) => g[a] === g[b] && g[b] === g[c]);
    if (!hasHit() && Math.random() < 0.22) {
      const line = PAYLINES[Math.floor(Math.random() * PAYLINES.length)];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      g[line[0]] = g[line[1]] = g[line[2]] = pick;
    }
    st.grid = g;

    const wins = [];
    for (let i = 0; i < PAYLINES.length; i++) {
      const [a, b, c] = PAYLINES[i];
      if (g[a] === g[b] && g[b] === g[c]) wins.push({ idx: i, cells: [a, b, c], sym: g[a] });
    }
    st.winLines = wins;

    if (wins.length === 0) {
      // Consolation +5 gold so bad spins don't softlock
      st.gold += 5;
      toastFn && toastFn('Trượt hàng! Hoàn lại +5 vàng');
    } else {
      if (wins.length >= 2) toastFn && toastFn(`🎰 JACKPOT x${wins.length} HÀNG! Thưởng thêm +${wins.length * 15} vàng!`);
      if (wins.length >= 2) st.gold += wins.length * 15;
      for (const w of wins) {
        if (w.sym === 'gold') {
          st.gold += 35;
          st.freeSpins += 1;
          toastFn && toastFn('💰 TRÚNG KHO BÁU: +35 vàng & +1 lượt quay miễn phí!');
        } else {
          const spawned = spawnUnit(w.sym);
          if (!spawned) st.gold += 15; // refund if full mid-jackpot
        }
      }
    }
    renderUI();
  }

  // ---------------- Absorb / Lock / Sell ----------------
  function toggleLock() {
    const u = st.units.find(x => x.id === st.selId);
    if (!u) return;
    u.locked = !u.locked;
    renderUI();
  }

  function absorbSpecific(carry, food) {
    if (!carry || !food || carry.id === food.id || food.locked) return;
    const p1 = unitPos(food), p2 = unitPos(carry);
    st.vfx.push({ kind: 'beam', x: p1.x, y: p1.y - 16, x2: p2.x, y2: p2.y - 16, col: SYM_MAP[food.cls].col, t: 0, T: 0.38 });
    const res = grantAbsorbBonus(carry, food);
    const gain = food.cls === carry.cls ? food.lv : Math.max(1, Math.ceil(food.lv * 0.7));
    st.units = st.units.filter(x => x.id !== food.id);
    st.pickAbsorbFor = null;
    levelUpUnit(carry, gain);
    if (res.opened) {
      toastFn && toastFn(`✨ Mở khóa ô chỉ số [${res.txt}] & +${gain} Cấp cho ${SYM_MAP[carry.cls].name}!`);
    } else {
      toastFn && toastFn(`⚡ Hấp thụ ${SYM_MAP[food.cls].name}: +${gain} Cấp (${res.txt})!`);
    }
    renderUI();
  }

  function togglePickAbsorb() {
    const u = st.units.find(x => x.id === st.selId);
    if (!u) return;
    if (st.pickAbsorbFor === u.id) {
      st.pickAbsorbFor = null;
      renderUI();
      return;
    }
    const hasFood = st.units.some(x => x.id !== u.id && !x.locked);
    if (!hasFood) {
      toastFn && toastFn('Không có tướng phụ nào chưa 🔒 khóa trên sân để chọn hấp thụ!');
      return;
    }
    st.pickAbsorbFor = u.id;
    toastFn && toastFn(`🎯 Bấm vào 1 tướng phụ trên sân để ${SYM_MAP[u.cls].name} hấp thụ!`);
    renderUI();
  }

  function absorbAllUnlocked() {
    const u = st.units.find(x => x.id === st.selId);
    if (!u) return;
    const foods = st.units.filter(x => x.id !== u.id && !x.locked);
    if (!foods.length) {
      toastFn && toastFn('Không có tướng phụ nào chưa khóa để hấp thụ! (Bấm 🔒 để khóa tướng Chủ Lực trước)');
      return;
    }
    const p2 = unitPos(u);
    let totalGain = 0, openedCnt = 0;
    const gotTags = [];
    for (const f of foods) {
      const p1 = unitPos(f);
      st.vfx.push({ kind: 'beam', x: p1.x, y: p1.y - 16, x2: p2.x, y2: p2.y - 16, col: SYM_MAP[f.cls].col, t: 0, T: 0.4 });
      totalGain += (f.cls === u.cls ? f.lv : Math.max(1, Math.ceil(f.lv * 0.7)));
      gotTags.push(SYM_MAP[f.cls].icon);
      if (grantAbsorbBonus(u, f).opened) openedCnt++;
    }
    st.units = st.units.filter(x => x.id === u.id || x.locked);
    st.pickAbsorbFor = null;
    levelUpUnit(u, totalGain);
    toastFn && toastFn(`🔥 ${SYM_MAP[u.cls].name} hấp thụ ${gotTags.join('')} (+${totalGain} Cấp${openedCnt ? `, mở +${openedCnt} ô chỉ số` : ', chỉ tăng XP/Cấp'})!`);
    renderUI();
  }

  function sellSelected() {
    const u = st.units.find(x => x.id === st.selId);
    if (!u) return;
    if (u.locked) { toastFn && toastFn('Tướng đang 🔒 Khóa — mở khóa trước khi bán!'); return; }
    const val = 8 + u.lv * 6;
    st.gold += val;
    st.units = st.units.filter(x => x.id !== u.id);
    st.selId = st.units[0] ? st.units[0].id : null;
    toastFn && toastFn(`💰 Đã bán tướng nhận +${val} vàng`);
    renderUI();
  }

  // ---------------- Wave Spawner & Judgment Bosses ----------------
  function isJudgmentWave(w) { return w % 5 === 0; }

  function startWave() {
    if (!active || st.ended || st.inWave) return;
    if (st.units.length === 0) {
      toastFn && toastFn('Hãy quay máy 3×3 để triệu hồi ít nhất 1 tướng trước khi chiến đấu!');
      return;
    }
    st.inWave = true;
    st.spinCountWave = 0; // Reset spin inflation each wave!
    st.spawnQ = [];
    st.spawnT = 0;
    for (const u of st.units) {
      const home = cellCenter(u.col, u.row);
      u.cx = home.x; u.cy = home.y; u.moving = false;
    }

    // Healer promotion passive: +1 heart on wave start
    if (st.units.some(u => u.promo === 'healer') && st.hearts < st.maxHearts) {
      st.hearts = Math.min(st.maxHearts, st.hearts + 1);
    }

    const w = st.wave, D = DIFFS[st.diff];
    const judge = isJudgmentWave(w);
    if (judge) {
      st.judgmentFlash = 2.6;
      const bossCount = st.diff === 'hell' ? (w === 20 ? 3 : 2) : (st.diff === 'hard' && (w === 10 || w === 20) ? 2 : 1);
      for (let b = 0; b < bossCount; b++) {
        const bKey = BOSS_KEYS[(Math.floor(w / 5) - 1 + b) % BOSS_KEYS.length];
        st.spawnQ.push({ delay: b === 0 ? 1.2 : 1.5, kind: 9, isBoss: true, bossKey: bKey });
      }
      // Add escort minions (more elites on Hard & Hell!)
      const escort = 6 + w + (st.diff === 'hell' ? 8 : st.diff === 'hard' ? 4 : 0);
      for (let i = 0; i < escort; i++) {
        st.spawnQ.push({ delay: 0.52, kind: i % 4, isBoss: false, elite: st.diff === 'hell' ? (i % 2 === 0) : (i % 3 === 2) });
      }
    } else {
      const count = 8 + w * 2 + (st.diff === 'hell' ? 6 : st.diff === 'hard' ? 3 : 0);
      for (let i = 0; i < count; i++) {
        const isEl = st.diff === 'hell' ? (i % 3 === 2) : st.diff === 'hard' ? (w >= 2 && i % 4 === 3) : (w >= 4 && i % 6 === 5);
        st.spawnQ.push({ delay: Math.max(0.22, (0.76 - w * 0.02) / D.spdMul), kind: (i + w) % 4, isBoss: false, elite: isEl });
      }
    }
    renderUI();
  }

  function spawnMobFromQ(item) {
    const w = st.wave, D = DIFFS[st.diff];
    const row = Math.floor(Math.random() * ROWS);
    const y = GRID_Y + row * CELL_H + CELL_H / 2 + (Math.random() - 0.5) * 26;
    const baseHp = (52 + w * 26 + w * w * 5.2) * D.hpMul;
    const hp = Math.round(item.isBoss ? baseHp * 11.5 : item.elite ? baseHp * 2.4 : baseHp);
    const spd = Math.round((item.isBoss ? 34 : item.kind === 2 ? 78 : item.kind === 1 ? 64 : 52) * D.spdMul);
    const dmg = Math.round((item.isBoss ? (28 + w * 6) : item.elite ? (16 + w * 3) : (9 + w * 2)) * D.dmgMul);
    const spawnX = AW - 170 + Math.random() * 110; // Spawn visibly inside the right-side Monster Camp!
    st.mobs.push({
      id: st.nextMid++, kind: item.kind, x: spawnX, y, hp, mhp: hp, spd, dmg, atkCd: 0,
      r: item.isBoss ? 44 : item.elite ? 24 : 18,
      isBoss: item.isBoss, bossKey: item.bossKey, elite: item.elite,
      slowT: 0, vulnT: 0, poisonT: 0, poisonDps: 0, stunT: 0, hitT: 0,
      gold: Math.max(1, Math.round((item.isBoss ? 25 : item.elite ? 5 : 2) * D.goldMul)),
    });
  }

  // ---------------- Simulation Tick ----------------
  function update(dt) {
    now += dt;
    if (st.spinning) {
      st.spinTimer -= dt;
      if (Math.random() < 0.6) {
        for (let i = 0; i < 9; i++) st.grid[i] = SYMS[Math.floor(Math.random() * SYMS.length)].id;
        renderSlots();
      }
      if (st.spinTimer <= 0) finishSpin();
    }
    if (st.ended || st.promoQueue.length > 0) return;

    const sdt = dt * st.speed;
    if (st.judgmentFlash > 0) st.judgmentFlash = Math.max(0, st.judgmentFlash - dt);

    // Auto-wave countdown
    if (!st.inWave && st.autoWave && st.units.length > 0) {
      st.autoWaveTimer += dt;
      if (st.autoWaveTimer >= 2.2) { st.autoWaveTimer = 0; startWave(); }
    } else st.autoWaveTimer = 0;

    // Spawn queue
    if (st.inWave && st.spawnQ.length > 0) {
      st.spawnT -= sdt;
      if (st.spawnT <= 0) {
        const it = st.spawnQ.shift();
        spawnMobFromQ(it);
        st.spawnT = st.spawnQ[0] ? st.spawnQ[0].delay : 0;
      }
    }

    // Units attack & Healer support
    const syn = getSynergies();
    for (const u of st.units) {
      const us = unitStats(u, syn);
      u.mhp = us.mhp;
      if (u.hp > u.mhp) u.hp = u.mhp;
      if (u.hitT > 0) u.hitT -= sdt;
      if (u.hp <= 0) continue; // KO'd until wave ends!
      u.cd = Math.max(0, u.cd - sdt);
      u.atkAnim = Math.max(0, u.atkAnim - sdt * 4);
      // Healer Lv5 actively heals injured allies every 1.4s!
      if (u.promo === 'healer') {
        u.healCd = (u.healCd || 0) - sdt;
        if (u.healCd <= 0) {
          const hurt = st.units.filter(a => a.hp > 0 && a.hp < a.mhp).sort((a, b) => a.hp / a.mhp - b.hp / b.mhp)[0];
          if (hurt) {
            u.healCd = 1.4;
            const healAmt = Math.round(hurt.mhp * 0.22 + u.lv * 10);
            hurt.hp = Math.min(hurt.mhp, hurt.hp + healAmt);
            const hpPt = unitPos(hurt);
            st.vfx.push({ kind: 'ring', x: hpPt.x, y: hpPt.y - 12, r: 42, col: '#51cf66', t: 0, T: 0.35 });
            st.vfx.push({ kind: 'txt', x: hpPt.x, y: hpPt.y - 40, txt: `+${healAmt} ♥`, col: '#51cf66', t: 0, T: 0.8 });
          }
        }
      }
      if (st.mobs.length === 0) { u.moving = false; continue; }
      const pt = unitPos(u);
      if (typeof u.cx !== 'number' || Number.isNaN(u.cx)) { u.cx = pt.x; u.cy = pt.y; }
      // Dynamic Auto-Battler AI: Out-of-range heroes actively march/charge toward enemies!
      let nearM = null, nearD = 1e9;
      for (const m of st.mobs) {
        const d = Math.hypot(m.x - u.cx, m.y - u.cy);
        if (d < nearD) { nearD = d; nearM = m; }
      }
      u.moving = false;
      if (nearM) {
        const isMelee = u.cls === 'sword' || u.cls === 'assassin';
        const engageR = isMelee ? (nearM.r + 34) : Math.max(120, us.range * 0.78);
        const moveSpd = u.cls === 'assassin' ? 200 : (u.cls === 'sword' ? 165 : 135);
        u.a = Math.atan2(nearM.y - u.cy, nearM.x - u.cx);
        if (nearD > engageR) {
          const dx = (nearM.x - u.cx) / (nearD || 1), dy = (nearM.y - u.cy) / (nearD || 1);
          u.cx = Math.max(92, Math.min(AW - 38, u.cx + dx * moveSpd * sdt));
          u.cy = Math.max(74, Math.min(AH - 38, u.cy + dy * moveSpd * sdt));
          u.moving = true;
        }
        // Soft separation so allied heroes fan out cleanly
        for (const o of st.units) {
          if (o === u || o.hp <= 0) continue;
          const opt = unitPos(o);
          const sdx = u.cx - opt.x, sdy = u.cy - opt.y, sd = Math.hypot(sdx, sdy);
          if (sd > 0.1 && sd < 38) {
            const push = (38 - sd) * 2.2 * sdt;
            u.cx = Math.max(92, Math.min(AW - 38, u.cx + (sdx / sd) * push));
            u.cy = Math.max(74, Math.min(AH - 38, u.cy + (sdy / sd) * push));
          }
        }
      }
      if (u.cd > 0) continue;
      const cpt = unitPos(u);
      let target = null, bestD2 = 1e9;
      for (const m of st.mobs) {
        const dm = Math.hypot(m.x - cpt.x, m.y - cpt.y);
        if (dm <= us.range + m.r && dm < bestD2) {
          bestD2 = dm; target = m;
        }
      }
      if (!target) continue;
      pt.x = cpt.x; pt.y = cpt.y;
      u.cd = 1 / us.aspd;
      u.atkAnim = 1;
      u.a = Math.atan2(target.y - pt.y, target.x - pt.x);
      const isCrit = Math.random() < us.crit;
      const dmg = Math.round(us.atk * (isCrit ? (u.cls === 'assassin' ? 2.6 : 1.8) : 1));
      const col = SYM_MAP[u.cls].col;

      if (u.cls === 'sword') {
        if (u.promo === 'blade_saint') {
          // 3 crescent sword waves!
          for (const da of [-0.22, 0, 0.22]) {
            const ang = u.a + da;
            st.projs.push({ x: pt.x, y: pt.y - 16, vx: Math.cos(ang) * 460, vy: Math.sin(ang) * 460, col: '#00f5d4', r: 16, dmg, aoe: 0, crit: isCrit, pierce: true, hitSet: new Set(), life: 0.75, kind: 'wave' });
          }
        } else {
          // Cleave AoE slash
          st.vfx.push({ kind: 'ring', x: target.x, y: target.y, r: us.aoe, col, t: 0, T: 0.25 });
          for (const m of st.mobs) {
            if (Math.hypot(m.x - target.x, m.y - target.y) <= us.aoe + m.r) {
              hitMob(m, dmg, isCrit, col);
              if (u.promo === 'iron_guard' && !m.isBoss) m.stunT = Math.max(m.stunT, 0.55);
            }
          }
        }
      } else if (u.cls === 'archer') {
        const angles = u.promo === 'patroller' ? [-0.18, 0, 0.18] : [0];
        for (const da of angles) {
          const ang = u.a + da;
          st.projs.push({ x: pt.x, y: pt.y - 16, vx: Math.cos(ang) * 560, vy: Math.sin(ang) * 560, col: '#8ce99a', r: 9, dmg, aoe: 0, crit: isCrit, pierce: u.promo === 'crossbow', hitSet: new Set(), life: 0.85, kind: 'arrow' });
        }
      } else if (u.cls === 'mage') {
        const ang = u.a;
        st.projs.push({ x: pt.x, y: pt.y - 18, vx: Math.cos(ang) * 380, vy: Math.sin(ang) * 380, tx: target.x, ty: target.y, col: u.promo === 'pyrolord' ? '#ff6b00' : '#b46bff', r: 12, dmg, aoe: us.aoe, crit: isCrit, hitSet: new Set(), life: 0.95, kind: 'orb' });
      } else if (u.cls === 'assassin') {
        if (u.promo === 'phantom') {
          // Chain-slash up to 3 mobs
          const hits = [target];
          for (const m of st.mobs) {
            if (hits.length >= 3) break;
            if (m !== target && Math.hypot(m.x - target.x, m.y - target.y) <= 130) hits.push(m);
          }
          let px = pt.x, py = pt.y - 16;
          for (const m of hits) {
            st.vfx.push({ kind: 'beam', x: px, y: py, x2: m.x, y2: m.y - 12, col: '#ff4f8b', t: 0, T: 0.22 });
            hitMob(m, dmg, isCrit, '#ff4f8b');
            px = m.x; py = m.y - 12;
          }
        } else {
          st.vfx.push({ kind: 'beam', x: pt.x, y: pt.y - 16, x2: target.x, y2: target.y - 12, col: '#ff4f8b', t: 0, T: 0.18 });
          hitMob(target, dmg, isCrit, '#ff4f8b');
          if (u.promo === 'venom') {
            target.poisonT = 3.0; target.poisonDps = Math.max(target.poisonDps, Math.round(dmg * 0.4));
            st.vfx.push({ kind: 'ring', x: target.x, y: target.y, r: 58, col: '#94d82d', t: 0, T: 0.3 });
          }
        }
      } else if (u.cls === 'cryo') {
        const ang = u.a;
        st.projs.push({ x: pt.x, y: pt.y - 16, vx: Math.cos(ang) * 440, vy: Math.sin(ang) * 440, col: '#74d9f7', r: 11, dmg, aoe: us.aoe, crit: isCrit, slow: u.promo === 'blizzard' ? 0.65 : 0.42, vuln: u.promo === 'icelance', hitSet: new Set(), life: 0.9, kind: 'ice' });
      }
    }

    // Projectiles
    for (let i = st.projs.length - 1; i >= 0; i--) {
      const pr = st.projs[i];
      pr.life -= sdt;
      pr.x += pr.vx * sdt; pr.y += pr.vy * sdt;
      if (pr.life <= 0 || pr.x < -40 || pr.x > AW + 60 || pr.y < -40 || pr.y > AH + 40) { st.projs.splice(i, 1); continue; }
      let hit = false;
      for (const m of st.mobs) {
        if (pr.hitSet.has(m.id)) continue;
        if (Math.hypot(m.x - pr.x, m.y - pr.y) <= m.r + pr.r) {
          pr.hitSet.add(m.id);
          if (pr.aoe > 0) {
            st.vfx.push({ kind: 'ring', x: pr.x, y: pr.y, r: pr.aoe, col: pr.col, t: 0, T: 0.28 });
            for (const m2 of st.mobs) {
              if (Math.hypot(m2.x - pr.x, m2.y - pr.y) <= pr.aoe + m2.r) {
                hitMob(m2, pr.dmg, pr.crit, pr.col);
                if (pr.slow) m2.slowT = Math.max(m2.slowT, 2.2);
                if (pr.vuln) m2.vulnT = Math.max(m2.vulnT, 3.0);
              }
            }
          } else {
            hitMob(m, pr.dmg, pr.crit, pr.col);
            if (pr.slow) m.slowT = Math.max(m.slowT, 2.0);
            if (pr.vuln) m.vulnT = Math.max(m.vulnT, 3.0);
          }
          hit = true;
          if (!pr.pierce) break;
        }
      }
      if (hit && !pr.pierce) st.projs.splice(i, 1);
    }

    // Mobs movement, status & leaks
    for (let i = st.mobs.length - 1; i >= 0; i--) {
      const m = st.mobs[i];
      if (m.hitT > 0) m.hitT -= sdt;
      if (m.slowT > 0) m.slowT -= sdt;
      if (m.vulnT > 0) m.vulnT -= sdt;
      if (m.stunT > 0) m.stunT -= sdt;
      if (m.poisonT > 0) {
        m.poisonT -= sdt;
        m.hp -= m.poisonDps * sdt;
      }
      if (m.hp <= 0) {
        st.gold += m.gold;
        st.vfx.push({ kind: 'ring', x: m.x, y: m.y, r: m.isBoss ? 90 : 32, col: m.isBoss ? '#ffd43b' : '#ffe066', t: 0, T: 0.35 });
        st.vfx.push({ kind: 'txt', x: m.x, y: m.y - 20, txt: `+${m.gold}g`, col: '#ffd43b', t: 0, T: 0.7 });
        st.mobs.splice(i, 1);
        renderTopStats();
        continue;
      }
      const spdMul = m.stunT > 0 ? 0.1 : m.slowT > 0 ? 0.48 : 1;
      // Check if a live unit is in melee reach, or charge toward nearby defending heroes across the wide map!
      let targetU = null, bestD = m.r + 40;
      let chaseU = null, chaseD = 520;
      for (const u of st.units) {
        if (u.hp <= 0) continue;
        const pt = unitPos(u);
        const dist = Math.hypot(pt.x - m.x, pt.y - m.y);
        if (dist <= bestD) { bestD = dist; targetU = u; }
        if (dist < chaseD) { chaseD = dist; chaseU = u; }
      }
      if (targetU) {
        m.atkCd = Math.max(0, (m.atkCd || 0) - sdt);
        if (m.atkCd <= 0 && m.stunT <= 0) {
          m.atkCd = m.isBoss ? 1.15 : 0.95;
          const pt = unitPos(targetU);
          targetU.hp = Math.max(0, targetU.hp - m.dmg);
          targetU.hitT = 0.16;
          st.vfx.push({ kind: 'beam', x: m.x, y: m.y - 14, x2: pt.x, y2: pt.y - 14, col: m.isBoss ? '#ff2d55' : '#ff8787', t: 0, T: 0.16 });
          st.vfx.push({ kind: 'txt', x: pt.x, y: pt.y - 36, txt: `-${m.dmg}`, col: '#ff6b6b', t: 0, T: 0.65 });
          if (targetU.promo === 'iron_guard' && !m.isBoss) {
            m.stunT = Math.max(m.stunT, 0.45);
            hitMob(m, Math.round(m.dmg * 0.8), false, '#4fa8ff');
          }
          if (targetU.hp <= 0) {
            st.vfx.push({ kind: 'ring', x: pt.x, y: pt.y - 12, r: 48, col: '#ff4d6d', t: 0, T: 0.4 });
            st.vfx.push({ kind: 'txt', x: pt.x, y: pt.y - 46, txt: '💀 GỤC!', col: '#ff4d6d', t: 0, T: 1.0 });
          }
          if (st.selId === targetU.id) renderUI();
        }
      } else if (chaseU) {
        const cpt = unitPos(chaseU);
        const dx = cpt.x - m.x, dy = cpt.y - m.y, dl = Math.hypot(dx, dy) || 1;
        m.x += (dx / dl) * m.spd * spdMul * sdt;
        m.y += (dy / dl) * m.spd * spdMul * sdt;
      } else {
        m.x -= m.spd * spdMul * sdt;
      }
      // Reached Castle Wall (x <= 72)
      if (m.x <= 72) {
        st.mobs.splice(i, 1);
        if (m.isBoss) {
          // JUDGMENT RULE: Losing a Boss wave is INSTANT GAME OVER!
          st.hearts = 0;
          endGame(false, '💀 BOSS PHÁN QUYẾT ĐÃ PHÁ THÀNH — THUA NGAY LẬP TỨC!');
          return;
        } else {
          st.hearts = Math.max(0, st.hearts - 1);
          st.vfx.push({ kind: 'txt', x: 86, y: m.y - 14, txt: '-1 ♥', col: '#ff4d6d', t: 0, T: 0.9 });
          renderTopStats();
          if (st.hearts <= 0) { endGame(false, '💔 THÀNH ĐÃ THẤT THỦ!'); return; }
        }
      }
    }

    // Wave clear check
    if (st.inWave && st.spawnQ.length === 0 && st.mobs.length === 0) {
      st.inWave = false;
      // Revive & full-heal all units for the next wave!
      const synNow = getSynergies();
      for (const u of st.units) {
        const home = cellCenter(u.col, u.row);
        u.cx = home.x; u.cy = home.y; u.moving = false;
        u.mhp = unitStats(u, synNow).mhp; u.hp = u.mhp; u.hitT = 0;
      }
      const bonus = Math.round(20 + st.wave * 1.5 + (isJudgmentWave(st.wave) ? 20 : 0));
      st.gold += bonus;
      if (isJudgmentWave(st.wave)) st.freeSpins += 1;
      toastFn && toastFn(`✅ Qua Đợt ${st.wave}! Thưởng +${bonus} vàng` + (isJudgmentWave(st.wave) ? ' & +1 Quay Miễn Phí!' : ''));
      if (st.wave >= MAX_WAVES) {
        const D = DIFFS[st.diff];
        endGame(true, `🏆 CHIẾN THẮNG TOÀN BỘ 20 MÀN ${D.name.toUpperCase()}!`);
        return;
      }
      st.wave++;
      st.breaksLeft = 1;
      st.breakMode = false;
      renderUI();
    }

    // VFX decay
    for (let i = st.vfx.length - 1; i >= 0; i--) {
      st.vfx[i].t += dt;
      if (st.vfx[i].t >= st.vfx[i].T) st.vfx.splice(i, 1);
    }
  }

  function hitMob(m, dmg, crit, col) {
    const finalDmg = Math.round(dmg * (m.vulnT > 0 ? 1.35 : 1));
    m.hp -= finalDmg;
    m.hitT = 0.12;
    if (st.vfx.length < 48) {
      st.vfx.push({ kind: 'txt', x: m.x + (Math.random() - 0.5) * 16, y: m.y - 22, txt: crit ? `${finalDmg}!` : String(finalDmg), col: crit ? '#ffd43b' : '#ffffff', t: 0, T: 0.55 });
    }
  }

  function endGame(won, title) {
    st.ended = true;
    st.won = won;
    const D = DIFFS[st.diff];
    const cleared = won ? MAX_WAVES : Math.max(0, st.wave - 1);
    const estGold = Math.min(5000, Math.round((cleared * 100 + (won ? 200 : 0)) * D.rewardMul));
    const estTk = Math.min(10, Math.floor((Math.floor(cleared / 5) + (won ? 1 : 0)) * D.tkMul));
    if (!st.rewarded && sendFn && cleared > 0) {
      st.rewarded = true;
      sendFn({ t: 'slot_reward', wave: cleared, won, diff: st.diff });
    }
    const ov = $('slotEndOverlay');
    $('slotEndTitle').textContent = title;
    $('slotEndDesc').innerHTML = `Độ khó: <b>${D.name}</b> · Đạt tới: <b>Đợt ${st.wave}/${MAX_WAVES}</b> · Đội hình: <b>${st.units.length} tướng</b><br><span style="color:#ffd43b;font-weight:900">Phần thưởng tài khoản: +${estGold.toLocaleString()} vàng` + (estTk ? ` · +${estTk} vé gacha` : '') + `</span>`
      + (won ? `<div style="margin-top:8px;padding:8px 10px;border-radius:12px;background:rgba(255,212,59,.18);border:1.5px solid #ffd43b;color:#fff3bf;font-weight:900">👑 PHẦN THƯỞNG PHÁ ĐẢO ĐỘC QUYỀN:<br>Pet 5★ Thần Tài Hoàng Kim (hoặc +15 💎 Tinh Thể Pet)!</div>` : '');
    const nxtBtn = $('slotNextDiffBtn');
    if (won && D.next) {
      nxtBtn.classList.remove('hidden');
      nxtBtn.textContent = D.nextLabel;
      nxtBtn.onclick = () => { ov.classList.add('hidden'); st = makeState(D.next); renderUI(); };
    } else {
      nxtBtn.classList.add('hidden');
    }
    ov.classList.remove('hidden');
  }

  // ---------------- Promotion Modal (Lv 5) ----------------
  function checkPromoModal() {
    const ov = $('slotPromoOverlay');
    if (!st.promoQueue.length) { ov.classList.add('hidden'); return; }
    const u = st.units.find(x => x.id === st.promoQueue[0]);
    if (!u) { st.promoQueue.shift(); checkPromoModal(); return; }
    const sym = SYM_MAP[u.cls];
    $('slotPromoTitle').textContent = `🌟 TIẾN HÓA CẤP 5 — ${sym.name.toUpperCase()}`;
    const box = $('slotPromoCards');
    box.innerHTML = '';
    for (const p of sym.promos) {
      const btn = document.createElement('button');
      btn.className = 'slot-promo-card';
      btn.innerHTML = `<div class="sp-name">${p.name}</div><div class="sp-desc">${p.desc}</div>`;
      btn.onclick = () => {
        u.promo = p.id;
        st.promoQueue.shift();
        toastFn && toastFn(`✨ ${sym.name} đã chuyển chức thành ${p.name}!`);
        checkPromoModal();
        renderUI();
      };
      box.appendChild(btn);
    }
    ov.classList.remove('hidden');
  }

  // ---------------- Canvas Render (Zero shadowBlur, locked 60 FPS) ----------------
  function draw() {
    if (!cv || !ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Arena sky/ground gradient themed by difficulty (Normal / Hard / Hell)
    const D = DIFFS[st.diff];
    const bg = ctx.createLinearGradient(0, 0, AW, AH);
    bg.addColorStop(0, D.bg[0]); bg.addColorStop(0.5, D.bg[1]); bg.addColorStop(1, D.bg[2]);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, AW, AH);

    // Castle defense wall on left (x = 0..76)
    ctx.fillStyle = D.wall; ctx.fillRect(0, 0, 76, AH);
    ctx.fillStyle = '#4a5568'; ctx.fillRect(64, 0, 12, AH);
    for (let y = 20; y < AH; y += 54) {
      ctx.fillStyle = '#718096'; ctx.fillRect(54, y, 22, 28);
    }
    ctx.fillStyle = '#ffd43b'; ctx.font = '900 13px Nunito, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('THÀNH', 34, AH / 2 - 6);
    ctx.fillStyle = '#ff6b6b'; ctx.fillText(`♥ ${st.hearts}`, 34, AH / 2 + 14);

    // Center Clash Zone + Right-Side Enemy Monster Territory
    ctx.fillStyle = 'rgba(255, 212, 59, 0.045)';
    ctx.fillRect(520, 42, 300, AH - 84);
    ctx.strokeStyle = 'rgba(255, 212, 59, 0.25)';
    ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(670, 52); ctx.lineTo(670, AH - 52); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 232, 160, 0.55)'; ctx.font = '900 12px Nunito, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚔️ VÙNG GIAO TRANH', 670, 62);

    // Right-Side Monster Camp & Spawn Portal
    ctx.fillStyle = isJudgmentWave(st.wave) ? 'rgba(255,45,85,.18)' : 'rgba(138,77,255,.10)';
    ctx.fillRect(AW - 260, 42, 244, AH - 84);
    ctx.strokeStyle = isJudgmentWave(st.wave) ? 'rgba(255,45,85,.5)' : 'rgba(255,107,129,.35)';
    ctx.lineWidth = 2; ctx.strokeRect(AW - 260, 42, 244, AH - 84);
    ctx.fillStyle = 'rgba(255, 168, 168, 0.78)'; ctx.font = '900 13px Nunito, sans-serif';
    ctx.fillText('👹 PHE QUÁI VẬT', AW - 138, 62);
    ctx.fillStyle = isJudgmentWave(st.wave) ? 'rgba(255,45,85,.38)' : D.portal;
    ctx.beginPath(); ctx.ellipse(AW - 26, AH / 2, 24, 175, 0, 0, 7); ctx.fill();

    // 6x4 Tactical Grid (highlight selected tile & drag-drop target tile!)
    const selU = st.units.find(x => x.id === st.selId);
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        const x = GRID_X + c * CELL_W, y = GRID_Y + r * CELL_H;
        const isSel = selU && selU.col === c && selU.row === r;
        const isHover = drag && drag.moved && drag.hoverCol === c && drag.hoverRow === r;
        ctx.fillStyle = isHover ? 'rgba(0,245,212,.22)' : (c + r) % 2 === 0 ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.025)';
        ART.rr(ctx, x + 4, y + 4, CELL_W - 8, CELL_H - 8, 12); ctx.fill();
        ctx.strokeStyle = isHover ? '#00f5d4' : isSel ? '#ffd43b' : 'rgba(116,217,247,.16)';
        ctx.lineWidth = (isHover || isSel) ? 3 : 1.5;
        ctx.stroke();
      }
    }

    // Selected unit range circle
    if (selU) {
      const pt = cellCenter(selU.col, selU.row);
      const us = unitStats(selU, getSynergies());
      ctx.save();
      ctx.fillStyle = 'rgba(255,212,59,.07)'; ctx.strokeStyle = 'rgba(255,212,59,.55)'; ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(pt.x, pt.y - 12, us.range, 0, 7); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // Draw Units (live combat position during wave, grid home during prep!)
    for (const u of st.units) {
      const pt = unitPos(u);
      const sym = SYM_MAP[u.cls];
      const ko = u.hp <= 0;
      // Pedestal ring + rarity glow + absorb-target highlight!
      const rcfg = RARITY_CFG[u.rarity || 'common'];
      const isPickTarget = st.pickAbsorbFor && st.pickAbsorbFor !== u.id && !u.locked;
      ctx.fillStyle = ko ? 'rgba(255,77,109,.18)' : (u.rarity === 'mythic' ? 'rgba(0,245,212,.32)' : u.rarity === 'rare' ? 'rgba(204,93,232,.3)' : u.promo ? 'rgba(255,212,59,.26)' : 'rgba(116,217,247,.16)');
      ctx.beginPath(); ctx.ellipse(pt.x, pt.y + 8, 28, 11, 0, 0, 7); ctx.fill();
      if ((u.promo || u.rarity !== 'common') && !ko) {
        ctx.strokeStyle = u.rarity !== 'common' ? rcfg.col : '#ffd43b'; ctx.lineWidth = u.rarity === 'mythic' ? 3 : 2; ctx.stroke();
      }
      if (isPickTarget) {
        ctx.strokeStyle = '#ff922b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(pt.x, pt.y - 10, 34 + Math.sin(now * 10) * 3, 0, 7); ctx.stroke();
      }
      ART.drawChibi(ctx, pt.x, pt.y + 6, 0.92, {
        char: sym.char, hair: sym.hair, a: u.a, t: ko ? 0 : now + u.id, atkT: ko ? 0 : u.atkAnim, moving: !ko && u.moving,
        weapon: Math.min(4, Math.floor((u.lv - 1) / 2)), armor: u.promo ? 4 : Math.min(3, Math.floor(u.lv / 2)),
        hurt: u.hitT > 0 ? 1 : 0, alpha: ko ? 0.35 : 1, seed: u.id,
      });
      // Unit HP bar
      const bw = 46, by = pt.y - 54;
      ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(pt.x - bw / 2, by, bw, 6);
      const hpRatio = Math.max(0, u.hp / Math.max(1, u.mhp));
      ctx.fillStyle = hpRatio > 0.4 ? '#51cf66' : hpRatio > 0.2 ? '#ffd43b' : '#ff4d6d';
      ctx.fillRect(pt.x - bw / 2, by, bw * hpRatio, 6);
      if (ko) {
        ctx.fillStyle = '#ff6b6b'; ctx.font = '900 12px Nunito, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('💀 GỤC', pt.x, pt.y - 20);
      }
      // Lv badge + Lock icon
      ctx.fillStyle = u.promo ? '#ffd43b' : '#1a1f36';
      ART.rr(ctx, pt.x - 24, pt.y + 13, 48, 17, 7); ctx.fill();
      ctx.strokeStyle = sym.col; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = u.promo ? '#1a1228' : '#fff'; ctx.font = '900 11px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`Lv.${u.lv}`, pt.x, pt.y + 25);
      if (u.locked) {
        ctx.font = '14px sans-serif';
        ctx.fillText('🔒', pt.x + 26, pt.y - 36);
      }
    }

    // Draw Mobs & Bosses
    for (const m of st.mobs) {
      if (m.isBoss) {
        ART.drawBoss(ctx, m.x, m.y - 16, now, m.hitT > 0 ? 1 : 0, m.hp < m.mhp * 0.4, 'idle', m.bossKey);
      } else {
        ctx.save();
        if (m.elite) {
          ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.ellipse(m.x, m.y + 4, 26, 10, 0, 0, 7); ctx.stroke();
          ctx.translate(m.x, m.y); ctx.scale(1.25, 1.25);
          ART.drawMob(ctx, m.kind, 0, 0, m.id, now, m.hitT > 0 ? 1 : 0, Math.PI);
        } else {
          ART.drawMob(ctx, m.kind, m.x, m.y, m.id, now, m.hitT > 0 ? 1 : 0, Math.PI);
        }
        ctx.restore();
      }
      // Status tint icons
      if (m.slowT > 0) { ctx.fillStyle = 'rgba(116,217,247,.32)'; ctx.beginPath(); ctx.arc(m.x, m.y - 14, m.r * 0.85, 0, 7); ctx.fill(); }
      // HP bar
      const bw = m.isBoss ? 92 : 38, by = m.y - (m.isBoss ? 94 : 40);
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(m.x - bw / 2, by, bw, m.isBoss ? 8 : 5);
      ctx.fillStyle = m.isBoss ? '#ff2d55' : m.poisonT > 0 ? '#94d82d' : '#ff6b6b';
      ctx.fillRect(m.x - bw / 2, by, bw * Math.max(0, m.hp / m.mhp), m.isBoss ? 8 : 5);
    }

    // Draw Projectiles
    for (const pr of st.projs) {
      ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(Math.atan2(pr.vy, pr.vx));
      if (pr.kind === 'wave') {
        ctx.strokeStyle = '#00f5d4'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(-6, 0, 18, -0.9, 0.9); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      } else if (pr.kind === 'arrow') {
        ctx.strokeStyle = '#8ce99a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(12, 0); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(7, -4); ctx.lineTo(7, 4); ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = pr.col; ctx.beginPath(); ctx.arc(0, 0, pr.r, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(2, 0, pr.r * 0.45, 0, 7); ctx.fill();
      }
      ctx.restore();
    }

    // Draw VFX
    for (const v of st.vfx) {
      const f = v.t / v.T, al = 1 - f;
      ctx.save(); ctx.globalAlpha = al;
      if (v.kind === 'ring') {
        const rad = v.r * (0.25 + 0.75 * f);
        ctx.strokeStyle = v.col; ctx.lineWidth = 5 * al + 1;
        ctx.beginPath(); ctx.arc(v.x, v.y, rad, 0, 7); ctx.stroke();
      } else if (v.kind === 'beam') {
        ctx.strokeStyle = v.col; ctx.lineWidth = 8 * al; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(v.x, v.y); ctx.lineTo(v.x2, v.y2); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5 * al; ctx.stroke();
      } else if (v.kind === 'txt') {
        ctx.font = '900 15px Nunito, sans-serif'; ctx.textAlign = 'center';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,10,35,.85)';
        ctx.strokeText(v.txt, v.x, v.y - f * 24);
        ctx.fillStyle = v.col; ctx.fillText(v.txt, v.x, v.y - f * 24);
      }
      ctx.restore();
    }

    // Dragging ghost unit preview!
    if (drag && drag.moved) {
      const du = st.units.find(x => x.id === drag.uid);
      if (du) {
        const sym = SYM_MAP[du.cls];
        ctx.save();
        ctx.globalAlpha = 0.85;
        ART.drawChibi(ctx, drag.x, drag.y + 8, 1.04, {
          char: sym.char, hair: sym.hair, a: 0, t: now + du.id, atkT: 0,
          weapon: Math.min(4, Math.floor((du.lv - 1) / 2)), armor: du.promo ? 4 : Math.min(3, Math.floor(du.lv / 2)), seed: du.id,
        });
        ctx.restore();
      }
    }

    // Judgment Warning Banner
    if (st.judgmentFlash > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(180,15,45,.86)';
      ctx.fillRect(0, AH / 2 - 42, AW, 84);
      ctx.fillStyle = '#ffe066'; ctx.font = '900 26px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`⚠️ ĐỢT PHÁN QUYẾT ${st.wave} — BOSS XUẤT HIỆN! ⚠️`, AW / 2, AH / 2 - 4);
      ctx.fillStyle = '#fff'; ctx.font = '800 15px Nunito, sans-serif';
      ctx.fillText('Nếu Boss chạm thành sẽ THUA NGAY LẬP TỨC!', AW / 2, AH / 2 + 24);
      ctx.restore();
    }
  }

  // ---------------- DOM UI Rendering ----------------
  function renderSlots() {
    const gridEl = $('slotGrid');
    if (!gridEl) return;
    const winSet = new Set();
    for (const w of st.winLines) w.cells.forEach(idx => winSet.add(idx));
    gridEl.innerHTML = '';
    for (let i = 0; i < 9; i++) {
      const sym = SYM_MAP[st.grid[i]];
      const cell = document.createElement('div');
      const isBrk = st.breakMode && st.breaksLeft > 0 && !st.spinning;
      const isDrop = st.dropCells && st.dropCells.has(i);
      cell.className = 'slot-cell' + (st.spinning ? ' spin' : '') + (winSet.has(i) ? ' win' : '') + (isBrk ? ' breakable' : '') + (isDrop ? ' drop' : '');
      cell.style.borderColor = winSet.has(i) ? '#ffd43b' : sym.col + '88';
      cell.innerHTML = `<span class="sc-ic">${sym.icon}</span><span class="sc-nm">${sym.name}</span>`;
      if (isBrk) cell.onclick = () => breakCell(i);
      gridEl.appendChild(cell);
    }
  }

  function renderTopStats() {
    const judge = isJudgmentWave(st.wave), D = DIFFS[st.diff];
    $('slotWave').innerHTML = judge ? `<span style="color:#ff4d6d">⚠️ ${D.short} · Đợt ${st.wave}/${MAX_WAVES} (PHÁN QUYẾT)</span>` : `${D.short} · Đợt ${st.wave}/${MAX_WAVES}`;
    $('slotGold').textContent = `💰 ${st.gold}`;
    $('slotHearts').textContent = `♥ ${st.hearts}/${st.maxHearts}`;
    $('slotCap').textContent = `👥 ${st.units.length}/${UNIT_CAP}`;
    document.querySelectorAll('[data-sdiff]').forEach(b => b.classList.toggle('active', b.dataset.sdiff === st.diff));
  }

  function renderUI() {
    renderTopStats();
    renderSlots();
    // Spin button
    const cost = spinCost();
    const spinBtn = $('slotSpinBtn');
    if (st.units.length >= UNIT_CAP) {
      spinBtn.textContent = `🔒 ĐẦY TƯỚNG (${UNIT_CAP}/${UNIT_CAP}) — HẤP THỤ!`;
      spinBtn.classList.add('warn');
    } else {
      spinBtn.classList.remove('warn');
      spinBtn.textContent = cost === 0 ? `🎰 QUAY MIỄN PHÍ (${st.freeSpins})` : `🎰 QUAY (${cost}g)`;
    }
    const brkBtn = $('slotBreakBtn');
    if (brkBtn) {
      brkBtn.disabled = st.breaksLeft <= 0 || st.spinning;
      brkBtn.classList.toggle('armed', st.breakMode);
      brkBtn.textContent = st.breakMode ? '✕ Hủy Phá' : `🔨 Phá Ô (${st.breaksLeft})`;
    }
    $('slotStartWaveBtn').disabled = st.inWave;
    $('slotStartWaveBtn').textContent = st.inWave ? `⚔ Đang Đợt ${st.wave}...` : (isJudgmentWave(st.wave) ? `⚠️ BẮT ĐẦU PHÁN QUYẾT ${st.wave}` : `▶ Bắt Đầu Đợt ${st.wave}`);
    $('slotSpeedBtn').textContent = `⏩ ${st.speed}x`;
    $('slotAutoBtn').textContent = st.autoWave ? '🔄 Tự Động: BẬT' : '🔄 Tự Động: TẮT';

    // Synergies
    const syn = getSynergies();
    const synEl = $('slotSynergies');
    const pills = [
      { on: syn.critBonus > 0, txt: '⚔️+🗡️ +25% Crit' },
      { on: syn.aspdBonus > 0, txt: '🏹+❄️ +25% Tốc Đánh' },
      { on: syn.aoeBonus > 0,  txt: '🔮×2 +30% AoE' },
      { on: syn.allBonus > 0,  txt: '🌈 4 Hệ +20% Toàn Đội' },
    ];
    synEl.innerHTML = pills.map(p => `<span class="slot-syn${p.on ? ' on' : ''}">${p.txt}</span>`).join('');

    // Selected Unit panel
    const u = st.units.find(x => x.id === st.selId);
    const box = $('slotUnitPanel');
    if (!u) {
      box.innerHTML = '<div class="muted small"><b>Kéo thả tướng</b> sang bất kỳ ô nào để di chuyển/đổi chỗ · Hoặc bấm chọn tướng để <b>🔒 Khóa</b> &amp; <b>⚡ Hấp Thụ</b>!</div>';
    } else {
      const sym = SYM_MAP[u.cls], us = unitStats(u, syn);
      const promoObj = u.promo ? sym.promos.find(p => p.id === u.promo) : null;
      const unlockCount = st.units.filter(x => x.id !== u.id && !x.locked).length;
      const rcfg = RARITY_CFG[u.rarity || 'common'];
      const maxS = u.maxSlots || 1, curS = u.absSlots || [];
      const picking = st.pickAbsorbFor === u.id;
      const slotPills = Array.from({ length: maxS }, (_, idx) => {
        const sl = curS[idx];
        return sl
          ? `<span style="display:inline-block;padding:2px 6px;border-radius:6px;background:rgba(255,212,59,.16);border:1px solid #ffd43b;color:#ffe066;font-size:10px;font-weight:800;margin:2px 3px 0 0">${sl.icon} ${sl.txt}</span>`
          : `<span style="display:inline-block;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.06);border:1px dashed rgba(255,255,255,.3);color:#adb5bd;font-size:10px;font-weight:700;margin:2px 3px 0 0">➕ Ô trống</span>`;
      }).join('');
      box.innerHTML = `
        <div class="su-head"><b>${sym.icon} ${sym.name}</b> <span class="su-lv">Lv.${u.lv}</span> <span style="font-size:10px;font-weight:900;padding:1px 6px;border-radius:6px;background:rgba(0,0,0,.45);border:1px solid ${rcfg.col};color:${rcfg.col}">${rcfg.tag} (${curS.length}/${maxS} ô)</span> ${promoObj ? `<span class="su-pr">${promoObj.name}</span>` : ''}</div>
        <div class="su-stats">❤️ ${Math.ceil(u.hp)}/${us.mhp} · ⚔️ ${us.atk} · ⚡ ${us.aspd.toFixed(2)}/s · 🎯 ${Math.round(us.crit * 100)}%</div>
        <div style="margin-bottom:6px">${slotPills}</div>
        <div class="su-btns">
          <button class="btn tiny ${u.locked ? 'gold' : 'alt'}" id="suLock">${u.locked ? '🔒 Đã Khóa' : '🔓 Khóa Carry'}</button>
          <button class="btn tiny ${picking ? 'gold' : ''}" id="suAbsorb">${picking ? '✕ Hủy Chọn' : `🎯 Hấp Thụ 1 (${unlockCount})`}</button>
          <button class="btn tiny gold" id="suAbsorbAll">🔥 Hấp Thụ Hết (${unlockCount})</button>
          <button class="btn tiny alt" id="suSell">💰 Bán (+${8 + u.lv * 6}g)</button>
        </div>`;
      $('suLock').onclick = toggleLock;
      $('suAbsorb').onclick = togglePickAbsorb;
      $('suAbsorbAll').onclick = absorbAllUnlocked;
      $('suSell').onclick = sellSelected;
    }
  }

  // ---------------- Pointer Drag-and-Drop & Click-to-Move / Swap ----------------
  function canvasCoords(e) {
    const r = cv.getBoundingClientRect();
    const mx = (e.clientX - r.left) * (AW / r.width);
    const my = (e.clientY - r.top) * (AH / r.height);
    const col = Math.floor((mx - GRID_X) / CELL_W);
    const row = Math.floor((my - GRID_Y) / CELL_H);
    const inGrid = col >= 0 && col < COLS && row >= 0 && row < ROWS;
    return { mx, my, col, row, inGrid };
  }

  function onPointerDown(e) {
    if (!active || st.ended || st.promoQueue.length > 0) return;
    const { mx, my, col, row, inGrid } = canvasCoords(e);
    const clicked = st.inWave
      ? st.units.find(u => Math.hypot(unitPos(u).x - mx, unitPos(u).y - my) <= 34)
      : (inGrid ? st.units.find(u => u.col === col && u.row === row) : null);
    if (st.pickAbsorbFor) {
      const carry = st.units.find(u => u.id === st.pickAbsorbFor);
      if (clicked && carry && clicked.id !== carry.id && !clicked.locked) {
        absorbSpecific(carry, clicked);
        return;
      }
      st.pickAbsorbFor = null;
      renderUI();
      if (!clicked) return;
    }
    if (clicked) {
      st.selId = clicked.id;
      if (!st.inWave) {
        drag = { uid: clicked.id, x: mx, y: my, startX: mx, startY: my, moved: false, hoverCol: col, hoverRow: row };
        if (cv.setPointerCapture) try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      }
      renderUI();
    } else if (inGrid) {
      if (st.inWave) {
        toastFn && toastFn('⚔️ Đang giao tranh — tướng đang tự động di chuyển chiến đấu!');
        return;
      }
      // Tap empty tile -> immediately move currently selected unit there!
      const sel = st.units.find(u => u.id === st.selId);
      if (sel) {
        sel.col = col; sel.row = row;
        const pt = cellCenter(col, row);
        sel.cx = pt.x; sel.cy = pt.y;
        st.vfx.push({ kind: 'ring', x: pt.x, y: pt.y, r: 34, col: '#00f5d4', t: 0, T: 0.22 });
        renderUI();
      }
    }
  }

  function onPointerMove(e) {
    if (!drag || st.inWave) return;
    const { mx, my, col, row, inGrid } = canvasCoords(e);
    drag.x = mx; drag.y = my;
    if (Math.hypot(mx - drag.startX, my - drag.startY) > 10) drag.moved = true;
    drag.hoverCol = inGrid ? col : -1;
    drag.hoverRow = inGrid ? row : -1;
  }

  function onPointerUp(e) {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.moved || st.inWave) return;
    const { col, row, inGrid } = canvasCoords(e);
    if (!inGrid) return;
    const u = st.units.find(x => x.id === d.uid);
    if (!u || (u.col === col && u.row === row)) return;
    const other = st.units.find(x => x.col === col && x.row === row);
    if (other) {
      // Swap positions!
      other.col = u.col; other.row = u.row;
    }
    u.col = col; u.row = row;
    const pt = cellCenter(col, row);
    st.vfx.push({ kind: 'ring', x: pt.x, y: pt.y, r: 36, col: '#00f5d4', t: 0, T: 0.25 });
    renderUI();
  }

  function frame(ts) {
    if (!active) return;
    raf = requestAnimationFrame(frame);
    const t = ts / 1000;
    const dt = Math.min(0.05, Math.max(0, t - lastT));
    lastT = t;
    update(dt);
    draw();
  }

  function bindOnce() {
    if (cv) return;
    cv = $('slotCv');
    ctx = cv.getContext('2d', { alpha: false });
    dpr = 1;
    cv.width = AW * dpr;
    cv.height = AH * dpr;
    cv.style.touchAction = 'none';
    cv.addEventListener('pointerdown', onPointerDown);
    cv.addEventListener('pointermove', onPointerMove);
    cv.addEventListener('pointerup', onPointerUp);
    cv.addEventListener('pointercancel', () => { drag = null; });
    $('slotSpinBtn').onclick = doSpin;
    $('slotBreakBtn').onclick = toggleBreakMode;
    $('slotStartWaveBtn').onclick = startWave;
    $('slotSpeedBtn').onclick = () => { st.speed = st.speed === 1 ? 2 : 1; renderUI(); };
    $('slotAutoBtn').onclick = () => { st.autoWave = !st.autoWave; renderUI(); };
    $('slotLeaveBtn').onclick = stop;
    $('slotRetryBtn').onclick = () => { $('slotEndOverlay').classList.add('hidden'); st = makeState(st.diff); renderUI(); };
    $('slotBackBtn').onclick = stop;
    document.querySelectorAll('[data-sdiff]').forEach(b => {
      b.onclick = () => {
        const d = b.dataset.sdiff;
        if (d === st.diff && !st.ended) return;
        $('slotEndOverlay').classList.add('hidden');
        $('slotPromoOverlay').classList.add('hidden');
        st = makeState(d);
        toastFn && toastFn(`Đã chuyển sang ${DIFFS[d].name} (20 Màn)!`);
        renderUI();
      };
    });
  }

  function start(opts = {}) {
    sendFn = opts.send || null;
    onExitFn = opts.onExit || null;
    toastFn = opts.toast || null;
    bindOnce();
    $('slotEndOverlay').classList.add('hidden');
    $('slotPromoOverlay').classList.add('hidden');
    st = makeState();
    active = true;
    lastT = performance.now() / 1000;
    renderUI();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    active = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    $('slotEndOverlay').classList.add('hidden');
    $('slotPromoOverlay').classList.add('hidden');
    if (onExitFn) onExitFn();
  }

  return { start, stop };
})();
