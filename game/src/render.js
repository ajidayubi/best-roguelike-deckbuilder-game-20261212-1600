// All drawing: briar-hill backdrop, procedural hero/enemies, big readable
// cards, HUD, and the branching map. No image assets anywhere.
import { W, H, PAL, TYPE_COLOR, RARITY_COLOR, NODE_META, STATUS_META } from './config.js';
import { cardDef, cardFx, cardCost, cardText, RELICS, POTIONS } from './cards.js';
import { intentDamage } from './battle.js';

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export function text(ctx, s, x, y, size, color, align = 'left', weight = 700, font = 'Georgia, serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
export function wrap(ctx, s, maxW, size, font = 'Georgia, serif') {
  ctx.font = `600 ${size}px ${font}`;
  const words = s.split(' '), lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}
export function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(0,0,0,0.55)') {
  rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = bg; ctx.fill();
  if (frac > 0) { rr(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); ctx.fillStyle = color; ctx.fill(); }
  rr(ctx, x, y, w, h, h / 2); ctx.strokeStyle = 'rgba(255,246,221,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
}
export function panel(ctx, x, y, w, h, r = 16) {
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = PAL.panel; ctx.fill();
  ctx.strokeStyle = PAL.panelEdge; ctx.lineWidth = 2; ctx.stroke();
}
function shadow(ctx, x, y, rx) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.22, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fill();
}

// ---------- backdrop ----------
export function drawBackground(ctx, t, mood = 'battle') {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mood === 'boss' ? '#2b1030' : '#241433');
  g.addColorStop(0.55, '#38204f'); g.addColorStop(1, '#171021');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // moon + halo
  const mx = 1090, my = 92;
  const halo = ctx.createRadialGradient(mx, my, 10, mx, my, 190);
  halo.addColorStop(0, 'rgba(242,193,78,0.35)'); halo.addColorStop(1, 'rgba(242,193,78,0)');
  ctx.fillStyle = halo; ctx.fillRect(mx - 200, my - 200, 400, 400);
  ctx.beginPath(); ctx.arc(mx, my, 42, 0, Math.PI * 2); ctx.fillStyle = '#f7e3ae'; ctx.fill();
  ctx.beginPath(); ctx.arc(mx - 16, my - 8, 36, 0, Math.PI * 2); ctx.fillStyle = 'rgba(56,32,79,0.85)'; ctx.fill();
  // stars (fixed pseudo-random field)
  ctx.fillStyle = 'rgba(255,246,221,0.7)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 173.3) % W, y = (i * 97.7) % 300;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // distant ruined towers
  ctx.fillStyle = '#2c1a40';
  for (const [x, w, h] of [[60, 70, 250], [180, 46, 180], [980, 56, 210], [1160, 80, 290]]) {
    ctx.fillRect(x, 430 - h, w, h);
    for (let i = 0; i < 3; i++) ctx.fillRect(x + 6 + i * (w / 3), 430 - h - 16, w / 4, 16);
    ctx.fillStyle = 'rgba(242,193,78,0.75)';
    ctx.fillRect(x + w / 2 - 4, 430 - h + 40, 8, 13);
    ctx.fillStyle = '#2c1a40';
  }
  // hills
  for (const [base, amp, col] of [[470, 46, '#33204d'], [540, 38, '#2a1a3e']]) {
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 32) ctx.lineTo(x, base + Math.sin(x * 0.006 + base) * amp);
    ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }
  // arena floor
  const fg = ctx.createLinearGradient(0, 500, 0, H);
  fg.addColorStop(0, '#3d2658'); fg.addColorStop(1, '#1d1229');
  ctx.fillStyle = fg; ctx.fillRect(0, 512, W, H - 512);
  ctx.strokeStyle = 'rgba(242,193,78,0.16)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(640, 560, 560, 92, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(640, 560, 430, 66, 0, 0, Math.PI * 2); ctx.stroke();
  // briar silhouettes framing the scene
  ctx.strokeStyle = '#120a1c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const side of [0, 1]) {
    for (let i = 0; i < 4; i++) {
      const bx = side ? W - 8 - i * 26 : 8 + i * 26;
      ctx.beginPath(); ctx.moveTo(bx, H);
      ctx.quadraticCurveTo(bx + (side ? -70 : 70), 430 - i * 40, bx + (side ? -26 : 26), 190 + i * 66);
      ctx.stroke();
      for (let j = 0; j < 5; j++) {
        const yy = 640 - j * 96 - i * 18, xx = bx + (side ? -34 : 34) * Math.sin(j);
        ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + (side ? -22 : 22), yy - 14); ctx.stroke();
      }
    }
  }
  // drifting spores
  for (let i = 0; i < 26; i++) {
    const x = ((i * 211 + t * (14 + i % 5 * 4)) % (W + 40)) - 20;
    const y = 140 + (i * 67) % 380 + Math.sin(t + i * 1.7) * 12;
    ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(155,225,93,0.5)'; ctx.fill();
  }
}

