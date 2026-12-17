// Chibi Raid — client: networking, lobby UI, gacha, in-match rendering and input.
'use strict';

const $ = id => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const BOT = Q.get('bot');
const TOUCH = Q.has('touch') || matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;            // ?bot=Name  -> auto login, join and play (used for testing)

const st = {
  ws: null, connected: false, id: null, cfg: null, brcfg: null, hairs: [],
  profile: null, char: localStorage.getItem('cr_char') || 'sword', hero: null, hair: localStorage.getItem('cr_hair') || null,
  bossLv: +localStorage.getItem('cr_boss') || 1, mode: localStorage.getItem('cr_mode') || 'raid',
  lobby: null, lobbyRecv: 0, screen: 'login', lb: null, selItem: null,
};

// ======================================================================= network
function connect() {
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  st.ws = ws;
  ws.onopen = () => {
    st.connected = true;
    $('connState').textContent = 'Đã kết nối server ✓';
    const last = localStorage.getItem('cr_name');
    if (BOT) doLogin(BOT, 'bot1234', 'register');
    else if (last && !st.noAuto && (st.screen !== 'login' || tokens()[last.toLowerCase()])) doLogin(last, '', 'auto');  // remembered player: auto-reconnect with token
  };
  ws.onclose = () => {
    st.connected = false;
    $('connState').textContent = 'Mất kết nối, đang thử lại…';
    if (st.screen !== 'login') toast('Mất kết nối server, đang kết nối lại…');
    setTimeout(connect, 1500);
  };
  ws.onmessage = e => onMsg(JSON.parse(e.data));
}
function send(o) { if (st.ws && st.ws.readyState === 1) st.ws.send(JSON.stringify(o)); }

function tokens() { try { return JSON.parse(localStorage.getItem('cr_tokens') || '{}'); } catch { return {}; } }
function backups() { try { return JSON.parse(localStorage.getItem('cr_backups') || '{}'); } catch { return {}; } }
function doLogin(name, password = '', action = 'auto') {
  name = (name || '').trim();
  const key = name.toLowerCase();
  const tk = tokens()[key];
  const bk = backups()[key];
  send({ t: 'login', name, token: tk, backup: bk, password, action, char: Q.get('char') || st.char, hair: st.hair });
}

function onMsg(m) {
  switch (m.t) {
    case 'welcome': {
      st.id = m.id; st.cfg = m.cfg; st.brcfg = m.brcfg; st.hairs = m.hairs; st.token = m.token;
      break;
    }
    case 'profile': {
      const first = !st.profile;
      st.profile = m.profile; st.char = m.char; st.hero = m.hero || null; st.hair = m.hair;
      const accKey = (m.profile.user || m.profile.name).toLowerCase();
      const tk = tokens(); tk[accKey] = st.token;
      localStorage.setItem('cr_tokens', JSON.stringify(tk));
      if (m.backup) {
        const bk = backups(); bk[accKey] = m.backup;
        try { localStorage.setItem('cr_backups', JSON.stringify(bk)); } catch (_) {}
      }
      localStorage.setItem('cr_name', m.profile.user || m.profile.name);
      if (first && st.screen === 'login') showScreen('lobby');
      if (m.profile.nickSet === false) {
        $('nickInput').value = m.profile.name || '';
        $('nickErr').textContent = '';
        $('nickOverlay').classList.remove('hidden');
        setTimeout(() => $('nickInput').focus(), 60);
      } else {
        $('nickOverlay').classList.add('hidden');
      }
      renderLobby();
      if (BOT && first) setTimeout(() => send({ t: 'join' }), 300);
      break;
    }
    case 'lobby': st.lobby = m; st.lobbyRecv = performance.now(); $('onlineTxt').textContent = m.online + ' online'; renderBossSel(); break;
    case 'joined': G.reset(); showScreen('game'); $('resultsOverlay').classList.add('hidden'); break;
    case 'br_joined': BR.reset(); showScreen('br'); $('resultsOverlay').classList.add('hidden'); break;
    case 's': G.onSnap(m); break;
    case 'brs': BR.onSnap(m); break;
    case 'results': showResults(m); break;
    case 'br_results': showBRResults(m.res); break;
    case 'back': if (st.screen === 'game' || st.screen === 'br') showScreen('lobby'); if (BOT) setTimeout(() => send({ t: 'join' }), 1500); break;
    case 'gacha': showGacha(m.items); break;
    case 'gacha_hero': showHeroGacha(m.pulls); break;
    case 'blank_ok':
      st.forgeUid = m.item.uid;
      // Animate heavy hammer smash + flying molten sparks + anvil shake!
  spawnForgeImpact(res);
  renderForge();
      toast(`⚒️ Đã mua ${m.item.name} — đặt lên Đe Rèn sẵn sàng!`);
      break;
    case 'forge_res':
      showForgeResult(m.res);
      break;
    case 'lb': st.lb = m; renderLB(); break;
    case 'toast': toast(m.msg); break;
    case 'err':
      if (m.login) { $('loginErr').textContent = m.msg; st.noAuto = true; showScreen('login'); }
      else toast(m.msg);
      break;
  }
}

function showScreen(name) {
  st.screen = name;
  document.body.classList.toggle('on-login', name === 'login');
  for (const s of ['login', 'lobby', 'game', 'br', 'slot']) $(s).classList.toggle('hidden', s !== name);
  if (name === 'lobby') { send({ t: 'lb' }); renderLobby(); }
  if (name === 'game') G.resize();
  if (name === 'br') BR.resize();
}

let toastT = 0;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 2600);
}

// ======================================================================= login
$('nameInput').value = localStorage.getItem('cr_name') || '';
let authMode = 'login';
document.querySelectorAll('[data-auth]').forEach(b => b.onclick = () => {
  authMode = b.dataset.auth;
  document.querySelectorAll('[data-auth]').forEach(x => x.classList.toggle('active', x === b));
  $('pass2Input').classList.toggle('hidden', authMode !== 'register');
  $('loginBtn').textContent = authMode === 'register' ? '✨ TẠO TÀI KHOẢN & VÀO GAME' : '🔑 ĐĂNG NHẬP';
  $('loginErr').textContent = '';
});
$('loginBtn').onclick = () => {
  const n = $('nameInput').value.trim();
  const pw = $('passInput').value;
  const pw2 = $('pass2Input').value;
  if (n.length < 2) { $('loginErr').textContent = 'Tên tài khoản phải có ít nhất 2 ký tự.'; return; }
  if (pw.length < 4) { $('loginErr').textContent = 'Mật khẩu phải có ít nhất 4 ký tự.'; return; }
  if (authMode === 'register' && pw !== pw2) { $('loginErr').textContent = 'Mật khẩu nhập lại không khớp!'; return; }
  $('loginErr').textContent = '';
  st.noAuto = false;
  st.pendingName = n;
  doLogin(n, pw, authMode);
};
$('nameInput').onkeydown = e => { if (e.key === 'Enter') $('passInput').focus(); };
$('passInput').onkeydown = e => { if (e.key === 'Enter') (authMode === 'register' ? $('pass2Input').focus() : $('loginBtn').click()); };
$('pass2Input').onkeydown = e => { if (e.key === 'Enter') $('loginBtn').click(); };
if ($('logoutBtn')) $('logoutBtn').onclick = () => {
  const cur = (st.profile && (st.profile.user || st.profile.name)) || localStorage.getItem('cr_name') || '';
  const tk = tokens();
  if (cur) delete tk[cur.toLowerCase()];
  localStorage.setItem('cr_tokens', JSON.stringify(tk));
  localStorage.removeItem('cr_name');
  st.profile = null; st.noAuto = true;
  $('passInput').value = ''; $('pass2Input').value = '';
  $('nickOverlay').classList.add('hidden');
  showScreen('login');
  toast('Đã đăng xuất! Bạn có thể đăng nhập tài khoản khác.');
};
if ($('nickSaveBtn')) $('nickSaveBtn').onclick = () => {
  const v = $('nickInput').value.trim();
  if (v.length < 2) { $('nickErr').textContent = 'Tên người chơi phải có ít nhất 2 ký tự.'; return; }
  $('nickErr').textContent = '';
  send({ t: 'set_nick', name: v });
};
if ($('nickInput')) $('nickInput').onkeydown = e => { if (e.key === 'Enter') $('nickSaveBtn').click(); };
if ($('nameTxt')) $('nameTxt').onclick = () => {
  if (!st.profile) return;
  $('nickInput').value = st.profile.name || '';
  $('nickErr').textContent = '';
  $('nickOverlay').classList.remove('hidden');
  setTimeout(() => $('nickInput').focus(), 50);
};

function drawLoginArt(t) {
  const c = $('loginArt'), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  const chars = ['knight', 'sword', 'archer', 'mage', 'assassin', 'priest', 'gunner', 'berserker', 'cryo'];
  chars.forEach((ch, i) => ART.drawChibi(ctx, 36 + i * 56, 130, 1.15, { char: ch, t: t + i, a: i < 4 ? 0.2 : Math.PI - 0.2, seed: i, weapon: i % 5 }));
}

// ======================================================================= lobby
const fmt = n => Math.round(n).toLocaleString('vi-VN');
function gearStats(p) {
  const s = { atk: 0, hp: 0, crit: 0, spd: 0, cdr: 0, gold: 0 };
  const C = st.cfg;
  if (!p || !C) return s;
  for (const slot in C.gearSlots) {
    const it = p.inv.find(i => i.uid === p.eq[slot]);
    if (!it) continue;
    s[C.gearSlots[slot].stat] += it.main;
    for (const k in it.subs) s[k] += it.subs[k];
  }
  return s;
}
function heroMult(p, hid) {
  const C = st.cfg;
  if (!hid || !C || !C.heroes[hid]) return 1;
  const stars = (p && p.heroes && p.heroes[hid]) || 1;
  return C.heroes[hid].mult * (1 + 0.1 * Math.max(0, stars - 1));
}
function eqRarity(slot) {
  const p = st.profile; if (!p) return -1;
  const it = p.inv.find(i => i.uid === p.eq[slot]); return it ? it.r : -1;
}
function itemStatText(it) {
  const C = st.cfg, sd = C.gearSlots[it.slot] || { statName: 'Chỉ số' };
  let s = `+${it.main}% ${sd.statName}`;
  for (const k in it.subs) s += ` · +${it.subs[k]}% ${C.substats[k].name}`;
  return s;
}

function renderLobby() {
  const p = st.profile, C = st.cfg;
  if (!p || !C) return;
  $('goldTxt').textContent = fmt(p.gold);
  $('ticketTxt').textContent = p.tickets;
  $('bestTxt').textContent = fmt(p.power || 0);
  $('nameTxt').textContent = p.name;
  // character cards (crisp anime chibi PNGs!)
  const grid = $('charGrid');
  if (!grid.children.length) {
    for (const key in C.characters) {
      const ch = C.characters[key];
      const d = document.createElement('div');
      d.className = 'char-card'; d.dataset.k = key;
      d.innerHTML = `<img class="hero-png" src="assets/heroes/${key}.png" alt="${ch.name}"><b>${ch.name}</b><small>${ch.role}</small>`;
      d.onclick = () => { send({ t: 'setchar', char: key, hair: st.hair }); localStorage.setItem('cr_char', key); };
      grid.appendChild(d);
    }
  }
  for (const d of grid.children) {
    d.classList.toggle('sel', !st.hero && d.dataset.k === st.char);
  }
  // 56 gacha heroes collection
  const owned = p.heroes || {};
  $('myHeroesTab').textContent = `🌟 Tướng Gacha (${Object.keys(owned).length}/${Object.keys(C.heroes).length})`;
  const hg = $('heroGrid');
  if (!hg.children.length) {
    const list = Object.values(C.heroes).sort((a, b) => b.rankIdx - a.rankIdx || a.id.localeCompare(b.id));
    const MYTHICS = new Set(['h51', 'h52', 'h53', 'h54', 'h55', 'h56']);
    for (const h of list) {
      const d = document.createElement('div');
      d.className = 'char-card'; d.dataset.h = h.id;
      const src = `assets/heroes/${MYTHICS.has(h.id) ? h.id : h.cls}.png`;
      d.innerHTML = `<span class="rank-badge" style="background:${h.color}">${h.rank}</span><span class="star-badge"></span><img class="hero-png" src="${src}" alt="${h.name}"><b>${h.name}</b><small>${C.characters[h.cls].name}</small>`;
      d.onclick = () => {
        if (!(st.profile.heroes && st.profile.heroes[h.id])) return toast('Chưa sở hữu tướng này — hãy vào Triệu Hồi Tướng!');
        send({ t: 'setchar', hero: h.id, hair: null });
      };
      hg.appendChild(d);
    }
  }
  for (const d of hg.children) {
    const stars = owned[d.dataset.h] || 0;
    d.classList.toggle('locked', !stars);
    d.classList.toggle('sel', st.hero === d.dataset.h);
    d.querySelector('.star-badge').textContent = stars ? '★' + stars : '🔒';
  }
  // hair swatches
  const hr = $('hairRow');
  if (!hr.children.length) {
    for (const h of ['', ...st.hairs]) {
      const s = document.createElement('div');
      s.className = 'hair'; s.style.background = h || 'conic-gradient(#ff7a59,#ffd166,#8ce99a,#7bdff2,#b388ff,#ff8fab,#ff7a59)'; s.dataset.h = h;
      s.title = h ? '' : 'Màu gốc của nhân vật';
      s.onclick = () => { send({ t: 'setchar', char: st.char, hero: st.hero, hair: h || null }); localStorage.setItem('cr_hair', h); };
      hr.appendChild(s);
    }
  }
  for (const s of hr.children) s.classList.toggle('sel', s.dataset.h === (st.hair || ''));
  // hero info
  const ch = C.characters[st.char], g = gearStats(p), gh = st.hero ? C.heroes[st.hero] : null;
  const hm = heroMult(p, st.hero);
  $('heroName').textContent = gh ? gh.name : ch.name;
  $('heroHero').textContent = gh ? `· Hạng ${gh.rank} ★${owned[gh.id] || 1} (x${hm.toFixed(2)})` : '· ' + ch.hero;
  if ($('hubHeroImg')) {
    const MYTHICS = new Set(['h51', 'h52', 'h53', 'h54', 'h55', 'h56']);
    $('hubHeroImg').src = `assets/heroes/${gh && MYTHICS.has(gh.id) ? gh.id : st.char}.png`;
    $('hubHeroName').textContent = gh ? `${gh.name} [${gh.rank}]` : `${ch.name} (${ch.hero})`;
  }
  $('heroRole').textContent = gh ? `${ch.name} · ${ch.role}` : ch.role;
  $('heroDesc').textContent = ch.desc;
  const hp = ch.hp * hm * (1 + g.hp / 100), atk = ch.atk * hm * (1 + g.atk / 100), spd = ch.speed * (1 + g.spd / 100), crit = ch.crit * 100 + g.crit;
  const row = (n, v, max, txt) => `<span>${n}</span><div class="bar"><div style="width:${Math.min(100, v / max * 100)}%"></div></div><span>${txt}</span>`;
  $('heroStats').innerHTML = row('Máu', hp, 800, fmt(hp)) + row('Công', atk, 110, atk.toFixed(1)) + row('Tốc chạy', spd, 340, fmt(spd)) +
    row('Chí mạng', crit, 75, crit.toFixed(0) + '%') + (g.cdr ? row('Giảm hồi', g.cdr, 55, g.cdr + '%') : '') + (g.gold ? row('Nhặt vàng', g.gold, 60, '+' + g.gold + '%') : '');
  const ak = gh ? gh.attack : ch.attack, sk1 = gh ? gh.skill : ch.skill, sk2 = gh ? gh.skill2 : ch.skill2;
  $('heroAtk').textContent = ak.name;
  $('heroSkill').innerHTML = `<b style="color:#ff4f8b">${sk1.name}</b> (${sk1.cd}s) — ${sk1.desc}`;
  $('heroSkill2').innerHTML = `<b style="color:#5c7cfa">${sk2.name}</b> (${sk2.cd}s) — ${sk2.desc}`;
  // 6 equipment slots
  const eqBox = $('equipGrid');
  eqBox.innerHTML = '';
  for (const slot in C.gearSlots) {
    const sd = C.gearSlots[slot], it = p.inv.find(i => i.uid === p.eq[slot]);
    const cell = document.createElement('div'); cell.className = 'equip-slot';
    if (it) {
      cell.innerHTML = `<canvas width="76" height="76"></canvas><div><b style="color:${C.rarities[it.r].color}">${it.name}</b><br>+${it.main}% ${sd.statName}</div>`;
      ART.drawItemIcon(cell.querySelector('canvas').getContext('2d'), slot, it.r, 76, 0, it.lv || 0);
    } else cell.innerHTML = `<div class="muted"><b>${sd.name}</b><br>Trống</div>`;
    eqBox.appendChild(cell);
  }
  // hero gacha (E..UUUR sleek jewel chips!)
  const htot = C.heroRanks.reduce((a, b) => a + b.weight, 0);
  $('heroRates').innerHTML = C.heroRanks.map(r => {
    const pct = r.weight / htot * 100;
    const txt = pct < 0.001 ? pct.toFixed(4) : pct < 0.01 ? pct.toFixed(3) : pct < 1 ? parseFloat(pct.toFixed(3)) : parseFloat(pct.toFixed(1));
    return `<span class="wr-chip" style="border-color:${r.color}88"><span class="wr-dot" style="background:${r.color}"></span><span style="color:${r.color}">${r.rank}</span><span class="wr-pct">${txt}%</span></span>`;
  }).join('');
  $('heroPityTxt').textContent = `✦ Bảo hiểm: còn ${C.heroPity - (p.heroPity || 0)} lượt chắc chắn ra S+`;
  const useTk1 = p.tickets >= 1, useTk10 = p.tickets >= 10;
  $('hg1c').textContent = useTk1 ? `🎫 1 vé (đang có ${p.tickets})` : `💰 ${fmt(C.heroCost1)} vàng`;
  $('hg10c').textContent = useTk10 ? `🎫 10 vé (đang có ${p.tickets})` : `💰 ${fmt(C.heroCost10)} vàng`;
  $('hg1').disabled = !useTk1 && p.gold < C.heroCost1;
  $('hg10').disabled = !useTk10 && p.gold < C.heroCost10;
  if (C.vipHeroWeights && $('vipHeroRates')) {
    const vtot = C.vipHeroWeights.reduce((a, b) => a + b, 0);
    $('vipHeroRates').innerHTML = C.heroRanks.map((r, i) => {
      const w = C.vipHeroWeights[i] || 0;
      if (!w) return '';
      const pct = w / vtot * 100;
      const txt = pct < 1 ? parseFloat(pct.toFixed(2)) : parseFloat(pct.toFixed(1));
      return `<span class="wr-chip" style="border-color:${r.color}99"><span class="wr-dot" style="background:${r.color}"></span><span style="color:${r.color}">${r.rank}</span><span class="wr-pct">${txt}%</span></span>`;
    }).join('');
    $('vhg1c').textContent = `${fmt(C.vipHeroCost1)} vàng`; $('vhg10c').textContent = `${fmt(C.vipHeroCost10)} vàng`;
    $('vhg1').disabled = p.gold < C.vipHeroCost1; $('vhg10').disabled = p.gold < C.vipHeroCost10;
  }
  renderInventory();
  renderPetsAndTalents();
  renderQuests();
  renderBossSel();
  updateGachaAgainBtns();
  updateMatchState();
}

