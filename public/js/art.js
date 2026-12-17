// Chibi Raid — all drawing code (characters, monsters, boss, items, background).
'use strict';

const ART = {};

// ---------------- Preloaded Transparent Anime Chibi PNG Sprites ----------------
const HERO_SPR = {}, PET_SPR = {}, WEAP_SPR = {}, GEAR_SPR = {}, MOB_SPR = {}, FORGE_SPR = {};
const ARENA_TILE = new Image();
ARENA_TILE.src = 'assets/arena_tile.png';
function _loadImg(map, key, src) {
  const im = new Image();
  im.src = src;
  map[key] = im;
}
['sword', 'knight', 'archer', 'mage', 'assassin', 'priest', 'gunner', 'berserker', 'cryo',
 'h51', 'h52', 'h53', 'h54', 'h55', 'h56'].forEach(k => _loadImg(HERO_SPR, k, `assets/heroes/${k}.png`));
['dog', 'icecat', 'firedrg', 'healbun', 'zapowl', 'voidfox', 'phoenix', 'unicorn',
 'pandamk', 'shiba', 'slimepet', 'batvamp', 'mechbot', 'sakuradeer', 'thunderwolf', 'abysskrak', 'celestlion', 'stardragon', 'slotking']
  .forEach(k => _loadImg(PET_SPR, k, `assets/pets/${k}.png`));
['sword', 'knight', 'archer', 'mage', 'assassin', 'priest', 'gunner', 'berserker', 'cryo']
  .forEach(k => _loadImg(WEAP_SPR, k, `assets/weapons/${k}.png`));
['weapon', 'armor', 'helmet', 'boots', 'ring', 'amulet'].forEach(k => {
  _loadImg(GEAR_SPR, k, `assets/gear/${k}.png`);
  FORGE_SPR[k] = [];
  for (let i = 0; i < 6; i++) _loadImg(FORGE_SPR[k], i, `assets/forge/${k}_${i}.png`);
});
ART.gearReady = () => Object.values(GEAR_SPR).every(im => im.complete && im.naturalWidth);
['slime', 'goblin', 'bat', 'orc']
  .forEach((k, i) => _loadImg(MOB_SPR, i, `assets/mobs/${k}.png`));

ART.drawPet = function (ctx, petId, x, y, t, s = 1) {
  const im = PET_SPR[petId];
  const bob = Math.sin(t * 5) * 4.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ellipse(ctx, 0, 14, 15, 5, 'rgba(0,0,0,.22)');
  if (im && im.complete && im.naturalWidth) {
    ctx.drawImage(im, -22, -26 + bob, 44, 44);
  } else {
    ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.arc(0, -4 + bob, 12, 0, 7); ctx.fill();
  }
  ctx.restore();
};

ART.CHAR_STYLE = {
  sword:    { outfit: '#3d7bff', outfit2: '#2a56c6', trim: '#ffd166', eye: '#2b59c3', hair: '#ff7a59' },
  knight:   { outfit: '#c9d2e3', outfit2: '#8f9bb3', trim: '#ffcf56', eye: '#3a3f58', hair: '#ffd166' },
  archer:   { outfit: '#46b96a', outfit2: '#2e8a4a', trim: '#a0522d', eye: '#2e8a4a', hair: '#8ce99a' },
  mage:     { outfit: '#8a4dff', outfit2: '#5f2dc9', trim: '#ffd166', eye: '#7b2ff7', hair: '#b388ff' },
  assassin: { outfit: '#3a3350', outfit2: '#241f33', trim: '#ff4d6d', eye: '#ff4d6d', hair: '#495057' },
  priest:    { outfit: '#fdfdff', outfit2: '#dfe4f2', trim: '#ffcf56', eye: '#e64980', hair: '#ff8fab' },
  gunner:    { outfit: '#ff922b', outfit2: '#d9480f', trim: '#2b2d42', eye: '#1c7ed6', hair: '#ffd166' },
  berserker: { outfit: '#e03131', outfit2: '#862e2e', trim: '#f8f9fa', eye: '#ff922b', hair: '#495057' },
  cryo:      { outfit: '#3bc9db', outfit2: '#1098ad', trim: '#e7f5ff', eye: '#1c7ed6', hair: '#a5d8ff' },
};
ART.RARITY = ['#a7b1bf', '#4fa8ff', '#b46bff', '#ffb52e', '#ff4f8b'];
ART.SKIN = '#ffe3cc';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
ART.rr = rr;