// ---------- characters ----------
export function drawHero(ctx, x, y, s, t, hurt = 0) {
  const bob = Math.sin(t * 2.2) * 3;
  ctx.save(); ctx.translate(x, y + bob); ctx.scale(s, s);
  shadow(ctx, 0, 6 - bob, 52);
  // cape
  ctx.beginPath(); ctx.moveTo(-8, -118); ctx.quadraticCurveTo(-58, -60, -46, 2);
  ctx.quadraticCurveTo(-16, -12, 2, 0); ctx.closePath();
  ctx.fillStyle = '#177e6c'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-8, -118); ctx.quadraticCurveTo(-44, -58, -36, -4);
  ctx.quadraticCurveTo(-16, -14, 0, -2); ctx.closePath();
  ctx.fillStyle = '#2ec4a6'; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
  // legs + boots
  ctx.fillStyle = '#3a2b4d';
  ctx.fillRect(-16, -52, 13, 50); ctx.fillRect(5, -52, 13, 50);
  ctx.fillStyle = '#241433'; ctx.fillRect(-19, -8, 19, 9); ctx.fillRect(3, -8, 19, 9);
  // torso armour
  rr(ctx, -24, -112, 50, 66, 12); ctx.fillStyle = '#8fa3b8'; ctx.fill();
  rr(ctx, -24, -112, 50, 30, 12); ctx.fillStyle = '#c3d2e0'; ctx.fill();
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-24, -82); ctx.lineTo(26, -82); ctx.stroke();
  ctx.beginPath(); ctx.arc(1, -96, 8, 0, Math.PI * 2); ctx.fillStyle = PAL.gold; ctx.fill();
  text(ctx, '♣', 1, -95, 12, '#5a3d00', 'center');
  // shield arm (left)
  ctx.save(); ctx.translate(-30, -78); ctx.rotate(0.12 + Math.sin(t * 2.2) * 0.03);
  ctx.beginPath(); ctx.moveTo(-20, -34); ctx.lineTo(20, -34); ctx.lineTo(16, 22);
  ctx.quadraticCurveTo(0, 40, -16, 22); ctx.closePath();
  ctx.fillStyle = '#2b6cb0'; ctx.fill(); ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '♣', 0, -4, 30, PAL.parchment, 'center');
  ctx.restore();
  // sword arm (right), raised
  ctx.save(); ctx.translate(26, -100); ctx.rotate(-0.95 + Math.sin(t * 2.2 + 1) * 0.06 - hurt * 0.4);
  ctx.fillStyle = '#8fa3b8'; ctx.fillRect(-5, -6, 34, 11);
  ctx.save(); ctx.translate(30, 0); ctx.rotate(-0.9);
  ctx.fillStyle = '#e8eef4'; ctx.beginPath();
  ctx.moveTo(-4, 0); ctx.lineTo(4, 0); ctx.lineTo(2, -74); ctx.lineTo(0, -86); ctx.lineTo(-2, -74);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAL.gold; ctx.fillRect(-13, -3, 26, 6);
  ctx.fillStyle = '#5a3d00'; ctx.fillRect(-3, 3, 6, 14);
  ctx.restore(); ctx.restore();
  // hood behind, face in front
  ctx.beginPath(); ctx.arc(-3, -134, 27, 0, Math.PI * 2); ctx.fillStyle = '#177e6c'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-28, -120); ctx.quadraticCurveTo(-34, -92, -20, -84);
  ctx.lineTo(-6, -104); ctx.closePath(); ctx.fillStyle = '#14665a'; ctx.fill();
  ctx.beginPath(); ctx.arc(2, -132, 20, 0, Math.PI * 2); ctx.fillStyle = '#f0c8a0'; ctx.fill();
  ctx.beginPath(); ctx.arc(2, -140, 20, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(2, -128, -18, -138); ctx.closePath(); ctx.fillStyle = '#5a3d2a'; ctx.fill();
  ctx.fillStyle = '#241433';
  ctx.beginPath(); ctx.arc(10, -131, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a5a3b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(10, -122, 5, 0.15 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  // thorn circlet
  ctx.strokeStyle = '#5a3d00'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -140, 20, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  ctx.fillStyle = PAL.gold;
  for (const a of [1.2, 1.5, 1.8]) {
    const px = Math.cos(Math.PI * a) * 20, py = -140 + Math.sin(Math.PI * a) * 20;
    ctx.beginPath(); ctx.moveTo(px - 3, py); ctx.lineTo(px, py - 9); ctx.lineTo(px + 3, py); ctx.fill();
  }
  if (hurt > 0) { ctx.globalAlpha = hurt * 0.45; ctx.fillStyle = PAL.red; ctx.beginPath(); ctx.arc(0, -80, 62, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.restore();
}

const ENEMY_DRAW = {
  imp(ctx, hue, t) {
    body(ctx, hue, 34, 66); ears(ctx, hue); eyes(ctx, '#ffe45e', 3);
    horns(ctx, '#3a2b1a'); grin(ctx); claws(ctx, hue);
    tail(ctx, hue, t);
  },
  hag(ctx, hue, t) {
    cloak(ctx, '#4a2a63', 92); head(ctx, '#cbb8dd', -86);
    beak(ctx); featherHat(ctx); eyes(ctx, '#ff6b81', 3.4, -88);
    staff(ctx, -44, '#8b5cf6', t);
  },
  golem(ctx, hue) {
    rr(ctx, -44, -104, 88, 104, 18); ctx.fillStyle = hue; ctx.fill();
    rr(ctx, -44, -104, 88, 34, 18); ctx.fillStyle = '#7fb069'; ctx.fill();
    moss(ctx); eyes(ctx, '#ffe45e', 4.5, -78, 18);
    ctx.fillStyle = '#476b5d'; ctx.fillRect(-62, -84, 20, 74); ctx.fillRect(42, -84, 20, 74);
    ctx.fillStyle = '#3a5a4d'; ctx.fillRect(-30, -6, 22, 8); ctx.fillRect(10, -6, 22, 8);
    cracks(ctx);
  },
  stag(ctx, hue, t) { stagBody(ctx, hue, t, false); },
  stagking(ctx, hue, t) { stagBody(ctx, hue, t, true); },
  sporecap(ctx, hue, t) {
    stem(ctx, '#f3e5c3'); cap(ctx, hue); eyes(ctx, '#241433', 3.6, -52);
    mouth(ctx, -40); arms(ctx, '#e6d2a4', t);
  },
  knight(ctx, hue) {
    armour(ctx, hue); helm(ctx, hue, '#7dd3fc'); swordDown(ctx);
    shieldBig(ctx, hue, '≈'); plume(ctx, '#7dd3fc');
  },
  spider(ctx, hue, t) {
    legs8(ctx, '#38204f', t);
    ctx.beginPath(); ctx.ellipse(0, -44, 40, 34, 0, 0, Math.PI * 2); ctx.fillStyle = hue; ctx.fill();
    ctx.beginPath(); ctx.arc(0, -66, 22, 0, Math.PI * 2); ctx.fillStyle = '#8e2438'; ctx.fill();
    for (const [dx, dy] of [[-10, -70], [0, -74], [10, -70], [-6, -62], [6, -62]])
      { ctx.beginPath(); ctx.arc(dx, dy, 3.4, 0, Math.PI * 2); ctx.fillStyle = '#ffe45e'; ctx.fill(); }
    fangs(ctx, -52);
  },
  wraith(ctx, hue, t) {
    ghost(ctx, '#f7e3ae', t); flame(ctx, 0, -118, t);
    eyes(ctx, '#241433', 4, -88, 13); mouthO(ctx, -72);
    arms(ctx, '#e6d2a4', t);
  },
  brute(ctx, hue) {
    body(ctx, hue, 52, 104); head(ctx, '#c97b5a', -112);
    horns(ctx, '#e6d2a4', -118, 34); eyes(ctx, '#ffe45e', 4, -114, 14);
    grin(ctx, -100); fists(ctx, hue); belt(ctx);
  },
  acolyte(ctx, hue, t) {
    cloak(ctx, '#5b2333', 96); head(ctx, '#e8b4a0', -88);
    hood(ctx, '#8e2438'); eyes(ctx, '#ffe45e', 3.2, -90);
    staff(ctx, 44, hue, t); candle(ctx, -40, -60, t);
  },
  thornmother(ctx, hue, t) {
    cloak(ctx, '#4a1420', 118); head(ctx, '#e8b4a0', -104);
    thornCrown(ctx, -122); eyes(ctx, '#9be15d', 3.6, -106);
    vineArms(ctx, t); roses(ctx);
  },
  bellkeeper(ctx, hue, t) {
    cloak(ctx, '#3a2b1a', 104); head(ctx, '#cbb8dd', -94);
    bell(ctx, 0, -128, t); eyes(ctx, '#241433', 3.4, -96);
    staff(ctx, -46, hue, t); keys(ctx, 34, -52);
  },
  king(ctx, hue, t) {
    cloak(ctx, '#241433', 132);
    rr(ctx, -34, -118, 68, 76, 14); ctx.fillStyle = '#4a2a63'; ctx.fill();
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3; ctx.strokeRect(-34, -118, 68, 76);
    head(ctx, '#e8e0d0', -132);
    // hollow eyes
    ctx.fillStyle = '#0d0817';
    ctx.beginPath(); ctx.ellipse(-11, -134, 6, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(11, -134, 6, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PAL.gold;
    ctx.beginPath(); ctx.arc(-11, -134, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(11, -134, 2.2, 0, Math.PI * 2); ctx.fill();
    mouthO(ctx, -116);
    crown(ctx, -158);
    sceptre(ctx, 52, t);
    ctx.fillStyle = PAL.gold; ctx.beginPath(); ctx.arc(0, -96, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, '♛', 0, -95, 13, '#5a3d00', 'center');
  },
};
function body(ctx, hue, w, h) {
  ctx.beginPath(); ctx.ellipse(0, -h / 2, w, h / 2, 0, 0, Math.PI * 2);
  ctx.fillStyle = hue; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -h / 2 + 12, w * 0.62, h * 0.34, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,246,221,0.35)'; ctx.fill();
}
function head(ctx, col, y) { ctx.beginPath(); ctx.arc(0, y, 20, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); }
function eyes(ctx, col, r, y = -58, gap = 11) {
  ctx.fillStyle = col;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * gap, y, r, 0, Math.PI * 2); ctx.fill(); }
}
function grin(ctx, y = -42) {
  ctx.strokeStyle = '#241433'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, y - 6, 13, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#fff6dd';
  for (const dx of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(dx - 3, y + 4); ctx.lineTo(dx, y + 11); ctx.lineTo(dx + 3, y + 4); ctx.fill(); }
}
function mouth(ctx, y) { ctx.strokeStyle = '#241433'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, y, 7, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); }
function mouthO(ctx, y) { ctx.beginPath(); ctx.ellipse(0, y, 5, 8, 0, 0, Math.PI * 2); ctx.fillStyle = '#241433'; ctx.fill(); }
function ears(ctx, hue) {
  ctx.fillStyle = hue;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 26, -66); ctx.lineTo(s * 52, -84); ctx.lineTo(s * 30, -48); ctx.fill(); }
}
function horns(ctx, col, y = -78, gap = 20) {
  ctx.fillStyle = col;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * (gap - 6), y); ctx.quadraticCurveTo(s * (gap + 14), y - 22, s * (gap + 4), y - 30); ctx.quadraticCurveTo(s * gap, y - 14, s * (gap + 7), y + 2); ctx.fill(); }
}
function claws(ctx, hue) {
  ctx.strokeStyle = hue; ctx.lineWidth = 8; ctx.lineCap = 'round';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 30, -44); ctx.lineTo(s * 50, -20); ctx.stroke(); }
  ctx.strokeStyle = '#fff6dd'; ctx.lineWidth = 3;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(s * 50, -20); ctx.lineTo(s * (58 + i * 3), -12 + i * 5); ctx.stroke(); }
}
function tail(ctx, hue, t) {
  ctx.strokeStyle = hue; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(28, -14);
  ctx.quadraticCurveTo(66, -8 + Math.sin(t * 3) * 8, 74, -44 + Math.sin(t * 3 + 1) * 8); ctx.stroke();
  ctx.fillStyle = hue; ctx.beginPath(); ctx.moveTo(74, -58); ctx.lineTo(66, -40); ctx.lineTo(82, -40); ctx.fill();
}
function cloak(ctx, col, h) {
  ctx.beginPath(); ctx.moveTo(-16, -h + 26); ctx.quadraticCurveTo(-52, -h / 2, -44, 0);
  ctx.quadraticCurveTo(-22, -10, 0, 0); ctx.quadraticCurveTo(22, -10, 44, 0);
  ctx.quadraticCurveTo(52, -h / 2, 16, -h + 26); ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.5)'; ctx.lineWidth = 2.5; ctx.stroke();
}
function beak(ctx) { ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.moveTo(-6, -82); ctx.lineTo(16, -76); ctx.lineTo(-6, -70); ctx.fill(); }
function featherHat(ctx) {
  ctx.fillStyle = '#241433';
  ctx.beginPath(); ctx.ellipse(0, -104, 30, 9, -0.12, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-16, -132, 32, 30);
  ctx.strokeStyle = '#8b5cf6'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(14, -126); ctx.quadraticCurveTo(40, -150, 48, -128); ctx.stroke();
}
function staff(ctx, x, col, t) {
  ctx.strokeStyle = '#5a3d00'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 6, -118); ctx.stroke();
  const p = 9 + Math.sin(t * 4) * 2;
  const g = ctx.createRadialGradient(x + 6, -126, 1, x + 6, -126, 26);
  g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + 6, -126, 26, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 6, -126, p * 0.62, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
}
function moss(ctx) {
  ctx.fillStyle = '#7fb069';
  for (const [x, y, r] of [[-30, -100, 13], [4, -106, 16], [32, -98, 11], [-38, -62, 9], [38, -44, 8]])
    { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
}
function cracks(ctx) {
  ctx.strokeStyle = 'rgba(23,16,33,0.55)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-14, -66); ctx.lineTo(-4, -48); ctx.lineTo(-16, -30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(20, -58); ctx.lineTo(12, -40); ctx.lineTo(24, -22); ctx.stroke();
}
function stagBody(ctx, hue, t, royal) {
  const s = royal ? 1.18 : 1;
  ctx.save(); ctx.scale(s, s);
  ctx.fillStyle = hue;
  ctx.beginPath(); ctx.ellipse(0, -62, 46, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (const [x, y] of [[-24, -70], [2, -80], [24, -64], [-6, -54]]) { ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = hue; ctx.lineWidth = 9; ctx.lineCap = 'round';
  for (const [x, bend] of [[-32, 4], [-14, -3], [18, 3], [34, -4]]) {
    ctx.beginPath(); ctx.moveTo(x, -40); ctx.lineTo(x + bend, -18); ctx.lineTo(x, 0); ctx.stroke();
  }
  ctx.strokeStyle = '#241433'; ctx.lineWidth = 5;
  for (const x of [-32, -14, 18, 34]) { ctx.beginPath(); ctx.moveTo(x - 5, 0); ctx.lineTo(x + 6, 0); ctx.stroke(); }
  // neck + head
  ctx.strokeStyle = hue; ctx.lineWidth = 17;
  ctx.beginPath(); ctx.moveTo(-38, -76); ctx.quadraticCurveTo(-56, -102, -52, -122); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-54, -126, 15, 19, 0.35, 0, Math.PI * 2); ctx.fillStyle = hue; ctx.fill();
  ctx.fillStyle = '#241433'; ctx.beginPath(); ctx.arc(-60, -130, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-66, -114, 3.6, 0, Math.PI * 2); ctx.fill();
  // antlers (thorn branches)
  ctx.strokeStyle = royal ? '#5a3d00' : '#8a6a4a'; ctx.lineWidth = 5;
  for (const sgn of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(-52 + sgn * 6, -142);
    ctx.quadraticCurveTo(-52 + sgn * 26, -168, -52 + sgn * 20, -192); ctx.stroke();
    ctx.lineWidth = 3.5;
    for (const [fx, fy] of [[16, -162], [22, -178]]) {
      ctx.beginPath(); ctx.moveTo(-52 + sgn * fx, fy); ctx.lineTo(-52 + sgn * (fx + 14), fy - 12); ctx.stroke();
    }
    ctx.lineWidth = 5;
  }
  if (royal) { roses(ctx, -40); text(ctx, '♛', -52, -152, 22, PAL.gold, 'center'); }
  ctx.restore();
}
function stem(ctx, col) {
  rr(ctx, -24, -64, 48, 64, 16); ctx.fillStyle = col; ctx.fill();
  ctx.fillStyle = '#d9c08a'; ctx.fillRect(-24, -16, 48, 6);
}
function cap(ctx, hue) {
  ctx.beginPath(); ctx.ellipse(0, -66, 52, 34, 0, Math.PI, 0); ctx.closePath();
  ctx.fillStyle = hue; ctx.fill();
  ctx.fillStyle = '#fff6dd';
  for (const [x, y, r] of [[-28, -82, 8], [2, -94, 10], [30, -80, 7], [-6, -76, 5]])
    { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
}
function arms(ctx, col, t) {
  ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 22, -48);
    ctx.quadraticCurveTo(s * 44, -40 + Math.sin(t * 2.6 + s) * 6, s * 50, -22); ctx.stroke();
  }
}
function armour(ctx, hue) {
  rr(ctx, -26, -104, 52, 62, 12); ctx.fillStyle = hue; ctx.fill();
  rr(ctx, -26, -104, 52, 26, 12); ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
  ctx.fillStyle = '#33566e'; ctx.fillRect(-20, -44, 15, 42); ctx.fillRect(6, -44, 15, 42);
  ctx.fillStyle = '#241433'; ctx.fillRect(-23, -6, 20, 7); ctx.fillRect(4, -6, 20, 7);
  // drips
  ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 3;
  for (const x of [-16, 0, 16]) { ctx.beginPath(); ctx.moveTo(x, -44); ctx.lineTo(x, -30); ctx.stroke(); }
}
function helm(ctx, hue, visor) {
  ctx.beginPath(); ctx.arc(0, -122, 22, Math.PI, 0); ctx.lineTo(22, -104); ctx.lineTo(-22, -104); ctx.closePath();
  ctx.fillStyle = hue; ctx.fill();
  ctx.fillStyle = visor; ctx.fillRect(-15, -120, 30, 5);
  ctx.fillStyle = '#241433'; for (let i = 0; i < 4; i++) ctx.fillRect(-12 + i * 7, -112, 4, 8);
}
function plume(ctx, col) {
  ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -142); ctx.quadraticCurveTo(26, -156, 34, -132); ctx.stroke();
}
function swordDown(ctx) {
  ctx.save(); ctx.translate(38, -84); ctx.rotate(0.25);
  ctx.fillStyle = '#dfe9f2'; ctx.fillRect(-3, 0, 6, 62);
  ctx.fillStyle = PAL.gold; ctx.fillRect(-12, -4, 24, 6);
  ctx.restore();
}
function shieldBig(ctx, hue, glyph) {
  ctx.save(); ctx.translate(-38, -72);
  ctx.beginPath(); ctx.moveTo(-19, -32); ctx.lineTo(19, -32); ctx.lineTo(15, 20);
  ctx.quadraticCurveTo(0, 38, -15, 20); ctx.closePath();
  ctx.fillStyle = hue; ctx.fill(); ctx.strokeStyle = '#dfe9f2'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, glyph, 0, -2, 28, '#dfe9f2', 'center');
  ctx.restore();
}
function legs8(ctx, col, t) {
  ctx.strokeStyle = col; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const lift = Math.sin(t * 5 + i * 1.4 + (s > 0 ? 2 : 0)) * 4;
    ctx.beginPath(); ctx.moveTo(s * 26, -52 + i * 9);
    ctx.quadraticCurveTo(s * 62, -66 + i * 13 + lift, s * 76, -6 - i * 2);
    ctx.stroke();
  }
}
function fangs(ctx, y) {
  ctx.fillStyle = '#fff6dd';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 8 - 3, y); ctx.lineTo(s * 8, y + 13); ctx.lineTo(s * 8 + 3, y); ctx.fill(); }
}
function ghost(ctx, col, t) {
  ctx.beginPath(); ctx.moveTo(-30, -96);
  ctx.quadraticCurveTo(0, -128, 30, -96);
  ctx.quadraticCurveTo(38, -50, 30, -8 + Math.sin(t * 3) * 4);
  for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(22 - i * 15, -22, 14 - i * 15, -8 + Math.cos(t * 3 + i) * 4);
  ctx.quadraticCurveTo(-38, -50, -30, -96); ctx.closePath();
  ctx.fillStyle = col; ctx.globalAlpha = 0.92; ctx.fill(); ctx.globalAlpha = 1;
}
function flame(ctx, x, y, t) {
  const f = 1 + Math.sin(t * 9) * 0.14;
  ctx.save(); ctx.translate(x, y); ctx.scale(f, f);
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.quadraticCurveTo(13, -6, 8, 6);
  ctx.quadraticCurveTo(0, 13, -8, 6); ctx.quadraticCurveTo(-13, -6, 0, -26);
  ctx.fillStyle = '#e4572e'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.quadraticCurveTo(7, -2, 4, 6);
  ctx.quadraticCurveTo(0, 10, -4, 6); ctx.quadraticCurveTo(-7, -2, 0, -13);
  ctx.fillStyle = '#f2c14e'; ctx.fill();
  ctx.restore();
}
function candle(ctx, x, y, t) {
  ctx.fillStyle = '#f3e5c3'; ctx.fillRect(x - 6, y, 12, 30);
  flame(ctx, x, y - 8, t);
}
function hood(ctx, col) {
  ctx.beginPath(); ctx.arc(0, -92, 26, Math.PI * 0.9, Math.PI * 2.1);
  ctx.quadraticCurveTo(24, -66, 12, -62); ctx.lineTo(-12, -62);
  ctx.quadraticCurveTo(-24, -68, -26, -92); ctx.closePath();
  ctx.fillStyle = col; ctx.fill();
}
function thornCrown(ctx, y) {
  ctx.strokeStyle = '#2f4a2a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, y + 8, 22, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke();
  ctx.fillStyle = '#2f4a2a';
  for (const a of [1.15, 1.35, 1.5, 1.65, 1.85]) {
    const px = Math.cos(Math.PI * a) * 22, py = y + 8 + Math.sin(Math.PI * a) * 22;
    ctx.beginPath(); ctx.moveTo(px - 4, py); ctx.lineTo(px, py - 15); ctx.lineTo(px + 4, py); ctx.fill();
  }
}
function vineArms(ctx, t) {
  ctx.strokeStyle = '#2f4a2a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(s * 26, -78);
    ctx.quadraticCurveTo(s * 62, -66 + Math.sin(t * 2.4 + s * 2) * 8, s * 70, -30);
    ctx.stroke();
    ctx.fillStyle = '#c62f45';
    ctx.beginPath(); ctx.arc(s * 70, -30, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff8fa3'; ctx.beginPath(); ctx.arc(s * 70, -30, 4, 0, Math.PI * 2); ctx.fill();
  }
}
function roses(ctx, y = -56) {
  for (const [x, yy] of [[-30, y], [28, y - 14], [0, y + 16], [-14, y - 26]]) {
    ctx.fillStyle = '#c62f45'; ctx.beginPath(); ctx.arc(x, yy, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff8fa3'; ctx.beginPath(); ctx.arc(x, yy, 4, 0, Math.PI * 2); ctx.fill();
  }
}
function bell(ctx, x, y, t) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 1.8) * 0.08);
  ctx.beginPath(); ctx.moveTo(-22, 16); ctx.quadraticCurveTo(-20, -18, 0, -22);
  ctx.quadraticCurveTo(20, -18, 22, 16); ctx.closePath();
  ctx.fillStyle = PAL.gold; ctx.fill();
  ctx.fillStyle = PAL.goldDim; ctx.fillRect(-24, 14, 48, 7);
  ctx.beginPath(); ctx.arc(0, 27, 6, 0, Math.PI * 2); ctx.fillStyle = '#8a5a00'; ctx.fill();
  ctx.restore();
}
function keys(ctx, x, y) {
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3.5;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath(); ctx.arc(x + i * 13, y, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + i * 13, y + 6); ctx.lineTo(x + i * 13, y + 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + i * 13, y + 19); ctx.lineTo(x + i * 13 + 7, y + 19); ctx.stroke();
  }
}
function crown(ctx, y) {
  ctx.fillStyle = PAL.gold;
  ctx.beginPath(); ctx.moveTo(-26, y + 18);
  ctx.lineTo(-26, y - 8); ctx.lineTo(-13, y + 6); ctx.lineTo(0, y - 20);
  ctx.lineTo(13, y + 6); ctx.lineTo(26, y - 8); ctx.lineTo(26, y + 18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAL.blood;
  for (const dx of [-15, 0, 15]) { ctx.beginPath(); ctx.arc(dx, y + 9, 4.5, 0, Math.PI * 2); ctx.fill(); }
}
function sceptre(ctx, x, t) {
  ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, -6); ctx.lineTo(x - 4, -128); ctx.stroke();
  ctx.save(); ctx.translate(x - 4, -146); ctx.rotate(Math.sin(t * 2) * 0.1);
  ctx.fillStyle = PAL.gold;
  ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(7, -7); ctx.lineTo(22, -7); ctx.lineTo(10, 3);
  ctx.lineTo(14, 18); ctx.lineTo(0, 9); ctx.lineTo(-14, 18); ctx.lineTo(-10, 3);
  ctx.lineTo(-22, -7); ctx.lineTo(-7, -7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAL.blood; ctx.beginPath(); ctx.arc(0, -2, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function fists(ctx, hue) {
  ctx.fillStyle = hue;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 56, -34, 19, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) ctx.fillRect(s * 56 - 12 + i * 9, -46, 4, 14);
}
function belt(ctx) {
  ctx.fillStyle = '#3a2b1a'; ctx.fillRect(-44, -36, 88, 15);
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3; ctx.strokeRect(-11, -34, 22, 11);
}

export function drawEnemy(ctx, e, x, y, s, t, targeted) {
  const bob = Math.sin(t * 2 + e.idx * 1.7) * 3;
  const shakeX = e.shake > 0 ? Math.sin(t * 60) * 7 * e.shake : 0;
  ctx.save(); ctx.translate(x + shakeX, y + bob); ctx.scale(s, s);
  shadow(ctx, 0, 6 - bob, e.id === 'king' ? 74 : 54);
  if (targeted) {
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3.5;
    ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.ellipse(0, -6, 74, 18, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, '▼', 0, -196 - Math.sin(t * 5) * 5, 26, PAL.gold, 'center');
  }
  (ENEMY_DRAW[e.art] || ENEMY_DRAW.imp)(ctx, e.hue, t + e.idx);
  if (e.flash > 0) {
    ctx.globalAlpha = e.flash * 0.5; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(0, -76, 56, 82, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// Intent badge above an enemy: sword+number, shield, buff, debuff, poison.
export function drawIntent(ctx, battle, e, x, y, t) {
  if (!e.alive || !e.intent) return;
  const it = e.intent;
  let icon, label, col;
  if (it.kind === 'atk') { icon = '⚔'; label = `${intentDamage(battle, e)}`; col = '#ff8fa3'; }
  else if (it.kind === 'atk2') { icon = '⚔'; label = `${intentDamage(battle, e)}×2`; col = '#ff8fa3'; }
  else if (it.kind === 'block') { icon = '🛡'; label = `${it.base}`; col = PAL.block; }
  else if (it.kind === 'buff') { icon = '▲'; label = `STR +${it.base}`; col = PAL.red; }
  else if (it.kind === 'poison') { icon = '☣'; label = `${it.base}`; col = PAL.poison; }
  else { icon = '▼'; label = 'Hex'; col = PAL.violet; }
  const w = 30 + label.length * 13;
  const pulse = 1 + Math.sin(t * 4) * 0.04;
  ctx.save(); ctx.translate(x, y); ctx.scale(pulse, pulse);
  rr(ctx, -w / 2, -19, w, 38, 19);
  ctx.fillStyle = 'rgba(23,16,33,0.92)'; ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, `${icon} ${label}`, 0, 1, 21, col, 'center', 800, 'Verdana, sans-serif');
  ctx.restore();
}

export function drawStatusRow(ctx, status, x, y, align = 'center') {
  const active = Object.entries(status).filter(([, v]) => v > 0);
  if (!active.length) return;
  const w = active.length * 52;
  let cx = align === 'center' ? x - w / 2 + 26 : x + 26;
  for (const [k, v] of active) {
    const m = STATUS_META[k];
    rr(ctx, cx - 24, y - 14, 48, 28, 14);
    ctx.fillStyle = 'rgba(23,16,33,0.9)'; ctx.fill();
    ctx.strokeStyle = m.color; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, `${m.icon}${v}`, cx, y + 1, 17, m.color, 'center', 800, 'Verdana, sans-serif');
    cx += 52;
  }
}

// ---------- cards ----------
const ART_GLYPH = {
  sword: '⚔', shield: '🛡', seed: '✿', axe: '🪓', twin: '♆', sweep: '〰', venom: '☣',
  root: '♣', split: '✦', blood: '♥', verse: '♪', brace: '⬢', step: '➤', breath: '☁',
  sap: '⚱', shrug: '◇', flurry: '✹', toll: '◎', spore: '❀', wall: '▦', wind: '≋',
  chant: '♫', crown: '♛', moss: '❧', riposte: '↩', leech: '❣', crownfall: '♜',
  oath: '⚖', rootking: '♔', bulwark: '🏰', phoenix: '🔥', cataclysm: '☄', hour: '⧗', doubt: '?',
};
export const CARD_W = 172, CARD_H = 242;
export function drawCard(ctx, card, x, y, opts = {}) {
  const { scale = 1, rot = 0, playable = true, selected = false, dim = false, price = null } = opts;
  const def = cardDef(card), fx = cardFx(card);
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
  const w = CARD_W, h = CARD_H;
  ctx.shadowColor = selected ? 'rgba(242,193,78,0.9)' : 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = selected ? 26 : 14; ctx.shadowOffsetY = 6;
  rr(ctx, -w / 2, -h / 2, w, h, 14);
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, PAL.parchment); g.addColorStop(1, PAL.parchment2);
  ctx.fillStyle = g; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = selected ? PAL.gold : PAL.paperEdge;
  ctx.lineWidth = selected ? 5 : 3; ctx.stroke();
  // type banner
  rr(ctx, -w / 2 + 7, -h / 2 + 7, w - 14, 34, 9);
  ctx.fillStyle = TYPE_COLOR[def.type]; ctx.fill();
  text(ctx, card.name, 4, -h / 2 + 24, card.name.length > 14 ? 15.5 : 19, PAL.cream, 'center', 800);
  // cost orb
  ctx.beginPath(); ctx.arc(-w / 2 + 4, -h / 2 + 4, 21, 0, Math.PI * 2);
  ctx.fillStyle = playable ? PAL.tealDark : '#6b5a7d'; ctx.fill();
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, `${cardCost(card)}`, -w / 2 + 4, -h / 2 + 5, 24, PAL.cream, 'center', 800, 'Verdana, sans-serif');
  // art window
  const ay = -h / 2 + 48, ah = 86;
  rr(ctx, -w / 2 + 12, ay, w - 24, ah, 10);
  const ag = ctx.createLinearGradient(0, ay, 0, ay + ah);
  ag.addColorStop(0, '#38204f'); ag.addColorStop(1, '#171021');
  ctx.fillStyle = ag; ctx.fill();
  ctx.strokeStyle = PAL.paperEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  rr(ctx, -w / 2 + 12, ay, w - 24, ah, 10); ctx.clip();
  ctx.fillStyle = 'rgba(242,193,78,0.25)';
  ctx.beginPath(); ctx.arc(38, ay + 20, 17, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(127,176,105,0.7)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const sx of [-58, 58]) {
    ctx.beginPath(); ctx.moveTo(sx, ay + ah);
    ctx.quadraticCurveTo(sx * 0.7, ay + 44, sx * 0.92, ay + 8); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(46,196,166,0.18)';
  ctx.beginPath(); ctx.ellipse(0, ay + ah - 4, 74, 18, 0, 0, Math.PI * 2); ctx.fill();
  text(ctx, ART_GLYPH[def.art] || '✦', 0, ay + ah / 2 + 2, 56, def.type === 'attack' ? '#ffb3a0' : def.type === 'power' ? '#cdb4ff' : '#9fe8d8', 'center');
  ctx.restore();
  // rarity gem + type line
  ctx.save(); ctx.translate(0, ay + ah + 13); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = RARITY_COLOR[def.rarity]; ctx.fillRect(-6, -6, 12, 12);
  ctx.strokeStyle = PAL.paperEdge; ctx.strokeRect(-6, -6, 12, 12); ctx.restore();
  text(ctx, def.type.toUpperCase(), 0, ay + ah + 32, 13, '#7a5c2e', 'center', 800, 'Verdana, sans-serif');
  // rules text
  const lines = wrap(ctx, cardText(card), w - 30, 16);
  lines.slice(0, 5).forEach((ln, i) =>
    text(ctx, ln, 0, ay + ah + 52 + i * 18.5, 16, '#33241a', 'center', 600));
  if (card.upgraded) text(ctx, '★', w / 2 - 16, -h / 2 + 24, 18, PAL.gold, 'center');
  if (price !== null) {
    rr(ctx, -44, h / 2 - 6, 88, 32, 16);
    ctx.fillStyle = 'rgba(23,16,33,0.94)'; ctx.fill();
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, `◎ ${price}`, 0, h / 2 + 10, 19, PAL.gold, 'center', 800, 'Verdana, sans-serif');
  }
  if (dim || !playable) {
    rr(ctx, -w / 2, -h / 2, w, h, 14);
    ctx.fillStyle = 'rgba(23,16,33,0.45)'; ctx.fill();
  }
  ctx.restore();
}

// Card back (draw pile).
export function drawCardBack(ctx, x, y, scale = 1, count = null, label = '') {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
  rr(ctx, -34, -48, 68, 96, 9);
  ctx.fillStyle = '#38204f'; ctx.fill();
  ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2.5; ctx.stroke();
  rr(ctx, -27, -41, 54, 82, 7); ctx.strokeStyle = 'rgba(242,193,78,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, '♣', 0, -6, 34, PAL.gold, 'center');
  text(ctx, 'THORN', 0, 24, 10, PAL.muted, 'center', 800, 'Verdana, sans-serif');
  ctx.restore();
  if (count !== null) {
    ctx.beginPath(); ctx.arc(x + 30 * scale, y + 42 * scale, 17, 0, Math.PI * 2);
    ctx.fillStyle = PAL.ink; ctx.fill(); ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, `${count}`, x + 30 * scale, y + 43 * scale, 17, PAL.cream, 'center', 800, 'Verdana, sans-serif');
  }
  if (label) text(ctx, label, x, y + 66 * scale, 13, PAL.muted, 'center', 700, 'Verdana, sans-serif');
}