function renderPetsAndTalents() {
  const C = st.cfg, p = st.profile;
  if (!C || !p || !C.pets) return;
  const owned = new Set(p.pets || []);
  const pstars = p.petStars || {}, penh = p.petEnh || {};
  const crystals = p.petCrystal || 0;
  if ($('petCrystalTxt')) $('petCrystalTxt').textContent = fmt(crystals);
  if ($('shopCrystalTxt')) $('shopCrystalTxt').textContent = fmt(crystals);
  if ($('petOwnedCount')) $('petOwnedCount').textContent = `${owned.size}/${Object.keys(C.pets).length}`;
  const starMul = [1.0, 1.35, 1.75, 2.25, 3.0];
  // Sort: equipped first -> owned next -> exclusive -> unowned
  const petEntries = Object.entries(C.pets).sort(([idA, dA], [idB, dB]) => {
    const scoreA = (p.pet === idA ? 100 : 0) + (owned.has(idA) ? 50 : 0) + (dA.exclusive ? 10 : 0);
    const scoreB = (p.pet === idB ? 100 : 0) + (owned.has(idB) ? 50 : 0) + (dB.exclusive ? 10 : 0);
    return scoreB - scoreA;
  });
  $('petGrid').innerHTML = petEntries.map(([id, d]) => {
    const has = owned.has(id), eq = p.pet === id;
    const stLv = pstars[id] || (has ? 1 : 0);
    const enh = penh[id] || 0, eCost = 3 + enh * 2;
    const totMul = has ? starMul[Math.min(4, stLv - 1)] * (1 + 0.12 * enh) : 1;
    const lockTxt = d.exclusive ? '👑 Phá Đảo Slotbound' : '🔒 Phó Bản / Trứng';
    const starsHtml = has
      ? `<span style="color:#ffd43b;font-weight:900">${'★'.repeat(stLv)}${'☆'.repeat(5 - stLv)}</span> <b style="color:#ff922b">+${enh}</b> <small style="color:#00f5d4">(x${totMul.toFixed(2)})</small>`
      : `<span class="muted small">${lockTxt}</span>`;
    return `<div class="pet-card${eq ? ' eq' : ''}${d.exclusive ? ' excl' : ''}">
      <img src="assets/pets/${id}.png?v=77" alt="${d.name}" style="filter:${has ? 'drop-shadow(0 4px 8px rgba(0,0,0,.5))' : 'grayscale(0.95) opacity(0.55)'}">
      <div style="font-weight:900;font-size:13px;color:${d.exclusive ? '#ffe066' : '#f6e7c1'}">${d.icon || ''} ${d.name}</div>
      <div style="margin:1px 0">${starsHtml}</div>
      <div class="muted small" style="margin:1px 0 4px;line-height:1.25">${d.desc}</div>
      <div style="display:flex;gap:4px">
        <button class="btn tiny ${eq ? 'alt' : has ? 'gold' : ''}" data-pet="${id}" ${has ? '' : 'disabled'} style="flex:1">${eq ? '❌ Tháo' : has ? '✅ Trang bị' : (d.exclusive ? '👑 Slotbound' : '🔒 Khóa')}</button>
        ${has ? `<button class="btn tiny" data-enhpet="${id}" ${enh >= 20 || crystals < eCost ? 'disabled' : ''} style="flex:1">${enh >= 20 ? 'MAX' : `💎 +1 (${eCost})`}</button>` : ''}
      </div>
    </div>`;
  }).join('');
  $('petGrid').querySelectorAll('[data-pet]').forEach(b => b.onclick = () => send({ t: 'pet', id: b.dataset.pet }));
  $('petGrid').querySelectorAll('[data-enhpet]').forEach(b => b.onclick = () => send({ t: 'enhance_pet', id: b.dataset.enhpet }));
  document.querySelectorAll('[data-pettab]').forEach(b => b.onclick = () => {
    document.querySelectorAll('[data-pettab]').forEach(x => x.classList.toggle('active', x === b));
    if ($('petTabPets')) $('petTabPets').classList.toggle('hidden', b.dataset.pettab !== 'pets');
    if ($('petTabTalents')) $('petTabTalents').classList.toggle('hidden', b.dataset.pettab !== 'talents');
  });

  // Render Shop (Genshin Sidebar + Rarity Card Grid!)
  if ($('shopGrid')) {
    const SHOP_ITEMS = [
      { id: 'pet_egg',      cat: 'crystal', r: 4, ic: '🥚', name: 'Trứng Pet Bí Ẩn',      sub: 'Nở 18 Pet (1★–5★)', cost: 100000 },
      { id: 'crystal_1',    cat: 'crystal', r: 1, ic: '💎', name: 'Tinh Thể Pet ×1',      sub: '+1 Cường Hóa Pet', cost: 3000 },
      { id: 'crystal_10',   cat: 'crystal', r: 3, ic: '💎', name: 'Gói Tinh Thể ×10',     sub: 'Tiết kiệm 10%',    cost: 27000 },
      { id: 'blank_weapon', cat: 'blank',   r: 2, img: 'assets/forge/weapon_0.png', name: 'Phôi Vũ Khí +0',    sub: 'Rèn lên +30', cost: 10000 },
      { id: 'blank_armor',  cat: 'blank',   r: 2, img: 'assets/forge/armor_0.png',  name: 'Phôi Giáp +0',      sub: 'Rèn lên +30', cost: 10000 },
      { id: 'blank_helmet', cat: 'blank',   r: 2, img: 'assets/forge/helmet_0.png', name: 'Phôi Mũ +0',        sub: 'Rèn lên +30', cost: 10000 },
      { id: 'blank_boots',  cat: 'blank',   r: 2, img: 'assets/forge/boots_0.png',  name: 'Phôi Giày +0',      sub: 'Rèn lên +30', cost: 10000 },
      { id: 'blank_ring',   cat: 'blank',   r: 2, img: 'assets/forge/ring_0.png',   name: 'Phôi Nhẫn +0',      sub: 'Rèn lên +30', cost: 10000 },
      { id: 'blank_amulet', cat: 'blank',   r: 2, img: 'assets/forge/amulet_0.png', name: 'Phôi Dây Chuyền',   sub: 'Rèn lên +30', cost: 10000 },
      { id: 'ticket_1',     cat: 'ticket',  r: 1, ic: '🎫', name: 'Vé Triệu Hồi ×1',      sub: 'Quay Tướng',       cost: 1500 },
      { id: 'ticket_10',    cat: 'ticket',  r: 3, ic: '🎫', name: 'Gói Vé ×10',           sub: 'Tiết kiệm 10%',    cost: 13500 },
    ];
    const sf = st.shopCat || 'all';
    const list = SHOP_ITEMS.filter(it => sf === 'all' || it.cat === sf);
    $('shopGrid').innerHTML = list.map(it => {
      const can = p.gold >= it.cost;
      const art = it.img ? `<img class="gi-card-img" src="${it.img}" alt="${it.name}">` : `<span class="gi-card-ic">${it.ic}</span>`;
      return `<div class="gi-card r${it.r}${can ? '' : ' disabled'}" data-shop="${it.id}">
        <div class="gi-card-top">${art}<div class="gi-card-name">${it.name}</div></div>
        <div class="gi-card-foot">💰 ${fmt(it.cost)}</div>
      </div>`;
    }).join('');
    $('shopGrid').querySelectorAll('[data-shop]').forEach(b => b.onclick = () => send({ t: 'shop_buy', id: b.dataset.shop }));
  }

  const tl = p.talents || {};
  $('talentGrid').innerHTML = Object.entries(C.talents).map(([id, d]) => {
    const lv = tl[id] || 0, max = lv >= d.max, cost = d.base + lv * d.step;
    return `<div style="padding:8px;border-radius:14px;background:rgba(14,18,32,.65);border:1.5px solid rgba(211,188,142,.28)">
      <div style="font-weight:900;font-size:13px;color:#f6e7c1">${d.icon} ${d.name} <span style="color:#74d9f7">Lv.${lv}/${d.max}</span></div>
      <div class="muted small" style="margin:2px 0 6px">${d.desc}</div>
      <button class="btn tiny ${max ? '' : 'gold'}" data-tal="${id}" ${max || p.gold < cost ? 'disabled' : ''} style="width:100%">${max ? 'MAX' : `Nâng (${fmt(cost)}g)`}</button>
    </div>`;
  }).join('');
  $('talentGrid').querySelectorAll('[data-tal]').forEach(b => b.onclick = () => send({ t: 'talent', id: b.dataset.tal }));
}

function renderQuests() {
  const C = st.cfg, p = st.profile;
  if (!C || !p || !C.quests) return;
  const qs = p.qstats || {}, cl = new Set(p.qclaimed || []);
  $('questList').innerHTML = C.quests.map(q => {
    const cur = q.stat === 'matches' ? (p.matches || 0) : (qs[q.stat] || 0);
    const done = cur >= q.goal, got = cl.has(q.id);
    return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:14px;background:${got ? 'rgba(14,18,32,.4)' : done ? 'rgba(211,188,142,.24)' : 'rgba(14,18,32,.65)'};border:1.5px solid ${done && !got ? '#f6e7c1' : 'rgba(211,188,142,.25)'}">
      <div><b style="color:#f6e7c1">${q.name}</b> <small class="muted">(${Math.min(cur, q.goal)}/${q.goal})</small><div class="small" style="color:#ffe49e">+${fmt(q.gold)} vàng · +${q.tickets} vé</div></div>
      <button class="btn tiny ${done && !got ? 'gold' : ''}" data-q="${q.id}" ${!done || got ? 'disabled' : ''}>${got ? '✓ Đã nhận' : done ? 'Nhận!' : 'Chưa xong'}</button>
    </div>`;
  }).join('');
  $('questList').querySelectorAll('[data-q]').forEach(b => b.onclick = () => send({ t: 'quest', id: b.dataset.q }));
}

let bossTier = 'normal';
document.querySelectorAll('[data-btier]').forEach(b => b.onclick = () => {
  bossTier = b.dataset.btier;
  document.querySelectorAll('[data-btier]').forEach(x => x.classList.toggle('active', x === b));
  renderBossSel();
});

function renderBossSel() {
  const C = st.cfg, p = st.profile, L = st.lobby;
  if (!C || !p) return;
  const box = $('bossSel');
  const unlock = p.unlock || 10;
  const busy = !!(L && L.ph !== 'idle');
  const curB = C.bosses[st.bossLv - 1];
  if (!curB || st.bossLv > unlock) st.bossLv = Math.max(1, Math.min(st.bossLv, unlock));
  const active = busy ? L.lv + 1 : st.bossLv;
  if (!box.children.length) {
    C.bosses.forEach((b, i) => {
      const el = document.createElement('button');
      el.className = 'boss-btn';
      el.dataset.tier = b.tier || 'normal';
      el.innerHTML = `<img class="boss-thumb" src="assets/bosses/${b.key}.png?v=63" alt="${b.name}" loading="lazy"><b>${b.name}</b><small style="color:${b.color}">${b.diff}</small>`;
      el.onclick = () => {
        if (i + 1 > (st.profile.unlock || 10)) return toast(`Hạ ${C.bosses[i - 1].name} để mở khóa ải này!`);
        if (st.lobby && st.lobby.ph !== 'idle') return;
        st.bossLv = i + 1; localStorage.setItem('cr_boss', i + 1); renderBossSel(); updateMatchState();
      };
      box.appendChild(el);
    });
  }
  [...box.children].forEach((el, i) => {
    const b = C.bosses[i];
    const locked = i + 1 > unlock;
    el.classList.toggle('hidden', (b.tier || 'normal') !== bossTier);
    el.classList.toggle('sel', i + 1 === active);
    el.classList.toggle('locked', locked);
    el.classList.toggle('done', i + 1 < unlock);
    el.title = locked ? `Hạ ${C.bosses[i - 1].name} để mở khóa` : (b.specialDesc ? `${b.specialDesc} | Thắng: +${b.reward[0]}g, +${b.reward[1]} vé` : `Thắng: +${b.reward[0]} vàng, +${b.reward[1]} vé`);
  });
}

function updateMatchState() {
  const L = st.lobby, el = $('matchState'), btn = $('joinBtn'), C = st.cfg;
  if (!L || !C) return;
  const left = Math.max(0, L.tm - (performance.now() - st.lobbyRecv) / 1000);
  if (st.mode === 'slotbound') {
    btn.disabled = false;
    btn.textContent = '🎰 CHƠI SLOTBOUND';
    el.textContent = 'Quay máy 3×3 triệu hồi quân · Hấp thụ nuôi Carry · Tiến hóa Cấp 5 · 20 Đợt + Boss Phán Quyết (+vàng & vé gacha!)';
    return;
  }
  if (st.mode === 'br') {
    const B = L.br || { ph: 'idle', tm: 0, canJoin: true, humans: 0, alive: 0 };
    const bleft = Math.max(0, B.tm - (performance.now() - st.lobbyRecv) / 1000);
    btn.disabled = !B.canJoin;
    btn.textContent = '🔫 VÀO SINH TỒN';
    if (B.ph === 'idle') el.textContent = 'Top 1 nhận +400 vàng & +2 vé gacha · Mỗi mạng +40 vàng';
    else if (B.ph === 'countdown') el.textContent = `Nhảy dù sau ${Math.ceil(bleft)}s — ${B.humans} người chơi (+ Bot đủ 30)`;
    else if (B.ph === 'playing') el.textContent = `Trận Sinh Tồn đang diễn ra (còn ${B.alive} người sống)…`;
    else el.textContent = 'Đang tổng kết trận Sinh Tồn…';
    return;
  }
  btn.textContent = '⚔ VÀO TRẬN';
  const who = L.inMatch.length ? ` (${L.inMatch.map(x => x.n).join(', ')})` : '';
  const rb = C.bosses[L.lv] || C.bosses[0], mine = C.bosses[st.bossLv - 1];
  btn.disabled = !L.canJoin;
  if (L.ph === 'idle') el.textContent = `Thắng ${mine.name}: +${mine.reward[0]} vàng, +${mine.reward[1]} vé`;
  else if (L.ph === 'countdown') el.textContent = `Đánh ${rb.name} sau ${Math.ceil(left)}s — ${L.inMatch.length} người${who}`;
  else if (L.ph === 'playing') el.textContent = `Phòng đang đánh ${rb.name} (Cấp ${L.lv + 1}) — vào hỗ trợ ngay!${who}`;
  else el.textContent = 'Đang tổng kết trận…';
}
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function renderInventory() {
  const p = st.profile, C = st.cfg;
  const f = $('invFilter').value;
  const eq = new Set(Object.values(p.eq));
  const items = p.inv.filter(i => f === 'all' || i.slot === f).sort((a, b) => (b.lv || 0) - (a.lv || 0) || b.r - a.r || b.main - a.main);
  if ($('invCountTxt')) $('invCountTxt').textContent = `🎒 Kho trang bị (${items.length} món)`;
  const grid = $('invGrid');
  grid.innerHTML = '';
  if (!items.length) grid.innerHTML = '<div class="muted small" style="grid-column:1/-1;padding:18px;text-align:center">Kho trống — hãy vào ⚒️ Lò Rèn hoặc 🏪 Cửa Hàng mua Phôi trang bị!</div>';
  for (const it of items) {
    const lv = it.lv || 0, tier = Math.min(5, Math.max(it.r || 0, Math.floor(lv / 5)));
    const sd = C.gearSlots[it.slot] || { statName: '' };
    const d = document.createElement('div');
    d.className = `gi-card r${tier}` + (st.selItem === it.uid ? ' sel' : '');
    d.innerHTML = `
      <div class="gi-card-top">
        <span class="gi-card-lv">+${lv}</span>
        ${eq.has(it.uid) ? '<span class="gi-card-eq">✓ Mặc</span>' : ''}
        <img class="gi-card-img" src="assets/forge/${it.slot}_${tier}.png?v=55" alt="${it.name}">
        <div class="gi-card-name" title="${it.name}">${it.name}</div>
      </div>
      <div class="gi-card-foot">+${it.main}% ${sd.statName}</div>`;
    d.onclick = () => { st.selItem = it.uid; renderInventory(); };
    grid.appendChild(d);
  }
  const it = p.inv.find(i => i.uid === st.selItem);
  const det = $('invDetail');
  updateSalvageBtn();
  // Animate heavy hammer smash + flying molten sparks + anvil shake!
  spawnForgeImpact(res);
  renderForge();
  if (!it) { det.innerHTML = 'Chọn một món đồ để xem chi tiết.'; return; }
  const isEq = eq.has(it.uid);
  det.innerHTML = `<b style="color:${C.rarities[it.r].color};font-size:16px">${it.name}</b> <small>(${C.rarities[it.r].name} · ${(C.gearSlots[it.slot] || {}).name || it.slot})</small><br>${itemStatText(it)}<br>
    <button class="btn tiny" id="eqBtn">${isEq ? 'Tháo ra' : 'Trang bị'}</button>
    <button class="btn tiny alt" id="toForgeBtn">⚒️ Đem Lên Đe Rèn</button>
    ${isEq ? '' : `<button class="btn tiny gold" id="salBtn">Phân giải (+${C.rarities[it.r].salvage} vàng)</button>`}`;
  $('eqBtn').onclick = () => send({ t: 'equip', uid: it.uid });
  $('toForgeBtn').onclick = () => {
    st.forgeUid = it.uid;
    document.querySelector('[data-invtab="forge"]').click();
    // Animate heavy hammer smash + flying molten sparks + anvil shake!
  spawnForgeImpact(res);
  renderForge();
  };
  if (!isEq) $('salBtn').onclick = () => { send({ t: 'salvage', uids: [it.uid] }); st.selItem = null; };
  updateSalvageBtn();
}

// ---- ForgeTax Blacksmith UI (5 dynamic level odds + 10-hit -> 7-hit Rainbow Auto-Frenzy!) ----
let frenzyTimer = null;
function calcForgeOdds(lv) {
  lv = Math.max(0, Math.min(29, lv | 0));
  const shatter = lv <= 4 ? 0 : Math.min(30, Math.max(1, Math.round(30 * Math.pow((lv - 4) / 25, 1.35))));
  const t = lv / 29;
  const great = Math.max(5, Math.round(20 - 15 * t));
  const damage = Math.min(26, Math.round(5 + 21 * Math.pow(t, 1.1)));
  let keep = Math.max(8, Math.round(15 - 5 * t));
  const success = Math.max(14, 100 - (great + keep + damage + shatter));
  keep += 100 - (great + success + keep + damage + shatter);
  return { great, success, keep, damage, shatter };
}

function spawnForgeImpact(res) {
  const hm = $('ftHammer');
  if (hm) { hm.classList.remove('swing'); void hm.offsetWidth; hm.classList.add('swing'); }
  const wrap = $('ftAnvilWrap');
  const big = !!(res && (res.outcome === 'great' || res.shattered || res.frenzyTriggered));
  if (wrap) {
    wrap.classList.remove('shake', 'shake-big'); void wrap.offsetWidth;
    wrap.classList.add(big ? 'shake-big' : 'shake');
  }
  const img = $('ftItemImg');
  if (img && !img.classList.contains('hidden')) {
    img.classList.remove('hit'); void img.offsetWidth; img.classList.add('hit');
  }
  const box = $('ftSparks');
  if (!box) return;
  box.innerHTML = '';
  const ring = document.createElement('div');
  ring.className = 'ft-flash-ring';
  const rc = res && res.shattered ? '#ff4d6d' : (res && res.inFrenzy ? '#00f5d4' : (res && res.outcome === 'great' ? '#fff3bf' : '#ffd43b'));
  ring.style.setProperty('--rc', rc);
  box.appendChild(ring);
  const rainbow = ['#ff4d6d', '#ff922b', '#ffd43b', '#51cf66', '#339af0', '#cc5de8', '#00f5d4'];
  const fire = ['#fff9db', '#ffe066', '#ffa94d', '#ff6b00', '#ff4d00'];
  const cnt = big ? 28 : 20;
  for (let i = 0; i < cnt; i++) {
    const sp = document.createElement('div');
    sp.className = 'ft-spark';
    const ang = -Math.PI * (0.08 + Math.random() * 0.84); // upward/sideways fountain
    const dist = (big ? 85 : 60) + Math.random() * (big ? 95 : 70);
    const sx = Math.cos(ang) * dist;
    const sy = Math.sin(ang) * dist + 28 + Math.random() * 24; // gravity arc
    const deg = Math.atan2(sy, sx) * 180 / Math.PI;
    const col = res && res.shattered ? (i % 2 ? '#ff4d6d' : '#ff8787')
      : (res && res.inFrenzy ? rainbow[i % rainbow.length] : fire[i % fire.length]);
    sp.style.setProperty('--sx', `${sx.toFixed(1)}px`);
    sp.style.setProperty('--sy', `${sy.toFixed(1)}px`);
    sp.style.setProperty('--sa', `${deg.toFixed(1)}deg`);
    sp.style.setProperty('--sc', col);
    sp.style.setProperty('--sd', `${(0.32 + Math.random() * 0.22).toFixed(2)}s`);
    box.appendChild(sp);
  }
}

function showForgeResult(res) {
  const el = $('forgeLog');
  if (el) {
    el.classList.remove('hidden', 'good', 'bad', 'ward');
    const tag = res.inFrenzy ? '🌈 [BẢO HỘ 7 SẮC] ' : '';
    if (res.shattered) {
      el.classList.add('bad');
      el.textContent = `💥 VỠ ĐỒ! ${res.name} ĐÃ VỠ NÁT & MẤT LUÔN PHÔI!`;
      if (st.forgeUid && !st.profile.inv.some(i => i.uid === st.forgeUid)) st.forgeUid = null;
    } else if (res.wardUsed) {
      el.classList.add('ward');
      el.textContent = `🌈🛡️ BÙA BẢO HỘ ĐỠ ĐÒN VỠ! ${res.item.name} AN TOÀN TUYỆT ĐỐI!`;
    } else if (res.outcome === 'great') {
      el.classList.add('good');
      el.textContent = `${tag}🔥 XUẤT SẮC (+${res.newLv - res.oldLv} CẤP)! → ${res.item.name}!`;
    } else if (res.outcome === 'success') {
      el.classList.add('good');
      el.textContent = `${tag}✨ THÀNH CÔNG (+1 Cấp) → ${res.item.name}!`;
    } else if (res.outcome === 'damage') {
      el.classList.add('bad');
      el.textContent = `${tag}🔻 HƯ TỔN (-1 Cấp) → ${res.item.name}!`;
    } else {
      el.textContent = `${tag}⚪ GIỮ NGUYÊN → ${res.item.name} (không đổi cấp).`;
    }
    if (res.frenzyTriggered) {
      toast('🌈 ĐỦ 10 PHÁT! BÙA BẢO HỘ CẦU VỒNG KÍCH HOẠT — TỰ ĐẬP 7 PHÁT LIÊN TỤC KHÔNG VỠ!');
    }
  }
  // Animate heavy hammer smash + flying molten sparks + anvil shake!
  spawnForgeImpact(res);
  renderForge();
  // Auto-hammer during 7-hit Rainbow Protection Frenzy!
  if (frenzyTimer) { clearTimeout(frenzyTimer); frenzyTimer = null; }
  const curIt = st.profile && st.profile.inv.find(i => i.uid === st.forgeUid);
  if (res.frenzyLeft > 0 && curIt && (curIt.lv || 0) < 30) {
    frenzyTimer = setTimeout(() => {
      frenzyTimer = null;
      const latest = st.profile && st.profile.inv.find(i => i.uid === st.forgeUid);
      if (latest && (latest.frenzyLeft || 0) > 0) {
        send({ t: 'forge_strike', uid: st.forgeUid });
      }
    }, 300);
  }
}

function renderForge() {
  const p = st.profile, C = st.cfg;
  if (!p || !C || !$('ftCols')) return;
  const it = p.inv.find(i => i.uid === st.forgeUid) || null;
  const lv = it ? (it.lv || 0) : 0;
  const hits = it ? (it.forgeHits || 0) : 0, frenzy = it ? (it.frenzyLeft || 0) : 0;

  // 10-pip Rainbow Protection Gauge (exact ForgeTax style!)
  const anvil = $('forgeAnvilBox');
  if (anvil) anvil.classList.toggle('rainbow', frenzy > 0);
  $('ftHitsTxt').textContent = frenzy > 0 ? `🌈 BẢO HỘ: ${frenzy}/7` : `${hits} / 10`;
  $('ftPips').innerHTML = Array.from({ length: 10 }, (_, i) => `<span class="ft-pip${(frenzy > 0 || i < hits) ? ' on' : ''}"></span>`).join('');

  // 5-Column ForgeTax Odds Board + Bottom Edge Bar
  const od = calcForgeOdds(lv);
  const shPct = frenzy > 0 ? 0 : od.shatter;
  const kpPct = frenzy > 0 ? (od.keep + od.shatter) : od.keep;
  const cols = [
    { lbl: 'GÃY / VỠ',   pct: shPct,     col: '#ff5c5c' },
    { lbl: 'HƯ TỔN',     pct: od.damage, col: '#ffb84d' },
    { lbl: 'KHÔNG ĐỔI',  pct: kpPct,     col: '#e9ecef' },
    { lbl: 'THÀNH CÔNG', pct: od.success,col: '#74d9f7' },
    { lbl: 'XUẤT SẮC',   pct: od.great,  col: '#ff79c6' },
  ];
  $('ftCols').innerHTML = cols.map(c => `
    <div class="ft-col">
      <div class="ft-col-bar" style="background:${c.col}"></div>
      <div class="ft-col-lbl" style="color:${c.col}">${c.lbl}</div>
      <div class="ft-col-pct">${c.pct.toFixed(1)}%</div>
    </div>`).join('');
  if ($('forgeOddsBar')) {
    $('forgeOddsBar').innerHTML = cols.map(c => `<div style="width:${c.pct}%;background:${c.col}"></div>`).join('');
  }

  // Board Header + High-Detail 3D Gear Sprite on Anvil!
  const sBtn = $('forgeStrikeBtn'), eBtn = $('forgeEquipBtn'), imgEl = $('ftItemImg'), addSlot = $('ftAddSlot');
  if (!it) {
    $('ftName').textContent = 'Chưa đặt trang bị';
    $('ftSub').textContent = 'Nhấn vào ô [ + ] trên đe hoặc chọn đồ trong kho để rèn!';
    $('ftLv').textContent = '+0';
    $('ftTax').textContent = '—';
    if (imgEl) imgEl.classList.add('hidden');
    if (addSlot) addSlot.classList.remove('hidden');
    sBtn.disabled = true; sBtn.textContent = '🔨 ĐẬP BÚA';
    eBtn.disabled = true;
  } else {
    const tax = frenzy > 0 ? 0 : 1000;
    const skinTier = Math.min(5, Math.floor(lv / 5));
    const skinNames = ['Phôi Thô', 'Tôi Luyện', 'Tinh Rèn', 'Đại Sư', 'Thần Thoại', 'Thần Khí Tối Thượng'];
    $('ftName').textContent = it.name;
    $('ftName').style.color = skinTier >= 5 ? '#00f5d4' : C.rarities[it.r].color;
    $('ftSub').innerHTML = `<b>${skinNames[skinTier]}</b> · ${itemStatText(it)}`;
    $('ftLv').textContent = `+${lv}`;
    $('ftTax').textContent = frenzy > 0 ? '0 G (🌈 MIỄN PHÍ)' : `${fmt(tax)} G`;
    if (addSlot) addSlot.classList.add('hidden');
    if (imgEl) {
      imgEl.src = `assets/forge/${it.slot}_${skinTier}.png?v=55`;
      imgEl.classList.remove('hidden');
      imgEl.classList.toggle('wide', it.slot === 'weapon');
    }
    sBtn.disabled = lv >= 30 || frenzy > 0;
    sBtn.textContent = lv >= 30 ? '🌟 ĐÃ TỐI ĐA +30 THẦN KHÍ!' : frenzy > 0 ? `🌈 TỰ ĐẬP KHÔNG VỠ (${frenzy}/7)...` : `🔨 ĐẬP BÚA (${fmt(tax)} G)`;
    const isEq = p.eq[it.slot] === it.uid;
    eBtn.disabled = false;
    eBtn.textContent = isEq ? '✓ Đang mặc' : '✅ Mặc';
    eBtn.onclick = () => send({ t: 'equip', uid: it.uid });
  }

  const pg = $('forgePickGrid');
  pg.innerHTML = '';
  const sorted = [...p.inv].sort((a, b) => (b.lv || 0) - (a.lv || 0) || b.r - a.r || b.uid - a.uid);
  const eq = new Set(Object.values(p.eq));
  if (!sorted.length) pg.innerHTML = '<div class="muted small" style="grid-column:1/-1">Chưa có đồ — hãy mua 1 Phôi Thô (10,000g) ở trên!</div>';
  for (const x of sorted) {
    const d = document.createElement('div');
    d.className = 'inv-item' + (eq.has(x.uid) ? ' eq' : '') + (st.forgeUid === x.uid ? ' sel' : '');
    d.innerHTML = `<canvas width="96" height="96"></canvas><span style="position:absolute;bottom:2px;right:3px;font-size:10px;font-weight:900;color:#ffe066;text-shadow:0 1px 2px #000">+${x.lv || 0}</span>`;
    ART.drawItemIcon(d.querySelector('canvas').getContext('2d'), x.slot, x.r, 96, 0, x.lv || 0);
    d.title = x.name;
    d.onclick = () => { st.forgeUid = x.uid; renderForge(); };
    pg.appendChild(d);
  }
}

document.querySelectorAll('[data-invtab]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-invtab]').forEach(x => x.classList.toggle('active', x === b));
  $('forgePanel').classList.toggle('hidden', b.dataset.invtab !== 'forge');
  $('bagPanel').classList.toggle('hidden', b.dataset.invtab !== 'bag');
});
document.querySelectorAll('[data-invcat]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-invcat]').forEach(x => x.classList.toggle('active', x === b));
  if ($('invFilter')) $('invFilter').value = b.dataset.invcat;
  renderInventory();
});
document.querySelectorAll('[data-shopcat]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-shopcat]').forEach(x => x.classList.toggle('active', x === b));
  st.shopCat = b.dataset.shopcat;
  renderPetsAndTalents();
});
document.querySelectorAll('[data-blank]').forEach(b => b.onclick = () => send({ t: 'buy_blank', slot: b.dataset.blank }));
function openForgePicker() {
  const p = st.profile, C = st.cfg, modal = $('forgePickModal'), grid = $('forgeModalGrid');
  if (!p || !C || !modal || !grid) return;
  const sorted = [...p.inv].sort((a, b) => (b.lv || 0) - (a.lv || 0) || b.r - a.r || b.uid - a.uid);
  const eq = new Set(Object.values(p.eq));
  if (!sorted.length) {
    grid.innerHTML = '<div class="muted" style="grid-column:1/-1;text-align:center;padding:24px">Kho đồ đang trống! Hãy mua Phôi Thô (10,000 G) ở Tiệm Rèn hoặc Cửa Hàng.</div>';
  } else {
    grid.innerHTML = sorted.map(it => {
      const lv = it.lv || 0, tier = Math.min(5, Math.floor(lv / 5)), isEq = eq.has(it.uid);
      const hits = it.forgeHits || 0, fr = it.frenzyLeft || 0;
      const wardBadge = fr > 0 ? `🌈${fr}/7` : `${hits}/10`;
      return `<div class="gi-card r${tier}${st.forgeUid === it.uid ? ' sel' : ''}" data-fpick="${it.uid}">
        <div class="gi-card-top">
          <span class="gi-lv">+${lv}</span>
          ${isEq ? '<span class="gi-eq">✓ Mặc</span>' : ''}
          <img class="gi-card-img" src="assets/forge/${it.slot}_${tier}.png?v=55" alt="${it.name}">
          <div class="gi-card-name">${it.name}</div>
        </div>
        <div class="gi-card-foot">${itemStatText(it)} · 🛡️${wardBadge}</div>
      </div>`;
    }).join('');
    grid.querySelectorAll('[data-fpick]').forEach(el => el.onclick = () => {
      st.forgeUid = +el.dataset.fpick;
      modal.classList.add('hidden');
      renderForge();
    });
  }
  modal.classList.remove('hidden');
}
if ($('ftAddSlot')) $('ftAddSlot').onclick = openForgePicker;
if ($('ftItemImg')) $('ftItemImg').onclick = openForgePicker;
if ($('forgePickClose')) $('forgePickClose').onclick = () => $('forgePickModal').classList.add('hidden');
if ($('forgePickModal')) $('forgePickModal').onclick = e => { if (e.target === $('forgePickModal')) $('forgePickModal').classList.add('hidden'); };

if ($('forgeStrikeBtn')) $('forgeStrikeBtn').onclick = () => { if (st.forgeUid) send({ t: 'forge_strike', uid: st.forgeUid }); };
if ($('ftHammer')) $('ftHammer').onclick = () => { if (st.forgeUid && $('forgeStrikeBtn') && !$('forgeStrikeBtn').disabled) send({ t: 'forge_strike', uid: st.forgeUid }); };
function getSalvageTargets() {
  const p = st.profile, C = st.cfg;
  if (!p || !C) return { uids: [], gold: 0, label: '' };
  const eq = new Set(Object.values(p.eq));
  const mode = $('salvageRarity').value;
  const label = $('salvageRarity').selectedOptions[0].textContent;
  const match = mode.startsWith('<=') ? (r => r <= +mode.slice(2)) : (r => r === +mode);
  const items = p.inv.filter(i => match(i.r) && !eq.has(i.uid));
  const gold = items.reduce((s, i) => s + C.rarities[i.r].salvage, 0);
  return { uids: items.map(i => i.uid), gold, label };
}
function updateSalvageBtn() {
  const { uids, gold } = getSalvageTargets();
  const btn = $('salvageLow');
  if (!btn) return;
  btn.textContent = uids.length ? `Phân tách (${uids.length} · +${fmt(gold)}g)` : 'Phân tách (0)';
  btn.disabled = !uids.length;
}
$('invFilter').onchange = renderInventory;
$('salvageRarity').onchange = updateSalvageBtn;
$('salvageLow').onclick = () => {
  const { uids, gold, label } = getSalvageTargets();
  if (!uids.length) return toast(`Không có đồ nào thuộc nhóm "${label}" để phân tách.`);
  if (confirm(`Phân tách ${uids.length} món [${label}] để nhận +${fmt(gold)} vàng?\n(Đồ đang trang bị sẽ được giữ nguyên)`)) {
    send({ t: 'salvage', uids });
    st.selItem = null;
  }
};

function renderLB() {
  const p = st.profile, lb = st.lb || {};
  const myCard = $('myPowerCard');
  if (myCard && p && p.powerDetail) {
    const d = p.powerDetail;
    myCard.innerHTML = `<div><div class="small muted">LỰC CHIẾN CỦA BẠN</div><div class="mpc-total">⚡ ${fmt(d.total)}</div></div>
      <div class="mpc-parts">
        <span>🦸 Tướng: ${fmt(d.heroes)} (${d.heroCount})</span>
        <span>⚒️ Trang bị: ${fmt(d.gear)} (${d.eqCount}/6 mặc)</span>
        <span>🐾 Pet: ${fmt(d.pet)}</span>
        <span>✨ Phú: ${fmt(d.talent)}</span>
      </div>`;
  }
  const rows = lb.powerLB || [];
  const myName = p ? (p.name || '').toLowerCase() : '';
  const li = (e, i) => {
    const medal = i < 3 ? ['🥇', '🥈', '🥉'][i] : `#${i + 1}`;
    const isMe = myName && (e.name || '').toLowerCase() === myName;
    const gearTxt = e.eqCount ? `⚒️ ${e.eqCount}/6 đồ (Max +${e.eqMaxLv})` : `🎒 ${e.invCount} đồ`;
    const petTxt = e.petLabel ? ` · ${e.petLabel}` : '';
    return `<li class="${isMe ? 'me' : ''}">
      <div class="lb-left">
        <div class="lb-name">${medal} ${esc(e.name)}</div>
        <div class="lb-meta">🦸 ${e.heroCount} tướng (${esc(e.topHero)}) · ${gearTxt}${esc(petTxt)}</div>
      </div>
      <div class="lb-val">⚡ ${fmt(e.power)}</div>
    </li>`;
  };
  if ($('lbPower')) {
    $('lbPower').innerHTML = rows.length ? rows.map(li).join('') : '<li class="muted">Chưa có cao thủ nào. Hãy là người đầu tiên!</li>';
  }
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

document.querySelectorAll('.tab').forEach(b => b.onclick = () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === b));
  for (const t of ['gacha', 'inv', 'shop', 'pet', 'quest', 'lb']) $('tab-' + t).classList.toggle('hidden', t !== b.dataset.tab);
  if ($('hubModal')) $('hubModal').dataset.room = b.dataset.tab;
  if ($('hubModalTitle') && HUB_TITLES[b.dataset.tab]) $('hubModalTitle').textContent = HUB_TITLES[b.dataset.tab];
  if (b.dataset.tab === 'lb') send({ t: 'lb' });
});
$('codeBtn').onclick = () => {
  const v = $('codeInput').value.trim();
  if (!v) return toast('Hãy nhập mã quà tặng!');
  send({ t: 'code', code: v });
  $('codeInput').value = '';
};
// ---- Gunny-style Floating Island Town Hub navigation ----
const HUB_TITLES = {
  battle: '⚔️ Phòng Game · Chọn Boss & 5 Chế Độ Chơi',
  br:     '🎈 Ải Viễn Chinh · Đấu Trường Sinh Tồn 30 Người',
  hero:   '🏰 Điện Anh Hùng · Chọn Tướng & Màu Tóc',
  gacha:  '🎰 Đài Triệu Hồi · 56 Tướng (E → UUUR)',
  inv:    '⚒️ Tiệm Rèn (ForgeTax) & Kho Đồ',
  shop:   '🏪 Cửa Hàng Vật Phẩm · Tinh Thể Pet & Phôi Rèn Đồ',
  pet:    '🐾 Nông Trại Pet (1★–5★ + Cường Hóa) & Thiên Phú',
  quest:  '📜 Hội Quán Nhiệm Vụ & Nhập Giftcode',
  lb:     '🏆 Đài Vinh Quang · Bảng Xếp Hạng',
};
function openHub(which) {
  if (which === 'slotbound') {
    closeHub();
    showScreen('slot');
    window.SLOT && window.SLOT.start({ send, toast, onExit: () => showScreen('lobby') });
    return;
  }
  const modal = $('hubModal');
  if (!modal) return;
  modal.dataset.room = which;
  $('hubModalTitle').textContent = HUB_TITLES[which] || 'Chibi Raid';
  const showHeroes = which === 'hero';
  const showBattle = which === 'battle' || which === 'br';
  const showTabs = !showHeroes && !showBattle;
  $('panelHeroes').classList.toggle('hidden', !showHeroes);
  $('panelBattle').classList.toggle('hidden', !showBattle);
  $('panelTabs').classList.toggle('hidden', !showTabs);
  if (which === 'br') setMode('br');
  else if (which === 'battle' && st.mode === 'br') setMode('raid');
  if (showTabs) {
    document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x.dataset.tab === which));
    for (const t of ['gacha', 'inv', 'shop', 'pet', 'quest', 'lb']) $('tab-' + t).classList.toggle('hidden', t !== which);
    if (which === 'lb') send({ t: 'lb' });
  }
  modal.classList.remove('hidden');
}
function closeHub() { $('hubModal') && $('hubModal').classList.add('hidden'); }
document.querySelectorAll('[data-hub]').forEach(b => b.onclick = () => openHub(b.dataset.hub));
$('hubModalClose').onclick = closeHub;
$('hubModal').onclick = e => { if (e.target === $('hubModal')) closeHub(); };
$('hubQuickPlay').onclick = () => openPreMatch();
addEventListener('keydown', e => {
  if (e.code === 'Escape' && st.screen === 'lobby') {
    if (!$('preMatchOverlay').classList.contains('hidden')) $('preMatchOverlay').classList.add('hidden');
    else closeHub();
  }
});