function shade(hex, amt) {
  let c = hex.replace('#', '');
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  const n = parseInt(c, 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
  else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
ART.shade = shade;

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

// ---------------------------------------------------------------- weapons (6 progressive skins: +0 Simple -> +30 Celestial Complex!)
function drawWeaponSkinIcon(ctx, tier, c, t = 0) {
  // Drawn centered at (0,0), pointing up (-y), radius ~28px
  // tier 0 (+0..+4): Simple raw iron blade
  // tier 1 (+5..+9): Tempered forged steel with fuller & gem guard
  // tier 2 (+10..+14): Runic arcane blade with twin serrations & crystal core
  // tier 3 (+15..+19): Golden Solar Greatsword with winged crossguard & crown pommel
  // tier 4 (+20..+24): Mythic Dragon-Wing Crimson Blade with fiery aura & split energy edge
  // tier 5 (+25..+30): Celestial God-Weapon with dual halos, rune rings, 4 energy wings & starlight core!
  ctx.save();
  ctx.rotate(-Math.PI / 4);
  if (tier >= 5) {
    // Celestial double halo + orbiting star motes
    ctx.strokeStyle = 'rgba(0,245,212,.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -6, 25, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,224,102,.8)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, -6, 20, t * 2, t * 2 + 4.4); ctx.stroke();
  } else if (tier >= 4) {
    ctx.fillStyle = 'rgba(255,45,85,.22)'; ctx.beginPath(); ctx.arc(0, -4, 24, 0, 7); ctx.fill();
  }
  // Pommel & grip
  ctx.fillStyle = tier >= 3 ? '#5f2dc9' : '#6b4423';
  rr(ctx, -3.2, 9, 6.4, 15, 2.5); ctx.fill();
  if (tier >= 1) {
    ctx.fillStyle = tier >= 5 ? '#00f5d4' : tier >= 3 ? '#ffd43b' : '#ced4da';
    ctx.beginPath(); ctx.arc(0, 24, tier >= 3 ? 4.5 : 3.2, 0, 7); ctx.fill();
  }
  // Crossguard (evolves from simple bar -> ornate wings -> 4 celestial energy wings!)
  if (tier === 0) {
    ctx.fillStyle = '#adb5bd'; rr(ctx, -9, 6, 18, 4.5, 2); ctx.fill();
  } else if (tier === 1) {
    ctx.fillStyle = '#ffd166'; rr(ctx, -13, 5, 26, 5.5, 2.5); ctx.fill();
    ctx.fillStyle = '#4dabf7'; ctx.beginPath(); ctx.arc(0, 7.8, 3, 0, 7); ctx.fill();
  } else if (tier === 2) {
    ctx.fillStyle = '#b46bff'; ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-16, 4); ctx.lineTo(-6, 9); ctx.lineTo(6, 9); ctx.lineTo(16, 4); ctx.lineTo(12, 11); ctx.lineTo(-12, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e599f7'; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(4.5, 7.5); ctx.lineTo(0, 13); ctx.lineTo(-4.5, 7.5); ctx.closePath(); ctx.fill();
  } else if (tier === 3) {
    // Golden solar wings guard
    ctx.fillStyle = '#ffd43b'; ctx.strokeStyle = '#ff922b'; ctx.lineWidth = 1.5;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.quadraticCurveTo(s * 12, -2, s * 22, 2); ctx.lineTo(s * 15, 11); ctx.lineTo(0, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#ff4d6d'; ctx.beginPath(); ctx.arc(0, 7, 4.2, 0, 7); ctx.fill();
  } else {
    // Tier 4 & 5: Jagged dragon/celestial multi-wings
    ctx.fillStyle = tier >= 5 ? '#00f5d4' : '#ff2d55';
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 1.6;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(s * 24, -4); ctx.lineTo(s * 18, 6); ctx.lineTo(s * 22, 13); ctx.lineTo(0, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (tier >= 5) {
        ctx.fillStyle = '#ffe066';
        ctx.beginPath(); ctx.moveTo(s * 5, 4); ctx.lineTo(s * 21, -14); ctx.lineTo(s * 12, 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#00f5d4';
      }
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(5.5, 7.5); ctx.lineTo(0, 14); ctx.lineTo(-5.5, 7.5); ctx.closePath(); ctx.fill();
  }
  // Blade (evolves from plain grey -> tempered blue -> serrated runic -> flaming golden -> mythic twin-edge -> celestial prismatic!)
  if (tier === 0) {
    ctx.fillStyle = '#ced4da';
    ctx.beginPath(); ctx.moveTo(-4, 6); ctx.lineTo(-4, -18); ctx.lineTo(0, -25); ctx.lineTo(4, -18); ctx.lineTo(4, 6); ctx.closePath(); ctx.fill();
  } else if (tier === 1) {
    ctx.fillStyle = '#74c0fc'; ctx.strokeStyle = '#e7f5ff'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-5.5, 5); ctx.lineTo(-5, -20); ctx.lineTo(0, -28); ctx.lineTo(5, -20); ctx.lineTo(5.5, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -22); ctx.stroke();
  } else if (tier === 2) {
    ctx.fillStyle = '#9775fa'; ctx.strokeStyle = '#f3d9fa'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-6, 5); ctx.lineTo(-8, -8); ctx.lineTo(-5, -13); ctx.lineTo(-7, -20); ctx.lineTo(0, -29); ctx.lineTo(7, -20); ctx.lineTo(5, -13); ctx.lineTo(8, -8); ctx.lineTo(6, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -23); ctx.stroke();
  } else if (tier === 3) {
    ctx.fillStyle = '#ff922b'; ctx.strokeStyle = '#fff3bf'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-7, 5); ctx.lineTo(-9, -12); ctx.lineTo(-6, -21); ctx.lineTo(0, -30); ctx.lineTo(6, -21); ctx.lineTo(9, -12); ctx.lineTo(7, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff9db'; ctx.beginPath(); ctx.moveTo(-2.5, 2); ctx.lineTo(0, -26); ctx.lineTo(2.5, 2); ctx.closePath(); ctx.fill();
  } else if (tier === 4) {
    // Mythic crimson-gold split greatsword
    ctx.fillStyle = '#ff2d55'; ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-8, 5); ctx.lineTo(-11, -9); ctx.lineTo(-7, -15); ctx.lineTo(-10, -23); ctx.lineTo(0, -31); ctx.lineTo(10, -23); ctx.lineTo(7, -15); ctx.lineTo(11, -9); ctx.lineTo(8, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.moveTo(-3, 2); ctx.lineTo(0, -27); ctx.lineTo(3, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -12, 3, 0, 7); ctx.fill();
  } else {
    // Tier 5 (+25..+30): Prismatic Celestial God-Blade!
    ctx.fillStyle = 'rgba(0,245,212,.32)';
    ctx.beginPath(); ctx.moveTo(-12, 5); ctx.lineTo(-13, -18); ctx.lineTo(0, -33); ctx.lineTo(13, -18); ctx.lineTo(12, 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#00f5d4'; ctx.strokeStyle = '#fff9db'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-8, 5); ctx.lineTo(-11, -8); ctx.lineTo(-7, -15); ctx.lineTo(-10, -23); ctx.lineTo(0, -32); ctx.lineTo(10, -23); ctx.lineTo(7, -15); ctx.lineTo(11, -8); ctx.lineTo(8, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff4f8b'; ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(0, -27); ctx.lineTo(4, 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-1.8, 0); ctx.lineTo(0, -28); ctx.lineTo(1.8, 0); ctx.closePath(); ctx.fill();
    // Glowing diamond runes down the blade
    ctx.fillStyle = '#ffe066';
    for (const ry of [-6, -14, -22]) { ctx.beginPath(); ctx.arc(0, ry, 2.2, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

function drawWeapon(ctx, char, rarity, t, attackT) {
  // Drawn in a frame where +x points toward the aim direction, origin at the hand.
  const glow = rarity >= 0 ? ART.RARITY[rarity] : null;
  const metal = glow ? shade(glow, 0.45) : '#e3e8f0';
  ctx.save();
  if (glow && rarity >= 2) { ctx.shadowColor = glow; ctx.shadowBlur = 0; }
  ctx.lineCap = 'round';
  if (char === 'sword') {
    ctx.fillStyle = '#8b5a2b'; rr(ctx, -4, -2.5, 10, 5, 2); ctx.fill();
    ctx.fillStyle = '#ffd166'; rr(ctx, 5, -7, 4, 14, 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, -4); ctx.lineTo(36, -3); ctx.lineTo(42, 0); ctx.lineTo(36, 3); ctx.lineTo(9, 4); ctx.closePath();
    ctx.fillStyle = metal; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(11, -1); ctx.lineTo(36, -1); ctx.stroke();
  } else if (char === 'knight') {
    // mace
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(22, 0); ctx.stroke();
    ctx.fillStyle = metal; ctx.beginPath(); ctx.arc(26, 0, 7, 0, 7); ctx.fill();
    ctx.fillStyle = shade(metal, -0.3);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.arc(26 + Math.cos(a) * 7, Math.sin(a) * 7, 2.2, 0, 7); ctx.fill(); }
  } else if (char === 'archer') {
    ctx.strokeStyle = glow || '#a0522d'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(2, 0, 20, -1.25, 1.25); ctx.stroke();
    const pull = attackT > 0 ? 4 : 9;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(2 + Math.cos(-1.25) * 20, Math.sin(-1.25) * 20); ctx.lineTo(-pull + 6, 0); ctx.lineTo(2 + Math.cos(1.25) * 20, Math.sin(1.25) * 20); ctx.stroke();
  } else if (char === 'mage') {
    ctx.strokeStyle = '#7a4b2a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(28, 0); ctx.stroke();
    const oc = glow || '#ff8a3d';
    ctx.fillStyle = oc; ctx.shadowColor = oc; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(33, 0, 6.5 + Math.sin(t * 6) * 0.8, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(31, -2, 2, 0, 7); ctx.fill();
  } else if (char === 'assassin') {
    for (const off of [-5, 5]) {
      ctx.save(); ctx.translate(0, off); ctx.rotate(off * 0.03);
      ctx.fillStyle = '#2b2b2b'; rr(ctx, -3, -2, 8, 4, 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(5, -3); ctx.lineTo(22, 0); ctx.lineTo(5, 3); ctx.closePath(); ctx.fillStyle = metal; ctx.fill();
      ctx.restore();
    }
  } else if (char === 'priest') {
    ctx.strokeStyle = '#f5f5f5'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(26, 0); ctx.stroke();
    const sc = glow || '#ffd43b';
    ctx.fillStyle = sc; ctx.shadowColor = sc; ctx.shadowBlur = 0;
    ctx.save(); ctx.translate(31, 0); ctx.rotate(t * 2);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 3 : 7.5, a = i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  } else if (char === 'gunner') {
    for (const off of [-5, 5]) {
      ctx.save(); ctx.translate(0, off);
      ctx.fillStyle = '#343a40'; rr(ctx, -2, -2.5, 18, 5, 2); ctx.fill();
      ctx.fillStyle = glow || '#ffd43b'; rr(ctx, 10, -2, 7, 4, 1); ctx.fill();
      ctx.fillStyle = '#8b5a2b'; rr(ctx, -3, 1, 6, 5, 1.5); ctx.fill();
      ctx.restore();
    }
  } else if (char === 'berserker') {
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(30, 0); ctx.stroke();
    ctx.fillStyle = metal;
    ctx.beginPath(); ctx.moveTo(18, -3); ctx.quadraticCurveTo(28, -18, 36, -12); ctx.quadraticCurveTo(32, 0, 36, 12); ctx.quadraticCurveTo(28, 18, 18, 3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(35, -10); ctx.quadraticCurveTo(31, 0, 35, 10); ctx.stroke();
  } else if (char === 'cryo') {
    ctx.strokeStyle = '#a5d8ff'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(28, 0); ctx.stroke();
    const ic = glow || '#74c0fc';
    ctx.fillStyle = ic; ctx.shadowColor = ic; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.moveTo(30, -8); ctx.lineTo(40, 0); ctx.lineTo(30, 8); ctx.lineTo(24, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(31, -2, 2, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawShield(ctx, rarity) {
  const c = rarity >= 0 ? ART.RARITY[rarity] : '#7d8bb0';
  ctx.save();
  if (rarity >= 2) { ctx.shadowColor = c; ctx.shadowBlur = 0; }
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.quadraticCurveTo(12, -12, 12, -4); ctx.quadraticCurveTo(11, 9, 0, 15);
  ctx.quadraticCurveTo(-11, 9, -12, -4); ctx.quadraticCurveTo(-12, -12, 0, -13); ctx.closePath();
  ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffcf56'; ctx.stroke();
  ctx.fillStyle = '#ffcf56'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, 7); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- hair / headgear
function drawHairBack(ctx, char, hair) {
  ctx.fillStyle = hair;
  if (char === 'priest') { rr(ctx, -19, -50, 38, 40, 14); ctx.fill(); }
  else if (char === 'archer') {
    ctx.beginPath(); ctx.moveTo(-14, -48); ctx.quadraticCurveTo(-34, -40, -26, -16); ctx.quadraticCurveTo(-22, -28, -10, -40); ctx.fill();
  } else if (char === 'mage' || char === 'cryo') { rr(ctx, -18, -48, 36, char === 'cryo' ? 38 : 26, 12); ctx.fill(); }
}

function drawHairFront(ctx, char, hair, t) {
  const hs = shade(hair, -0.15);
  if (char === 'sword') {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.moveTo(-18, -38);
    const spikes = [[-20, -52], [-12, -50], [-10, -63], [-2, -54], [4, -65], [9, -53], [17, -58], [16, -47], [21, -40]];
    for (const [x, y] of spikes) ctx.lineTo(x, y);
    ctx.quadraticCurveTo(14, -45, 8, -44); ctx.lineTo(4, -39); ctx.lineTo(0, -45); ctx.lineTo(-6, -40); ctx.lineTo(-10, -45);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e63946'; rr(ctx, -17, -49, 34, 4, 2); ctx.fill(); // headband
  } else if (char === 'knight') {
    // helmet
    const g = ctx.createLinearGradient(0, -60, 0, -30); g.addColorStop(0, '#f1f3f8'); g.addColorStop(1, '#9aa5bd');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, -42, 19, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(19, -36); ctx.lineTo(-19, -36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffcf56'; rr(ctx, -19, -47, 38, 4, 2); ctx.fill();
    rr(ctx, -2, -61, 4, 16, 2); ctx.fill();
    // plume in hair colour
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.moveTo(0, -60); ctx.quadraticCurveTo(-6 + Math.sin(t * 5) * 2, -76, -20, -66); ctx.quadraticCurveTo(-10, -66, 0, -58); ctx.fill();
  } else if (char === 'archer') {
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.arc(0, -42, 18, Math.PI, 0); ctx.lineTo(18, -38);
    ctx.quadraticCurveTo(8, -46, 2, -40); ctx.quadraticCurveTo(-6, -47, -12, -38); ctx.lineTo(-18, -38); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2e8a4a'; rr(ctx, -18, -51, 36, 5, 2); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(14, -52); ctx.lineTo(26, -60); ctx.lineTo(20, -48); ctx.fill(); // feather
  } else if (char === 'mage') {
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.arc(0, -42, 18, Math.PI, 0); ctx.lineTo(18, -36); ctx.quadraticCurveTo(6, -44, 0, -38); ctx.quadraticCurveTo(-6, -44, -18, -36); ctx.closePath(); ctx.fill();
    // witch hat
    ctx.fillStyle = '#5f2dc9';
    ctx.beginPath(); ctx.ellipse(0, -52, 28, 7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#7b3fe4';
    ctx.beginPath(); ctx.moveTo(-15, -54); ctx.quadraticCurveTo(-4, -78, 16 + Math.sin(t * 3) * 2, -88); ctx.quadraticCurveTo(6, -72, 15, -54); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd166'; rr(ctx, -15, -58, 30, 5, 2); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(6, -64, 2.5, 0, 7); ctx.fill();
  } else if (char === 'assassin') {
    ctx.fillStyle = '#2a2440';
    ctx.beginPath(); ctx.arc(0, -42, 21, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(21, -30); ctx.lineTo(-21, -30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.moveTo(-14, -48); ctx.lineTo(-6, -38); ctx.lineTo(-2, -47); ctx.lineTo(4, -37); ctx.lineTo(8, -47); ctx.lineTo(15, -40); ctx.lineTo(14, -52); ctx.closePath(); ctx.fill();
  } else if (char === 'priest') {
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.arc(0, -42, 18.5, Math.PI, 0); ctx.lineTo(18, -36);
    ctx.quadraticCurveTo(10, -46, 4, -40); ctx.quadraticCurveTo(-2, -48, -10, -40); ctx.quadraticCurveTo(-14, -42, -18, -36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-12, -52, 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.arc(-12, -52, 1.8, 0, 7); ctx.fill();
    // halo
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3; ctx.shadowColor = '#ffe066'; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.ellipse(0, -68 + Math.sin(t * 3) * 1.5, 13, 4, 0, 0, 7); ctx.stroke(); ctx.shadowBlur = 0;
  } else if (char === 'gunner') {
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.arc(0, -42, 18, Math.PI, 0); ctx.lineTo(18, -37);
    ctx.lineTo(10, -44); ctx.lineTo(4, -37); ctx.lineTo(-4, -44); ctx.lineTo(-12, -37); ctx.lineTo(-18, -37); ctx.closePath(); ctx.fill();
    // goggles on forehead
    ctx.fillStyle = '#2b2d42'; rr(ctx, -17, -54, 34, 6, 3); ctx.fill();
    ctx.fillStyle = '#74c0fc'; ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-6, -51, 5.5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(7, -51, 5.5, 0, 7); ctx.fill(); ctx.stroke();
  } else if (char === 'berserker') {
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.moveTo(-20, -38); ctx.lineTo(-16, -58); ctx.lineTo(-4, -52); ctx.lineTo(0, -64); ctx.lineTo(6, -52); ctx.lineTo(17, -58); ctx.lineTo(20, -38); ctx.closePath(); ctx.fill();
    // viking horned headband
    ctx.fillStyle = '#868e96'; rr(ctx, -18, -51, 36, 6, 2); ctx.fill();
    ctx.fillStyle = '#fff3bf';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 14, -50); ctx.quadraticCurveTo(s * 28, -54, s * 26, -68); ctx.quadraticCurveTo(s * 20, -58, s * 10, -54); ctx.fill(); }
  } else if (char === 'cryo') {
    ctx.fillStyle = hair;
    ctx.beginPath(); ctx.arc(0, -42, 18.5, Math.PI, 0); ctx.lineTo(18, -36);
    ctx.quadraticCurveTo(8, -45, 0, -38); ctx.quadraticCurveTo(-8, -45, -18, -36); ctx.closePath(); ctx.fill();
    // ice crown / crystal tiara
    ctx.fillStyle = '#e7f5ff'; ctx.strokeStyle = '#3bc9db'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-12, -52); ctx.lineTo(-7, -62); ctx.lineTo(-2, -55); ctx.lineTo(0, -68); ctx.lineTo(2, -55); ctx.lineTo(7, -62); ctx.lineTo(12, -52); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = hs; // nothing extra, keeps lint quiet
}

// ---------------------------------------------------------------- chibi
// o: {char, hair, a (aim angle), t (time), moving, atkT (0..1 swing), weapon (rarity), armor (rarity), hurt, alpha}
ART.drawChibi = function (ctx, x, y, s, o) {
  const st = o.style || ART.CHAR_STYLE[o.char] || ART.CHAR_STYLE.sword;
  const hair = o.hair || st.hair;
  const t = o.t || 0;
  const bob = o.moving ? Math.abs(Math.sin(t * 12)) * 2.5 : Math.sin(t * 3) * 0.8;
  const face = Math.cos(o.a || 0) < 0 ? -1 : 1;
  const aimUp = Math.sin(o.a || 0) < -0.3;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  // S / SS / SSS / UR hero aura ring & cosmic wings!
  if (o.rankIdx >= 5) {
    const isUR = o.rankIdx >= 8;
    const ac = isUR ? `hsl(${(t * 140) % 360}, 95%, 62%)`
      : o.rankIdx === 7 ? '#ff4f8b' : o.rankIdx === 6 ? '#ff6b6b' : '#ffd43b';
    ctx.save(); ctx.globalAlpha = (o.alpha == null ? 1 : o.alpha) * (isUR ? 0.8 : (0.35 + Math.sin(t * 6) * 0.12));
    ctx.strokeStyle = ac; ctx.lineWidth = isUR ? 4 : 3;
    ctx.beginPath(); ctx.ellipse(0, 1, isUR ? 28 : 24, isUR ? 11 : 9, 0, 0, 7); ctx.stroke();
    if (isUR) {
      // Celestial twin wings + floating prismatic halo + orbiting stars (extra epic for UUR / UUUR!)
      const isUUR = o.rankIdx >= 9, isUUUR = o.rankIdx >= 10;
      const wingFlap = Math.sin(t * 5) * 3;
      ctx.fillStyle = isUUUR ? 'rgba(255,45,85,0.42)' : isUUR ? 'rgba(255,224,102,0.4)' : 'rgba(0,245,212,0.35)';
      ctx.strokeStyle = isUUUR ? '#00f5d4' : '#ffd43b'; ctx.lineWidth = isUUUR ? 2.5 : 2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 8, -22);
        ctx.quadraticCurveTo(side * (isUUUR ? 44 : 34), -48 + wingFlap, side * (isUUUR ? 48 : 38), -18 + wingFlap);
        ctx.quadraticCurveTo(side * 26, -10, side * 8, -16);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.strokeStyle = isUUUR ? ac : '#ffd43b'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(0, -64 + Math.sin(t * 4) * 2, isUUUR ? 18 : 14, 4.5, 0, 0, 7); ctx.stroke();
      if (isUUR) {
        ctx.strokeStyle = '#00f5d4'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, -70 - Math.sin(t * 4) * 2, 11, 3, 0, 0, 7); ctx.stroke();
      }
      const nOrbs = isUUUR ? 6 : isUUR ? 4 : 3;
      for (let i = 0; i < nOrbs; i++) {
        const oa = t * 3.8 + i * Math.PI * 2 / nOrbs;
        ctx.fillStyle = i % 3 === 0 ? '#00f5d4' : i % 3 === 1 ? '#ffd43b' : '#ff4f8b';
        ctx.beginPath(); ctx.arc(Math.cos(oa) * (isUUUR ? 32 : 26), -26 + Math.sin(oa) * 11, isUUUR ? 3.8 : 3.2, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
  }
  ellipse(ctx, 0, 1, 17, 6, 'rgba(0,0,0,.22)');
  ctx.translate(0, -bob);

  // Use high-res transparent anime chibi PNG sprite if loaded!
  const sprKey = (o.heroId && HERO_SPR[o.heroId]) ? o.heroId : o.char;
  const spr = HERO_SPR[sprKey];
  if (spr && spr.complete && spr.naturalWidth) {
    const isMythic = o.heroId && HERO_SPR[o.heroId];
    const sz = isMythic ? 84 : 74;
    const tilt = o.moving ? Math.sin(t * 11) * 0.06 : Math.sin(t * 2.5) * 0.015;
    const wim = WEAP_SPR[o.char];
    ctx.save();
    ctx.rotate(tilt);
    ctx.scale(face, 1);
    if (o.hurt) ctx.filter = 'brightness(1.7) saturate(1.8)';
    ctx.drawImage(spr, -sz / 2, -sz + 8, sz, sz);
    ctx.restore();
    // Separate PNG weapon sprite swings/aims cleanly on attack!
    if (wim && wim.complete && wim.naturalWidth && (o.atkT > 0 || o.showWeapon)) {
      ctx.save();
      ctx.translate(0, -22);
      let a = o.a || 0;
      if (o.atkT > 0 && (o.char === 'sword' || o.char === 'knight' || o.char === 'assassin' || o.char === 'berserker')) {
        a += (o.atkT - 0.5) * 2.4 * face * -1;
      }
      ctx.rotate(a);
      ctx.drawImage(wim, 8, -20, 40, 40);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  const drawW = () => {
    ctx.save();
    ctx.translate(0, -19);
    let a = o.a || 0;
    if (o.atkT > 0 && (o.char === 'sword' || o.char === 'knight' || o.char === 'assassin' || o.char === 'berserker')) {
      const k = o.char === 'assassin' ? 0.6 : 1.4;
      a += (o.atkT - 0.5) * k * 2 * face * -1;
    }
    ctx.rotate(a);
    ctx.translate(o.char === 'knight' ? 10 : 8, 0);
    drawWeapon(ctx, o.char, o.weapon == null ? -1 : o.weapon, t, o.atkT || 0);
    ctx.restore();
  };
  if (aimUp) drawW();

  ctx.save();
  ctx.scale(face, 1);
  drawHairBack(ctx, o.char, hair);
  // legs
  const step = o.moving ? Math.sin(t * 12) * 3 : 0;
  ctx.fillStyle = '#4a3b52';
  rr(ctx, -8, -11 + step * 0.3, 6, 11, 3); ctx.fill();
  rr(ctx, 2, -11 - step * 0.3, 6, 11, 3); ctx.fill();
  ctx.fillStyle = '#6b4f3a';
  rr(ctx, -9, -3 + step * 0.3, 8, 4, 2); ctx.fill();
  rr(ctx, 1, -3 - step * 0.3, 8, 4, 2); ctx.fill();
  // body
  const g = ctx.createLinearGradient(0, -30, 0, -6);
  g.addColorStop(0, st.outfit); g.addColorStop(1, st.outfit2);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(-10, -28); ctx.lineTo(10, -28); ctx.lineTo(13, -8); ctx.quadraticCurveTo(0, -4, -13, -8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = st.trim; rr(ctx, -12, -15, 24, 3.5, 1.5); ctx.fill();
  if (o.char === 'priest') { ctx.fillStyle = '#ffcf56'; rr(ctx, -1.5, -27, 3, 12, 1); ctx.fill(); rr(ctx, -5, -23, 10, 3, 1); ctx.fill(); }
  if (o.char === 'assassin') { ctx.fillStyle = '#ff4d6d'; ctx.beginPath(); ctx.moveTo(-12, -29); ctx.lineTo(12, -29); ctx.lineTo(-16 - Math.sin(t * 8) * 3, -14); ctx.closePath(); ctx.fill(); }
  // armour rarity gem + shoulder pads
  if (o.armor != null && o.armor >= 0) {
    const ac = ART.RARITY[o.armor];
    ctx.save();
    if (o.armor >= 2) { ctx.shadowColor = ac; ctx.shadowBlur = 0; }
    ctx.fillStyle = ac;
    ctx.beginPath(); ctx.ellipse(-10, -27, 5.5, 3.8, -0.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10, -27, 5.5, 3.8, 0.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(3, -21); ctx.lineTo(0, -18); ctx.lineTo(-3, -21); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // back hand
  ctx.fillStyle = ART.SKIN; ctx.beginPath(); ctx.arc(-12, -17, 3.5, 0, 7); ctx.fill();
  // head
  ctx.fillStyle = ART.SKIN;
  ctx.beginPath(); ctx.arc(0, -40, 17.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = ART.SKIN; ctx.beginPath(); ctx.ellipse(-17, -39, 3, 4, 0, 0, 7); ctx.fill();
  // eyes
  const blink = (Math.sin(t * 1.7 + (o.seed || 0)) > 0.985);
  if (o.hurt) {
    ctx.strokeStyle = '#3b2a3a'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (const ex of [1, 11]) { ctx.beginPath(); ctx.moveTo(ex - 3, -42); ctx.lineTo(ex + 3, -36); ctx.moveTo(ex + 3, -42); ctx.lineTo(ex - 3, -36); ctx.stroke(); }
  } else if (blink) {
    ctx.strokeStyle = '#3b2a3a'; ctx.lineWidth = 2;
    for (const ex of [1, 11]) { ctx.beginPath(); ctx.moveTo(ex - 3, -38); ctx.lineTo(ex + 3, -38); ctx.stroke(); }
  } else {
    for (const ex of [1, 11]) {
      ellipse(ctx, ex, -38.5, 3.6, 5, '#2b2233');
      ellipse(ctx, ex, -37.5, 2.6, 3.6, st.eye);
      ellipse(ctx, ex - 1, -40.5, 1.4, 1.8, '#fff');
      ellipse(ctx, ex + 1.2, -36.2, 0.8, 0.8, '#fff');
    }
  }
  ellipse(ctx, -2.5, -32, 3.2, 1.8, 'rgba(255,120,150,.45)');
  ellipse(ctx, 14.5, -32, 3, 1.8, 'rgba(255,120,150,.45)');
  if (o.char === 'assassin') {
    ctx.fillStyle = '#ff4d6d'; rr(ctx, -14, -34, 30, 9, 4); ctx.fill();
  } else {
    ctx.strokeStyle = '#7a3b48'; ctx.lineWidth = 1.4; ctx.beginPath();
    if (o.hurt) ctx.arc(6, -29, 2.5, Math.PI * 1.1, Math.PI * 1.9); else ctx.arc(6, -32, 2.6, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  drawHairFront(ctx, o.char, hair, t);
  if (o.char === 'knight') { ctx.save(); ctx.translate(-10, -18); drawShield(ctx, o.armor == null ? -1 : o.armor); ctx.restore(); }
  ctx.restore();

  if (!aimUp) drawW();
  // front hand on weapon
  ctx.fillStyle = ART.SKIN;
  ctx.beginPath(); ctx.arc(Math.cos(o.a || 0) * 8, -19 + Math.sin(o.a || 0) * 8, 3.6, 0, 7); ctx.fill();
  ctx.restore();
};

// ---------------------------------------------------------------- monsters
const SLIME_COLORS = ['#7ee081', '#7ec8ff', '#ff9ecd', '#ffd36e', '#c3a6ff'];
ART.drawMob = function (ctx, kind, x, y, id, t, flags, hpPct) {
  ctx.save();
  ctx.translate(x, y);
  const hit = flags & 1, stun = flags & 2;
  const w = Math.sin(t * 8 + id) * 0.08;
  const spr = MOB_SPR[kind];
  if (spr && spr.complete && spr.naturalWidth) {
    const sz = kind === 3 ? 68 : kind === 2 ? 48 : 50;
    const shR = kind === 3 ? 25 : 16;
    ellipse(ctx, 0, kind === 3 ? 22 : 14, shR, shR * 0.3, 'rgba(0,0,0,.24)');
    ctx.save();
    if (kind === 2) ctx.translate(0, -10 + Math.sin(t * 14 + id) * 5);
    else ctx.scale(1 + w * 0.8, 1 - w * 0.8);
    ctx.drawImage(spr, -sz / 2, -sz + (kind === 3 ? 24 : 16), sz, sz);
    if (hit) {
      ctx.globalAlpha = 0.55; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, -sz * 0.32, sz * 0.36, 0, 7); ctx.fill();
    }
    ctx.restore();
    if (flags & 4) { ctx.strokeStyle = '#74d9f7'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, shR + 4, 0, 7); ctx.stroke(); }
    if (stun) drawStars(ctx, 0, -sz + 10, t);
    if (hpPct < 100) {
      const bw = kind === 3 ? 46 : 32, by = -sz + 10;
      ctx.fillStyle = 'rgba(16,20,36,.75)'; rr(ctx, -bw / 2, by, bw, 5, 2.5); ctx.fill();
      ctx.fillStyle = hpPct > 35 ? '#ff6b6b' : '#ffe066'; rr(ctx, -bw / 2, by, Math.max(2, bw * hpPct / 100), 5, 2.5); ctx.fill();
    }
    ctx.restore();
    return;
  }
  if (kind === 0) { // slime
    const c = SLIME_COLORS[id % SLIME_COLORS.length];
    ellipse(ctx, 0, 14, 18, 5, 'rgba(0,0,0,.2)');
    ctx.save(); ctx.scale(1 + w, 1 - w);
    ctx.beginPath(); ctx.moveTo(-19, 12); ctx.quadraticCurveTo(-22, -6, 0, -18); ctx.quadraticCurveTo(22, -6, 19, 12); ctx.quadraticCurveTo(0, 17, -19, 12); ctx.closePath();
    const g = ctx.createRadialGradient(-6, -8, 2, 0, 0, 24); g.addColorStop(0, shade(c, 0.5)); g.addColorStop(1, c);
    ctx.fillStyle = g; ctx.fill();
    ellipse(ctx, -8, -8, 4, 2.5, 'rgba(255,255,255,.75)');
    ellipse(ctx, -5, 1, 2.6, 3.6, '#2b2233'); ellipse(ctx, 6, 1, 2.6, 3.6, '#2b2233');
    ellipse(ctx, -5.6, -0.4, 1, 1.2, '#fff'); ellipse(ctx, 5.4, -0.4, 1, 1.2, '#fff');
    ellipse(ctx, -10, 6, 2.6, 1.4, 'rgba(255,100,140,.4)'); ellipse(ctx, 11, 6, 2.6, 1.4, 'rgba(255,100,140,.4)');
    ctx.restore();
  } else if (kind === 1) { // goblin
    ellipse(ctx, 0, 16, 16, 5, 'rgba(0,0,0,.2)');
    const bob = Math.abs(Math.sin(t * 10 + id)) * 2;
    ctx.translate(0, -bob);
    ctx.fillStyle = '#8b5a2b'; rr(ctx, -9, -2, 18, 16, 5); ctx.fill();
    ctx.fillStyle = '#5fbf4a';
    ctx.beginPath(); ctx.moveTo(-14, -12); ctx.lineTo(-27, -20); ctx.lineTo(-12, -4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, -12); ctx.lineTo(27, -20); ctx.lineTo(12, -4); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -8, 14, 0, 7); ctx.fill();
    ctx.strokeStyle = '#2b2233'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-9, -14); ctx.lineTo(-3, -11); ctx.moveTo(9, -14); ctx.lineTo(3, -11); ctx.stroke();
    ellipse(ctx, -5, -8, 2.4, 2.8, '#ffec5c'); ellipse(ctx, 5, -8, 2.4, 2.8, '#ffec5c');
    ellipse(ctx, -5, -8, 1, 1.6, '#2b2233'); ellipse(ctx, 5, -8, 1, 1.6, '#2b2233');
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-4, -1); ctx.lineTo(-2, 2); ctx.lineTo(0, -1); ctx.lineTo(2, 2); ctx.lineTo(4, -1); ctx.fill();
    ctx.save(); ctx.translate(12, 2); ctx.rotate(-0.6 + Math.sin(t * 9 + id) * 0.4);
    ctx.fillStyle = '#a0522d'; rr(ctx, -2, -18, 5, 20, 2); ctx.fill(); ctx.beginPath(); ctx.arc(0.5, -18, 5, 0, 7); ctx.fill();
    ctx.restore();
  } else if (kind === 2) { // bat
    ellipse(ctx, 0, 18, 10, 3, 'rgba(0,0,0,.15)');
    const f = Math.sin(t * 22 + id);
    ctx.fillStyle = '#7048e8';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 6, -4); ctx.lineTo(s * 26, -10 - f * 10); ctx.lineTo(s * 20, 0); ctx.lineTo(s * 14, -2); ctx.lineTo(s * 10, 4); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#845ef7'; ctx.beginPath(); ctx.arc(0, -2, 11, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(-6, -17); ctx.lineTo(-2, -10); ctx.moveTo(8, -9); ctx.lineTo(6, -17); ctx.lineTo(2, -10); ctx.fill();
    ellipse(ctx, -4, -3, 2.4, 2.6, '#ff6b6b'); ellipse(ctx, 4, -3, 2.4, 2.6, '#ff6b6b');
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-3, 3); ctx.lineTo(-2, 6); ctx.lineTo(-1, 3); ctx.moveTo(1, 3); ctx.lineTo(2, 6); ctx.lineTo(3, 3); ctx.fill();
  } else if (kind === 3) { // orc
    ellipse(ctx, 0, 24, 26, 7, 'rgba(0,0,0,.22)');
    const bob = Math.abs(Math.sin(t * 6 + id)) * 2;
    ctx.translate(0, -bob);
    ctx.fillStyle = '#6d4c41'; rr(ctx, -18, 0, 36, 24, 8); ctx.fill();
    ctx.fillStyle = '#20c997'; ctx.beginPath(); ctx.arc(0, -8, 22, 0, 7); ctx.fill();
    ctx.fillStyle = '#868e96'; ctx.beginPath(); ctx.arc(0, -14, 22, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fff3bf';
    ctx.beginPath(); ctx.moveTo(-20, -24); ctx.lineTo(-30, -40); ctx.lineTo(-14, -30); ctx.fill();
    ctx.beginPath(); ctx.moveTo(20, -24); ctx.lineTo(30, -40); ctx.lineTo(14, -30); ctx.fill();
    ellipse(ctx, -8, -6, 3.5, 3, '#ff6b6b'); ellipse(ctx, 8, -6, 3.5, 3, '#ff6b6b');
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(-7, -4); ctx.lineTo(-4, 4); ctx.moveTo(10, 4); ctx.lineTo(7, -4); ctx.lineTo(4, 4); ctx.fill();
  }
  if (hit) { ctx.globalAlpha = 0.55; ellipse(ctx, 0, -2, 20 + (kind === 3 ? 8 : 0), 18 + (kind === 3 ? 8 : 0), '#fff'); ctx.globalAlpha = 1; }
  if (flags & 4) { ctx.globalAlpha = 0.35; ellipse(ctx, 0, -2, 21 + (kind === 3 ? 8 : 0), 19 + (kind === 3 ? 8 : 0), '#74c0fc'); ctx.globalAlpha = 1; }
  if (stun) drawStars(ctx, 0, kind === 3 ? -42 : -26, t);
  ctx.restore();
  if (hpPct < 100) {
    const wbar = kind === 3 ? 44 : 30, yy = y + (kind === 3 ? -50 : -30);
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x - wbar / 2, yy, wbar, 4);
    ctx.fillStyle = '#ff6b6b'; ctx.fillRect(x - wbar / 2, yy, wbar * hpPct / 100, 4);
  }
};

function drawStars(ctx, x, y, t) {
  ctx.fillStyle = '#ffe066';
  for (let i = 0; i < 3; i++) {
    const a = t * 5 + i * 2.1;
    ctx.save(); ctx.translate(x + Math.cos(a) * 12, y + Math.sin(a) * 4);
    ctx.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 1.6 : 4, aa = k * Math.PI / 5; ctx.lineTo(Math.cos(aa) * r, Math.sin(aa) * r); }
    ctx.fill(); ctx.restore();
  }
}
ART.drawStars = drawStars;

// ---------------------------------------------------------------- Monstrous Bosses (10 fierce monster archetypes, 0 shadowBlur!)
function drawMonsterJaws(ctx, x, y, w, h, fangCol = '#fff', jawCol = '#1b0812') {
  ctx.fillStyle = jawCol;
  ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, 7); ctx.fill();
  ctx.fillStyle = fangCol;
  const n = 5;
  for (let i = 0; i < n; i++) {
    const fx = x - w * 0.72 + (w * 1.44) * i / (n - 1);
    ctx.beginPath(); ctx.moveTo(fx - 5, y - h * 0.75); ctx.lineTo(fx, y + h * 0.1); ctx.lineTo(fx + 5, y - h * 0.75); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(fx - 4, y + h * 0.78); ctx.lineTo(fx, y + h * 0.05); ctx.lineTo(fx + 4, y + h * 0.78); ctx.closePath(); ctx.fill();
  }
}
function drawPredatorEyes(ctx, sep, ey, sz, col) {
  ctx.fillStyle = col;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * (sep + sz), ey - sz * 0.6);
    ctx.lineTo(s * (sep - sz * 0.8), ey + sz * 0.35);
    ctx.lineTo(s * (sep + sz * 0.5), ey + sz * 0.55);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#fff';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * sep, ey, sz * 0.25, 0, 7); ctx.fill(); }
}

// Preload 10 AAA Genshin-style 3D Boss PNG sprites
ART._bossImgs = {};
const _BOSS_META = {
  slime:   { col: '#51cf66', glow: 'rgba(81,207,102,.48)',  sz: 162 },
  goblin:  { col: '#ff922b', glow: 'rgba(255,146,43,.48)',  sz: 168 },
  pumpkin: { col: '#cc5de8', glow: 'rgba(204,93,232,.50)',  sz: 172 },
  dragon:  { col: '#74d9f7', glow: 'rgba(116,217,247,.52)', sz: 186 },
  demon:   { col: '#be4bdb', glow: 'rgba(190,75,219,.52)',  sz: 184 },
  lava:    { col: '#ff5d1f', glow: 'rgba(255,93,31,.54)',   sz: 184 },
  thunder: { col: '#4dabf7', glow: 'rgba(77,171,247,.55)',  sz: 184 },
  void:    { col: '#845ef7', glow: 'rgba(132,94,247,.56)',  sz: 188 },
  seraph:  { col: '#ffd43b', glow: 'rgba(255,212,59,.56)',  sz: 196 },
  cosmos:  { col: '#ff4f8b', glow: 'rgba(255,79,139,.58)',  sz: 198 },
};
for (const _bk of Object.keys(_BOSS_META)) {
  const _im = new Image();
  _im.src = `assets/bosses/${_bk}.png?v=63`;
  ART._bossImgs[_bk] = _im;
}

ART.drawBoss = function (ctx, x, y, t, flags, rage, state, kind, tier) {
  ctx.save(); ctx.translate(x, y);
  const hit = flags & 1;
  const breath = 1 + Math.sin(t * (rage ? 7 : 3.5)) * 0.04;
  const wob = state === 'windup' ? Math.sin(t * 42) * 4 : 0;
  ctx.translate(wob, 0);
  const meta = _BOSS_META[kind] || _BOSS_META.demon;
  const isHard = tier === 'hard', isHell = tier === 'hell';
  const sealCol = rage ? '#ff2d55' : (isHell ? '#ff3b5c' : (isHard ? '#ffd43b' : meta.col));

  // Ground shadow + Genshin-style rotating elemental arcane seal
  ellipse(ctx, 0, 68, isHell ? 88 : (isHard ? 82 : 76), 22, 'rgba(8,10,22,.48)');
  ctx.save();
  ctx.translate(0, 66);
  ctx.scale(1, 0.34);
  const sr = (rage ? 98 : (isHell ? 94 : (isHard ? 89 : 84))) + Math.sin(t * (rage ? 9 : 4)) * 4;
  ctx.strokeStyle = sealCol;
  ctx.globalAlpha = rage || isHell ? 0.88 : 0.62;
  ctx.lineWidth = rage || isHell ? 4.5 : 3;
  ctx.beginPath(); ctx.arc(0, 0, sr, 0, 7); ctx.stroke();
  ctx.globalAlpha = rage || isHell ? 0.6 : 0.36;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, sr * 0.78, 0, 7); ctx.stroke();
  // Rotating 4-pointed Genshin star runes on the boss seal
  ctx.rotate(t * (rage ? 1.8 : 0.75));
  ctx.globalAlpha = rage || isHell ? 0.82 : 0.54;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, rr = i % 2 === 0 ? sr * 0.96 : sr * 0.42;
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.stroke();
  ctx.restore();

  // If high-res 3D Boss PNG is loaded, render it with anime aura, tier evolution, hover & hit-flash!
  const img = ART._bossImgs[kind];
  if (img && img.complete && img.naturalWidth > 0) {
    const hover = (kind === 'pumpkin' || kind === 'void' || kind === 'seraph' || kind === 'cosmos' || kind === 'demon')
      ? Math.sin(t * 3.2) * 7 : 0;
    const tierMul = isHell ? 1.15 : (isHard ? 1.07 : 1.0);
    const sz = meta.sz * tierMul * (rage ? 1.07 : 1.0);
    // Soft elemental backlight halo behind boss (ultra-fast in lowFx mode, zero shadowBlur!)
    ctx.save();
    if (window._CR_LOWFX) {
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = sealCol;
      ctx.beginPath(); ctx.arc(0, -10 + hover, sz * 0.46, 0, 7); ctx.fill();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      const rg = ctx.createRadialGradient(0, -10 + hover, 10, 0, -10 + hover, sz * 0.62);
      rg.addColorStop(0, rage || isHell ? 'rgba(255,55,90,.52)' : (isHard ? 'rgba(255,212,59,.48)' : meta.glow));
      rg.addColorStop(0.55, state === 'windup' ? 'rgba(255,224,102,.34)' : 'rgba(255,255,255,.08)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(0, -10 + hover, sz * 0.62, 0, 7); ctx.fill();
    }
    // Orbiting elemental / apocalyptic shards for Hard & Hell tier evolution!
    if (isHard || isHell) {
      const nShards = isHell ? 6 : 4;
      ctx.fillStyle = isHell ? '#ff4d6d' : '#ffe066';
      for (let i = 0; i < nShards; i++) {
        const ang = t * (isHell ? 2.6 : 1.8) + i * Math.PI * 2 / nShards;
        const sx = Math.cos(ang) * (sz * 0.48), sy = -18 + hover + Math.sin(ang) * (sz * 0.16);
        ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.moveTo(sx, sy - 8); ctx.lineTo(sx + 5, sy); ctx.lineTo(sx, sy + 8); ctx.lineTo(sx - 5, sy); ctx.closePath(); ctx.fill();
      }
    }
    // Rising rage / windup energy motes
    if (rage || state === 'windup' || isHell) {
      ctx.fillStyle = rage || isHell ? '#ff8787' : '#ffe066';
      for (let i = 0; i < 5; i++) {
        const ph = (t * 2.2 + i * 0.21) % 1;
        const px = Math.sin(t * 4 + i * 1.9) * 58;
        const py = 54 - ph * 135;
        ctx.globalAlpha = (1 - ph) * 0.85;
        ctx.beginPath(); ctx.arc(px, py, 3.5 * (1 - ph * 0.5), 0, 7); ctx.fill();
      }
    }
    ctx.restore();

    ctx.save();
    ctx.translate(0, 62 + hover);
    ctx.scale(1 / breath, breath);
    ctx.drawImage(img, -sz / 2, -sz + 14, sz, sz);
    if (hit) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.52;
      ctx.drawImage(img, -sz / 2, -sz + 14, sz, sz);
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  if (rage) {
    ctx.strokeStyle = 'rgba(255,45,85,.7)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, 66, 86 + Math.sin(t * 10) * 5, 24, 0, 0, 7); ctx.stroke();
  }
  ctx.scale(1 / breath, breath);

  if (kind === 'slime') { // Oozing Toxic Acid Blob Monster with 3 eyes, fangs & skulls inside
    ctx.fillStyle = rage ? '#a61e4d' : '#2b8a3e';
    ctx.beginPath();
    ctx.moveTo(-66, 54);
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI + i * Math.PI / 10;
      const rr = 64 + Math.sin(t * 6 + i * 1.9) * 7 + (i % 2 ? 6 : -3);
      ctx.lineTo(Math.cos(a) * rr, 14 + Math.sin(a) * rr * 0.92);
    }
    ctx.lineTo(66, 54); ctx.quadraticCurveTo(32, 68, 0, 60); ctx.quadraticCurveTo(-32, 68, -66, 54); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#94d82d'; ctx.lineWidth = 3; ctx.stroke();
    // Floating acid bubbles & trapped skull
    ctx.fillStyle = 'rgba(216,245,162,.55)';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-32 + i * 22, 32 + Math.sin(t * 4 + i) * 6, 6 + i % 3 * 2, 0, 7); ctx.fill(); }
    // Bone spike crown
    ctx.fillStyle = '#f1f3f5'; ctx.strokeStyle = '#495057'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-30, -42); ctx.lineTo(-34, -70); ctx.lineTo(-14, -52); ctx.lineTo(0, -78); ctx.lineTo(14, -52); ctx.lineTo(34, -70); ctx.lineTo(30, -42); ctx.closePath(); ctx.fill(); ctx.stroke();
    drawPredatorEyes(ctx, 22, -10, 11, rage ? '#ff2d55' : '#ffe066');
    ctx.fillStyle = rage ? '#ff2d55' : '#ffe066'; ctx.beginPath(); ctx.arc(0, -24, 7, 0, 7); ctx.fill();
    drawMonsterJaws(ctx, 0, 20, 32, 16, '#d8f5a2', '#122b18');
  } else if (kind === 'goblin') { // Hulking Scarred Goblin Warlord Beast with tusks & giant cleaver
    // Muscular torso & spiked pauldrons
    ctx.fillStyle = '#3d4c26'; ctx.beginPath(); ctx.ellipse(0, 16, 56, 48, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5c6e38';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.arc(s * 54, 4, 22, 0, 7); ctx.fill();
      ctx.fillStyle = '#dee2e6';
      ctx.beginPath(); ctx.moveTo(s * 60, -10); ctx.lineTo(s * 82, -26); ctx.lineTo(s * 68, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5c6e38';
    }
    // Giant blood-stained cleaver axe in right hand
    ctx.save(); ctx.translate(64, 18); ctx.rotate(-0.35 + Math.sin(t * 6) * 0.14);
    ctx.fillStyle = '#6b4423'; ctx.fillRect(-5, -56, 10, 96);
    ctx.fillStyle = '#adb5bd'; ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(4, -54); ctx.quadraticCurveTo(46, -42, 42, -4); ctx.lineTo(4, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Beast head + pointed ears + mohawk spikes
    ctx.fillStyle = rage ? '#8c2d19' : '#66a80f';
    ctx.beginPath(); ctx.arc(0, -26, 36, 0, 7); ctx.fill();
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 30, -34); ctx.lineTo(s * 70, -48); ctx.lineTo(s * 34, -14); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#2b2d42';
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 10 - 5, -56); ctx.lineTo(i * 11, -82 + Math.abs(i) * 5); ctx.lineTo(i * 10 + 5, -56); ctx.closePath(); ctx.fill(); }
    drawPredatorEyes(ctx, 15, -30, 9, '#ff2d55');
    drawMonsterJaws(ctx, 0, -6, 22, 11, '#fff3bf', '#2b0909');
    // Huge upward boar tusks
    ctx.fillStyle = '#fff9db';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 18, -2); ctx.lineTo(s * 28, -24); ctx.lineTo(s * 11, -8); ctx.closePath(); ctx.fill(); }
  } else if (kind === 'pumpkin') { // Thorny Cursed Jack-o'-Lantern Fiend with gnarled claws
    // Tattered shadow cape & thorny vine arms
    ctx.fillStyle = '#240b36';
    ctx.beginPath(); ctx.moveTo(-48, -6); ctx.lineTo(-76, 62); ctx.lineTo(-32, 50); ctx.lineTo(0, 66); ctx.lineTo(32, 50); ctx.lineTo(76, 62); ctx.lineTo(48, -6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#37b24d'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 44, 16); ctx.quadraticCurveTo(s * 82, 4, s * 76, 36 + Math.sin(t * 6) * 6); ctx.stroke();
    }
    // Ribbed monstrous pumpkin skull
    const base = rage ? '#e8590c' : '#f76707';
    for (const [ox, rx] of [[-32, 24], [32, 24], [-14, 28], [14, 28], [0, 28]]) {
      ctx.fillStyle = ox === 0 ? '#ff922b' : base;
      ctx.beginPath(); ctx.ellipse(ox, -10, rx, 44, 0, 0, 7); ctx.fill();
    }
    // Twisted spiked stem
    ctx.fillStyle = '#2b580c'; ctx.beginPath(); ctx.moveTo(-10, -50); ctx.quadraticCurveTo(0, -82, 22, -74); ctx.lineTo(10, -50); ctx.closePath(); ctx.fill();
    drawPredatorEyes(ctx, 20, -18, 13, rage ? '#ff2d55' : '#ffe066');
    drawMonsterJaws(ctx, 0, 14, 34, 16, '#ffe066', '#210707');
  } else if (kind === 'dragon') { // Winged Frost Wyrm Monster with jagged crystal horns & fangs
    const fl = Math.sin(t * 5) * 10;
    // Serrated frost dragon wings
    ctx.fillStyle = '#1864ab'; ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 3;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 24, -8); ctx.lineTo(s * 106, -64 + fl); ctx.lineTo(s * 90, -16 + fl); ctx.lineTo(s * 102, 24 + fl); ctx.lineTo(s * 54, 16); ctx.lineTo(s * 26, 26); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // Armored dragon body + icy belly plates
    ctx.fillStyle = '#1c7ed6'; ctx.beginPath(); ctx.ellipse(0, 16, 46, 46, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#a5f3fc';
    for (let i = 0; i < 4; i++) { ctx.fillRect(-20, -6 + i * 14, 40, 8); }
    // Fierce horned dragon head
    ctx.fillStyle = '#1971c2'; ctx.beginPath(); ctx.moveTo(-36, -32); ctx.lineTo(0, -58); ctx.lineTo(36, -32); ctx.lineTo(28, 6); ctx.lineTo(0, 18); ctx.lineTo(-28, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e7f5ff';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 18, -46); ctx.lineTo(s * 56, -86); ctx.lineTo(s * 34, -36); ctx.closePath(); ctx.fill(); }
    drawPredatorEyes(ctx, 16, -26, 10, rage ? '#ff2d55' : '#00f5d4');
    drawMonsterJaws(ctx, 0, 0, 24, 12, '#e7f5ff', '#091a33');
  } else if (kind === 'demon') { // Towering Horned Pit-Fiend with bat wings & 4 obsidian horns
    const fl = Math.sin(t * 6) * 8;
    ctx.fillStyle = '#3b0a45'; ctx.strokeStyle = '#ff4f8b'; ctx.lineWidth = 2.5;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 26, -12); ctx.lineTo(s * 102, -62 + fl); ctx.lineTo(s * 84, 28 + fl); ctx.lineTo(s * 30, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#5f196e'; ctx.beginPath(); ctx.ellipse(0, 14, 48, 48, 0, 0, 7); ctx.fill();
    // Glowing abyssal chest core
    ctx.fillStyle = rage ? '#ff2d55' : '#ff8fab';
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(14, 14); ctx.lineTo(0, 34); ctx.lineTo(-14, 14); ctx.closePath(); ctx.fill();
    // Skull head + 4 curved horns
    ctx.fillStyle = '#7048e8'; ctx.beginPath(); ctx.arc(0, -34, 34, 0, 7); ctx.fill();
    ctx.fillStyle = '#1a1228';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 18, -56); ctx.quadraticCurveTo(s * 68, -78, s * 58, -112); ctx.quadraticCurveTo(s * 42, -78, s * 10, -64); ctx.fill();
      ctx.beginPath(); ctx.moveTo(s * 28, -42); ctx.lineTo(s * 58, -56); ctx.lineTo(s * 32, -26); ctx.closePath(); ctx.fill();
    }
    drawPredatorEyes(ctx, 15, -38, 10, rage ? '#ff2d55' : '#ffe066');
    drawMonsterJaws(ctx, 0, -14, 22, 11, '#fff', '#14031c');
  } else if (kind === 'lava') { // Cracked Obsidian Magma Behemoth with flaming shoulders
    ctx.fillStyle = '#2b1818'; ctx.strokeStyle = '#ff6b00'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-64, 52); ctx.lineTo(-76, -10); ctx.lineTo(-42, -56); ctx.lineTo(0, -68); ctx.lineTo(42, -56); ctx.lineTo(76, -10); ctx.lineTo(64, 52); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Glowing lava veins
    ctx.strokeStyle = rage ? '#ffe066' : '#ff922b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-40, -34); ctx.lineTo(-16, -6); ctx.lineTo(-32, 34); ctx.moveTo(40, -34); ctx.lineTo(16, -6); ctx.lineTo(32, 34); ctx.stroke();
    // Flaming magma shoulders
    ctx.fillStyle = '#ff6b00';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 54, -26); ctx.lineTo(s * 74, -62 + Math.sin(t * 10) * 6); ctx.lineTo(s * 82, -18); ctx.closePath(); ctx.fill(); }
    drawPredatorEyes(ctx, 20, -24, 11, '#ffe066');
    drawMonsterJaws(ctx, 0, 12, 34, 16, '#ffe066', '#5c0f00');
  } else if (kind === 'thunder') { // Ferocious Storm-Beast with crackling lightning antlers & mane
    // Jagged electric mane
    ctx.fillStyle = '#1864ab'; ctx.strokeStyle = '#74d9f7'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8 + Math.sin(t * 8) * 0.05;
      const rr = i % 2 ? 78 : 50;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Lightning antlers
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 5;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 22, -40); ctx.lineTo(s * 48, -68); ctx.lineTo(s * 34, -78); ctx.lineTo(s * 62, -102); ctx.stroke();
    }
    ctx.fillStyle = '#0b1e45'; ctx.beginPath(); ctx.arc(0, -4, 44, 0, 7); ctx.fill();
    drawPredatorEyes(ctx, 17, -14, 10, '#00f5d4');
    drawMonsterJaws(ctx, 0, 14, 26, 13, '#a5f3fc', '#050c24');
  } else if (kind === 'void') { // Eldritch Abyssal Horror with 6 writhing tentacles & giant eye
    // 6 Writhing void tentacles
    ctx.strokeStyle = '#5f3dc4'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + t * 0.5;
      const wv = Math.sin(t * 5 + i * 1.4) * 18;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 34, Math.sin(a) * 34);
      ctx.quadraticCurveTo(Math.cos(a) * 66 + wv, Math.sin(a) * 66 - wv, Math.cos(a) * 96, Math.sin(a) * 92);
      ctx.stroke();
    }
    ctx.fillStyle = '#120826'; ctx.strokeStyle = '#cc5de8'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, 7); ctx.fill(); ctx.stroke();
    // Giant unblinking eldritch eye
    ctx.fillStyle = rage ? '#ff2d55' : '#ff8fab';
    ctx.beginPath(); ctx.ellipse(0, -10, 30, 18, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#120826'; ctx.beginPath(); ctx.ellipse(Math.sin(t * 2) * 5, -10, 8, 16, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-4, -15, 4, 0, 7); ctx.fill();
    drawMonsterJaws(ctx, 0, 22, 28, 12, '#e599f7', '#0a0214');
  } else if (kind === 'seraph') { // Corrupted 6-Winged Fallen Arch-Fiend with shattered halo
    const fl = Math.sin(t * 5) * 9;
    ctx.fillStyle = '#2b1320'; ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2.5;
    for (const s of [-1, 1]) {
      for (const wy of [-36, -6, 22]) {
        ctx.beginPath(); ctx.moveTo(s * 20, wy); ctx.lineTo(s * 98, wy - 28 + fl); ctx.lineTo(s * 82, wy + 12 + fl); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    // Armored demon-seraph body & horned helm
    ctx.fillStyle = '#3b0d1e'; ctx.strokeStyle = '#ff4f8b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-40, 48); ctx.lineTo(-48, -26); ctx.lineTo(0, -56); ctx.lineTo(48, -26); ctx.lineTo(40, 48); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Shattered glowing halo
    ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, -72, 26, 0.3, 2.7); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -72, 26, 3.5, 5.9); ctx.stroke();
    drawPredatorEyes(ctx, 16, -20, 10, '#ffd43b');
    drawMonsterJaws(ctx, 0, 12, 24, 12, '#ffe066', '#1a040c');
  } else { // cosmos: Colossal Cosmic Leviathan with 4 astral eyes & orbiting jagged shards
    ctx.fillStyle = '#1b0b38'; ctx.strokeStyle = '#ff4f8b'; ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      const rr = i % 2 ? 72 : 54;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Orbiting jagged asteroid crystals
    for (let i = 0; i < 6; i++) {
      const a = t * 2.2 + i * Math.PI / 3;
      ctx.fillStyle = i % 2 ? '#00f5d4' : '#ffd43b';
      ctx.beginPath(); ctx.arc(Math.cos(a) * 84, Math.sin(a) * 52, 7, 0, 7); ctx.fill();
    }
    drawPredatorEyes(ctx, 22, -22, 10, '#00f5d4');
    drawPredatorEyes(ctx, 14, -4, 7, '#ffd43b');
    drawMonsterJaws(ctx, 0, 22, 34, 16, '#00f5d4', '#0c031c');
  }

  if (hit) {
    ctx.globalAlpha = 0.4; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(0, 0, 66, 0, 7); ctx.fill();
  }
  if (flags & 2) drawStars(ctx, 0, -86, t);
  ctx.restore();
};

function _unusedOldBosses() {

function drawAstralDragon(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 76, 86, 20, 'rgba(0,0,0,.35)');
  const fl = Math.sin(t * 5) * 7;
  ctx.fillStyle = '#0b1e45'; ctx.strokeStyle = '#4dabf7'; ctx.lineWidth = 3.5;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 22, -10); ctx.lineTo(s * 98, -58 + fl); ctx.lineTo(s * 88, 22 + fl); ctx.lineTo(s * 28, 16); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#183a7a'; ctx.strokeStyle = rage ? '#ff4f8b' : '#74c0fc'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, -4, 60, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe066'; ctx.shadowColor = '#74c0fc'; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(-18, -10, 9, 0, 7); ctx.arc(18, -10, 9, 0, 7); ctx.fill();
  ctx.restore();
}
function drawValkyrieBoss(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 74, 82, 18, 'rgba(0,0,0,.32)');
  ctx.fillStyle = 'rgba(255,107,107,.45)'; ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 16, -24); ctx.quadraticCurveTo(s * 92, -74, s * 96, -10); ctx.quadraticCurveTo(s * 56, 12, s * 16, 4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#4a0d1d'; ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, -4, 56, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = rage ? '#00f5d4' : '#ffe066'; ctx.fillRect(-26, -14, 52, 10);
  ctx.restore();
}
function drawTitanX(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 82, 92, 22, 'rgba(0,0,0,.38)');
  ctx.fillStyle = '#2d2416'; ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; const px = Math.cos(a) * 72, py = Math.sin(a) * 72 - 4; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = rage ? '#ff2d55' : '#00f5d4'; ctx.shadowColor = '#ffd43b'; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(0, -4, 24 + Math.sin(t * 6) * 4, 0, 7); ctx.fill();
  ctx.restore();
}
function drawNullBoss(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 80, 90, 20, 'rgba(0,0,0,.4)');
  ctx.strokeStyle = '#be4bdb'; ctx.lineWidth = 5; ctx.shadowColor = '#e599f7'; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(0, -4, 76, 0, 7); ctx.stroke();
  ctx.fillStyle = '#07030d'; ctx.beginPath(); ctx.arc(0, -4, 62, 0, 7); ctx.fill();
  ctx.fillStyle = rage ? '#ff2d55' : '#fff'; ctx.beginPath(); ctx.arc(0, -4, 14, 0, 7); ctx.fill();
  ctx.restore();
}
function drawEternityBoss(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 86, 98, 24, 'rgba(0,0,0,.42)');
  const c1 = `hsl(${(t * 140) % 360}, 95%, 62%)`, c2 = `hsl(${(t * 140 + 180) % 360}, 95%, 62%)`;
  ctx.save(); ctx.strokeStyle = c1; ctx.lineWidth = 5; ctx.shadowColor = c1; ctx.shadowBlur = 0;
  ctx.rotate(t * 1.4); ctx.beginPath(); ctx.ellipse(0, 0, 96, 34, 0, 0, 7); ctx.stroke();
  ctx.rotate(-t * 2.8 + 1.2); ctx.strokeStyle = c2; ctx.beginPath(); ctx.ellipse(0, 0, 92, 32, 0, 0, 7); ctx.stroke();
  ctx.restore();
  const g = ctx.createRadialGradient(0, -4, 10, 0, -4, 68);
  g.addColorStop(0, '#fff'); g.addColorStop(0.3, '#00f5d4'); g.addColorStop(0.65, '#ff2d55'); g.addColorStop(1, '#120826');
  ctx.fillStyle = g; ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, -4, 68, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -4, 14, 0, 7); ctx.fill();
  ctx.restore();
}