// ---------- HUD ----------
export function drawHud(ctx, run, opts = {}) {
  panel(ctx, 14, 12, 1252, 56, 14);
  text(ctx, 'THORNBOUND', 34, 40, 23, PAL.gold, 'left', 800);
  // HP
  text(ctx, '♥', 212, 40, 24, PAL.blood, 'center');
  bar(ctx, 230, 29, 176, 22, run.hp / run.maxHp, run.hp / run.maxHp > 0.3 ? '#c62f45' : '#e4572e');
  text(ctx, `${run.hp} / ${run.maxHp}`, 318, 40, 17, PAL.cream, 'center', 800, 'Verdana, sans-serif');
  // gold
  text(ctx, `◎ ${run.gold}`, 452, 40, 21, PAL.gold, 'left', 800, 'Verdana, sans-serif');
  // deck
  text(ctx, `🂠 Deck ${run.deck.length}`, 548, 40, 18, PAL.muted, 'left', 700, 'Verdana, sans-serif');
  // floor / seed
  const floor = run.pos ? run.pos.row + 1 : 0;
  text(ctx, opts.floorLabel || `Floor ${floor} / 13`, 700, 40, 18, PAL.muted, 'left', 700, 'Verdana, sans-serif');
  text(ctx, `seed ${run.seed}`, 1246, 40, 14, PAL.faint, 'right', 600, 'Verdana, sans-serif');
  // relics row (under HUD, left)
  run.relics.forEach((id, i) => {
    const x = 40 + i * 46, y = 98;
    ctx.beginPath(); ctx.arc(x, y, 19, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(23,16,33,0.88)'; ctx.fill();
    ctx.strokeStyle = PAL.gold; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, RELICS[id].icon, x, y + 1, 20, PAL.gold, 'center');
  });
  // potions (under HUD, right)
  run.potions.forEach((id, i) => {
    const x = 1196 - i * 52, y = 98;
    ctx.beginPath(); ctx.arc(x, y, 21, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(23,16,33,0.88)'; ctx.fill();
    ctx.strokeStyle = id ? POTIONS[id].color : 'rgba(154,134,184,0.4)'; ctx.lineWidth = 2; ctx.stroke();
    if (id) text(ctx, POTIONS[id].icon, x, y + 1, 21, POTIONS[id].color, 'center');
    else text(ctx, '·', x, y, 20, PAL.faint, 'center');
  });
  if (run.potions.some(Boolean)) text(ctx, 'potions', 1170, 130, 12, PAL.faint, 'center', 600, 'Verdana, sans-serif');
}

export function button(ctx, x, y, w, h, label, opts = {}) {
  const { hot = false, color = PAL.tealDark, size = 21, disabled = false } = opts;
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = disabled ? '#4b3556' : hot ? PAL.gold : color; ctx.fill();
  ctx.strokeStyle = hot ? PAL.cream : PAL.panelEdge; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, size, disabled ? PAL.faint : hot ? '#3a2b00' : PAL.cream, 'center', 800, 'Verdana, sans-serif');
  return { x, y, w, h };
}
export const inRect = (mx, my, r) => r && mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;