// ---- Pre-Match Hero Select Modal ----
let pmTab = 'all';
const PM_MYTHICS = new Set(['h51', 'h52', 'h53', 'h54', 'h55', 'h56']);
function launchSelectedMatch() {
  if (TOUCH) {
    const el = document.documentElement;
    try { const r = (el.requestFullscreen || el.webkitRequestFullscreen || (() => {})).call(el); if (r && r.catch) r.catch(() => {}); } catch (e) { /* iOS: not supported */ }
    try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* optional */ }
  }
  $('preMatchOverlay').classList.add('hidden');
  closeHub();
  if (st.mode === 'slotbound') {
    showScreen('slot');
    window.SLOT && window.SLOT.start({ send, toast, onExit: () => showScreen('lobby') });
    return;
  }
  send(st.mode === 'br' ? { t: 'br_join' } : { t: 'join', lv: st.bossLv, mode: st.mode });
}
function renderPreMatch() {
  const C = st.cfg, p = st.profile;
  if (!C || !p) return;
  const owned = p.heroes || {};
  const modeNames = {
    raid: `⚔️ Săn Boss — ${(C.bosses[st.bossLv - 1] || C.bosses[0]).name} (Màn ${st.bossLv})`,
    br: '🔫 Đấu Trường Sinh Tồn (30 Người)',
    endless: '♾ Chế Độ Vô Tận (Endless)',
    bossrush: '👹 Liên Hoàn Boss (10 Boss)',
    defense: '🏰 Thủ Thành Thánh Tinh',
  };
  $('pmModeTxt').textContent = modeNames[st.mode] || '⚔️ Săn Boss';
  // Left preview of currently selected hero
  const ch = C.characters[st.char], g = gearStats(p), gh = st.hero ? C.heroes[st.hero] : null;
  const hm = heroMult(p, st.hero);
  $('pmImg').src = `assets/heroes/${gh && PM_MYTHICS.has(gh.id) ? gh.id : st.char}.png`;
  $('pmName').textContent = gh ? gh.name : ch.name;
  $('pmRank').textContent = gh ? `Hạng ${gh.rank} · ★${owned[gh.id] || 1} (x${hm.toFixed(2)})` : `${ch.hero} · ${ch.role}`;
  const hp = Math.round(ch.hp * hm * (1 + g.hp / 100));
  const atk = (ch.atk * hm * (1 + g.atk / 100)).toFixed(1);
  const spd = Math.round(ch.speed * (1 + g.spd / 100));
  const crit = Math.round(ch.crit * 100 + g.crit);
  $('pmStats').textContent = `❤️ ${fmt(hp)} · ⚔️ ${atk} · 👟 ${spd} · 🎯 ${crit}%`;
  const sk1 = gh ? gh.skill : ch.skill, sk2 = gh ? gh.skill2 : ch.skill2;
  $('pmSkills').innerHTML = `<div><b style="color:#ff4f8b">Chiêu 1 (E): ${sk1.name}</b> (${sk1.cd}s)<br><span class="muted">${sk1.desc}</span></div><div><b style="color:#5c7cfa">Chiêu 2 (R): ${sk2.name}</b> (${sk2.cd}s)<br><span class="muted">${sk2.desc}</span></div>`;
  // Right grid
  const grid = $('pmGrid');
  grid.innerHTML = '';
  const gachaList = Object.values(C.heroes).filter(h => owned[h.id]).sort((a, b) => b.rankIdx - a.rankIdx || a.id.localeCompare(b.id));
  if (pmTab === 'all' || pmTab === 'gacha') {
    for (const h of gachaList) {
      const d = document.createElement('div');
      d.className = 'pm-card' + (st.hero === h.id ? ' sel' : '');
      const src = `assets/heroes/${PM_MYTHICS.has(h.id) ? h.id : h.cls}.png`;
      d.innerHTML = `<span class="rank-badge" style="background:${h.color}">${h.rank}</span><span class="star-badge">★${owned[h.id]}</span><img src="${src}" alt="${h.name}"><b>${h.name}</b><small>${C.characters[h.cls].name}</small>`;
      d.onclick = () => {
        st.hero = h.id; st.char = h.cls;
        send({ t: 'setchar', hero: h.id, hair: null });
        renderPreMatch();
      };
      grid.appendChild(d);
    }
  }
  if (pmTab === 'all' || pmTab === 'base') {
    for (const key in C.characters) {
      const bc = C.characters[key];
      const d = document.createElement('div');
      d.className = 'pm-card' + (!st.hero && st.char === key ? ' sel' : '');
      d.innerHTML = `<img src="assets/heroes/${key}.png" alt="${bc.name}"><b>${bc.name}</b><small>${bc.hero}</small>`;
      d.onclick = () => {
        st.hero = null; st.char = key;
        send({ t: 'setchar', char: key, hair: st.hair });
        localStorage.setItem('cr_char', key);
        renderPreMatch();
      };
      grid.appendChild(d);
    }
  }
}
function openPreMatch() {
  if (st.mode === 'slotbound') { launchSelectedMatch(); return; }
  renderPreMatch();
  $('preMatchOverlay').classList.remove('hidden');
}
$('pmCancel').onclick = () => $('preMatchOverlay').classList.add('hidden');
$('pmConfirm').onclick = launchSelectedMatch;
document.querySelectorAll('[data-pmtab]').forEach(b => b.onclick = () => {
  pmTab = b.dataset.pmtab;
  document.querySelectorAll('[data-pmtab]').forEach(x => x.classList.toggle('active', x === b));
  renderPreMatch();
});
$('joinBtn').onclick = () => openPreMatch();
const EXTRA_MODES = {
  endless: '<b>♾ Chế độ Vô Tận (Endless)</b><div class="muted small">Quái &amp; Boss ra liên tục không hồi kết (mỗi 45s ra 1 Boss mạnh hơn). Cày cấp 40 Tiến Hóa và kiếm vàng không giới hạn!</div>',
  bossrush: '<b>👹 Liên Hoàn Boss (Boss Rush)</b><div class="muted small">Không có quái nhỏ — hạ liên tiếp 10 con Boss liên hoàn! Hạ mỗi Boss hồi 40% máu &amp; thưởng vàng cực lớn!</div>',
  defense: '<b>🏰 Thủ Thành Thánh Tinh (Base Defense)</b><div class="muted small">Bảo vệ Thánh Tinh giữa đấu trường (1500 HP) trước làn sóng quái &amp; Quái Tinh Anh cho đến khi hạ gục Boss cuối!</div>',
  slotbound: '<b>🎰 Slotbound — Máy Quay 3×3 Thủ Thành</b><div class="muted small">Quay máy 3×3 (8 hàng ngang/dọc/chéo) triệu hồi tướng · 🔒 Khóa Carry &amp; ⚡ Hấp Thụ nuôi cấp · 🌟 Tiến hóa 2 nhánh Chuyển Chức ở Cấp 5 · ⚠️ Đợt 5/10/15/20 Boss Phán Quyết (lọt thành thua ngay!) · Kiếm tới +3,800 vàng &amp; +6 vé gacha!</div>',
};
function setMode(m) {
  st.mode = ['raid', 'br', 'endless', 'bossrush', 'defense', 'slotbound'].includes(m) ? m : 'raid';
  localStorage.setItem('cr_mode', st.mode);
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === st.mode));
  $('raidBox').classList.toggle('hidden', st.mode !== 'raid');
  $('brBox').classList.toggle('hidden', st.mode !== 'br');
  const ex = $('extraModeBox');
  if (ex) {
    ex.classList.toggle('hidden', !EXTRA_MODES[st.mode]);
    if (EXTRA_MODES[st.mode]) ex.innerHTML = EXTRA_MODES[st.mode];
  }
  updateMatchState();
}
document.querySelectorAll('.mode-btn').forEach(b => b.onclick = () => setMode(b.dataset.mode));
setMode(st.mode);
$('hg1').onclick = () => { st.lastGachaVip = false; send({ t: 'gacha_hero', n: 1, ticket: (st.profile && st.profile.tickets >= 1) ? 1 : 0 }); };
$('hg10').onclick = () => { st.lastGachaVip = false; send({ t: 'gacha_hero', n: 10, ticket: (st.profile && st.profile.tickets >= 10) ? 1 : 0 }); };
$('vhg1').onclick = () => { st.lastGachaVip = true; send({ t: 'gacha_hero', n: 1, vip: 1 }); };
$('vhg10').onclick = () => { st.lastGachaVip = true; send({ t: 'gacha_hero', n: 10, vip: 1 }); };
function updateGachaAgainBtns() {
  const p = st.profile, C = st.cfg;
  if (!p || !C || !$('gachaAgain1')) return;
  const vip = !!st.lastGachaVip;
  const b1 = $('gachaAgain1'), b10 = $('gachaAgain10');
  b1.className = vip ? 'wish-btn gold' : 'wish-btn';
  b10.className = vip ? 'wish-btn mythic' : 'wish-btn gold';
  if (vip) {
    b1.querySelector('b').textContent = '👑 Triệu Hồi Tiếp ×1';
    b10.querySelector('b').textContent = '👑 Triệu Hồi Tiếp ×10';
    $('gachaAgain1c').textContent = `💰 ${fmt(C.vipHeroCost1)} vàng (có ${fmt(p.gold)})`;
    $('gachaAgain10c').textContent = `💰 ${fmt(C.vipHeroCost10)} vàng`;
    b1.disabled = p.gold < C.vipHeroCost1;
    b10.disabled = p.gold < C.vipHeroCost10;
  } else {
    const tk1 = p.tickets >= 1, tk10 = p.tickets >= 10;
    b1.querySelector('b').textContent = '✨ Triệu Hồi Tiếp ×1';
    b10.querySelector('b').textContent = '🌟 Triệu Hồi Tiếp ×10';
    $('gachaAgain1c').textContent = tk1 ? `🎫 1 vé (có ${p.tickets})` : `💰 ${fmt(C.heroCost1)} vàng`;
    $('gachaAgain10c').textContent = tk10 ? `🎫 10 vé (có ${p.tickets})` : `💰 ${fmt(C.heroCost10)} vàng`;
    b1.disabled = !tk1 && p.gold < C.heroCost1;
    b10.disabled = !tk10 && p.gold < C.heroCost10;
  }
}
if ($('gachaAgain1')) $('gachaAgain1').onclick = () => {
  if (st.lastGachaVip) send({ t: 'gacha_hero', n: 1, vip: 1 });
  else send({ t: 'gacha_hero', n: 1, ticket: (st.profile && st.profile.tickets >= 1) ? 1 : 0 });
};
if ($('gachaAgain10')) $('gachaAgain10').onclick = () => {
  if (st.lastGachaVip) send({ t: 'gacha_hero', n: 10, vip: 1 });
  else send({ t: 'gacha_hero', n: 10, ticket: (st.profile && st.profile.tickets >= 10) ? 1 : 0 });
};
document.querySelectorAll('[data-ctab]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-ctab]').forEach(x => x.classList.toggle('active', x === b));
  $('charGrid').classList.toggle('hidden', b.dataset.ctab !== 'base');
  $('heroGrid').classList.toggle('hidden', b.dataset.ctab !== 'gacha');
});
document.querySelectorAll('[data-wbanner]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-wbanner]').forEach(x => x.classList.toggle('active', x === b));
  $('wishBannerStd').classList.toggle('hidden', b.dataset.wbanner !== 'std');
  $('wishBannerVip').classList.toggle('hidden', b.dataset.wbanner !== 'vip');
});
if ($('stdRateToggle')) $('stdRateToggle').onclick = () => $('heroRates').classList.toggle('hidden');
if ($('vipRateToggle')) $('vipRateToggle').onclick = () => $('vipHeroRates').classList.toggle('hidden');