function drawEclipseDragon(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 74, 82, 20, 'rgba(0,0,0,.35)');
  const fl = Math.sin(t * 5) * 6;
  // solar eclipse corona
  ctx.strokeStyle = rage ? '#ff922b' : '#e03131'; ctx.lineWidth = 5; ctx.shadowColor = '#ff2d55'; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(0, -10, 76 + Math.sin(t * 7) * 3, 0, 7); ctx.stroke(); ctx.shadowBlur = 0;
  // dark dragon wings
  ctx.fillStyle = '#240b14'; ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 3;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 24, -10); ctx.lineTo(s * 96, -54 + fl); ctx.lineTo(s * 84, 18 + fl); ctx.lineTo(s * 30, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // obsidian body & crimson horns
  ctx.fillStyle = '#140812'; ctx.strokeStyle = '#e03131'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, 58, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff4f4f';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 20, -48); ctx.lineTo(s * 42, -88); ctx.lineTo(s * 36, -34); ctx.closePath(); ctx.fill(); }
  // glowing eclipse eyes
  ctx.fillStyle = '#ffe066'; ctx.shadowColor = '#ff922b'; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.ellipse(-18, -8, 12, 6, 0.25, 0, 7); ctx.ellipse(18, -8, 12, 6, -0.25, 0, 7); ctx.fill();
  ctx.restore();
}