// ---------- map ----------
export function layoutMap(run) {
  const top = 172, bottom = 638;
  run.map.forEach((row, r) => {
    const y = bottom - (r / 12) * (bottom - top);
    row.forEach((node, c) => {
      const spread = row.length === 1 ? 0 : (c / (row.length - 1) - 0.5);
      node.x = 640 + spread * 660 + ((r * 37 + c * 61) % 29) - 14;
      node.y = y;
    });
  });
}
export function drawMap(ctx, run, reachable, hover, t) {
  drawBackground(ctx, t);
  panel(ctx, 196, 78, 888, 624, 20);
  text(ctx, 'THE BRIAR HILL', 640, 106, 29, PAL.gold, 'center', 800);
  text(ctx, 'Choose your path to the Hollow King ♛', 640, 132, 16, PAL.muted, 'center', 600);
  layoutMap(run);
  const reachSet = new Set(reachable.map(n => `${n.row}:${n.col}`));
  // paths
  for (const row of run.map) for (const node of row) {
    for (const c of node.next) {
      const n = run.map[node.row + 1][c];
      const travelled = node.done && n.done;
      const open = run.pos && node.row === run.pos.row && node.col === run.pos.col && reachSet.has(`${n.row}:${n.col}`)
        || !run.pos && node.row === 0;
      ctx.strokeStyle = travelled ? PAL.gold : open ? 'rgba(46,196,166,0.85)' : 'rgba(154,134,184,0.35)';
      ctx.lineWidth = travelled || open ? 4 : 2.5;
      ctx.setLineDash(open ? [8, 7] : []);
      ctx.lineDashOffset = -t * 24;
      ctx.beginPath(); ctx.moveTo(node.x, node.y);
      ctx.quadraticCurveTo((node.x + n.x) / 2, (node.y + n.y) / 2 - 8, n.x, n.y);
      ctx.stroke(); ctx.setLineDash([]);
    }
  }
  // nodes
  for (const row of run.map) for (const node of row) {
    const meta = NODE_META[node.type];
    const isReach = reachSet.has(`${node.row}:${node.col}`);
    const isHere = run.pos && run.pos.row === node.row && run.pos.col === node.col;
    const isHover = hover === node;
    const R = node.type === 'boss' ? 25 : node.type === 'elite' ? 19 : 17;
    if (isReach) {
      ctx.beginPath(); ctx.arc(node.x, node.y, R + 8 + Math.sin(t * 4) * 3, 0, Math.PI * 2);
      ctx.strokeStyle = PAL.teal; ctx.lineWidth = 3; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(node.x, node.y, R, 0, Math.PI * 2);
    ctx.fillStyle = node.done ? '#5a3d00' : isReach ? '#1d3a34' : '#241433'; ctx.fill();
    ctx.strokeStyle = isHover ? PAL.cream : meta.color; ctx.lineWidth = isHover ? 4 : 3; ctx.stroke();
    text(ctx, node.done && !isHere ? '✓' : meta.icon, node.x, node.y + 1, node.type === 'boss' ? 26 : 19,
      node.done ? PAL.gold : meta.color, 'center', 800, 'Verdana, sans-serif');
    if (isHere) text(ctx, '♣', node.x, node.y - R - 14, 22, PAL.teal, 'center');
  }
  // legend
  const items = Object.values(NODE_META);
  let lx = 640 - items.length * 59 + 16;
  for (const m of items) {
    text(ctx, m.icon, lx, 678, 20, m.color, 'center', 800, 'Verdana, sans-serif');
    text(ctx, m.label.replace('The Hollow King', 'Boss'), lx + 34, 678, 14.5, PAL.muted, 'left', 600, 'Verdana, sans-serif');
    lx += 118;
  }
  if (hover) {
    const meta = NODE_META[hover.type];
    const label = `${meta.label} — floor ${hover.row + 1}`;
    ctx.font = '700 17px Verdana, sans-serif';
    const w = ctx.measureText(label).width + 30;
    const x = Math.min(1040 - w, Math.max(240, hover.x - w / 2));
    panel(ctx, x, hover.y - 74, w, 36, 10);
    text(ctx, label, x + w / 2, hover.y - 55, 17, PAL.cream, 'center', 700, 'Verdana, sans-serif');
  }
}