// animated lobby canvases (only draw when visible + throttle DOM updates to 2 Hz!)
let lastMatchUiT = 0;
function lobbyAnim(t) {
  if (st.screen === 'login') drawLoginArt(t);
  else if (st.screen === 'lobby' && st.cfg) {
    const modalOpen = !$('hubModal').classList.contains('hidden');
    if (modalOpen && $('panelBattle') && !$('panelBattle').classList.contains('hidden')) {
      const c = $('heroCanvas'), ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);
      const swing = (t % 2.4) < 0.25 ? (t % 2.4) / 0.25 : 0;
      const gh = st.hero ? st.cfg.heroes[st.hero] : null;
      ART.drawChibi(ctx, 115, 184, 2.45, { char: st.char, heroId: gh && gh.id, style: gh && gh.style, rankIdx: gh ? gh.rankIdx : 0, hair: st.hair, t, a: 0.35, atkT: swing, weapon: eqRarity('weapon'), armor: eqRarity('armor') });
    }
    if (t - lastMatchUiT > 0.5) { lastMatchUiT = t; updateMatchState(); }
  }
  requestAnimationFrame(ts => lobbyAnim(ts / 1000));
}
const iconCache = {};
function icon(slot, r) {
  const k = slot + r;
  if (!iconCache[k] || !ART.gearReady()) {
    const c = document.createElement('canvas'); c.width = c.height = 96; ART.drawItemIcon(c.getContext('2d'), slot, r, 96);
    if (ART.gearReady()) iconCache[k] = c;
    return c;
  }
  return iconCache[k];
}
setTimeout(() => { if (st.profile) renderLobby(); }, 450);
function drawBannerIcons(gx, t) {
  const list = [['weapon', 4], ['armor', 3], ['helmet', 4], ['boots', 3], ['ring', 4], ['amulet', 3]];
  list.forEach(([s, r], i) => gx.drawImage(icon(s, r), 130 + i * 37, 20 + Math.sin(t * 2 + i) * 6, 44, 44));
}

// ======================================================================= gacha overlay
function showGacha(items) {
  const C = st.cfg;
  const box = $('gachaCards');
  box.innerHTML = '';
  $('gachaTitle').textContent = items.length > 1 ? 'Kết quả Quay x10' : 'Kết quả Quay';
  items.forEach((it, i) => {
    const rc = C.rarities[it.r].color;
    const d = document.createElement('div');
    d.className = 'gcard r' + it.r;
    d.style.setProperty('--rc', rc);
    d.innerHTML = `<div class="back">?</div><div class="front"><canvas width="144" height="144"></canvas><div class="rname">${C.rarities[it.r].name}</div><div class="iname">${it.name}</div><div class="istat">${itemStatText(it)}</div></div>`;
    ART.drawItemIcon(d.querySelector('canvas').getContext('2d'), it.slot, it.r, 144, 0.3);
    box.appendChild(d);
    setTimeout(() => d.classList.add('flip'), 300 + i * 170);
  });
  const best = Math.max(...items.map(i => i.r));
  if (best >= 3) setTimeout(() => {
    const f = document.createElement('div'); f.className = 'flash'; f.style.background = C.rarities[best].color;
    document.body.appendChild(f); setTimeout(() => f.remove(), 900);
  }, 300 + items.length * 170);
  $('gachaOverlay').classList.remove('hidden');
}
function showHeroGacha(pulls) {
  const C = st.cfg, box = $('gachaCards');
  box.innerHTML = '';
  $('gachaTitle').textContent = pulls.length > 1 ? '✦ KẾT QUẢ TRIỆU HỒI ×10 ✦' : '✦ KẾT QUẢ TRIỆU HỒI TƯỚNG ✦';
  const MYTHICS = new Set(['h51', 'h52', 'h53', 'h54', 'h55', 'h56']);
  // Sort highest rarity on the left -> lower rarity on the right (just like Genshin 10-pull!)
  const ordered = [...pulls].sort((a, b) => C.heroes[b.id].rankIdx - C.heroes[a.id].rankIdx);
  ordered.forEach((pl, i) => {
    const h = C.heroes[pl.id];
    const tierCls = h.rankIdx >= 8 ? 't-mythic' : h.rankIdx >= 5 ? 't-gold' : h.rankIdx >= 3 ? 't-purple' : 't-blue';
    const starCnt = h.rankIdx >= 8 ? 6 : h.rankIdx >= 5 ? 5 : h.rankIdx >= 3 ? 4 : 3;
    const src = `assets/heroes/${MYTHICS.has(h.id) ? h.id : h.cls}.png`;
    const slot = document.createElement('div');
    slot.className = `wish-slot ${tierCls}`;
    slot.style.animationDelay = `${i * 85}ms`;
    const convTxt = pl.isNew ? '' : (pl.dupGold ? `+${fmt(pl.dupGold)}g` : `★${pl.stars} ↑`);
    slot.innerHTML = `
      <div class="wish-beam"></div>
      ${pl.isNew ? '<span class="wish-new">New</span>' : ''}
      <div class="wish-arch">
        <div class="wish-inner">
          <div class="wish-glint">✦</div>
          <img class="wish-img" src="${src}" alt="${h.name}">
          <div class="wish-meta">
            <span class="wish-rank" style="background:${h.color}">${h.rank}</span>
            <div class="wish-name" title="${h.name}">${h.name}</div>
            <div class="wish-stars">${'★'.repeat(Math.min(5, starCnt))}</div>
          </div>
        </div>
      </div>
      ${convTxt ? `<div class="wish-conv">${convTxt}</div>` : ''}`;
    box.appendChild(slot);
  });
  const best = Math.max(...pulls.map(pl => C.heroes[pl.id].rankIdx));
  if (best >= 5) {
    const f = document.createElement('div'); f.className = 'flash'; f.style.background = C.heroRanks[best].color;
    document.body.appendChild(f); setTimeout(() => f.remove(), 750);
  }
  updateGachaAgainBtns();
  $('gachaOverlay').classList.remove('hidden');
}
$('gachaClose').onclick = () => $('gachaOverlay').classList.add('hidden');