function drawKronos(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 74, 78, 18, 'rgba(0,0,0,.3)');
  // giant clockwork ring
  ctx.strokeStyle = '#3bc9db'; ctx.lineWidth = 5; ctx.shadowColor = '#3bc9db'; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(0, -6, 74, 0, 7); ctx.stroke(); ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 12; i++) {
    const a = t * 0.4 + i * Math.PI / 6;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * 62, -6 + Math.sin(a) * 62); ctx.lineTo(Math.cos(a) * 74, -6 + Math.sin(a) * 74); ctx.stroke();
  }
  // armored chrono core
  ctx.fillStyle = '#0b2545'; ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, -6, 52, 0, 7); ctx.fill(); ctx.stroke();
  // rotating clock hands
  ctx.strokeStyle = '#fff3bf'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(Math.cos(t * 2) * 34, -6 + Math.sin(t * 2) * 34); ctx.stroke();
  ctx.strokeStyle = rage ? '#ff4f8b' : '#3bc9db'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(Math.cos(t * 7) * 46, -6 + Math.sin(t * 7) * 46); ctx.stroke();
  ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.arc(0, -6, 9, 0, 7); ctx.fill();
  ctx.restore();
}

function drawAbyssLord(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 76, 86, 20, 'rgba(0,0,0,.38)');
  // 6 pulsing void tentacles
  ctx.strokeStyle = '#862e9c'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + Math.sin(t * 3 + i) * 0.25;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * 40, Math.sin(a) * 40);
    ctx.quadraticCurveTo(Math.cos(a + 0.4) * 72, Math.sin(a + 0.4) * 72, Math.cos(a) * 92, Math.sin(a) * 86);
    ctx.stroke();
  }
  ctx.fillStyle = '#1b0726'; ctx.strokeStyle = rage ? '#ff4f8b' : '#cc5de8'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, -4, 60, 0, 7); ctx.fill(); ctx.stroke();
  // 3 glowing abyssal eyes
  ctx.fillStyle = '#ff4f8b'; ctx.shadowColor = '#ff4f8b'; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(-20, -4, 9, 0, 7); ctx.arc(20, -4, 9, 0, 7); ctx.arc(0, -24, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -24, 4, 0, 7); ctx.fill();
  ctx.restore();
}

function drawNemesis(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 74, 80, 18, 'rgba(0,0,0,.32)');
  // radiant halo blades behind
  ctx.save(); ctx.rotate(t * 1.4);
  ctx.fillStyle = '#fcc419'; ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath(); ctx.moveTo(0, -54); ctx.lineTo(-9, -86); ctx.lineTo(0, -96); ctx.lineTo(9, -86); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  // golden war-god armor
  ctx.fillStyle = '#3b1520'; ctx.strokeStyle = '#fcc419'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, -4, 56, 0, 7); ctx.fill(); ctx.stroke();
  // fierce glowing visor
  ctx.fillStyle = rage ? '#ff2d55' : '#ffe066'; ctx.shadowColor = '#fcc419'; ctx.shadowBlur = 0;
  ctx.fillRect(-28, -14, 56, 12);
  ctx.restore();
}

function drawOmegaEntity(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 80, 90, 22, 'rgba(0,0,0,.38)');
  const hue = (t * 110) % 360;
  const col = `hsl(${hue}, 95%, 60%)`;
  // 2 orbiting prismatic rings
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.shadowColor = col; ctx.shadowBlur = 0;
  ctx.rotate(t * 1.2); ctx.beginPath(); ctx.ellipse(0, 0, 88, 30, 0, 0, 7); ctx.stroke();
  ctx.rotate(-t * 2.4 + 1.1); ctx.strokeStyle = '#ffd43b'; ctx.beginPath(); ctx.ellipse(0, 0, 84, 28, 0, 0, 7); ctx.stroke();
  ctx.restore();
  // cosmic singularity body
  const g = ctx.createRadialGradient(0, -4, 8, 0, -4, 62);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#00f5d4'); g.addColorStop(0.7, '#5f3dc4'); g.addColorStop(1, '#120826');
  ctx.fillStyle = g; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(0, -4, 62, 0, 7); ctx.fill(); ctx.stroke();
  // blazing Omega eye
  ctx.fillStyle = '#120826'; ctx.beginPath(); ctx.ellipse(0, -4, 26, 14, 0, 0, 7); ctx.fill();
  ctx.fillStyle = rage ? '#ff2d55' : '#ffd43b'; ctx.beginPath(); ctx.arc(0, -4, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-3, -7, 4, 0, 7); ctx.fill();
  ctx.restore();
}