// ======================================================================= results overlay
function showResults(m) {
  const C = st.cfg;
  const me = m.results.find(r => r.id === m.you);
  const place = m.results.indexOf(me) + 1;
  const boss = C.bosses[m.level];
  $('resTitle').textContent = m.win ? `🏆 CHIẾN THẮNG! Đã hạ ${boss.name}` : `💀 THẤT BẠI — ${boss.name} quá mạnh!`;
  $('resPlace').textContent = (place === 1 ? '🥇 TOP 1' : place === 2 ? '🥈 TOP 2' : place === 3 ? '🥉 TOP 3' : `Hạng ${place}`) + ` · ⏱ ${mmss(m.time)}`;
  $('resBody').innerHTML = m.results.map((r, i) => `<tr class="${r.id === m.you ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)} <small class="muted">${C.characters[r.char].name}</small></td><td><b>${fmt(r.score)}</b></td><td>${r.kills}</td><td>${fmt(r.dmg)}</td><td>${fmt(r.heal)}</td><td>${r.deaths}</td></tr>`).join('');
  const w = m.reward;
  $('resReward').innerHTML = w ? `<div><i class="coin"></i> Nhặt được: ${fmt(w.pickedGold)}</div><div>Thưởng điểm: +${fmt(w.scoreGold)}</div>${w.winGold ? `<div class="rec">🎁 Rương kho báu: +${fmt(w.winGold)} vàng</div>` : ''}${w.placeGold ? `<div>Thưởng hạng: +${fmt(w.placeGold)}</div>` : ''}
    <div><b>Tổng: +${fmt(w.gold)} vàng</b></div>${w.tickets ? `<div><i class="ticket"></i> +${w.tickets} vé gacha</div>` : ''}${w.crystals ? `<div style="color:#74d9f7">💎 +${w.crystals} Tinh Thể Cường Hóa Pet</div>` : ''}${w.petDrop ? `<div class="rec" style="color:#00f5d4">🐾 RƠI PET PHÓ BẢN: <b>${w.petDrop.name} ${'★'.repeat(w.petDrop.stars)}</b>${w.petDrop.status === 'new' ? ' (MỚI!)' : w.petDrop.status === 'dup_gold' ? ' (Đã Max 5★ → +3,000g!)' : ` → Nâng lên ${'★'.repeat(w.petDrop.newStars)}!`}</div>` : ''}${w.unlocked ? `<div class="rec">🔓 Mở khóa boss cấp ${w.unlocked}: ${C.bosses[w.unlocked - 1].name}!</div>` : ''}${w.record ? '<div class="rec">🏆 Lọt top mọi thời đại!</div>' : ''}` : '';
  $('resultsOverlay').classList.remove('hidden');
}
function showBRResults(r) {
  $('resTitle').textContent = r.place === 1 ? '🏆 CHIẾN THẮNG SINH TỒN!' : `💀 BỊ HẠ — Hạng #${r.place}/${r.total}`;
  $('resPlace').textContent = (r.place === 1 ? '🥇 TOP 1' : `Hạng #${r.place}`) + ` · ☠ ${r.kills} mạng · ⏱ ${mmss(r.time)}`;
  $('resBody').innerHTML = `<tr class="me"><td>#${r.place}</td><td>${esc(r.name)} <small class="muted">Sinh Tồn</small></td><td><b>${r.kills} mạng</b></td><td>${r.kills}</td><td>${fmt(r.dmg)}</td><td>—</td><td>${r.place === 1 ? 0 : 1}</td></tr>`;
  $('resReward').innerHTML = `<div>Hạ địch: +${fmt(r.killGold)} vàng</div>${r.placeGold ? `<div class="rec">Thưởng hạng #${r.place}: +${fmt(r.placeGold)} vàng</div>` : ''}
    <div><b>Tổng: +${fmt(r.gold)} vàng</b></div>${r.tickets ? `<div><i class="ticket"></i> +${r.tickets} vé gacha</div>` : ''}`;
  $('resultsOverlay').classList.remove('hidden');
}
$('resBack').onclick = () => {
  $('resultsOverlay').classList.add('hidden');
  if (st.screen === 'game' || st.screen === 'br') { send({ t: 'leave' }); showScreen('lobby'); }
};
$('leaveBtn').onclick = () => {
  if (confirm('Rời trận? Vàng đã nhặt được giữ lại, nhưng bạn không nhận thưởng xếp hạng.')) { send({ t: 'leave' }); showScreen('lobby'); }
};
$('brLeaveBtn').onclick = () => {
  if (confirm('Rời trận Sinh Tồn?')) { send({ t: 'leave' }); showScreen('lobby'); }
};

// ======================================================================= GAME
const G = (() => {
  const cv = $('cv'), ctx = cv.getContext('2d', { alpha: false });
  let W = 0, H = 0, dpr = 1, zoom = 1, baseZoom = 1, zoomMul = 1, letterbox = 0, startCineAt = 0, lastPhase = '', bg = null;
  let lowFx = localStorage.getItem('cr_lowfx') !== '0'; // default ON for locked 60 FPS!
  window._CR_LOWFX = lowFx;
  let fpsAvg = 60, fpsFrames = 0, fpsAcc = 0;
  let S = null;                       // latest snapshot
  const disp = new Map();             // entity key -> smoothed display state
  const projTrack = new Map();
  const lastAtk = new Map();          // player id -> {t, a}
  const dashTrail = new Map();
  const nums = [], parts = [], rings = [], trails = [], bolts = [], lasers = [];
  const banners = [];
  let cam = { x: 1200, y: 800 }, shakeT = 0, hurtFlash = 0, now = 0, coinPulse = 0, xpPulse = 0, chestDrop = 0, chestOpen = 0, goldFlash = 0;
  // Pre-baked radial glow sprite cache (10x faster than per-frame createRadialGradient!)
  const glowCache = {};
  function drawGlow(x, y, r, col, alpha = 1) {
    let sp = glowCache[col];
    if (!sp) {
      sp = document.createElement('canvas'); sp.width = 48; sp.height = 48;
      const gctx = sp.getContext('2d');
      const g = gctx.createRadialGradient(24, 24, 1, 24, 24, 24);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, col); g.addColorStop(1, 'rgba(0,0,0,0)');
      gctx.fillStyle = g; gctx.fillRect(0, 0, 48, 48);
      glowCache[col] = sp;
    }
    const prevA = ctx.globalAlpha;
    ctx.globalAlpha = prevA * alpha;
    ctx.drawImage(sp, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = prevA;
  }
  // input
  const keys = {};
  let mouse = { x: 0, y: 0, down: false, moved: -1e9 }, dashSeq = 0, skSeq = 0, sk2Seq = 0, aim = 0, aimPt = { x: 0, y: 0 }, autoFire = true;
  const bot = { t: 0, mx: 0, my: 0, dash: 0, sk: 0 };

  function resize() {
    dpr = lowFx ? 1 : Math.min(window.devicePixelRatio || 1, 1.25);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    baseZoom = Math.max(TOUCH ? 0.72 : 0.6, Math.min(1.3, Math.min(W / 1280, H / 760)));
    zoom = baseZoom * zoomMul;
  }
  addEventListener('resize', resize);

  function reset() {
    disp.clear(); projTrack.clear(); lastAtk.clear(); dashTrail.clear();
    nums.length = parts.length = rings.length = trails.length = banners.length = bolts.length = lasers.length = 0;
    lvlKey = ''; $('lvlUp').classList.add('hidden');
    zoomMul = 1; zoom = baseZoom; letterbox = 0; startCineAt = 0; lastPhase = '';
    chestDrop = 0; chestOpen = 0; goldFlash = 0; shakeT = 0; hurtFlash = 0; coinPulse = 0; xpPulse = 0;
    window.__ch = null; window.__me = null;
    S = null;
  }

  // ---------------------------------------------------------------- snapshot & fx
  function onSnap(s) {
    const t = performance.now() / 1000;
    s.recv = t;
    for (const pr of s.pr) {
      const tr = projTrack.get(pr[0]);
      if (tr) { const dt = Math.max(0.02, t - tr.t); tr.vx = (pr[2] - tr.x) / dt; tr.vy = (pr[3] - tr.y) / dt; tr.x = pr[2]; tr.y = pr[3]; tr.t = t; tr.seen = t; }
      else projTrack.set(pr[0], { x: pr[2], y: pr[3], vx: 0, vy: 0, t, seen: t, born: t });
    }
    for (const [k, v] of projTrack) if (t - v.seen > 0.3) projTrack.delete(k);
    for (const f of s.fx) fx(f);
    window.__ch = s.ch;   // exposed for automated tests
    window.__me = s.p.find(q => q.i === st.id);
    window.__cn = s.cn;
    S = s;
  }

  const MOB_COL = ['#7ee081', '#5fbf4a', '#845ef7', '#20c997'];
  function burst(x, y, color, n, speed = 160, size = 4, kind = '') {
    const cap = lowFx ? 34 : 110;
    if (parts.length >= cap) return;
    n = Math.min(lowFx ? Math.ceil(n * 0.35) : n, cap - parts.length);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.45 + Math.random() * 0.95);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (kind === 'star' ? 55 : 25), life: 0.42 + Math.random() * 0.28, max: 0.7, color, size: size * (0.65 + Math.random() * 0.75), g: kind === 'star' ? 90 : kind === 'spark' ? 180 : 300, kind });
    }
  }
  function fx(f) {
    switch (f.k) {
      case 'atk': lastAtk.set(f.id, { t: performance.now() / 1000, a: f.a }); break;
      case 'dmg': if (nums.length < 40) nums.push({ x: f.x + (Math.random() - 0.5) * 16, y: f.y, v: f.v, c: f.c, t: 0, col: f.c ? '#ffd43b' : '#fff' }); break;
      case 'die':
        burst(f.x, f.y, f.m === 9 ? '#ff8c1a' : MOB_COL[f.m] || '#fff', f.m === 9 ? 60 : 12, f.m === 9 ? 320 : 150);
        burst(f.x, f.y, '#ffffff', 5, 90, 3);
        break;
      case 'ph':
        nums.push({ x: 0, y: 0, follow: f.id, v: f.v, t: 0, col: '#ff6b6b', small: 1 });
        if (f.id === st.id) { hurtFlash = 0.35; shakeT = Math.max(shakeT, 0.15); }
        break;
      case 'pdie': burst(f.x, f.y, '#ffffff', 26, 200, 5); if (f.id === st.id) { shakeT = 0.4; } break;
      case 'heal': nums.push({ x: f.x, y: f.y - 50, v: '+' + f.v, t: 0, col: '#51cf66' }); for (let i = 0; i < 8; i++) parts.push({ x: f.x + (Math.random() - 0.5) * 30, y: f.y - Math.random() * 30, vx: 0, vy: -60 - Math.random() * 40, life: 0.8, max: 0.8, color: '#8ce99a', size: 3, g: 0, plus: 1 }); break;
      case 'boom': rings.push({ x: f.x, y: f.y, r0: f.r * 0.25, r1: f.r, t: 0, T: f.big ? 0.5 : 0.32, col: f.big ? '#ff7b00' : '#ffa94d', fill: 1, style: 'boom' }); burst(f.x, f.y, f.big ? '#ff922b' : '#ffd43b', f.big ? 28 : 12, f.big ? 280 : 180, f.big ? 6 : 4, 'spark'); break;
      case 'slam': rings.push({ x: f.x, y: f.y, r0: f.r * 0.35, r1: f.r * 1.18, t: 0, T: 0.42, col: f.col || '#ff4d4f', fill: 1, style: 'boom' }); burst(f.x, f.y, f.col || '#ff8787', 22, 230, 5.5, 'spark'); break;
      case 'roar': rings.push({ x: f.x, y: f.y, r0: 45, r1: 270, t: 0, T: 0.6, col: '#b14aed', style: 'void' }); break;
      case 'sk':
        if (f.s === 'shadow') trails.push({ x1: f.x, y1: f.y, x2: f.x2, y2: f.y2, t: 0, T: 0.42 });
        else if (f.s === 'holy') { rings.push({ x: f.x, y: f.y, r0: 20, r1: st.cfg.characters.priest.skill.radius, t: 0, T: 0.6, col: '#ffe066', fill: 1, style: 'holy' }); burst(f.x, f.y - 10, '#fff3bf', 18, 170, 4.5, 'star'); }
        else if (f.s === 'fortress') rings.push({ x: f.x, y: f.y, r0: 20, r1: 125, t: 0, T: 0.4, col: '#ffd43b', fill: 1, style: 'holy' });
        break;
      case 'dash': dashTrail.set(f.id, performance.now() / 1000); break;
      case 'respawn': { const p = S && S.p.find(q => q.i === f.id); if (p) burst(p.x, p.y - 20, '#ffe066', 20, 120, 4); break; }
      case 'coin': if (f.id === st.id) coinPulse = 0.25; break;
      case 'gem': if (f.id === st.id) xpPulse = 0.2; break;
      case 'magnet': rings.push({ x: f.x, y: f.y - 20, r0: 20, r1: 400, t: 0, T: 0.6, col: '#74c0fc' }); break;
      case 'chest':
        chestDrop = performance.now() / 1000; chestOpen = 0;
        setTimeout(() => { rings.push({ x: f.x, y: f.y, r0: 20, r1: 160, t: 0, T: 0.5, col: '#ffd43b', fill: 1 }); burst(f.x, f.y, '#ffe066', 30, 220, 5); shakeT = Math.max(shakeT, 0.3); }, 600);
        banners.push({ text: '🎁 Rương kho báu rơi ra! Chạy tới để mở!', t: 0, T: 3, boss: 0 });
        break;
      case 'chestopen': {
        chestOpen = performance.now() / 1000; goldFlash = 0.6; shakeT = Math.max(shakeT, 0.35);
        rings.push({ x: f.x, y: f.y - 30, r0: 30, r1: 260, t: 0, T: 0.7, col: '#ffd43b', fill: 1 });
        for (let i = 0; i < 90; i++) {
          const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 250 + Math.random() * 380;
          parts.push({ x: f.x, y: f.y - 40, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.2 + Math.random() * 0.6, max: 1.8, color: Math.random() < 0.8 ? '#fcc419' : '#ff8fab', size: 4 + Math.random() * 4, g: 700, coin: 1 });
        }
        for (const [id, g, tk] of f.loot) {
          nums.push({ x: 0, y: 0, follow: id, v: `+${g} vàng`, t: -0.3, col: '#ffd43b', label: 1, big: 1 });
          nums.push({ x: 0, y: 0, follow: id, v: `+${tk} vé gacha`, t: -0.3, col: '#ff8fab', label: 1, dy: 24, big: 1 });
          if (id === st.id) banners.push({ text: `🎁 RƯƠNG KHO BÁU: +${g} vàng · +${tk} vé gacha!`, t: 0, T: 3.5, boss: 0 });
        }
        break;
      }
      case 'banner': banners.push({ text: f.text, t: 0, T: f.small ? 2 : 3, boss: f.boss, small: f.small }); break;
      case 'zap': bolts.push({ x: f.x, y: f.y, t: 0, seed: Math.random() * 1000 }); rings.push({ x: f.x, y: f.y, r0: 10, r1: 58, t: 0, T: 0.28, col: '#74c0fc', fill: 1, style: 'ice' }); burst(f.x, f.y - 6, '#a5f3fc', 8, 190, 3.5, 'spark'); break;
      case 'nova': rings.push({ x: f.x, y: f.y - 10, r0: 24, r1: f.r, t: 0, T: 0.48, col: '#74d9f7', fill: 1, style: 'ice' }); burst(f.x, f.y - 10, '#e7f5ff', 20, 270, 4.5, 'star'); break;
      case 'thorn': rings.push({ x: f.x, y: f.y - 10, r0: 20, r1: 110, t: 0, T: 0.3, col: '#94d82d', style: 'thorn' }); break;
      case 'shieldbreak': rings.push({ x: f.x, y: f.y - 20, r0: 20, r1: 82, t: 0, T: 0.38, col: '#ffd43b', style: 'boom' }); burst(f.x, f.y - 20, '#ffe066', 16, 170, 4, 'spark'); break;
      case 'laser': lasers.push({ x1: f.x1, y1: f.y1, x2: f.x2, y2: f.y2, w: f.w, t: 0, T: 0.46, col: f.col || '#be4bdb', kind: 'beam' }); break;
      case 'slash_chain': {
        const pts = f.pts || [];
        for (let i = 1; i < pts.length; i++) {
          const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
          lasers.push({ x1, y1: y1 - 18, x2, y2: y2 - 18, w: 20, t: -i * 0.04, T: 0.38, col: '#ffd43b', kind: 'slash' });
          rings.push({ x: x2, y: y2 - 14, r0: 8, r1: 62, t: 0, T: 0.3, col: '#ff6b6b', style: 'boom' });
          burst(x2, y2 - 14, '#ffe066', 12, 240, 4, 'spark');
        }
        break;
      }
      case 'drain_fx': {
        rings.push({ x: f.x, y: f.y - 12, r0: 20, r1: f.r, t: 0, T: 0.42, col: '#e64980', style: 'void' });
        for (const [mx, my] of (f.pts || [])) {
          lasers.push({ x1: f.x, y1: f.y - 18, x2: mx, y2: my - 18, w: 14, t: 0, T: 0.48, col: '#e64980', kind: 'drain' });
          burst(mx, my - 16, '#ff6b6b', 8, 160, 3.5, 'star');
        }
        break;
      }
      case 'blink_fx':
        rings.push({ x: f.x1, y: f.y1 - 12, r0: 15, r1: f.r, t: 0, T: 0.42, col: '#cc5de8', fill: 1, style: 'void' });
        rings.push({ x: f.x2, y: f.y2 - 12, r0: 15, r1: f.r, t: 0, T: 0.48, col: '#ff4f8b', fill: 1, style: 'void' });
        lasers.push({ x1: f.x1, y1: f.y1 - 18, x2: f.x2, y2: f.y2 - 18, w: 24, t: 0, T: 0.36, col: '#da77f2', kind: 'slash' });
        burst(f.x1, f.y1 - 14, '#cc5de8', 16, 250, 4, 'spark');
        burst(f.x2, f.y2 - 14, '#ff8fab', 20, 270, 4.5, 'star');
        break;
      case 'spear_hit':
        lasers.push({ x1: f.x, y1: f.y - 440, x2: f.x, y2: f.y, w: 26, t: 0, T: 0.4, col: '#ffd43b', kind: 'spear' });
        rings.push({ x: f.x, y: f.y, r0: 12, r1: f.r, t: 0, T: 0.38, col: '#ffe066', fill: 1, style: 'holy' });
        burst(f.x, f.y - 10, '#fff3bf', 14, 230, 4, 'star');
        break;
      case 'genesis_fx':
        goldFlash = 0.55; shakeT = Math.max(shakeT, 0.5);
        rings.push({ x: f.x, y: f.y - 12, r0: 30, r1: f.r, t: 0, T: 0.9, col: '#00f5d4', fill: 1, style: 'holy' });
        rings.push({ x: f.x, y: f.y - 12, r0: 15, r1: f.r * 0.72, t: 0, T: 0.7, col: '#ffd43b', style: 'void' });
        (f.pts || []).forEach(([sx, sy], idx) => {
          const col = idx % 3 === 0 ? '#00f5d4' : idx % 3 === 1 ? '#ffd43b' : '#ff4f8b';
          lasers.push({ x1: sx, y1: sy - 520, x2: sx, y2: sy, w: 32, t: -idx * 0.025, T: 0.52, col, kind: 'spear' });
          rings.push({ x: sx, y: sy, r0: 14, r1: 105, t: 0, T: 0.44, col, fill: 1, style: 'holy' });
          burst(sx, sy - 10, col, 12, 250, 4.5, 'star');
        });
        break;
      case 'revive': rings.push({ x: f.x, y: f.y - 20, r0: 10, r1: 165, t: 0, T: 0.75, col: '#ffa94d', fill: 1, style: 'holy' }); burst(f.x, f.y - 20, '#ffa94d', 36, 260, 5, 'star'); break;
      case 'lvl': {
        const d = disp.get('p' + f.id);
        if (d) { rings.push({ x: d.x, y: d.y - 20, r0: 10, r1: 98, t: 0, T: 0.55, col: '#ffe066', fill: 1, style: 'holy' }); burst(d.x, d.y - 30, '#ffe066', 18, 170, 4.5, 'star'); }
        nums.push({ x: 0, y: 0, follow: f.id, v: `LÊN CẤP ${f.lv}!`, t: 0, col: '#ffe066', label: 1 });
        break;
      }
      case 'pick': if (f.u !== 'gold' || f.id === st.id) nums.push({ x: 0, y: 0, follow: f.id, v: '+ ' + st.cfg.upgrades[f.u].name, t: 0, col: st.cfg.upgrades[f.u].color, label: 1 }); break;
    }
  }

  // ---------------------------------------------------------------- input
  const KEYMAP = { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'] };
  addEventListener('keydown', e => {
    if (st.screen !== 'game') return;
    if (e.repeat) { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); return; }
    keys[e.code] = true;
    if (['KeyQ', 'Space', 'ShiftLeft', 'ShiftRight'].includes(e.code)) { dashSeq++; sendInput(); }
    if (['KeyE'].includes(e.code)) { skSeq++; sendInput(); }
    if (['KeyR'].includes(e.code)) { sk2Seq++; sendInput(); }
    if (e.code === 'KeyT') { autoFire = !autoFire; toast(autoFire ? '⚡ Tự động bắn: BẬT' : '🎯 Tự động bắn: TẮT'); }
    if (e.code === 'KeyP') { lowFx = !lowFx; window._CR_LOWFX = lowFx; localStorage.setItem('cr_lowfx', lowFx ? '1' : '0'); resize(); toast(lowFx ? '⚡ Chế độ Siêu Mượt: BẬT (60 FPS)' : '✨ Chế độ Đồ Họa Cao: BẬT'); }
    const pk = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code];
    if (pk !== undefined) pickUp(pk);
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; });
  cv.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = performance.now(); });
  cv.addEventListener('mousedown', e => { mouse.moved = performance.now(); if (e.button === 0) mouse.down = true; if (e.button === 2) skSeq++; });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  // ---- touch: virtual joystick (left half) + buttons (bottom-right)
  const touch = { joy: null, ox: 0, oy: 0, x: 0, y: 0, atk: null };
  function btnLayout() {
    const r = Math.max(32, Math.min(48, Math.min(W, H) * 0.105));
    const ax = W - r - 24, ay = H - r - 24;
    return {
      atk:  { x: ax, y: ay, r },
      dash: { x: ax - r * 2.25, y: ay + r * 0.2, r: r * 0.68 },
      sk:   { x: ax - r * 1.55, y: ay - r * 1.55, r: r * 0.68 },
      sk2:  { x: ax - r * 0.05, y: ay - r * 2.25, r: r * 0.68 },
    };
  }
  const near = (t, o) => Math.hypot(t.clientX - o.x, t.clientY - o.y) < o.r * 1.35;
  cv.addEventListener('touchstart', e => {
    e.preventDefault();
    const b = btnLayout();
    for (const t of e.changedTouches) {
      if (near(t, b.atk)) touch.atk = t.identifier;
      else if (near(t, b.dash)) dashSeq++;
      else if (near(t, b.sk)) skSeq++;
      else if (near(t, b.sk2)) sk2Seq++;
      else if (touch.joy === null && t.clientX < W * 0.6) { touch.joy = t.identifier; touch.ox = touch.x = t.clientX; touch.oy = touch.y = t.clientY; }
    }
  }, { passive: false });
  cv.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === touch.joy) { touch.x = t.clientX; touch.y = t.clientY; }
  }, { passive: false });
  const tEnd = e => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.joy) touch.joy = null;
      if (t.identifier === touch.atk) touch.atk = null;
    }
  };
  cv.addEventListener('touchend', tEnd);
  cv.addEventListener('touchcancel', tEnd);
  function me() { return S && S.p.find(p => p.i === st.id); }

  // ---- level-up choice cards
  let lvlKey = '';
  function pickUp(i) {
    const p = me();
    if (!p || !p.up || i >= p.up.length) return;
    send({ t: 'pick', i });
    lvlKey = 'picked' + p.lv + ':' + p.np;
    $('lvlUp').classList.add('hidden');
  }
  function updateLvlUI(p) {
    const box = $('lvlUp');
    if (!p || !p.up || S.ph !== 'playing') { if (!box.classList.contains('hidden')) box.classList.add('hidden'); lvlKey = ''; return; }
    const key = p.up.join(',') + ':' + p.np + ':' + p.lv;
    if (key === lvlKey || lvlKey === 'picked' + p.lv + ':' + p.np) return;
    lvlKey = key;
    const U = st.cfg.upgrades;
    const skCnt = Object.keys(p.u || {}).filter(k => U[k] && U[k].kind === 'skill').length;
    $('lvlTitle').textContent = `✦ LÊN CẤP! Kỹ năng: ${skCnt}/4${p.ev ? ` · 🌟 ${p.ev}` : ''}${p.np > 1 ? ` (còn ${p.np} lượt)` : ''} ✦`;
    const UP_IC = {
      dmg: '⚔️', aspd: '🔥', hp: '❤️', spd: '👟', crit: '🎯', cdr: '⏳', regen: '💚', steal: '🩸', magnet: '🧲', gold: '💰',
      orbit: '☄️', zap: '⚡', nova: '❄️', double: '✨', thorns: '🌵', blade: '🗡️', boom: '🪃', star: '🌠', poison: '☠️',
      shield: '🛡️', revive: '🦅', blackhole: '🌀', autobeam: '🔮', drone: '🤖', vamp: '🦇', skyspear: '🔱',
      shockwave: '💥', chain_crit: '⚡', timestop: '⏱️',
      mix_supernova: '🌌', mix_abyss_storm: '🌀', mix_blade_tempest: '⚔️', mix_blood_eclipse: '🩸',
    };
    const cards = $('lvlCards');
    cards.innerHTML = '';
    p.up.forEach((k, i) => {
      const u = U[k], have = (p.u && p.u[k]) || 0;
      const c = document.createElement('div');
      c.className = 'lvl-card';
      c.style.setProperty('--uc', u.color);
      c.style.animationDelay = (i * 0.06) + 's';
      const maxLv = u.max || 3;
      const stars = u.filler ? '✦ THƯỞNG ✦' : ('★'.repeat(Math.min(maxLv, have + 1)) + '☆'.repeat(Math.max(0, maxLv - have - 1)));
      c.innerHTML = `<kbd>${i + 1}</kbd><span class="kind">${u.kind === 'skill' ? '✦ KỸ NĂNG' : '◆ CHỈ SỐ'}</span>
        <div class="ic">${UP_IC[k] || u.name[0]}</div><b>${u.name}</b>
        <div class="lv">${stars}</div><p>${u.desc}</p>`;
      const go = e => { e.preventDefault(); e.stopPropagation(); pickUp(i); };
      c.addEventListener('mousedown', go);
      c.addEventListener('touchstart', go, { passive: false });
      cards.appendChild(c);
    });
    box.classList.remove('hidden');
  }
  function nearestMob(x, y, maxD) {
    let best = null, bd = maxD * maxD;
    for (const m of S.m) { const d = (m[2] - x) ** 2 + (m[3] - y) ** 2; if (d < bd) { bd = d; best = m; } }
    return best;
  }

  let localMx = 0, localMy = 0;
  function sendInput() {
    if (st.screen !== 'game' || !S) return;
    const p = me(); if (!p) return;
    let mx = 0, my = 0, fire = mouse.down || !!keys.KeyJ || touch.atk !== null;
    const k = c => KEYMAP[c].some(x => keys[x]);
    if (touch.joy !== null) {
      const dx = touch.x - touch.ox, dy = touch.y - touch.oy, L = Math.hypot(dx, dy);
      if (L > 8) { mx = dx / L; my = dy / L; }
    }
    if (k('up')) my -= 1; if (k('down')) my += 1; if (k('left')) mx -= 1; if (k('right')) mx += 1;
    localMx = mx; localMy = my;
    const d = disp.get('p' + p.i) || p;
    if (BOT && p.up && Math.random() < 0.05) pickUp(Math.floor(Math.random() * 3));
    if (BOT) {
      bot.t -= 0.05;
      if (bot.t <= 0) { bot.t = 0.6 + Math.random(); const a = Math.random() * 6.28; bot.mx = Math.cos(a); bot.my = Math.sin(a); if (Math.random() < 0.4) dashSeq++; if (Math.random() < 0.5) skSeq++; if (Math.random() < 0.45) sk2Seq++; }
      mx = bot.mx; my = bot.my; fire = true;
      if (d.x < 300) mx = 1; if (d.x > 2100) mx = -1; if (d.y < 300) my = 1; if (d.y > 1300) my = -1;
      localMx = mx; localMy = my;
    }
    const useMouse = !BOT && performance.now() - mouse.moved < 2500;
    if (useMouse) {
      aimPt = { x: cam.x + (mouse.x - W / 2) / zoom, y: cam.y + (mouse.y - H / 2) / zoom };
      aim = Math.atan2(aimPt.y - (d.y - 20), aimPt.x - d.x);
    } else {
      const m = nearestMob(d.x, d.y, 650);
      if (m) { aimPt = { x: m[2], y: m[3] }; aim = Math.atan2(m[3] - d.y, m[2] - d.x); }
      else { if (mx || my) aim = Math.atan2(my, mx); aimPt = { x: d.x + Math.cos(aim) * 250, y: d.y + Math.sin(aim) * 250 }; }
    }
    if (!BOT && autoFire && nearestMob(d.x, d.y, 720)) fire = true;
    send({ t: 'in', mx, my, a: +aim.toFixed(3), ax: aimPt.x | 0, ay: aimPt.y | 0, f: fire ? 1 : 0, ds: dashSeq, ss: skSeq, s2: sk2Seq });
  }
  setInterval(sendInput, 50);

  // ---------------------------------------------------------------- smoothing helpers
  function smooth(key, x, y, k, dt) {
    let d = disp.get(key);
    if (!d) { d = { x, y, px: x, py: y, seen: 0 }; disp.set(key, d); }
    if (Math.hypot(x - d.x, y - d.y) > 220) { d.x = x; d.y = y; }
    const f = 1 - Math.exp(-dt * k);
    d.px = d.x; d.py = d.y;
    d.x += (x - d.x) * f; d.y += (y - d.y) * f;
    d.seen = now;
    return d;
  }

  // ---------------------------------------------------------------- drawing pieces
  function drawCoin(x, y, h, id, tier) {
    const b = Math.sin(now * 5 + id) * 3;
    if (h === 2) { // XP gem
      const col = ['#4dabf7', '#4dabf7', '#51cf66', '#cc5de8', '#ff6b6b'][tier || 1], s = 4 + (tier || 1) * 1.5;
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(x, y + 3, s, s * 0.4, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(x, y - 7 + b * 0.6);
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -s * 1.4); ctx.lineTo(s, 0); ctx.lineTo(0, s * 1.4); ctx.lineTo(-s, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(0, -s * 1.4); ctx.lineTo(s * 0.4, -s * 0.2); ctx.lineTo(-s * 0.3, 0); ctx.closePath(); ctx.fill();
      ctx.restore(); return;
    }
    if (h === 3) { // magnet core
      ctx.save(); ctx.translate(x, y - 14 + b); ctx.rotate(Math.sin(now * 3) * 0.2);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 30); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(116,192,252,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.fill();
      ctx.lineWidth = 7; ctx.lineCap = 'butt';
      ctx.strokeStyle = '#e03131'; ctx.beginPath(); ctx.arc(0, -2, 10, Math.PI, Math.PI * 1.5); ctx.stroke();
      ctx.strokeStyle = '#1c7ed6'; ctx.beginPath(); ctx.arc(0, -2, 10, Math.PI * 1.5, 0); ctx.stroke();
      ctx.strokeStyle = '#e03131'; ctx.beginPath(); ctx.moveTo(-10, -2); ctx.lineTo(-10, 10); ctx.stroke();
      ctx.strokeStyle = '#1c7ed6'; ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(10, 10); ctx.stroke();
      ctx.fillStyle = '#dee2e6'; ctx.fillRect(-13.5, 8, 7, 5); ctx.fillRect(6.5, 8, 7, 5);
      ctx.restore(); return;
    }
    if (h === 4) { // Survivor.io Supply Crate (break -> Meat / Magnet / Bomb / Gold)
      ctx.save(); ctx.translate(x, y - 10 + b * 0.5);
      ctx.fillStyle = '#c97a3d'; ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2.5;
      ART.rr(ctx, -14, -14, 28, 28, 5); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#6b3a1e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-12, -12); ctx.lineTo(12, 12); ctx.moveTo(12, -12); ctx.lineTo(-12, 12); ctx.stroke();
      ctx.fillStyle = '#ffe066'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('?', 0, 5);
      ctx.restore(); return;
    }
    if (h === 5) { // Elite Lucky Supply Chest (+1 Free Upgrade & Gold!)
      ctx.save(); ctx.translate(x, y - 12 + b);
      ctx.fillStyle = 'rgba(255,212,59,.25)'; ctx.beginPath(); ctx.arc(0, 0, 24 + Math.sin(now * 6) * 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#b46bff'; ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3;
      ART.rr(ctx, -16, -12, 32, 24, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd43b'; ctx.fillRect(-16, -2, 32, 5); ctx.fillRect(-4, -6, 8, 12);
      ctx.restore(); return;
    }
    if (h) {
      ctx.save(); ctx.translate(x, y - 8 + b); ctx.scale(1 + Math.sin(now * 8) * 0.06, 1 + Math.sin(now * 8) * 0.06);
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-14, -2, -8, -14, 0, -6); ctx.bezierCurveTo(8, -14, 14, -2, 0, 8); ctx.fill();
      ctx.restore(); return;
    }
    const w = Math.abs(Math.cos(now * 4 + id)) * 7 + 1.5;
    ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(x, y + 4, 7, 3, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fcc419'; ctx.strokeStyle = '#e8a400'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x, y - 6 + b, w, 8, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff3bf'; ctx.beginPath(); ctx.ellipse(x - w * 0.3, y - 9 + b, w * 0.25, 2.5, 0, 0, 7); ctx.fill();
  }

  function drawStarFlare(x, y, r, col, rot = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    if (!lowFx) ctx.globalCompositeOperation = 'lighter';
    drawGlow(0, 0, r * 0.95, col, 0.85);
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, rr = i % 2 ? r * 0.16 : r;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, rr = i % 2 ? r * 0.08 : r * 0.55;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawAnimeSlash(x, y, R, a, half, col, alpha = 1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.globalCompositeOperation = 'lighter';
    const segs = 14;
    const drawCrescent = (rOut, thick, fill, al) => {
      ctx.globalAlpha = alpha * al;
      ctx.fillStyle = fill;
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const u = i / segs, ang = -half + u * half * 2;
        ctx.lineTo(Math.cos(ang) * rOut, Math.sin(ang) * rOut);
      }
      for (let i = segs; i >= 0; i--) {
        const u = i / segs, ang = -half + u * half * 2;
        const taper = Math.sin(u * Math.PI);
        const rIn = rOut - thick * taper * taper;
        ctx.lineTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
      }
      ctx.closePath(); ctx.fill();
    };
    drawCrescent(R * 1.06, R * 0.44, col, 0.35);
    drawCrescent(R, R * 0.3, col, 0.85);
    drawCrescent(R * 0.99, R * 0.13, '#ffffff', 0.95);
    ctx.restore();
  }

  function drawMagicRune(x, y, r, col, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.strokeStyle = col; ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 7);
    if (!lowFx) {
      ctx.moveTo(r * 0.88, 0); ctx.arc(0, 0, r * 0.88, 0, 7);
    }
    // Single-path sacred star / triangle (10x fewer GPU draw calls!)
    const pts = lowFx ? 4 : 6;
    for (let i = 0; i <= pts; i++) {
      const a = i * Math.PI * 2 / pts;
      const px = Math.cos(a) * r * 0.84, py = Math.sin(a) * r * 0.84;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawProj(k, x, y, a) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    if (!lowFx) ctx.globalCompositeOperation = 'lighter';
    if (k === 0) { // luminous elven energy arrow
      ctx.fillStyle = 'rgba(116,217,247,.42)';
      ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(14, -5.5); ctx.lineTo(22, 0); ctx.lineTo(14, 5.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fff9db'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(18, 0); ctx.stroke();
      ctx.fillStyle = '#a5f3fc'; ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(10, -6.5); ctx.lineTo(13, 0); ctx.lineTo(10, 6.5); ctx.closePath(); ctx.fill();
    } else if (k === 1) { // blazing anime comet fireball (cached glow sprite!)
      const flk = Math.sin(now * 26 + x * 0.05) * 4;
      ctx.fillStyle = 'rgba(255,110,20,.55)';
      ctx.beginPath(); ctx.moveTo(4, -11); ctx.quadraticCurveTo(-20, -9 + flk, -40, flk * 0.4); ctx.quadraticCurveTo(-20, 9 - flk, 4, 11); ctx.closePath(); ctx.fill();
      drawGlow(0, 0, 20, '#ff6b00', 1);
    } else if (k === 2) { // celestial starlight orb
      drawStarFlare(0, 0, 16, '#ffe066', now * 4);
    } else if (k === 4) { // boss spinning crimson-steel axe
      ctx.rotate(now * 18);
      ctx.strokeStyle = 'rgba(255,77,109,.45)'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, 4.4); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#d3bc8e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(17, 0); ctx.stroke();
      ctx.fillStyle = '#ff4d6d'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(4, -2); ctx.quadraticCurveTo(17, -19, 21, -8); ctx.quadraticCurveTo(15, 0, 21, 8); ctx.quadraticCurveTo(17, 19, 4, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (k === 5 || k === 9) { // faceted cryo crystal lance
      ctx.fillStyle = 'rgba(116,217,247,.36)'; ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-28, -9); ctx.lineTo(-20, 0); ctx.lineTo(-28, 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = k === 5 ? '#4dabf7' : '#a5f3fc'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(0, -7); ctx.lineTo(-16, 0); ctx.lineTo(0, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (k === 6) { // Anime crescent moon sword wave
      drawAnimeSlash(-10, 0, 30, 0, 1.05, '#00f5d4', 1);
    } else if (k === 7) { // radiant spinning energy chakram
      ctx.rotate(now * 22);
      drawGlow(0, 0, 20, '#ff6b9d', 0.75);
      ctx.fillStyle = '#ff6b9d'; ctx.strokeStyle = '#fff9db'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(10, -10, 18, -4); ctx.lineTo(11, 5); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    } else if (k === 8) { // high-velocity golden plasma tracer
      ctx.fillStyle = 'rgba(255,212,59,.45)'; ART.rr(ctx, -28, -4.5, 42, 9, 4.5); ctx.fill();
      ctx.fillStyle = '#fff'; ART.rr(ctx, -6, -2, 18, 4, 2); ctx.fill();
    } else { // k === 3 boss Genshin elemental astral orb
      const bCol = (S && S.lv != null && st.cfg.bosses[S.lv]) ? st.cfg.bosses[S.lv].color : '#e64980';
      // Trailing energy tail
      ctx.fillStyle = bCol; ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.moveTo(6, -9); ctx.quadraticCurveTo(-14, -6, -34, 0); ctx.quadraticCurveTo(-14, 6, 6, 9); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      drawGlow(0, 0, 22, bCol, 0.95);
      // Rotating arcane halo + 4-pointed star core
      ctx.strokeStyle = '#fff3bf'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 12, now * 7, now * 7 + 4.2); ctx.stroke();
      drawStarFlare(0, 0, 13, '#ffffff', now * 5);
    }
    ctx.restore();
  }

  function drawPlayer(p, d) {
    const C = st.cfg, baseCh = C.characters[p.c], gh = p.hid ? C.heroes[p.hid] : null;
    const ch = gh ? { ...baseCh, attack: gh.attack, skill: gh.skill, skill2: gh.skill2 } : baseCh;
    const isMe = p.i === st.id;
    if (p.d) { // tombstone
      ctx.save(); ctx.translate(d.x, d.y);
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(0, 2, 16, 5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ced4da'; ART.rr(ctx, -12, -30, 24, 32, 10); ctx.fill();
      ctx.fillStyle = '#868e96'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('RIP', 0, -12);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.fillText(Math.ceil(p.rt) + 's', 0, -38);
      ctx.restore();
      return;
    }
    const la = lastAtk.get(p.i);
    const since = la ? now - la.t : 9;
    const atkT = since < 0.2 ? since / 0.2 : 0;
    const moving = Math.hypot(d.x - d.px, d.y - d.py) > 0.4;
    // dash afterimages
    const dt0 = dashTrail.get(p.i);
    if (p.f & 1 || (dt0 && now - dt0 < 0.25)) {
      d.trail = d.trail || [];
      d.trail.push({ x: d.x, y: d.y, t: now });
    }
    if (d.trail) {
      d.trail = d.trail.filter(q => now - q.t < 0.22);
      for (const q of d.trail) ART.drawChibi(ctx, q.x, q.y, 1, { char: p.c, hair: p.h, a: p.a, t: now, alpha: 0.25 * (1 - (now - q.t) / 0.22) });
    }
    // fortress dome (sacred hexagonal barrier)
    if (p.f & 8) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.28 + Math.sin(now * 10) * 0.06;
      const g = ctx.createRadialGradient(d.x, d.y - 24, 10, d.x, d.y - 24, 54);
      g.addColorStop(0, 'rgba(255,243,191,.06)'); g.addColorStop(0.75, 'rgba(255,212,59,.35)'); g.addColorStop(1, '#ffd43b');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(d.x, d.y - 24, 54, 0, 7); ctx.fill();
      drawMagicRune(d.x, d.y - 4, 48, 'rgba(255,224,102,.75)', now * 1.4);
      ctx.restore();
    }
    // energy shield (crystalline aegis)
    if (p.f & 32) {
      ctx.save(); ctx.translate(d.x, d.y - 24); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2.6;
      ctx.fillStyle = 'rgba(255,236,153,.12)';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = now * 1.2 + i * Math.PI / 3; const px = Math.cos(a) * 35, py = Math.sin(a) * 35; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(116,217,247,.7)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 38, now * 3, now * 3 + 2.2); ctx.stroke();
      ctx.restore();
    }
    // floating Battle Pet companion (anime chibi PNG sprite!)
    if (p.pet && C.pets && C.pets[p.pet]) {
      ART.drawPet(ctx, p.pet, d.x - 42, d.y - 16, now + p.i, 1.0);
    }
    // berserker rage aura (rising crimson flame tongues)
    if (p.f & 64) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(d.x, d.y - 18, 6, d.x, d.y - 18, 48);
      g.addColorStop(0, 'rgba(255,80,30,.55)'); g.addColorStop(0.6, 'rgba(224,49,49,.28)'); g.addColorStop(1, 'rgba(255,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(d.x, d.y - 18, 48, 0, 7); ctx.fill();
      for (let i = 0; i < 6; i++) {
        const ang = now * 4 + i * 1.05, fx = d.x + Math.cos(ang) * 26, fy = d.y - 8 + Math.sin(ang) * 10;
        const fh = 18 + Math.sin(now * 16 + i * 2) * 7;
        ctx.fillStyle = i % 2 ? 'rgba(255,146,43,.65)' : 'rgba(255,45,85,.6)';
        ctx.beginPath(); ctx.moveTo(fx - 6, fy); ctx.quadraticCurveTo(fx, fy - fh, fx + 6, fy); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    // whirl (multi-layered anime cyclone blades!)
    if (p.f & 4) {
      const R = ch.skill.radius;
      ctx.save(); ctx.translate(d.x, d.y - 16); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, R * 0.25, 0, 0, R);
      g.addColorStop(0, 'rgba(116,192,252,0)'); g.addColorStop(0.7, 'rgba(116,192,252,.22)'); g.addColorStop(1, 'rgba(0,245,212,.05)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill();
      for (let i = 0; i < 3; i++) {
        drawAnimeSlash(0, 0, R * 0.96, now * 16 + i * 2.094, 0.72, i === 0 ? '#00f5d4' : '#74c0fc', 0.92);
      }
      ctx.restore();
    }
    const blink = (p.f & 2) && Math.sin(now * 30) > 0;
    // orbiting fireballs (blazing comet orbs with flame tail!)
    const orbLv = p.u && p.u.orbit;
    const drawOrbs = front => {
      if (!orbLv) return;
      const O = st.cfg.orbit, n = orbLv + 1, base = (S.el + (now - S.recv)) * O.speed;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const a = base + i * Math.PI * 2 / n, ox = d.x + Math.cos(a) * O.radius, oy = d.y - 16 + Math.sin(a) * O.radius;
        if ((Math.sin(a) > 0) !== front) continue;
        // curved comet arc tail
        ctx.strokeStyle = 'rgba(255,146,43,.55)'; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(d.x, d.y - 16, O.radius, a - 0.42, a); ctx.stroke();
        const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, 20);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#ffe066'); g.addColorStop(0.7, '#ff6b00'); g.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox, oy, 20, 0, 7); ctx.fill();
      }
      ctx.restore();
    };
    drawOrbs(false);
    ART.drawChibi(ctx, d.x, d.y, 1, {
      char: p.c, heroId: p.hid, style: gh && gh.style, rankIdx: gh ? gh.rankIdx : 0, hair: p.h, a: (p.f & 4) ? now * 14 : p.a, t: now + p.i, moving, atkT, weapon: p.w, armor: p.ar,
      hurt: p.f & 16, alpha: blink ? 0.45 : 1, seed: p.i,
    });
    drawOrbs(true);
    // melee slash arc (razor anime crescent, zero shadowBlur!)
    if (ch.attack.type === 'melee' && since < 0.16) {
      const R = ch.attack.range, half = ch.attack.arc * Math.PI / 360;
      const al = 1 - since / 0.16;
      const col = p.w >= 0 ? C.rarities[p.w].color : '#74d9f7';
      drawAnimeSlash(d.x, d.y - 18, R * (0.9 + 0.12 * (1 - al)), la.a, half, col, al);
    }
    // name + hp
    ctx.textAlign = 'center';
    ctx.font = `900 ${isMe ? 13 : 12}px Nunito, sans-serif`;
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,20,50,.7)'; ctx.fillStyle = isMe ? '#ffe066' : '#fff';
    const ny = d.y - (p.c === 'mage' ? 98 : p.c === 'priest' ? 84 : 76);
    ctx.strokeText(p.n, d.x, ny); ctx.fillText(p.n, d.x, ny);
    const bw = 40;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(d.x - bw / 2, ny + 4, bw, 5);
    ctx.fillStyle = p.hp / p.mhp > 0.35 ? '#51cf66' : '#ff6b6b'; ctx.fillRect(d.x - bw / 2, ny + 4, bw * p.hp / p.mhp, 5);
  }

  function drawChestEnt(ch) {
    const [x, y, open, tc] = ch;
    const k = Math.min(1, (now - chestDrop) / 0.6);
    const yoff = chestDrop ? -360 * (1 - k) * (1 - k) - Math.abs(Math.sin(Math.min(1, (now - chestDrop - 0.6) / 0.5) * Math.PI)) * 18 * (now - chestDrop > 0.6 ? 1 : 0) : 0;
    ART.drawChest(ctx, x, y + yoff, open, now, open ? 0 : Math.min(1, tc / 4));
    if (!open && k >= 1) {
      text2('Chạm để mở!', x, y - 92 + Math.sin(now * 5) * 3, 16, '#ffe066');
    }
    if (open && now - chestOpen < 1.8) {
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.4, v = 200 + Math.random() * 260;
        parts.push({ x: x + (Math.random() - 0.5) * 30, y: y - 40, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.1, max: 1.1, color: '#fcc419', size: 4 + Math.random() * 3, g: 700, coin: 1 });
      }
    }
  }
  function text2(s, x, y, size, col) {
    ctx.font = `900 ${size}px Nunito, sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(40,20,60,.85)'; ctx.strokeText(s, x, y); ctx.fillStyle = col; ctx.fillText(s, x, y);
  }

  // ---------------------------------------------------------------- frame
  let lastT = performance.now() / 1000;
  function frame() {
    requestAnimationFrame(frame);
    const t = performance.now() / 1000;
    const dt = Math.min(0.05, t - lastT); lastT = t; now = t;
    if (st.screen !== 'game' || !S || !st.cfg) return;
    if (!bg) bg = ART.makeBackground(st.cfg.arena[0], st.cfg.arena[1]);
    const [AW, AH] = st.cfg.arena;
    const p0 = me();
    // Instant client-side movement prediction + smooth server reconciliation (0ms movement feel!)
    let pd = null;
    if (p0) {
      pd = disp.get('p' + p0.i);
      if (!pd) { pd = { x: p0.x, y: p0.y, px: p0.x, py: p0.y, seen: now }; disp.set('p' + p0.i, pd); }
      pd.px = pd.x; pd.py = pd.y;
      if (!p0.d && S.ph === 'playing' && !S.cn && (localMx || localMy)) {
        const L = Math.hypot(localMx, localMy) || 1;
        const predSpd = 270;
        pd.x = Math.max(24, Math.min(AW - 24, pd.x + (localMx / L) * predSpd * dt));
        pd.y = Math.max(24, Math.min(AH - 24, pd.y + (localMy / L) * predSpd * dt));
      }
      const errD = Math.hypot(p0.x - pd.x, p0.y - pd.y);
      if (errD > 200 || (p0.f & 1)) { pd.x = p0.x; pd.y = p0.y; }
      else { const rf = 1 - Math.exp(-dt * (localMx || localMy ? 9 : 18)); pd.x += (p0.x - pd.x) * rf; pd.y += (p0.y - pd.y) * rf; }
      pd.seen = now;
    }
    // ---- cinematic camera: boss intro / boss down / match start
    if (S.ph === 'playing' && lastPhase !== 'playing') startCineAt = t;
    lastPhase = S.ph;
    const cn = S.cn;
    let tx = pd ? pd.x : cam.x, ty = pd ? pd.y - 20 : cam.y, zTarget = 1, lbTarget = 0, camK = 10;
    if (cn) {
      tx = cn[3]; ty = cn[4] - 40; lbTarget = 1;
      zTarget = cn[0] === 'in' ? 1.3 : 1.45; camK = cn[0] === 'in' ? 4 : 8;
    } else if (S.ph === 'playing' && t - startCineAt < 2.6) {
      lbTarget = 1; zTarget = 1 + 0.35 * Math.max(0, 1 - (t - startCineAt) / 1.6);
    } else if (S.ph === 'results' && S.won && S.ch) {
      tx = S.ch[0]; ty = S.ch[1] - 40; zTarget = 1.15; camK = 4;
    }
    zoomMul += (zTarget - zoomMul) * (1 - Math.exp(-dt * 5));
    zoom = baseZoom * zoomMul;
    letterbox += (lbTarget - letterbox) * (1 - Math.exp(-dt * 6));
    cam.x += (tx - cam.x) * (1 - Math.exp(-dt * camK)); cam.y += (ty - cam.y) * (1 - Math.exp(-dt * camK));
    shakeT = Math.max(0, shakeT - dt);
    hurtFlash = Math.max(0, hurtFlash - dt);
    coinPulse = Math.max(0, coinPulse - dt);
    xpPulse = Math.max(0, xpPulse - dt);
    goldFlash = Math.max(0, goldFlash - dt);
    const sh = Math.max(S.sh || 0, shakeT) * 14;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#2d6a4f'; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2 + (Math.random() - 0.5) * sh, H / 2 + (Math.random() - 0.5) * sh);
    ctx.scale(zoom, zoom);
    ctx.translate(-cam.x, -cam.y);
    // ground (draw ONLY visible viewport slice of arena bg -> 3x-5x faster!)
    const halfW = (W / 2) / zoom + 80, halfH = (H / 2) / zoom + 80;
    const vx0 = cam.x - halfW, vy0 = cam.y - halfH, vx1 = cam.x + halfW, vy1 = cam.y + halfH;
    const inView = (x, y, pad = 60) => x >= vx0 - pad && x <= vx1 + pad && y >= vy0 - pad && y <= vy1 + pad;
    const sx = Math.max(0, Math.floor(vx0)), sy = Math.max(0, Math.floor(vy0));
    const sw = Math.min(AW - sx, Math.ceil(vx1 - sx)), sh2 = Math.min(AH - sy, Math.ceil(vy1 - sy));
    if (sw > 0 && sh2 > 0) ctx.drawImage(bg, sx, sy, sw, sh2, sx, sy, sw, sh2);
    ctx.strokeStyle = 'rgba(30,60,30,.5)'; ctx.lineWidth = 6; ctx.strokeRect(-3, -3, AW + 6, AH + 6);

    // zones (culled to camera viewport)
    for (const z of S.z) {
      const [k, x, y, r, tl, T] = z;
      if (!inView(x, y, r + 40)) continue;
      ctx.save();
      if (k === 0) {
        ctx.fillStyle = 'rgba(116,217,247,.16)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        drawMagicRune(x, y, r, 'rgba(116,217,247,.85)', now * 1.4);
        ctx.strokeStyle = '#fff3bf'; ctx.lineWidth = 2.5;
        for (let i = 0; i < 6; i++) { const ax = x + (Math.random() - 0.5) * r * 1.5, ay = y + (Math.random() - 0.5) * r * 1.3; ctx.beginPath(); ctx.moveTo(ax - 7, ay - 30); ctx.lineTo(ax, ay); ctx.stroke(); }
      } else if (k === 2) { // player poison cloud
        ctx.globalAlpha = Math.min(1, tl * 1.5);
        ctx.fillStyle = 'rgba(64,192,87,.22)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        drawMagicRune(x, y, r, 'rgba(148,216,45,.75)', -now * 1.1);
        ctx.fillStyle = 'rgba(169,227,75,.75)';
        for (let i = 0; i < 4; i++) { const a = now * 2 + i * 1.6, d = r * 0.45; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 5, 0, 7); ctx.fill(); }
      } else if (k === 3) { // boss elemental hazard pool (Genshin arcane toxic/magma seal!)
        ctx.globalAlpha = Math.min(1, tl * 1.5);
        const pg = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
        pg.addColorStop(0, 'rgba(192,235,117,.42)'); pg.addColorStop(0.65, 'rgba(81,207,102,.28)'); pg.addColorStop(1, 'rgba(43,138,62,.04)');
        ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        drawMagicRune(x, y, r * 0.94, 'rgba(192,235,117,.75)', now * 1.4);
        ctx.strokeStyle = '#d8f5a2'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
        ctx.fillStyle = '#e9fac8';
        for (let i = 0; i < 6; i++) { const a = now * 2.6 + i * 1.05, d = r * (0.35 + (i % 3) * 0.18); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 3.5 + Math.sin(now * 8 + i) * 1.8, 0, 7); ctx.fill(); }
      } else if (k === 4) { // cryo blizzard
        ctx.fillStyle = 'rgba(116,217,247,.2)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        drawMagicRune(x, y, r, '#a5f3fc', now * 1.8);
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 10; i++) { const a = now * 4 + i * 0.63, d = (i % 3 + 1) * r * 0.28; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 3.5, 0, 7); ctx.fill(); }
      } else if (k === 5) { // vortex black hole
        const g = ctx.createRadialGradient(x, y, 6, x, y, r);
        g.addColorStop(0, 'rgba(15,5,35,.92)'); g.addColorStop(0.35, 'rgba(112,72,232,.48)'); g.addColorStop(0.75, 'rgba(204,93,232,.22)'); g.addColorStop(1, 'rgba(112,72,232,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(229,153,247,.75)'; ctx.lineWidth = 2.5;
        for (let i = 0; i < 4; i++) {
          const base = now * 4.5 + i * Math.PI / 2;
          ctx.beginPath();
          for (let s = 0; s <= 12; s++) {
            const frac = s / 12, rr = r * (0.14 + 0.82 * frac), ang = base + frac * 2.2;
            const px = x + Math.cos(ang) * rr, py = y + Math.sin(ang) * rr;
            if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.fillStyle = '#120826'; ctx.beginPath(); ctx.arc(x, y, 18 + Math.sin(now * 12) * 3, 0, 7); ctx.fill();
        ctx.strokeStyle = '#ff8fab'; ctx.lineWidth = 2; ctx.stroke();
      } else if (k === 6) { // autonomous turret
        const prog = tl / T;
        ctx.fillStyle = 'rgba(59,201,219,.2)'; ctx.strokeStyle = '#3bc9db'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x, y, 24, 0, 7); ctx.fill(); ctx.stroke();
        // lifetime arc
        ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * prog); ctx.stroke();
        // floating turret body
        const bob = Math.sin(now * 6) * 3;
        ctx.fillStyle = '#2b2340'; ctx.strokeStyle = '#74c0fc'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x, y - 10 + bob, 14, 0, 7); ctx.fill(); ctx.stroke();
        // glowing core + rotating ring
        ctx.fillStyle = '#3bc9db'; ctx.beginPath(); ctx.arc(x, y - 10 + bob, 6, 0, 7); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - 2, y - 12 + bob, 2.5, 0, 7); ctx.fill();
      } else if (k === 7) { // chrono time-stop dome
        ctx.fillStyle = 'rgba(77,171,247,.16)'; ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,224,102,.55)'; ctx.lineWidth = 2;
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6;
          ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r - 12), y + Math.sin(a) * (r - 12));
          ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke();
        }
        // clock hands
        ctx.strokeStyle = '#fff3bf'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(now * 2.5) * r * 0.55, y + Math.sin(now * 2.5) * r * 0.55); ctx.stroke();
        ctx.strokeStyle = '#74c0fc'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(now * 9) * r * 0.78, y + Math.sin(now * 9) * r * 0.78); ctx.stroke();
      } else if (k === 8) { // spear_rain telegraph + descending heavenly spear (zero shadowBlur!)
        const prog = 1 - tl / T;
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255,212,59,.14)'; ctx.beginPath(); ctx.arc(x, y, r * (0.4 + 0.6 * prog), 0, 7); ctx.fill();
        drawMagicRune(x, y, r * (0.45 + 0.55 * prog), '#ffd43b', now * 2.5);
        const sy = y - 360 * (1 - prog);
        const lg = ctx.createLinearGradient(x, sy - 95, x, sy + 20);
        lg.addColorStop(0, 'rgba(255,212,59,0)'); lg.addColorStop(0.6, '#ffd43b'); lg.addColorStop(1, '#ffffff');
        ctx.strokeStyle = lg; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, sy - 95); ctx.lineTo(x, sy + 12); ctx.stroke();
        ctx.fillStyle = '#fff9db';
        ctx.beginPath(); ctx.moveTo(x, sy + 24); ctx.lineTo(x - 10, sy + 2); ctx.lineTo(x, sy - 8); ctx.lineTo(x + 10, sy + 2); ctx.closePath(); ctx.fill();
      } else if (k === 9) { // orbit_burst spinning anime energy blades (zero shadowBlur!)
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(0,245,212,.38)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
        for (let i = 0; i < 6; i++) {
          const a = now * 6.5 + i * Math.PI / 3;
          const bx = x + Math.cos(a) * r, by = y + Math.sin(a) * r;
          const col = i % 2 ? '#00f5d4' : '#ffe066';
          ctx.strokeStyle = col; ctx.globalAlpha = 0.55; ctx.lineWidth = 6; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(x, y, r, a - 0.36, a); ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.save(); ctx.translate(bx, by); ctx.rotate(a + Math.PI / 2);
          ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-4, -6); ctx.lineTo(-10, 0); ctx.lineTo(-4, 6); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-2, -2.5); ctx.lineTo(-6, 0); ctx.lineTo(-2, 2.5); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      } else if (k === 10) { // holy_pillar radiant cathedral light column + magic rune
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(x, y, 8, x, y, r);
        g.addColorStop(0, 'rgba(255,249,219,.62)'); g.addColorStop(0.65, 'rgba(255,212,59,.24)'); g.addColorStop(1, 'rgba(255,212,59,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        drawMagicRune(x, y, r, '#ffe066', now * 1.2);
        const cg = ctx.createLinearGradient(x - r * 0.55, y, x + r * 0.55, y);
        cg.addColorStop(0, 'rgba(255,212,59,0)'); cg.addColorStop(0.35, 'rgba(255,243,191,.28)'); cg.addColorStop(0.5, 'rgba(255,255,255,.45)'); cg.addColorStop(0.65, 'rgba(255,243,191,.28)'); cg.addColorStop(1, 'rgba(255,212,59,0)');
        ctx.fillStyle = cg; ctx.fillRect(x - r * 0.55, y - 380, r * 1.1, 380);
        drawStarFlare(x, y - 4, 24 + Math.sin(now * 8) * 4, '#ffe066', now * 1.5);
      } else if (k === 11) { // special stage: danger meteor
        const prog = 1 - tl / T;
        ctx.fillStyle = 'rgba(255,45,85,.18)'; ctx.strokeStyle = '#ff2d55'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,45,85,.3)'; ctx.beginPath(); ctx.arc(x, y, r * prog, 0, 7); ctx.fill();
      } else if (k === 12) { // special stage: gold rush lucky zone
        ctx.fillStyle = 'rgba(255,212,59,.2)'; ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#fff3bf'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('💰 VÙNG MAY MẮN (+50% CÔNG)', x, y - r - 10);
      } else { // blazing anime meteor strike
        const prog = 1 - tl / T;
        ctx.fillStyle = 'rgba(255,107,0,.15)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        drawMagicRune(x, y, r, 'rgba(255,146,43,.85)', now * 2);
        ctx.fillStyle = 'rgba(255,146,43,.26)'; ctx.beginPath(); ctx.arc(x, y, r * prog, 0, 7); ctx.fill();
        const mx = x + 300 * (1 - prog), my = y - 500 * (1 - prog);
        ctx.globalCompositeOperation = 'lighter';
        const tg = ctx.createLinearGradient(mx, my, mx + 85, my - 140);
        tg.addColorStop(0, 'rgba(255,224,102,.9)'); tg.addColorStop(0.4, 'rgba(255,107,0,.6)'); tg.addColorStop(1, 'rgba(255,40,0,0)');
        ctx.strokeStyle = tg; ctx.lineWidth = 28; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + 85, my - 140); ctx.stroke();
        const g = ctx.createRadialGradient(mx, my, 4, mx, my, 38);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#ffe066'); g.addColorStop(0.7, '#ff6b00'); g.addColorStop(1, 'rgba(255,40,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, 38, 0, 7); ctx.fill();
      }
      ctx.restore();
    }
    // boss telegraphs (Genshin-style glowing arcane magic seals & directional energy corridors!)
    for (const te of S.te) {
      const [k, x, y, r, x2, y2, w, tl, T, customCol] = te;
      const prog = Math.max(0, Math.min(1, 1 - tl / T));
      const tCol = customCol || (k === 2 ? '#be4bdb' : '#ff3860');
      ctx.save();
      if (k === 0) {
        // Luminous elemental magic seal circle + expanding charge wave + 4-pointed star glint
        ctx.globalAlpha = 0.22; ctx.fillStyle = tCol; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
        drawMagicRune(x, y, r, tCol, now * 2.2);
        // Inner expanding fill + crisp ivory-gold rim
        ctx.globalAlpha = 0.36; ctx.fillStyle = tCol; ctx.beginPath(); ctx.arc(x, y, r * prog, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = prog > 0.78 ? '#fff3bf' : tCol;
        ctx.lineWidth = prog > 0.78 ? 3.5 : 2.5;
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
        drawStarFlare(x, y, 12 + prog * 14, prog > 0.78 ? '#ffe066' : tCol, now * 4);
      } else {
        // Genshin-style elemental laser / charge corridor with marching chevrons & energy rails
        const len = Math.hypot(x2 - x, y2 - y), a = Math.atan2(y2 - y, x2 - x);
        ctx.translate(x, y); ctx.rotate(a);
        ctx.globalAlpha = 0.16; ctx.fillStyle = tCol; ctx.fillRect(0, -w / 2, len, w);
        ctx.globalAlpha = 0.38; ctx.fillStyle = tCol; ctx.fillRect(0, -w / 2, len * prog, w);
        // Glowing top & bottom rails
        ctx.globalAlpha = 0.92; ctx.strokeStyle = tCol; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(0, -w / 2); ctx.lineTo(len, -w / 2); ctx.moveTo(0, w / 2); ctx.lineTo(len, w / 2); ctx.stroke();
        // Centerline + marching directional chevrons
        ctx.strokeStyle = '#fff9db'; ctx.globalAlpha = 0.72; ctx.lineWidth = 1.8;
        const step = 64, off = (now * 240) % step;
        for (let cx = off; cx < len - 18; cx += step) {
          ctx.beginPath(); ctx.moveTo(cx - 10, -w * 0.28); ctx.lineTo(cx + 8, 0); ctx.lineTo(cx - 10, w * 0.28); ctx.stroke();
        }
        // Origin diamond seal
        ctx.globalAlpha = 0.95; ctx.fillStyle = '#fff9db';
        ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(0, -10); ctx.lineTo(-10, 0); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    // coins (culled to viewport!)
    for (const c of S.co) {
      const d = smooth('c' + c[0], c[1], c[2], 20, dt);
      if (inView(d.x, d.y, 40)) drawCoin(d.x, d.y, c[3], c[0], c[4]);
    }
    // entities sorted by y (mobs culled to viewport!)
    const ents = [];
    for (const m of S.m) {
      const d = smooth('m' + m[0], m[2], m[3], 16, dt);
      if (m[1] === 9 || inView(d.x, d.y, 90)) ents.push([d.y, 0, m, d]);
    }
    for (const p of S.p) { const d = p.i === st.id ? pd : smooth('p' + p.i, p.x, p.y, 16, dt); ents.push([d.y, 1, p, d]); }
    if (S.ch) ents.push([S.ch[1], 2, S.ch, null]);
    if (S.md === 'defense') {
      const cx = AW / 2, cy = AH / 2, bob = Math.sin(now * 3) * 5;
      ctx.save(); ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(0,245,212,.18)'; ctx.strokeStyle = '#00f5d4'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 52 + Math.sin(now * 5) * 4, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#00f5d4'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -48 + bob); ctx.lineTo(24, -10 + bob); ctx.lineTo(0, 26 + bob); ctx.lineTo(-24, -10 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ents.sort((a, b) => a[0] - b[0]);
    for (const [, type, e, d] of ents) {
      if (type === 2) { drawChestEnt(e); continue; }
      if (type === 0) {
        if (e[1] === 9) { const bd = st.cfg.bosses[S.lv] || st.cfg.bosses[0]; ART.drawBoss(ctx, d.x, d.y - 30, now, e[5], S.b && S.b.rage, S.b && S.b.st, bd.key, bd.tier); }
        else {
          if (e[5] & 8) {
            ctx.save(); ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.ellipse(d.x, d.y + 4, 34, 14, 0, 0, 7); ctx.stroke();
            ctx.translate(d.x, d.y); ctx.scale(1.42, 1.42);
            ART.drawMob(ctx, e[1], 0, 0, e[0], now, e[5], e[4]);
            ctx.restore();
          } else ART.drawMob(ctx, e[1], d.x, d.y, e[0], now, e[5], e[4]);
        }
      } else drawPlayer(e, d);
    }
    // projectiles (extrapolated & culled to viewport!)
    for (const pr of S.pr) {
      const tr = projTrack.get(pr[0]);
      let x = pr[2], y = pr[3];
      if (tr) { const age = Math.min(0.06, t - tr.t); x = tr.x + tr.vx * age; y = tr.y + tr.vy * age; }
      if (inView(x, y, 60)) drawProj(pr[1], x, y - 14, pr[4]);
    }
    // shadow-step phantom slash trails (additive anime ribbon, zero shadowBlur!)
    for (let i = trails.length - 1; i >= 0; i--) {
      const tr = trails[i]; tr.t += dt;
      if (tr.t > tr.T) { trails.splice(i, 1); continue; }
      const f = 1 - tr.t / tr.T;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      ctx.globalAlpha = f * 0.35; ctx.strokeStyle = '#9c36b5'; ctx.lineWidth = 34 * f;
      ctx.beginPath(); ctx.moveTo(tr.x1, tr.y1 - 18); ctx.lineTo(tr.x2, tr.y2 - 18); ctx.stroke();
      ctx.globalAlpha = f * 0.85; ctx.strokeStyle = '#e599f7'; ctx.lineWidth = 14 * f;
      ctx.beginPath(); ctx.moveTo(tr.x1, tr.y1 - 18); ctx.lineTo(tr.x2, tr.y2 - 18); ctx.stroke();
      ctx.globalAlpha = f; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4 * f;
      ctx.beginPath(); ctx.moveTo(tr.x1, tr.y1 - 18); ctx.lineTo(tr.x2, tr.y2 - 18); ctx.stroke();
      drawStarFlare(tr.x2, tr.y2 - 18, 22 * f, '#e599f7', tr.t * 8);
      ctx.restore();
    }
    // Laser beams, slash chains, drain tethers, heaven spears (capped for locked 60 FPS!)
    const maxL = lowFx ? 12 : 24, maxR = lowFx ? 14 : 32;
    if (lasers.length > maxL) lasers.splice(0, lasers.length - maxL);
    if (rings.length > maxR) rings.splice(0, rings.length - maxR);
    for (let i = lasers.length - 1; i >= 0; i--) {
      const l = lasers[i]; l.t += dt;
      if (l.t < 0) continue;
      if (l.t > l.T) { lasers.splice(i, 1); continue; }
      const f = 1 - l.t / l.T, col = l.col || '#be4bdb';
      const dx = l.x2 - l.x1, dy = l.y2 - l.y1, len = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
      ctx.save(); if (!lowFx) ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      if (l.kind === 'slash') {
        // Razor-tapered anime flash-slash + X-impact glint!
        ctx.translate(l.x1, l.y1); ctx.rotate(ang);
        const w = l.w * 0.65 * f;
        ctx.globalAlpha = f * 0.45; ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -w * 1.9, len, 0); ctx.quadraticCurveTo(len * 0.5, w * 1.9, 0, 0); ctx.fill();
        ctx.globalAlpha = f; ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -w * 0.55, len, 0); ctx.quadraticCurveTo(len * 0.5, w * 0.55, 0, 0); ctx.fill();
        ctx.restore();
        drawStarFlare(l.x2, l.y2, 26 * f, col, ang + 0.78);
        continue;
      } else if (l.kind === 'drain') {
        // Undulating crimson siphon wave + soul orbs flowing to caster!
        ctx.globalAlpha = f * 0.9; ctx.strokeStyle = col; ctx.lineWidth = l.w * 0.42 * f;
        ctx.beginPath();
        for (let s = 0; s <= 12; s++) {
          const u = s / 12, wave = Math.sin(u * 10 - now * 22) * 8 * Math.sin(u * Math.PI);
          const px = l.x1 + dx * u - (dy / len) * wave, py = l.y1 + dy * u + (dx / len) * wave;
          if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.strokeStyle = '#fff0f6'; ctx.lineWidth = 2.2 * f; ctx.stroke();
        const orbU = (1 - (l.t / l.T) * 1.4 + 1) % 1;
        ctx.fillStyle = '#ff8fab'; ctx.beginPath(); ctx.arc(l.x1 + dx * orbU, l.y1 + dy * orbU, 5.5 * f, 0, 7); ctx.fill();
      } else if (l.kind === 'spear') {
        // Heavenly light pillar with radiant rings + ground star flare!
        ctx.globalAlpha = f * 0.35; ctx.strokeStyle = col; ctx.lineWidth = l.w * 2.1 * f;
        ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
        ctx.globalAlpha = f * 0.9; ctx.lineWidth = l.w * 0.95 * f;
        ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
        ctx.globalAlpha = f; ctx.strokeStyle = '#fff'; ctx.lineWidth = l.w * 0.38 * f;
        ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
        ctx.restore();
        drawStarFlare(l.x2, l.y2, 34 * f, col, l.t * 6);
        continue;
      } else {
        // Pulsing anime energy cannon with outer plasma sheath + crackling helix + white core
        const pulse = 1 + Math.sin(now * 45) * 0.14;
        ctx.globalAlpha = f * 0.34; ctx.strokeStyle = col; ctx.lineWidth = l.w * 1.95 * f * pulse;
        ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
        ctx.globalAlpha = f * 0.9; ctx.lineWidth = l.w * f * pulse;
        ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
        ctx.globalAlpha = f; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = l.w * 0.36 * f;
        ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
        // Muzzle & tip flares
        ctx.restore();
        drawStarFlare(l.x1, l.y1, l.w * 0.9 * f, col, now * 5);
        drawStarFlare(l.x2, l.y2, l.w * 1.1 * f, col, -now * 5);
        continue;
      }
      ctx.restore();
    }
    // Elemental anime shockwave rings (boom / ice / holy / void / thorn / default)
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.t += dt;
      if (r.t > r.T) { rings.splice(i, 1); continue; }
      const f = r.t / r.T, ease = 1 - (1 - f) * (1 - f);
      const rad = r.r0 + (r.r1 - r.r0) * ease, al = 1 - f;
      ctx.save(); if (!lowFx) ctx.globalCompositeOperation = 'lighter';
      if (r.fill) {
        if (lowFx) {
          ctx.globalAlpha = al * 0.22; ctx.fillStyle = r.col; ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, 7); ctx.fill();
        } else {
          const g = ctx.createRadialGradient(r.x, r.y, rad * 0.15, r.x, r.y, rad);
          g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, r.col); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = al * 0.32; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, 7); ctx.fill();
        }
      }
      ctx.globalAlpha = al * 0.4; ctx.strokeStyle = r.col; ctx.lineWidth = (10 * al + 2);
      ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, 7); ctx.stroke();
      ctx.globalAlpha = al; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (2.6 * al + 0.8);
      ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, 7); ctx.stroke();
      if (r.style === 'boom') {
        // Radial anime explosion spikes
        ctx.fillStyle = r.col; ctx.globalAlpha = al * 0.85;
        for (let k = 0; k < 8; k++) {
          const a = k * Math.PI / 4 + 0.2;
          ctx.beginPath();
          ctx.moveTo(r.x + Math.cos(a - 0.1) * rad * 0.65, r.y + Math.sin(a - 0.1) * rad * 0.65);
          ctx.lineTo(r.x + Math.cos(a) * rad * 1.15, r.y + Math.sin(a) * rad * 1.15);
          ctx.lineTo(r.x + Math.cos(a + 0.1) * rad * 0.65, r.y + Math.sin(a + 0.1) * rad * 0.65);
          ctx.closePath(); ctx.fill();
        }
      } else if (r.style === 'ice') {
        // 6-point crystalline frost nova burst
        ctx.strokeStyle = '#e7f5ff'; ctx.lineWidth = 2.4 * al + 0.8; ctx.globalAlpha = al * 0.9;
        for (let k = 0; k < 6; k++) {
          const a = k * Math.PI / 3 + f * 0.4;
          const x2 = r.x + Math.cos(a) * rad, y2 = r.y + Math.sin(a) * rad;
          ctx.beginPath(); ctx.moveTo(r.x + Math.cos(a) * rad * 0.25, r.y + Math.sin(a) * rad * 0.25); ctx.lineTo(x2, y2); ctx.stroke();
          // crystal chevrons
          const mx = r.x + Math.cos(a) * rad * 0.72, my = r.y + Math.sin(a) * rad * 0.72;
          ctx.beginPath();
          ctx.moveTo(mx + Math.cos(a + 0.7) * 10 * al, my + Math.sin(a + 0.7) * 10 * al);
          ctx.lineTo(mx, my);
          ctx.lineTo(mx + Math.cos(a - 0.7) * 10 * al, my + Math.sin(a - 0.7) * 10 * al);
          ctx.stroke();
        }
      } else if (r.style === 'holy') {
        // Expanding sacred magic rune circle + center flare
        ctx.globalAlpha = al * 0.85;
        drawMagicRune(r.x, r.y, rad * 0.92, r.col, f * 2.2);
        if (al > 0.35) drawStarFlare(r.x, r.y, rad * 0.35 * al, r.col, f * 3);
      } else if (r.style === 'void') {
        // Swirling dimensional rift arcs
        ctx.strokeStyle = r.col; ctx.lineWidth = 4 * al + 1; ctx.globalAlpha = al * 0.9;
        for (let k = 0; k < 4; k++) {
          const a = f * 4 + k * Math.PI / 2;
          ctx.beginPath(); ctx.arc(r.x, r.y, rad * 0.78, a, a + 0.9); ctx.stroke();
        }
      } else if (r.style === 'thorn') {
        // Ring of emerald razor thorns
        ctx.fillStyle = '#b2f2bb'; ctx.globalAlpha = al * 0.9;
        for (let k = 0; k < 12; k++) {
          const a = k * Math.PI / 6;
          ctx.beginPath();
          ctx.moveTo(r.x + Math.cos(a - 0.08) * rad * 0.8, r.y + Math.sin(a - 0.08) * rad * 0.8);
          ctx.lineTo(r.x + Math.cos(a) * rad * 1.18, r.y + Math.sin(a) * rad * 1.18);
          ctx.lineTo(r.x + Math.cos(a + 0.08) * rad * 0.8, r.y + Math.sin(a + 0.08) * rad * 0.8);
          ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
    }
    // Forked anime thunderbolts (multi-branch electric strike!)
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i]; b.t += dt;
      if (b.t > 0.28) { bolts.splice(i, 1); continue; }
      const f = 1 - b.t / 0.28;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const pts = [[b.x + 56, b.y - 430]];
      for (let k = 1; k <= 9; k++) {
        pts.push([b.x + 56 * (1 - k / 9) + (k < 9 ? Math.sin(b.seed + k * 7.3) * 26 : 0), b.y - 430 + 430 * k / 9 - 8]);
      }
      const strokeBolt = (w, col, al) => {
        ctx.globalAlpha = f * al; ctx.strokeStyle = col; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
        ctx.stroke();
      };
      strokeBolt(16 * f, '#339af0', 0.35);
      strokeBolt(7 * f, '#74d9f7', 0.9);
      strokeBolt(2.6 * f, '#ffffff', 1);
      // 2 crackling side branches
      for (const bi of [3, 6]) {
        const [bx, by] = pts[bi], dir = bi === 3 ? -1 : 1;
        ctx.globalAlpha = f * 0.85; ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 2.5 * f;
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + dir * 28, by + 34); ctx.lineTo(bx + dir * 48, by + 72); ctx.stroke();
      }
      ctx.restore();
      drawStarFlare(b.x, b.y - 8, 30 * f, '#74d9f7', b.seed);
    }
    // particles (including anime velocity sparks & 4-point sparkles!)
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i]; q.life -= dt;
      if (q.life <= 0) { parts.splice(i, 1); continue; }
      q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt;
      ctx.globalAlpha = Math.min(1, q.life / q.max * 1.5);
      ctx.fillStyle = q.color;
      if (q.plus) { ctx.fillRect(q.x - 1, q.y - 4, 2.5, 8); ctx.fillRect(q.x - 4, q.y - 1, 8, 2.5); }
      else if (q.coin) { ctx.beginPath(); ctx.ellipse(q.x, q.y, q.size * Math.abs(Math.cos(now * 9 + q.size)) + 1, q.size, 0, 0, 7); ctx.fill(); }
      else if (q.kind === 'spark') {
        ctx.strokeStyle = q.color; ctx.lineWidth = Math.max(1.5, q.size * 0.55); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 0.045, q.y - q.vy * 0.045); ctx.stroke();
      } else if (q.kind === 'star') {
        const s = q.size * 1.4;
        ctx.beginPath(); ctx.moveTo(q.x, q.y - s); ctx.lineTo(q.x + s * 0.3, q.y - s * 0.3); ctx.lineTo(q.x + s, q.y); ctx.lineTo(q.x + s * 0.3, q.y + s * 0.3); ctx.lineTo(q.x, q.y + s); ctx.lineTo(q.x - s * 0.3, q.y + s * 0.3); ctx.lineTo(q.x - s, q.y); ctx.lineTo(q.x - s * 0.3, q.y - s * 0.3); ctx.closePath(); ctx.fill();
      } else { ctx.beginPath(); ctx.arc(q.x, q.y, q.size, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    // floating numbers
    ctx.textAlign = 'center';
    for (let i = nums.length - 1; i >= 0; i--) {
      const n = nums[i]; n.t += dt;
      if (n.t > (n.label ? (n.big ? 2.4 : 1.3) : 0.8)) { nums.splice(i, 1); continue; }
      if (n.t < 0) continue;
      let x = n.x, y = n.y;
      if (n.follow != null) { const d = disp.get('p' + n.follow); if (!d) { nums.splice(i, 1); continue; } x = d.x + (n.label ? 0 : 18); y = d.y - (n.label ? 100 : 60) - (n.dy || 0); }
      y -= n.t * (n.label ? 30 : 50);
      const sc = n.c ? 1 + Math.max(0, 0.25 - n.t) * 3 : n.big ? 1 + Math.max(0, 0.3 - n.t) * 2 : 1;
      ctx.globalAlpha = Math.max(0, Math.min(1, ((n.label ? (n.big ? 2.4 : 1.3) : 0.8) - n.t) * 4));
      ctx.font = `900 ${Math.round((n.big ? 20 : n.label ? 16 : n.c ? 20 : n.small ? 13 : 15) * sc)}px Nunito, sans-serif`;
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(40,20,60,.8)'; ctx.fillStyle = n.col;
      const txt = n.c ? n.v + '!' : n.small ? '-' + n.v : String(n.v);
      ctx.strokeText(txt, x, y); ctx.fillText(txt, x, y);
    }
    ctx.globalAlpha = 1;
    // aim reticle
    if (p0 && !p0.d && performance.now() - mouse.moved < 2500) {
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(aimPt.x, aimPt.y, 10, 0, 7); ctx.moveTo(aimPt.x - 15, aimPt.y); ctx.lineTo(aimPt.x - 5, aimPt.y); ctx.moveTo(aimPt.x + 5, aimPt.y); ctx.lineTo(aimPt.x + 15, aimPt.y); ctx.stroke();
    }
    ctx.restore();
    // forget stale smoothed entities
    if (Math.random() < 0.05) for (const [k, v] of disp) if (now - v.seen > 1) disp.delete(k);
    drawHUD(p0, dt);
    updateLvlUI(p0);
  }

  // ---------------------------------------------------------------- HUD
  function panel(x, y, w, h, a = 0.72) {
    ctx.fillStyle = `rgba(18,22,38,${a})`; ART.rr(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(211,188,142,.48)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  function text(s, x, y, size, col = '#fff', align = 'left', weight = 900) {
    ctx.font = `${weight} ${size}px Nunito, sans-serif`; ctx.textAlign = align;
    ctx.lineWidth = Math.max(2, size / 6); ctx.strokeStyle = 'rgba(30,20,50,.85)'; ctx.strokeText(s, x, y);
    ctx.fillStyle = col; ctx.fillText(s, x, y);
  }
  const btnPrevCd = [0, 0, 0, 0], btnFlash = [0, 0, 0, 0];
  function drawSkillOrb(x, y, r, key, subLabel, frac, secs, col, iconKind, idx, held) {
    // Track ready-flash pop when cooldown finishes
    const onCd = frac > 0.01;
    if (btnPrevCd[idx] && !onCd) btnFlash[idx] = 0.5;
    btnPrevCd[idx] = onCd;
    if (btnFlash[idx] > 0) btnFlash[idx] = Math.max(0, btnFlash[idx] - 0.016);
    const fl = btnFlash[idx];
    const pulse = onCd ? 0 : (Math.sin(now * 5 + idx * 1.4) * 0.5 + 0.5);

    ctx.save();
    ctx.translate(x, y);
    if (held) ctx.scale(0.92, 0.92);

    // 1. Ready outer pulsing halo + rotating orbital arc
    if (!onCd) {
      ctx.globalAlpha = 0.22 + pulse * 0.18;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(0, 0, r + 5 + pulse * 3, 0, 7); ctx.fill();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      const rot = now * 2.4 + idx * 1.5;
      ctx.beginPath(); ctx.arc(0, 0, r + 4, rot, rot + 1.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r + 4, rot + Math.PI, rot + Math.PI + 1.4); ctx.stroke();
    }
    // Ready flash expanding ring!
    if (fl > 0) {
      const k = 1 - fl / 0.5;
      ctx.globalAlpha = (1 - k) * 0.9;
      ctx.strokeStyle = '#fff9db'; ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(0, 0, r + k * 20, 0, 7); ctx.stroke();
    }

    // 2. Glossy orb body (zero per-frame gradient allocation in lowFx!)
    ctx.globalAlpha = 1;
    if (lowFx) {
      ctx.fillStyle = onCd ? '#221c33' : col;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
      if (!onCd) {
        ctx.fillStyle = 'rgba(255,255,255,.26)';
        ctx.beginPath(); ctx.arc(-r * 0.24, -r * 0.26, r * 0.42, 0, 7); ctx.fill();
      }
    } else {
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
      if (onCd) {
        g.addColorStop(0, '#3a324d'); g.addColorStop(1, '#14111f');
      } else {
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.28, col); g.addColorStop(1, '#1c1530');
      }
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
    }

    // 3. Vector emblem inside orb
    ctx.save();
    ctx.globalAlpha = onCd ? 0.32 : 0.92;
    ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = Math.max(1.8, r * 0.09); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const s = r * 0.44;
    if (iconKind === 0) { // Attack: crossed slash blade
      ctx.beginPath(); ctx.moveTo(-s, s); ctx.lineTo(s, -s); ctx.moveTo(-s * 0.3, -s * 0.3); ctx.lineTo(s * 0.5, s * 0.5); ctx.stroke();
    } else if (iconKind === 1) { // Dash: twin wind chevrons
      ctx.beginPath(); ctx.moveTo(-s * 0.7, -s * 0.6); ctx.lineTo(0, 0); ctx.lineTo(-s * 0.7, s * 0.6);
      ctx.moveTo(0, -s * 0.6); ctx.lineTo(s * 0.75, 0); ctx.lineTo(0, s * 0.6); ctx.stroke();
    } else if (iconKind === 2) { // Skill 1: 4-point arcane star
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? s * 0.32 : s * 1.05; if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
    } else { // Skill 2: blazing ultimate crest
      ctx.beginPath(); ctx.moveTo(0, -s * 1.1); ctx.quadraticCurveTo(s, -s * 0.1, s * 0.5, s * 0.9); ctx.lineTo(0, s * 0.45); ctx.lineTo(-s * 0.5, s * 0.9); ctx.quadraticCurveTo(-s, -s * 0.1, 0, -s * 1.1); ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // 4. Cooldown pie + glowing progress arc
    if (onCd) {
      ctx.fillStyle = 'rgba(8,6,18,.58)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r - 1.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - frac)); ctx.stroke();
    } else {
      // Top glass specular crescent
      ctx.fillStyle = 'rgba(255,255,255,.26)';
      ctx.beginPath(); ctx.ellipse(0, -r * 0.42, r * 0.56, r * 0.24, 0, 0, 7); ctx.fill();
    }

    // 5. Metallic outer bezel ring
    ctx.strokeStyle = onCd ? 'rgba(255,255,255,.28)' : '#fff3bf';
    ctx.lineWidth = onCd ? 2 : 2.8;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();

    // 6. Countdown number or Keycap badge
    if (secs && secs > 0) {
      text(secs.toFixed(1), 0, 6, Math.round(r * 0.55), '#ffe066', 'center');
    } else if (subLabel) {
      text(subLabel, 0, r * 0.72, Math.max(9, Math.round(r * 0.26)), '#fff', 'center');
    }
    if (key) {
      ctx.fillStyle = '#181426'; ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(r * 0.72, -r * 0.72, 9.5, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe066'; ctx.font = '900 10px Nunito, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(key, r * 0.72, -r * 0.72 + 3.5);
    }
    ctx.restore();
  }

  function drawHUD(p, dt) {
    const C = st.cfg;
    const RW = W, RH = H;                                   // real screen size
    const hs = Math.max(0.55, Math.min(1, Math.min(RW / 1100, RH / 640)));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (hurtFlash > 0) {
      const g = ctx.createRadialGradient(RW / 2, RH / 2, Math.min(RW, RH) * 0.3, RW / 2, RH / 2, Math.max(RW, RH) * 0.7);
      g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(255,30,60,${hurtFlash * 1.4})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, RW, RH);
    }
    if (goldFlash > 0) { ctx.fillStyle = `rgba(255,224,102,${goldFlash * 0.6})`; ctx.fillRect(0, 0, RW, RH); }
    // cinematic vignette, low-HP pulse, dash speed lines
    {
      const vg = ctx.createRadialGradient(RW / 2, RH / 2, Math.min(RW, RH) * 0.45, RW / 2, RH / 2, Math.hypot(RW, RH) * 0.6);
      vg.addColorStop(0, 'rgba(10,5,25,0)'); vg.addColorStop(1, `rgba(10,5,25,${0.32 + letterbox * 0.25})`);
      ctx.fillStyle = vg; ctx.fillRect(0, 0, RW, RH);
      if (p && !p.d && p.hp / p.mhp < 0.3) {
        const a = 0.22 + Math.sin(now * 7) * 0.12;
        const rg = ctx.createRadialGradient(RW / 2, RH / 2, Math.min(RW, RH) * 0.35, RW / 2, RH / 2, Math.hypot(RW, RH) * 0.6);
        rg.addColorStop(0, 'rgba(255,0,40,0)'); rg.addColorStop(1, `rgba(255,0,40,${a})`);
        ctx.fillStyle = rg; ctx.fillRect(0, 0, RW, RH);
      }
      if (p && (p.f & 1)) {
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
        for (let i = 0; i < 26; i++) {
          const a = Math.random() * Math.PI * 2, r0 = Math.hypot(RW, RH) * 0.3, r1 = r0 + 80 + Math.random() * 160;
          ctx.beginPath(); ctx.moveTo(RW / 2 + Math.cos(a) * r0, RH / 2 + Math.sin(a) * r0); ctx.lineTo(RW / 2 + Math.cos(a) * r1, RH / 2 + Math.sin(a) * r1); ctx.stroke();
        }
      }
      if (S.b && S.b.rage) {
        const a = 0.08 + Math.sin(now * 5) * 0.04;
        const rg = ctx.createRadialGradient(RW / 2, RH / 2, Math.min(RW, RH) * 0.35, RW / 2, RH / 2, Math.hypot(RW, RH) * 0.65);
        rg.addColorStop(0, 'rgba(255,40,0,0)'); rg.addColorStop(1, `rgba(255,40,0,${a})`);
        ctx.fillStyle = rg; ctx.fillRect(0, 0, RW, RH);
      }
    }
    if (p && p.d) { ctx.fillStyle = 'rgba(30,20,50,.45)'; ctx.fillRect(0, 0, RW, RH); }
    if (S.ph === 'countdown') { ctx.fillStyle = 'rgba(30,20,50,.35)'; ctx.fillRect(0, 0, RW, RH); }
    // everything below is drawn in a scaled "virtual" screen VW x VH
    ctx.setTransform(dpr * hs, 0, 0, dpr * hs, 0, 0);
    const VW = RW / hs, VH = RH / hs;
    const tm = Math.max(0, S.tm);
    let topY = 10;
    if (S.ph === 'playing' || S.ph === 'results') {
      panel(VW / 2 - 90, 10, 180, 50);
      const mdTag = S.md === 'endless' ? `♾ Đợt ${S.wv} · ` : S.md === 'bossrush' ? `👹 ${S.wv}/10 · ` : S.md === 'defense' ? '🏰 ' : '⏱ ';
      text(mdTag + mmss(tm), VW / 2, 46, 26, '#fff', 'center');
      topY = 66;
      if (S.md === 'defense') {
        const cw = 260, cx = VW / 2 - cw / 2;
        panel(cx - 8, topY, cw + 16, 28, 0.7);
        ctx.fillStyle = '#1d1530'; ART.rr(ctx, cx, topY + 6, cw, 16, 8); ctx.fill();
        ctx.fillStyle = '#00f5d4'; ART.rr(ctx, cx, topY + 6, Math.max(8, cw * Math.max(0, S.chp) / Math.max(1, S.cmhp)), 16, 8); ctx.fill();
        text(`💎 Thánh Tinh: ${S.chp} / ${S.cmhp}`, VW / 2, topY + 19, 12, '#fff', 'center');
        topY += 34;
      }
    }
    if (p && p.cb >= 10) {
      const cCol = p.cb >= 100 ? '#ff2d55' : p.cb >= 50 ? '#ffd43b' : p.cb >= 20 ? '#00f5d4' : '#fff';
      const cTag = p.cb >= 100 ? 'THẦN SÁT +35%' : p.cb >= 50 ? 'CUỒNG SÁT +20%' : p.cb >= 20 ? 'HƯNG PHẤN +10%' : 'COMBO';
      text(`🔥 ${p.cb}x ${cTag}`, VW - 22, 118, p.cb >= 50 ? 22 : 18, cCol, 'right');
    }
    if (p && p.ev) {
      text(`🌟 TIẾN HÓA: ${p.ev}`, VW / 2, VH - 144, 16, '#00f5d4', 'center');
    }
    // touch: HP bar sits under the timer (bottom of the screen belongs to the thumbs)
    if (TOUCH && p) {
      const bw = 240, x = VW / 2 - bw / 2;
      panel(x - 6, topY, bw + 12, 28, 0.6);
      ctx.fillStyle = '#3b1f2b'; ART.rr(ctx, x, topY + 6, bw, 16, 8); ctx.fill();
      ctx.fillStyle = p.hp / p.mhp > 0.35 ? '#51cf66' : '#ff6b6b'; ART.rr(ctx, x, topY + 6, Math.max(16, bw * p.hp / p.mhp), 16, 8); ctx.fill();
      text(`${p.hp} / ${p.mhp}`, VW / 2, topY + 19, 12, '#fff', 'center');
      topY += 34;
    }
    const BD = C.bosses[S.lv] || C.bosses[0];
    if (S.ph === 'playing' && S.bs != null) {
      const soon = S.bs < 10;
      text(`${BD.name} xuất hiện sau ${soon ? Math.ceil(S.bs) + 's' : mmss(S.bs)}`, VW / 2, topY + 18, soon ? 18 : 15, soon ? '#ff8787' : '#fff', 'center');
      topY += 26;
    }
    // boss bar
    if (S.b) {
      const bw = Math.min(520, VW * 0.5), x = VW / 2 - bw / 2, y = topY + 4;
      panel(x - 8, y - 4, bw + 16, 36);
      ctx.fillStyle = '#3b1f2b'; ART.rr(ctx, x, y + 12, bw, 14, 7); ctx.fill();
      ctx.fillStyle = S.b.rage ? '#ff2d55' : '#ff922b'; ART.rr(ctx, x, y + 12, Math.max(14, bw * S.b.hp / S.b.mhp), 14, 7); ctx.fill();
      text(`${BD.name} · ${BD.diff}${S.b.rage ? ' — CUỒNG NỘ!' : ''}`, VW / 2, y + 9, 13, '#ffe066', 'center');
      text(`${fmt(S.b.hp)} / ${fmt(S.b.mhp)}`, VW / 2, y + 24, 11, '#fff', 'center');
    }
    // live FPS tracker + ranking
    fpsFrames++; fpsAcc += dt;
    if (fpsAcc >= 0.4) { fpsAvg = Math.round(fpsFrames / fpsAcc); fpsFrames = 0; fpsAcc = 0; }
    const rank = [...S.p].sort((a, b) => b.s - a.s).slice(0, 6);
    const rw = 210, rh = 30 + rank.length * 22;
    panel(VW - rw - 12, 12, rw, rh);
    text('BẢNG ĐIỂM', VW - rw / 2 - 12, 32, 13, '#ffe066', 'center');
    rank.forEach((q, i) => {
      const y = 54 + i * 22, col = q.i === st.id ? '#ffe066' : '#fff';
      text(`${i + 1}. ${q.n.slice(0, 12)}`, VW - rw, y, 13, col);
      text(fmt(q.s), VW - 22, y, 13, col, 'right');
    });
    text(`${fpsAvg} FPS · [P] ${lowFx ? '⚡Mượt' : '✨Đẹp'}`, VW - 16, 12 + rh + 16, 11, fpsAvg >= 50 ? '#8ce99a' : '#ffd43b', 'right');
    if (!p) return;
    // my score / gold
    panel(12, 12, 190, 84);
    text(`Điểm: ${fmt(p.s)}`, 24, 38, 18, '#fff');
    ctx.fillStyle = '#fcc419'; ctx.beginPath(); ctx.arc(31, 56, 7 + coinPulse * 10, 0, 7); ctx.fill();
    text(`${fmt(p.g)} vàng`, 44, 62, 15, '#ffe066');
    text(`Cấp ${p.lv}`, 190, 62, 15, '#8ce99a', 'right');
    ctx.fillStyle = '#3b1f2b'; ART.rr(ctx, 24, 72, 166, 10, 5); ctx.fill();
    ctx.fillStyle = xpPulse > 0 ? '#d3f9d8' : '#8ce99a'; ART.rr(ctx, 24, 72, Math.max(10, 166 * Math.min(1, p.xp)), 10, 5); ctx.fill();
    const baseCh = C.characters[p.c], gh2 = p.hid ? C.heroes[p.hid] : null;
    const ch = gh2 ? { ...baseCh, attack: gh2.attack, skill: gh2.skill, skill2: gh2.skill2 } : baseCh;
    // prominent XP progress bar along bottom edge (both PC & mobile)
    {
      const xw = Math.min(540, VW - 32), xx = VW / 2 - xw / 2, xy = VH - (TOUCH ? 16 : 114);
      ctx.fillStyle = 'rgba(20,16,38,.72)'; ART.rr(ctx, xx - 4, xy - 4, xw + 8, 18, 9); ctx.fill();
      ctx.fillStyle = '#251e3d'; ART.rr(ctx, xx, xy, xw, 10, 5); ctx.fill();
      const xg = ctx.createLinearGradient(xx, 0, xx + xw, 0);
      xg.addColorStop(0, '#3bc9db'); xg.addColorStop(1, '#51cf66');
      ctx.fillStyle = xpPulse > 0 ? '#d3f9d8' : xg;
      ART.rr(ctx, xx, xy, Math.max(10, xw * Math.min(1, p.xp)), 10, 5); ctx.fill();
      text(`Cấp ${p.lv}  ·  XP ${p.xpv || 0} / ${p.xpn || 1}`, VW / 2, xy + 9, 10.5, '#fff', 'center');
    }
    if (!TOUCH) {
      // bottom: hp + skills (attack, dash, skill 1, skill 2)
      const bw = 520, bx = VW / 2 - bw / 2, by = VH - 92;
      panel(bx - 12, by - 12, bw + 24, 96, 0.6);
      ctx.fillStyle = '#3b1f2b'; ART.rr(ctx, bx, by, bw, 20, 10); ctx.fill();
      const hpf = p.hp / p.mhp;
      ctx.fillStyle = hpf > 0.35 ? '#51cf66' : '#ff6b6b'; ART.rr(ctx, bx, by, Math.max(20, bw * hpf), 20, 10); ctx.fill();
      text(`${p.hp} / ${p.mhp}`, VW / 2, by + 15, 13, '#fff', 'center');
      const icons = [
        ['J', ch.attack.name, p.cd[0], null, '#74c0fc'],
        ['Q', 'Lướt', p.cd[1], null, '#20c997'],
        ['E', ch.skill.name, p.cd[2], p.cd[3], '#ff4f8b'],
        ['R', ch.skill2.name, p.cd[4] || 0, p.cd[5] || 0, '#9775fa'],
      ];
      icons.forEach(([key, name, frac, secs, col], i) => {
        const cx = bx + 62 + i * 130, cy = by + 50;
        drawSkillOrb(cx - 40, cy, 20, key, '', frac, secs, col, i, i, false);
        text(name, cx - 12, cy + 5, 11.5, frac > 0.01 ? '#868e96' : '#fff');
      });
    }
    // minimap (bottom-right on desktop, under the score panel on touch)
    const [AW, AH] = C.arena, mw = TOUCH ? 130 : 180, mh = mw * AH / AW;
    const mx = TOUCH ? 14 : VW - mw - 14, my = TOUCH ? 106 : VH - mh - 14;
    panel(mx - 4, my - 4, mw + 8, mh + 8, 0.6);
    ctx.fillStyle = 'rgba(140,233,154,.25)'; ctx.fillRect(mx, my, mw, mh);
    const sx = mw / AW, sy = mh / AH;
    ctx.fillStyle = '#ff6b6b';
    for (const m of S.m) { if (m[1] === 9) continue; ctx.fillRect(mx + m[2] * sx - 1, my + m[3] * sy - 1, 2.5, 2.5); }
    for (const m of S.m) if (m[1] === 9) { ctx.fillStyle = '#ff922b'; ctx.beginPath(); ctx.arc(mx + m[2] * sx, my + m[3] * sy, 6, 0, 7); ctx.fill(); }
    for (const q of S.p) { ctx.fillStyle = q.i === st.id ? '#ffe066' : '#74c0fc'; ctx.beginPath(); ctx.arc(mx + q.x * sx, my + q.y * sy, q.i === st.id ? 4 : 3, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1;
    ctx.strokeRect(mx + (cam.x - RW / 2 / zoom) * sx, my + (cam.y - RH / 2 / zoom) * sy, RW / zoom * sx, RH / zoom * sy);
    // off-screen boss arrow (real screen coords)
    const bm = S.m.find(m => m[1] === 9);
    if (bm) {
      const sxp = (bm[2] - cam.x) * zoom + RW / 2, syp = (bm[3] - cam.y) * zoom + RH / 2;
      if (sxp < 0 || sxp > RW || syp < 0 || syp > RH) {
        const a = Math.atan2(syp - RH / 2, sxp - RW / 2), R = Math.min(RW, RH) / 2 - 40;
        ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.translate(RW / 2 + Math.cos(a) * R, RH / 2 + Math.sin(a) * R); ctx.rotate(a);
        ctx.fillStyle = '#ff922b'; ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-8, -14); ctx.lineTo(-8, 14); ctx.fill(); ctx.restore();
      }
    }
    // countdown / death / banners
    if (S.ph === 'countdown') {
      text(`Đối thủ: ${BD.name} (${BD.diff})`, VW / 2, VH / 2 - 120, 24, BD.color, 'center');
      text('Chuẩn bị!', VW / 2, VH / 2 - 70, 34, '#fff', 'center');
      text(String(Math.ceil(tm)), VW / 2, VH / 2 + 20, 110, '#ffe066', 'center');
      text(`${S.p.length} người chơi · Chờ thêm bạn bè vào cùng!`, VW / 2, VH / 2 + 70, 18, '#fff', 'center');
    }
    if (p.d) {
      text('Bạn đã gục!', VW / 2, VH / 2 - 20, 48, '#ff8787', 'center');
      text(`Hồi sinh sau ${Math.ceil(p.rt)}s`, VW / 2, VH / 2 + 24, 22, '#fff', 'center');
    }
    for (let i = banners.length - 1; i >= 0; i--) { banners[i].t += dt; if (banners[i].t > banners[i].T) banners.splice(i, 1); }
    if (!S.cn) banners.slice(-3).forEach((b, i, arr) => {
      ctx.globalAlpha = Math.max(0, Math.min(1, b.t * 4, (b.T - b.t) * 2));
      const y = VH * 0.3 + (arr.length - 1 - i) * -44;
      text(b.text, VW / 2, y, b.small ? 20 : 30, b.boss ? '#ff922b' : '#ffe066', 'center');
      ctx.globalAlpha = 1;
    });
    if (S.ph === 'results') text(S.won ? 'CHIẾN THẮNG!' : 'THẤT BẠI...', VW / 2, VH / 2, 72, S.won ? '#ffe066' : '#ff8787', 'center');
    if (TOUCH && RH > RW) text('↻ Xoay ngang điện thoại để chơi dễ hơn', VW / 2, VH - 20, 16, '#fff', 'center');
    drawCinema(RW, RH, hs);
    if (TOUCH) drawTouchControls(p, ch);
  }

  function drawCinema(RW, RH, hs) {
    if (letterbox < 0.01) return;
    const C = st.cfg, BD = C.bosses[S.lv] || C.bosses[0], cn = S.cn;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bh = RH * 0.12 * letterbox;
    ctx.fillStyle = '#05030a'; ctx.fillRect(0, 0, RW, bh); ctx.fillRect(0, RH - bh, RW, bh);
    ctx.setTransform(dpr * hs, 0, 0, dpr * hs, 0, 0);
    const VW = RW / hs, VH = RH / hs;
    if (cn && cn[0] === 'in') {
      const k = cn[1];
      if (k < 0.25) { ctx.fillStyle = `rgba(255,40,60,${0.35 * (1 - k / 0.25)})`; ctx.fillRect(0, 0, VW, VH); }
      ctx.globalAlpha = Math.min(1, k * 3) * (Math.sin(now * 10) > -0.3 ? 1 : 0.6);
      text('⚠  CẢNH BÁO  ⚠', VW / 2, VH * 0.12 * letterbox + 34, 24, '#ff6b6b', 'center');
      ctx.globalAlpha = Math.max(0, Math.min(1, (k - 0.6) * 3));
      const sc = 1 + Math.max(0, 0.9 - k) * 0.4;
      ctx.save(); ctx.translate(VW / 2, VH * 0.76); ctx.scale(sc, sc);
      text(BD.name.toUpperCase(), 0, 0, 52, BD.color, 'center');
      ctx.restore();
      text(`Cấp ${S.lv + 1} · ${BD.diff}`, VW / 2, VH * 0.76 + 38, 22, '#fff', 'center');
      ctx.fillStyle = BD.color; ctx.fillRect(VW / 2 - 160 * Math.min(1, k), VH * 0.76 + 52, 320 * Math.min(1, k), 4);
      ctx.globalAlpha = 1;
    } else if (cn && cn[0] === 'down') {
      const k = cn[1];
      if (k < 0.2) { ctx.fillStyle = `rgba(255,255,255,${0.9 * (1 - k / 0.2)})`; ctx.fillRect(0, 0, VW, VH); }
      const sc = 1 + Math.max(0, 0.4 - k) * 2.5;
      ctx.save(); ctx.translate(VW / 2, VH * 0.3); ctx.scale(sc, sc);
      text('HẠ GỤC!', 0, 0, 64, '#ffe066', 'center');
      ctx.restore();
      text(BD.name, VW / 2, VH * 0.3 + 40, 22, '#fff', 'center');
    } else if (S.ph === 'playing' && now - startCineAt < 2.6) {
      const k = now - startCineAt;
      ctx.globalAlpha = Math.max(0, Math.min(1, k * 2, (2.6 - k) * 2));
      text(`CẤP ${S.lv + 1}`, VW / 2, VH * 0.36, 26, '#fff', 'center');
      text(BD.name.toUpperCase(), VW / 2, VH * 0.36 + 52, 48, BD.color, 'center');
      text(`Sống sót ${mmss(BD.spawn_at)} — boss sẽ xuất hiện. Hạ boss để chiến thắng!`, VW / 2, VH * 0.36 + 88, 18, '#fff', 'center');
      ctx.globalAlpha = 1;
    }
  }

  function drawTouchControls(p, ch) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const b = btnLayout();
    // glossy arcane joystick
    const jx = touch.joy !== null ? touch.ox : 110, jy = touch.joy !== null ? touch.oy : H - 110;
    ctx.save();
    ctx.globalAlpha = touch.joy !== null ? 0.65 : 0.35;
    ctx.fillStyle = 'rgba(20,24,42,.6)'; ctx.strokeStyle = '#74d9f7'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(jx, jy, 62, 0, 7); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = touch.joy !== null ? 0.95 : 0.6;
    let kx = jx, ky = jy;
    if (touch.joy !== null) {
      const dx = touch.x - touch.ox, dy = touch.y - touch.oy, L = Math.hypot(dx, dy), m = Math.min(L, 50);
      if (L > 0) { kx += dx / L * m; ky += dy / L * m; }
    }
    const jg = ctx.createRadialGradient(kx - 6, ky - 6, 4, kx, ky, 28);
    jg.addColorStop(0, '#fff'); jg.addColorStop(0.4, '#74d9f7'); jg.addColorStop(1, '#3b5bdb');
    ctx.fillStyle = jg; ctx.beginPath(); ctx.arc(kx, ky, 28, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff3bf'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    // glossy anime skill orbs!
    drawSkillOrb(b.atk.x, b.atk.y, b.atk.r, '', 'ĐÁNH', 0, 0, '#ff4f8b', 0, 0, touch.atk !== null);
    drawSkillOrb(b.dash.x, b.dash.y, b.dash.r, '', 'LƯỚT', p.cd[1], 0, '#20c997', 1, 1, false);
    drawSkillOrb(b.sk.x, b.sk.y, b.sk.r, '', ch.skill.name.split(' ')[0], p.cd[2], p.cd[3], '#9775fa', 2, 2, false);
    drawSkillOrb(b.sk2.x, b.sk2.y, b.sk2.r, '', ch.skill2.name.split(' ')[0], p.cd[4] || 0, p.cd[5] || 0, '#339af0', 3, 3, false);
  }

  requestAnimationFrame(frame);
  return { onSnap, reset, resize };
})();

connect();
if (TOUCH) document.body.classList.add('touch');
requestAnimationFrame(ts => lobbyAnim(ts / 1000));