function drawLavaTitan(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y);
  ellipse(ctx, 0, 68, 74, 18, 'rgba(0,0,0,.3)');
  const pulse = Math.sin(t * 5) * 4;
  // lava cracks aura
  ctx.fillStyle = rage ? '#ff2d55' : '#ff5d1f'; ctx.shadowColor = '#ff5d1f'; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(0, 0, 66 + pulse, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  // obsidian rock body
  ctx.fillStyle = '#2b2329'; ctx.strokeStyle = '#ff922b'; ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = 64 + (i % 2 ? 10 : -4); if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // glowing magma core + eyes
  ctx.fillStyle = '#ffe066'; ctx.shadowColor = '#ff922b'; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.moveTo(-26, -18); ctx.lineTo(-8, -10); ctx.lineTo(-24, -4); ctx.fill();
  ctx.beginPath(); ctx.moveTo(26, -18); ctx.lineTo(8, -10); ctx.lineTo(24, -4); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-22, 16); ctx.lineTo(-8, 28); ctx.lineTo(0, 18); ctx.lineTo(8, 28); ctx.lineTo(22, 16); ctx.lineTo(0, 38); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  if (flags & 1) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 68, 0, 7); ctx.fill(); }
  ctx.restore();
}

function drawThunderEmp(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y + Math.sin(t * 4) * 5);
  ellipse(ctx, 0, 66, 60, 14, 'rgba(0,0,0,.25)');
  // crackling electric ring
  ctx.strokeStyle = rage ? '#ff6b6b' : '#74c0fc'; ctx.lineWidth = 4; ctx.shadowColor = '#339af0'; ctx.shadowBlur = 0;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) { const a = t * 2 + i * Math.PI / 8, r = 74 + (i % 2 ? 12 : -6); if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.stroke(); ctx.shadowBlur = 0;
  // robe & armor
  ctx.fillStyle = '#1864ab'; ART.rr(ctx, -38, -8, 76, 68, 18); ctx.fill();
  ctx.fillStyle = '#ffd43b'; ctx.fillRect(-38, 18, 76, 8);
  ctx.fillStyle = '#339af0'; ctx.beginPath(); ctx.arc(0, -34, 34, 0, 7); ctx.fill();
  // lightning crown
  ctx.fillStyle = '#ffe066';
  for (const s of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(s * 20 - 6, -60); ctx.lineTo(s * 24, -92); ctx.lineTo(s * 20 + 6, -60); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.shadowColor = '#74c0fc'; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.ellipse(-12, -36, 7, 5, 0.2, 0, 7); ctx.ellipse(12, -36, 7, 5, -0.2, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
  if (flags & 1) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 60, 0, 7); ctx.fill(); }
  ctx.restore();
}

function drawVoidEater(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y);
  // swirling black hole vortex
  for (let r = 84; r >= 24; r -= 15) {
    ctx.save(); ctx.rotate(t * (r % 2 ? 1.5 : -2));
    ctx.strokeStyle = r > 55 ? 'rgba(112,72,232,.55)' : (rage ? '#ff4f8b' : '#cc5de8');
    ctx.lineWidth = 6; ctx.setLineDash([20, 14]);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); ctx.restore();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = '#0c0818'; ctx.beginPath(); ctx.arc(0, 0, 50, 0, 7); ctx.fill();
  // giant glowing void eye
  ctx.fillStyle = rage ? '#ff2d55' : '#e599f7'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.ellipse(0, 0, 30, 18, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#0c0818'; ctx.beginPath(); ctx.ellipse(0, 0, 8, 16, 0, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
  if (flags & 1) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 56, 0, 7); ctx.fill(); }
  ctx.restore();
}

function drawFallenSeraph(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y + Math.sin(t * 3) * 6);
  ellipse(ctx, 0, 70, 62, 14, 'rgba(0,0,0,.24)');
  // 6 radiant wings
  const flap = Math.sin(t * 5) * 0.16;
  for (const s of [-1, 1]) {
    for (let w = 0; w < 3; w++) {
      ctx.save(); ctx.scale(s, 1); ctx.rotate(-0.4 + w * 0.42 + flap);
      ctx.fillStyle = rage ? '#ff8787' : (w === 1 ? '#fff3bf' : '#ffd43b');
      ctx.beginPath(); ctx.moveTo(16, -6); ctx.quadraticCurveTo(85, -36, 118, -8); ctx.quadraticCurveTo(78, 16, 16, 12); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  ctx.fillStyle = '#fff9db'; ART.rr(ctx, -30, -10, 60, 64, 16); ctx.fill();
  ctx.fillStyle = '#2b2340'; ctx.beginPath(); ctx.arc(0, -34, 30, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 5; ctx.shadowColor = '#ffd43b'; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.ellipse(0, -76, 30, 9, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = rage ? '#ff2d55' : '#ffd43b';
  ctx.beginPath(); ctx.arc(-11, -34, 6, 0, 7); ctx.arc(11, -34, 6, 0, 7); ctx.fill();
  ctx.shadowBlur = 0;
  if (flags & 1) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 60, 0, 7); ctx.fill(); }
  ctx.restore();
}

function drawCosmosLord(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y + Math.sin(t * 2.5) * 6);
  // galaxy orbit rings + planets
  for (let i = 0; i < 2; i++) {
    ctx.save(); ctx.rotate(t * (i ? -0.9 : 0.7) + i * 0.8);
    ctx.strokeStyle = i ? '#74c0fc' : '#ff4f8b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, 0, 98, 42, 0, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(98, 0, 8, 0, 7); ctx.fill();
    ctx.restore();
  }
  // cosmic core body
  const g = ctx.createRadialGradient(-10, -10, 8, 0, 0, 68);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, rage ? '#ff2d55' : '#ff4f8b'); g.addColorStop(0.7, '#5f3dc4'); g.addColorStop(1, '#120826');
  ctx.fillStyle = g; ctx.shadowColor = '#ff4f8b'; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.arc(0, 0, 64, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  // crown + starry eyes
  drawCrown(ctx, 0, -68, 1.35, '#ff4f8b');
  ctx.fillStyle = '#ffe066';
  ctx.beginPath(); ctx.moveTo(-28, -12); ctx.lineTo(-8, -4); ctx.lineTo(-24, 4); ctx.fill();
  ctx.beginPath(); ctx.moveTo(28, -12); ctx.lineTo(8, -4); ctx.lineTo(24, 4); ctx.fill();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 8; i++) { const a = t + i * 0.8, r = 34 + (i % 3) * 8; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 2.2, 0, 7); ctx.fill(); }
  if (flags & 1) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 68, 0, 7); ctx.fill(); }
  ctx.restore();
}

function drawCrown(ctx, x, y, s, gem) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#ffd43b'; ctx.strokeStyle = '#e8a400'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-24, 10); ctx.lineTo(-26, -12); ctx.lineTo(-12, 0); ctx.lineTo(0, -18); ctx.lineTo(12, 0); ctx.lineTo(26, -12); ctx.lineTo(24, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = gem || '#ff4f8b'; ctx.beginPath(); ctx.arc(0, 3, 4, 0, 7); ctx.fill();
  ctx.restore();
}

function drawSlimeKing(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y + 12);
  const s = 3.4 + Math.sin(t * 4) * 0.08;
  ctx.save(); ctx.scale(s, s);
  ART.drawMob(ctx, 0, 0, 0, rage ? 2 : 1, t, flags & 3, 100);
  ctx.restore();
  // angry brows
  ctx.strokeStyle = '#2b2233'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-28, -16); ctx.lineTo(-8, -6); ctx.moveTo(28, -16); ctx.lineTo(8, -6); ctx.stroke();
  drawCrown(ctx, 0, -62, 1.2, '#4fa8ff');
  ctx.restore();
}

function drawGoblinChief(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y + 10);
  ctx.save(); ctx.scale(3, 3);
  ART.drawMob(ctx, 1, 0, 0, 3, t, flags & 3, 100);
  ctx.restore();
  // feather headdress
  const cols = ['#ff6b6b', '#ffd43b', '#4dabf7', '#ffd43b', '#ff6b6b'];
  cols.forEach((c, i) => {
    ctx.save(); ctx.translate(-24 + i * 12, -62); ctx.rotate((i - 2) * 0.28 + Math.sin(t * 3 + i) * 0.05);
    ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, -16, 6, 18, 0, 0, 7); ctx.fill(); ctx.restore();
  });
  ctx.fillStyle = '#8b5a2b'; ART.rr(ctx, -30, -64, 60, 9, 4); ctx.fill();
  // war paint
  ctx.fillStyle = rage ? '#ff2d55' : '#e03131';
  ctx.fillRect(-26, -26, 12, 4); ctx.fillRect(14, -26, 12, 4);
  ctx.restore();
}

function drawIceDragon(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y);
  const hit = flags & 1;
  ellipse(ctx, 0, 64, 70, 16, 'rgba(0,0,0,.25)');
  const flap = Math.sin(t * 6);
  const body = rage ? '#4dabf7' : '#a5d8ff', dark = rage ? '#1c7ed6' : '#74c0fc';
  // wings
  for (const s of [-1, 1]) {
    ctx.save(); ctx.scale(s, 1); ctx.rotate(-0.2 - flap * 0.25);
    ctx.fillStyle = 'rgba(208,235,255,.9)'; ctx.strokeStyle = dark; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(20, -10); ctx.lineTo(110, -70); ctx.lineTo(96, -20); ctx.lineTo(118, -8); ctx.lineTo(84, 10); ctx.lineTo(96, 30); ctx.lineTo(30, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // tail
  ctx.strokeStyle = body; ctx.lineWidth = 16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-10, 40); ctx.quadraticCurveTo(-70, 70 + Math.sin(t * 3) * 8, -90, 34); ctx.stroke();
  ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-90, 34); ctx.lineTo(-108, 20); ctx.lineTo(-96, 46); ctx.fill();
  // body
  const g = ctx.createRadialGradient(-10, 0, 10, 0, 20, 70); g.addColorStop(0, '#e7f5ff'); g.addColorStop(1, body);
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 22, 46, 42, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#f1f8ff'; ctx.beginPath(); ctx.ellipse(0, 32, 26, 28, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-20, 14 + i * 12); ctx.lineTo(20, 14 + i * 12); ctx.stroke(); }
  // feet
  ctx.fillStyle = dark; ellipse(ctx, -26, 60, 14, 8, dark); ellipse(ctx, 26, 60, 14, 8, dark);
  // head
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, -36, 38, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -16, 26, 16, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e7f5ff'; ctx.beginPath(); ctx.ellipse(0, -12, 20, 10, 0, 0, 7); ctx.fill();
  ellipse(ctx, -7, -14, 3, 2, dark); ellipse(ctx, 7, -14, 3, 2, dark);
  // horns + spikes
  ctx.fillStyle = '#f8f9fa';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 18, -66); ctx.quadraticCurveTo(s * 40, -96, s * 46, -104); ctx.quadraticCurveTo(s * 34, -80, s * 30, -60); ctx.fill(); }
  ctx.fillStyle = dark; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 12 - 6, -72); ctx.lineTo(i * 12, -86 + Math.abs(i) * 4); ctx.lineTo(i * 12 + 6, -72); ctx.fill(); }
  // eyes
  const eye = rage ? '#ff2d55' : '#22b8cf';
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-15, -42, 9, 11, 0, 0, 7); ctx.ellipse(15, -42, 9, 11, 0, 0, 7); ctx.fill();
  ctx.fillStyle = eye; ctx.shadowColor = eye; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.ellipse(-14, -41, 5, 8, 0, 0, 7); ctx.ellipse(14, -41, 5, 8, 0, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = '#1864ab'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-26, -56); ctx.lineTo(-6, -50); ctx.moveTo(26, -56); ctx.lineTo(6, -50); ctx.stroke();
  // frost sparkles
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 6; i++) { const a = t * 1.5 + i * 1.05, r = 70 + Math.sin(t * 2 + i) * 10; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r * 0.6, 3, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  if (hit) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 0, 60, 70, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  if (flags & 2) drawStars(ctx, 0, -110, t);
  ctx.restore();
}

function drawDemonLord(ctx, x, y, t, flags, rage) {
  ctx.save(); ctx.translate(x, y);
  const hit = flags & 1, bob = Math.sin(t * 2.5) * 6;
  ellipse(ctx, 0, 64, 60 - bob, 14, 'rgba(0,0,0,.3)');
  // aura
  ctx.save(); ctx.rotate(t * 0.8);
  ctx.strokeStyle = rage ? 'rgba(255,45,85,.6)' : 'rgba(190,75,219,.55)'; ctx.lineWidth = 4; ctx.setLineDash([14, 10]);
  ctx.beginPath(); ctx.arc(0, 0, 92, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.fillStyle = rage ? '#ff2d55' : '#e599f7'; ctx.beginPath(); ctx.arc(Math.cos(a) * 92, Math.sin(a) * 92, 6, 0, 7); ctx.fill(); }
  ctx.restore();
  ctx.translate(0, -bob);
  // cape
  ctx.fillStyle = rage ? '#5c0a1e' : '#2b0a3d';
  ctx.beginPath(); ctx.moveTo(-40, -10); ctx.quadraticCurveTo(-86, 40, -66 + Math.sin(t * 4) * 6, 70); ctx.lineTo(66 + Math.sin(t * 4 + 1) * 6, 70); ctx.quadraticCurveTo(86, 40, 40, -10); ctx.closePath(); ctx.fill();
  // body armour
  const g = ctx.createLinearGradient(0, -10, 0, 60); g.addColorStop(0, '#5f3dc4'); g.addColorStop(1, '#2b1a5e');
  ctx.fillStyle = g; ART.rr(ctx, -32, -6, 64, 62, 16); ctx.fill();
  ctx.fillStyle = rage ? '#ff2d55' : '#e599f7'; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(10, 22); ctx.lineTo(0, 36); ctx.lineTo(-10, 22); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = '#495057'; ellipse(ctx, -36, -2, 16, 11, '#495057'); ellipse(ctx, 36, -2, 16, 11, '#495057');
  // head
  ctx.fillStyle = '#7048e8'; ctx.beginPath(); ctx.arc(0, -40, 34, 0, 7); ctx.fill();
  // horns
  ctx.fillStyle = '#212529';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 22, -64); ctx.quadraticCurveTo(s * 64, -80, s * 58, -118); ctx.quadraticCurveTo(s * 48, -86, s * 12, -70); ctx.fill(); }
  // face
  const eye = rage ? '#ff2d55' : '#ffe066';
  ctx.fillStyle = eye; ctx.shadowColor = eye; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.moveTo(-24, -48); ctx.lineTo(-6, -40); ctx.lineTo(-22, -36); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(24, -48); ctx.lineTo(6, -40); ctx.lineTo(22, -36); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#212529'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -22, 12, 0.2, Math.PI - 0.2); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-8, -16); ctx.lineTo(-5, -9); ctx.lineTo(-2, -15); ctx.moveTo(8, -16); ctx.lineTo(5, -9); ctx.lineTo(2, -15); ctx.fill();
  drawCrown(ctx, 0, -76, 0.9, rage ? '#ff2d55' : '#be4bdb');
  if (hit) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, -10, 50, 70, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  if (flags & 2) drawStars(ctx, 0, -120, t);
  ctx.restore();
}

// ---------------------------------------------------------------- boss: Pumpkin Demon King
function drawPumpkin(ctx, x, y, t, flags, rage, state) {
  ctx.save();
  ctx.translate(x, y);
  const hit = flags & 1;
  ellipse(ctx, 0, 62, 66, 16, 'rgba(0,0,0,.28)');
  const sq = state === 'windup' ? 1 + Math.sin(t * 40) * 0.04 : 1 + Math.sin(t * 3) * 0.03;
  ctx.scale(1 / sq, sq);
  // cape
  ctx.fillStyle = rage ? '#9b1d3a' : '#5a189a';
  ctx.beginPath(); ctx.moveTo(-50, 0); ctx.quadraticCurveTo(-78, 50, -60 + Math.sin(t * 4) * 6, 64); ctx.lineTo(60 + Math.sin(t * 4 + 1) * 6, 64); ctx.quadraticCurveTo(78, 50, 50, 0); ctx.closePath(); ctx.fill();
  // little body & arms
  ctx.fillStyle = '#3c2a4d'; rr(ctx, -26, 28, 52, 34, 12); ctx.fill();
  ctx.fillStyle = '#2b9348';
  ctx.beginPath(); ctx.arc(-46, 30 + Math.sin(t * 5) * 4, 11, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(46, 30 - Math.sin(t * 5) * 4, 11, 0, 7); ctx.fill();
  // pumpkin head: ribs
  const base = rage ? '#ff5d1f' : '#ff8c1a';
  for (const [ox, rx] of [[-34, 26], [34, 26], [-16, 30], [16, 30], [0, 30]]) {
    const g = ctx.createRadialGradient(ox - 8, -24, 4, ox, -10, 46);
    g.addColorStop(0, shade(base, 0.35)); g.addColorStop(1, shade(base, -0.25));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(ox, -8, rx, 44, 0, 0, 7); ctx.fill();
  }
  // stem + leaves
  ctx.fillStyle = '#5c3d1e'; rr(ctx, -6, -62, 12, 16, 4); ctx.fill();
  ctx.fillStyle = '#40916c'; ctx.beginPath(); ctx.ellipse(16, -52, 16, 6, -0.4, 0, 7); ctx.fill();
  // crown
  ctx.fillStyle = '#ffd43b'; ctx.strokeStyle = '#e8a400'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-28, -46); ctx.lineTo(-30, -70); ctx.lineTo(-16, -56); ctx.lineTo(0, -78); ctx.lineTo(16, -56); ctx.lineTo(30, -70); ctx.lineTo(28, -46); ctx.closePath(); ctx.fill(); ctx.stroke();
  for (const [cx, cc] of [[-16, '#ff4f8b'], [0, '#4fa8ff'], [16, '#8ce99a']]) { ctx.fillStyle = cc; ctx.beginPath(); ctx.arc(cx, -52, 3.5, 0, 7); ctx.fill(); }
  // carved face glowing
  const glow = rage ? '#ff2d55' : '#ffe066';
  ctx.fillStyle = glow; ctx.shadowColor = glow; ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.moveTo(-34, -18); ctx.lineTo(-10, -12); ctx.lineTo(-24, 2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(34, -18); ctx.lineTo(10, -12); ctx.lineTo(24, 2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-32, 12);
  const teeth = [[-24, 22], [-18, 14], [-10, 26], [-2, 16], [6, 26], [14, 14], [22, 22], [32, 12]];
  for (const [tx, ty] of teeth) ctx.lineTo(tx, ty);
  ctx.quadraticCurveTo(0, 46, -32, 12); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  if (hit) { ctx.globalAlpha = 0.45; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, -8, 62, 46, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  if (flags & 2) drawStars(ctx, 0, -86, t);
  ctx.restore();
};

} // end _unusedOldBosses

// ---------------------------------------------------------------- items & icons
ART.drawItemIcon = function (ctx, slot, rarity, size, t = 0, lv = 0) {
  const tier = Math.min(5, Math.max(rarity || 0, Math.floor((lv || 0) / 5)));
  const c = tier >= 5 ? '#00f5d4' : (ART.RARITY[rarity] || ART.RARITY[0]);
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size * 0.7);
  g.addColorStop(0, shade(c, 0.35)); g.addColorStop(1, shade(c, -0.48));
  ctx.fillStyle = g; rr(ctx, 1, 1, size - 2, size - 2, size * 0.18); ctx.fill();
  ctx.strokeStyle = tier >= 5 ? '#00f5d4' : tier >= 4 ? '#ff4f8b' : 'rgba(246,231,193,.75)';
  ctx.lineWidth = tier >= 4 ? 3 : 2; ctx.stroke();
  ctx.translate(size / 2, size / 2);
  const s = size / 64;
  ctx.scale(s, s);
  if (rarity >= 3 || lv >= 15) {
    ctx.save(); ctx.rotate(t); ctx.globalAlpha = tier >= 5 ? 0.45 : 0.3; ctx.fillStyle = tier >= 5 ? '#ffe066' : '#fff';
    for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-4, -30); ctx.lineTo(4, -30); ctx.fill(); }
    ctx.restore();
  }
  const fim = FORGE_SPR[slot] && FORGE_SPR[slot][tier];
  if (fim && fim.complete && fim.naturalWidth) {
    ctx.save();
    if (slot === 'weapon') ctx.rotate(-Math.PI / 4);
    const sc = Math.min(54 / fim.naturalWidth, 54 / fim.naturalHeight);
    const dw = fim.naturalWidth * sc, dh = fim.naturalHeight * sc;
    ctx.drawImage(fim, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
    ctx.restore();
    return;
  }
  if (slot === 'weapon') {
    drawWeaponSkinIcon(ctx, tier, c, t);
    ctx.restore();
    return;
  }
  const gim = GEAR_SPR[slot];
  if (gim && gim.complete && gim.naturalWidth) {
    ctx.drawImage(gim, -26, -26, 52, 52);
    ctx.restore();
    return;
  }
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 0;
  if (slot === 'weapon') {
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = '#8b5a2b'; rr(ctx, -4, 10, 8, 16, 3); ctx.fill();
    ctx.fillStyle = '#ffd166'; rr(ctx, -12, 6, 24, 6, 3); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(-6, -20); ctx.lineTo(0, -28); ctx.lineTo(6, -20); ctx.lineTo(6, 6); ctx.closePath();
    ctx.fillStyle = shade(c, 0.6); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, -22); ctx.stroke();
  } else if (slot === 'armor') {
    ctx.beginPath(); ctx.moveTo(-22, -16); ctx.lineTo(-10, -22); ctx.quadraticCurveTo(0, -14, 10, -22); ctx.lineTo(22, -16); ctx.lineTo(18, -2); ctx.lineTo(13, -4); ctx.lineTo(14, 22); ctx.lineTo(-14, 22); ctx.lineTo(-13, -4); ctx.lineTo(-18, -2); ctx.closePath();
    ctx.fillStyle = shade(c, 0.55); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(5, 3); ctx.lineTo(0, 10); ctx.lineTo(-5, 3); ctx.closePath(); ctx.fill();
  } else if (slot === 'helmet') {
    ctx.fillStyle = shade(c, 0.55); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 2, 20, Math.PI, 0); ctx.lineTo(20, 14); ctx.lineTo(10, 14); ctx.lineTo(10, 4); ctx.lineTo(-10, 4); ctx.lineTo(-10, 14); ctx.lineTo(-20, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd166'; rr(ctx, -3, -22, 6, 22, 2); ctx.fill();
  } else if (slot === 'boots') {
    ctx.fillStyle = shade(c, 0.55); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-14, -20); ctx.lineTo(4, -20); ctx.lineTo(4, 2); ctx.lineTo(20, 6); ctx.quadraticCurveTo(22, 18, 12, 18); ctx.lineTo(-14, 18); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.fillRect(-14, -14, 18, 5);
  } else if (slot === 'ring') {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 4, 15, 0, 7); ctx.stroke();
    ctx.fillStyle = shade(c, 0.4); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(9, -12); ctx.lineTo(0, -4); ctx.lineTo(-9, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else { // amulet
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -6, 16, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, 8, 13, 0, 7); ctx.fill();
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(7, 8); ctx.lineTo(0, 17); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
};

// ---------------------------------------------------------------- background
ART.makeBackground = function (W, H) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const paint = () => {
    if (ARENA_TILE.complete && ARENA_TILE.naturalWidth) {
      const pat = ctx.createPattern(ARENA_TILE, 'repeat');
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, W, H);
      // Soft atmospheric domain tint + glowing central Genshin runic arena ring
      const vg = ctx.createRadialGradient(W / 2, H / 2, 180, W / 2, H / 2, Math.max(W, H) * 0.65);
      vg.addColorStop(0, 'rgba(255,248,225,0.06)'); vg.addColorStop(1, 'rgba(18,22,42,0.34)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(W / 2, H / 2);
      ctx.strokeStyle = 'rgba(116,217,247,0.45)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 240, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(246,231,193,0.42)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 215, 0, 7); ctx.stroke();
      ctx.restore();
      return;
    }
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#9be3a0'); g.addColorStop(0.5, '#86d993'); g.addColorStop(1, '#a5e6a2');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  };
  paint();
  if (!ARENA_TILE.complete) ARENA_TILE.addEventListener('load', paint, { once: true });
  return cv;
};
function bush(ctx, x, y, rnd) {
  const c = rnd() < 0.5 ? '#3fae5a' : '#2f9e4a';
  for (let i = 0; i < 4; i++) { ctx.fillStyle = shade(c, (i - 2) * 0.08); ctx.beginPath(); ctx.arc(x + (rnd() - 0.5) * 30, y + (rnd() - 0.5) * 14, 14 + rnd() * 8, 0, 7); ctx.fill(); }
  if (rnd() < 0.4) { ctx.fillStyle = '#ff6b6b'; ctx.beginPath(); ctx.arc(x + 4, y - 4, 3, 0, 7); ctx.fill(); }
}

// ---------------------------------------------------------------- treasure chest (boss loot)
ART.drawChest = function (ctx, x, y, open, t, wobble) {
  ctx.save(); ctx.translate(x, y);
  // light rays / beam
  if (open) {
    ctx.save(); ctx.translate(0, -30); ctx.rotate(t * 0.6);
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.fillStyle = i % 2 ? 'rgba(255,224,102,.28)' : 'rgba(255,255,255,.22)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-22, -190); ctx.lineTo(22, -190); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  } else {
    const g = ctx.createLinearGradient(0, -260, 0, 0);
    g.addColorStop(0, 'rgba(255,236,153,0)'); g.addColorStop(1, `rgba(255,224,102,${0.35 + Math.sin(t * 5) * 0.12})`);
    ctx.fillStyle = g; ctx.fillRect(-34, -260, 68, 260);
  }
  ellipse(ctx, 0, 4, 44, 12, 'rgba(0,0,0,.28)');
  const wob = open ? 0 : Math.sin(t * 30) * wobble * 0.08;
  ctx.rotate(wob);
  // body
  const body = ctx.createLinearGradient(0, -40, 0, 0); body.addColorStop(0, '#b5651d'); body.addColorStop(1, '#7a3e12');
  ctx.fillStyle = body; rr(ctx, -40, -40, 80, 42, 8); ctx.fill();
  ctx.fillStyle = '#ffd43b'; ctx.fillRect(-40, -24, 80, 6); ctx.fillRect(-30, -40, 8, 42); ctx.fillRect(22, -40, 8, 42);
  ctx.strokeStyle = '#e8a400'; ctx.lineWidth = 2; rr(ctx, -40, -40, 80, 42, 8); ctx.stroke();
  if (open) {
    // inside glow + gold pile
    const ig = ctx.createRadialGradient(0, -40, 4, 0, -40, 50); ig.addColorStop(0, '#fff9db'); ig.addColorStop(1, 'rgba(255,212,59,0)');
    ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(0, -42, 50, 0, 7); ctx.fill();
    ctx.fillStyle = '#fcc419';
    for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.arc(i * 10, -40 - (3 - Math.abs(i)) * 3, 7, 0, 7); ctx.fill(); }
    // lid flipped back
    ctx.save(); ctx.translate(0, -40); ctx.rotate(-0.25);
    ctx.fillStyle = '#8d4a16'; rr(ctx, -42, -42, 84, 30, 10); ctx.fill();
    ctx.fillStyle = '#ffd43b'; ctx.fillRect(-32, -42, 8, 30); ctx.fillRect(24, -42, 8, 30);
    ctx.restore();
  } else {
    // lid
    ctx.fillStyle = '#9c5418'; ctx.beginPath(); ctx.moveTo(-42, -38); ctx.quadraticCurveTo(0, -78, 42, -38); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.moveTo(-30, -40); ctx.quadraticCurveTo(-26, -62, -22, -66); ctx.lineTo(-22, -40); ctx.fill();
    ctx.beginPath(); ctx.moveTo(22, -40); ctx.lineTo(22, -66); ctx.quadraticCurveTo(26, -62, 30, -40); ctx.fill();
    ctx.strokeStyle = '#e8a400'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-42, -38); ctx.quadraticCurveTo(0, -78, 42, -38); ctx.stroke();
    // lock
    ctx.fillStyle = '#ffd43b'; rr(ctx, -9, -46, 18, 18, 4); ctx.fill();
    ctx.fillStyle = '#7a3e12'; ctx.beginPath(); ctx.arc(0, -39, 3, 0, 7); ctx.fill(); ctx.fillRect(-1.5, -39, 3, 7);
    // sparkles
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) {
      const a = t * 2 + i * 1.57, r = 52;
      const s = 2 + Math.abs(Math.sin(t * 6 + i)) * 3;
      ctx.save(); ctx.translate(Math.cos(a) * r, -30 + Math.sin(a) * r * 0.5);
      ctx.beginPath(); ctx.moveTo(0, -s * 2); ctx.lineTo(s * 0.5, 0); ctx.lineTo(0, s * 2); ctx.lineTo(-s * 0.5, 0); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
};

window.ART = ART;
