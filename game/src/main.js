// THORNBOUND — Deck of the Hollow Crown. A complete roguelike deckbuilder:
// branching map, battles with telegraphed intents, card rewards, relics,
// potions, shops, rests, events, elites and a two-phase boss. Keyboard+mouse.
import { W, H, PAL, NODE_META, STATUS_META, CARD_PRICE, SHOP } from './config.js';
import { Rng } from './random.js';
import * as Cards from './cards.js';
import { CARDS, REWARD_POOL, RELICS, POTIONS, makeCard, cardDef, cardCost } from './cards.js';
import { newRun, reachableNodes, enterNode, gainGold, heal, hurtRun, hasRelic, randomRelic, addRelic, rewardOffer, runGrade } from './run.js';
import { newBattle, playCard, endTurn, usePotion, canPlay, modifiedDamage, intentDamage } from './battle.js';
import { drawBackground, drawHero, drawEnemy, drawIntent, drawStatusRow, drawCard, drawCardBack, drawHud, drawMap, button, panel, bar, text, wrap, rr, inRect, CARD_W, CARD_H } from './render.js';
import { applyShot } from './shots.js';
import { sfx, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const G = {
  screen: 'title', run: null, battle: null, reward: null, shop: null,
  event: null, restMode: null, overlay: null, // 'deck' | 'help'
  selected: null, targetIdx: 0, hoverNode: null, hoverCard: null,
  mx: -99, my: -99, hits: [], floaters: [], particles: [],
  heroHurt: 0, msg: '', msgT: 0, frozenT: null, startedAt: performance.now(),
  _cards: Cards, titleSeed: params.get('seed') || String(1000 + Math.floor(Math.random() * 9000)),
};
window.__thornbound = G;

function startRun(seed) {
  G.run = newRun(seed);
  G.run.startedAt = performance.now();
  G.battle = null; G.reward = null; G.overlay = null;
  G.screen = 'map';
  say('The briar hill awaits. Choose your first room.');
}
function say(s) { G.msg = s; G.msgT = 4; }
function floater(x, y, txt, color = PAL.cream, size = 26) {
  G.floaters.push({ x, y, txt, color, size, t: 0 });
}
function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 190;
    G.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, t: 0, life: 0.55 + Math.random() * 0.4, color, r: 2 + Math.random() * 3.5 });
  }
}
const enemyPos = (battle, i) => {
  const n = battle.enemies.length;
  if (battle.kind === 'boss') return { x: 880, y: 424, s: 1.28 };
  const xs = n === 1 ? [880] : n === 2 ? [745, 1005] : [640, 860, 1080];
  return { x: xs[i], y: 424, s: n === 3 ? 0.88 : 1.0 };
};
const HERO_POS = { x: 252, y: 424, s: 1.12 };

// ---------- node entry ----------
function chooseNode(node) {
  const run = G.run;
  enterNode(run, node);
  const rng = run.rng.stream('node-' + node.row + '-' + node.col + '-' + run.visited.length);
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    G.battle = newBattle(run, rng, node.type, node.row);
    G.selected = null; G.targetIdx = 0;
    G.screen = 'battle';
    say(node.type === 'boss' ? 'The Hollow King rises from his throne of thorns.'
      : node.type === 'elite' ? 'An elite horror blocks the path!'
      : 'Enemies approach — read their intents.');
    sfx.turn();
  } else if (node.type === 'shop') {
    G.shop = makeShop(rng);
    G.screen = 'shop';
  } else if (node.type === 'rest') {
    G.restMode = null; G.screen = 'rest';
  } else if (node.type === 'treasure') {
    const gold = rng.int(35, 60), relic = randomRelic(run, rng);
    gainGold(run, gold); if (relic) addRelic(run, relic);
    G.event = { title: 'A Briar-Wrapped Chest', icon: '◆', body: `Inside: ${gold} gold${relic ? ` and the ${RELICS[relic].name}.` : '.'}`,
      choices: [{ label: 'Take it all', done: true }] };
    G.screen = 'event'; sfx.coin();
  } else {
    G.event = makeEvent(rng);
    G.screen = 'event';
  }
}
function makeShop(rng) {
  const run = G.run, cards = [], seen = new Set();
  while (cards.length < 5) {
    const c = rng.pick(REWARD_POOL);
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    const card = makeCard(c.id, rng.chance(0.15));
    cards.push({ card, price: Math.round(CARD_PRICE[c.rarity] * rng.int(90, 115) / 100), sold: false });
  }
  const relic = randomRelic(run, rng);
  return {
    cards, relic: relic ? { id: relic, price: SHOP.relic, sold: false } : null,
    potions: ['heal', 'fire', 'energy'].map(id => ({ id, price: SHOP.potion, sold: false })),
    removePrice: SHOP.removeBase + run.removeCount * 25, removing: false,
  };
}
const EVENTS = [
  { title: 'The Weeping Fountain', icon: '⛲', body: 'Clear water bubbles from a cracked crown. It smells of rain and old promises.',
    choices: [
      { label: 'Drink deep — heal 18 HP', act: r => { heal(r, 18); return 'Warmth spreads. +18 HP.'; } },
      { label: 'Fill a flask — gain a Sap Potion', act: r => { const s = r.potions.indexOf(null); if (s >= 0) r.potions[s] = 'heal'; else gainGold(r, 30); return s >= 0 ? 'A Sap Potion joins your belt.' : 'Belt full — you sell the water for 30 gold.'; } },
    ] },
  { title: 'A Gambler\u2019s Ghost', icon: '🎲', body: '"One roll, knight. Double or nothing — the hill loves a wager."',
    choices: [
      { label: 'Wager 50 gold', act: (r, rng) => { if (r.gold < 50) return 'You cannot cover the wager. The ghost shrugs.'; if (rng.chance(0.5)) { gainGold(r, 50); return 'The dice love you: +50 gold!'; } gainGold(r, -50); return 'Snake eyes. -50 gold.'; } },
      { label: 'Walk away', act: () => 'The ghost rattles its dice at your back.' },
    ] },
  { title: 'The Thorn Altar', icon: '♆', body: 'An altar of woven briar. Something old listens. Blood for power, as always.',
    choices: [
      { label: 'Offer blood — lose 8 HP, gain a relic', act: (r, rng) => { hurtRun(r, 8); const id = randomRelic(r, rng); if (id) addRelic(r, id); return id ? `The briar blooms: ${RELICS[id].name} is yours.` : 'The briar takes its due and gives nothing.'; } },
      { label: 'Offer a card — gain Doubt, take 80 gold', act: r => { r.deck.push(makeCard('doubt')); gainGold(r, 80); return 'A whisper joins your deck. +80 gold.'; } },
      { label: 'Leave it be', act: () => 'Some altars are best unanswered.' },
    ] },
  { title: 'The Wandering Smith', icon: '⚒', body: 'A smith with ember eyes tends a travelling forge. "I sharpen more than steel."',
    choices: [
      { label: 'Sharpen a card — upgrade a random card', act: (r, rng) => { const c = rng.pick(r.deck.filter(c => !c.upgraded && cardDef(c).type !== 'curse')); if (c) { c.upgraded = true; c.name += '+'; return `${c.name} gleams, keener than before.`; } return 'Every card already gleams.'; } },
      { label: 'Sell scrap — gain 45 gold', act: r => { gainGold(r, 45); return '+45 gold. The smith hums.'; } },
    ] },
];
function makeEvent(rng) {
  const e = rng.pick(EVENTS);
  return { title: e.title, icon: e.icon, body: e.body, rng,
    choices: e.choices.map(c => ({ label: c.label, act: c.act })) };
}

// ---------- battle flow ----------
function processEvents() {
  const b = G.battle; if (!b) return;
  for (const ev of b.events.splice(0)) {
    if (ev.type === 'hit') {
      const p = enemyPos(b, ev.enemy);
      floater(p.x, p.y - 150, ev.amount > 0 ? `-${ev.amount}` : 'Blocked',
        ev.poison ? PAL.poison : ev.thorns ? PAL.teal : '#ffb3a0', ev.amount >= 14 ? 34 : 26);
      burst(p.x, p.y - 90, ev.poison ? PAL.poison : '#e4572e', ev.amount >= 14 ? 26 : 14);
      sfx.hit();
    } else if (ev.type === 'heroHit') {
      G.heroHurt = 1;
      floater(HERO_POS.x, HERO_POS.y - 190, ev.amount > 0 ? `-${ev.amount}` : 'Blocked!',
        ev.amount > 0 ? '#ff8fa3' : PAL.block, 28);
      if (ev.amount > 0) sfx.hurt(); else sfx.block();
    } else if (ev.type === 'block') { floater(HERO_POS.x + 60, HERO_POS.y - 120, `🛡 +${ev.amount}`, PAL.block); sfx.block(); }
    else if (ev.type === 'death') { const p = enemyPos(b, ev.enemy); burst(p.x, p.y - 90, PAL.gold, 34); floater(p.x, p.y - 190, 'SLAIN!', PAL.gold, 30); sfx.death(); }
    else if (ev.type === 'phase') { say(ev.text); floater(880, 190, ev.text, PAL.blood, 34); }
    else if (ev.type === 'debuff') { floater(HERO_POS.x, HERO_POS.y - 230, `${STATUS_META[ev.which].icon} ${STATUS_META[ev.which].label} +${ev.amount}`, STATUS_META[ev.which].color, 22); }
    else if (ev.type === 'enemyBuff') { const p = enemyPos(b, ev.enemy); floater(p.x, p.y - 190, `▲ STR +${ev.amount}`, PAL.red, 22); }
    else if (ev.type === 'enemyBlock') { const p = enemyPos(b, ev.enemy); floater(p.x, p.y - 190, `🛡 +${ev.amount}`, PAL.block, 22); }
    else if (ev.type === 'potion') sfx.potion();
    else if (ev.type === 'shuffle') say('Discard shuffled into the draw pile.');
    else if (ev.type === 'finish') onBattleEnd(ev.won);
  }
}
function onBattleEnd(won) {
  const run = G.run, b = G.battle;
  if (!won) { G.screen = 'defeat'; sfx.lose(); return; }
  if (b.kind === 'boss') { G.screen = 'victory'; sfx.win(); return; }
  const rng = run.rng.stream('reward-' + run.battlesWon);
  let relic = null;
  if (b.kind === 'elite') { relic = randomRelic(run, rng); if (relic) addRelic(run, relic); }
  G.reward = { gold: b.goldReward || 0, offer: rewardOffer(run, rng, REWARD_POOL, b.row), relic, kind: b.kind };
  G.screen = 'reward';
  sfx.coin();
}
function tryPlay(card, targetIdx) {
  const b = G.battle;
  const res = playCard(b, card.uid, targetIdx);
  if (res.ok) { G.selected = null; sfx.play(); processEvents(); }
  else say(res.why === 'not enough energy' ? 'Not enough Energy for that card.' : 'Cannot play that now.');
  return res.ok;
}
function clickHandCard(card) {
  const b = G.battle, def = cardDef(card);
  if (!canPlay(b, card)) { say(`Need ${cardCost(card)} Energy — you have ${b.energy}.`); return; }
  if (def.target === 'enemy') {
    if (G.selected === card.uid) { // second click: play on current target
      tryPlay(card, G.targetIdx);
    } else {
      G.selected = card.uid;
      const alive = b.enemies.filter(e => e.alive);
      if (!b.enemies[G.targetIdx]?.alive) G.targetIdx = alive[0].idx;
      say(`${card.name}: click an enemy (or press Enter).`);
      sfx.click();
    }
  } else tryPlay(card, -1);
}

// ---------- screens ----------
function drawTitle(t) {
  drawBackground(ctx, t);
  drawHero(ctx, 330, 540, 1.5, t);
  const king = { idx: 0, id: 'king', art: 'king', hue: PAL.gold, shake: 0, flash: 0 };
  drawEnemy(ctx, king, 950, 540, 1.45, t, false);
  text(ctx, 'THORNBOUND', 640, 150, 84, PAL.gold, 'center', 800);
  text(ctx, 'Deck of the Hollow Crown', 640, 212, 34, PAL.cream, 'center', 600);
  text(ctx, 'Climb the briar hill. Build your deck. Dethrone the King.', 640, 258, 21, PAL.muted, 'center', 600);
  const r1 = button(ctx, 490, 320, 300, 64, '⚔  Start the Climb', { hot: inRect(G.mx, G.my, { x: 490, y: 320, w: 300, h: 64 }) });
  G.hits.push({ rect: r1, fn: () => startRun(G.titleSeed) });
  const r2 = button(ctx, 490, 402, 300, 54, 'How to Play (H)', { color: PAL.plum2 });
  G.hits.push({ rect: r2, fn: () => { G.overlay = 'help'; } });
  panel(ctx, 340, 492, 600, 118, 16);
  const lines = [
    '🂠 Draw 5 cards · ⚡ 3 Energy each turn · enemies telegraph intents',
    'Choose branching rooms: battle, elite, rest, shop, event, treasure',
    'Win cards, relics and potions — then face the Hollow King ♛',
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 526 + i * 34, 19, PAL.cream, 'center', 600));
  text(ctx, `Run seed ${G.titleSeed} · keyboard + mouse · M mute`, 640, 660, 16, PAL.faint, 'center', 600, 'Verdana, sans-serif');
}

function drawBattleScreen(t) {
  const run = G.run, b = G.battle;
  drawBackground(ctx, t, b.kind === 'boss' ? 'boss' : 'battle');
  drawHud(ctx, run, { floorLabel: `Floor ${b.row + 1} / 13 · Turn ${b.turn}` });
  // hero
  drawHero(ctx, HERO_POS.x, HERO_POS.y, HERO_POS.s, t, G.heroHurt);
  text(ctx, 'Thorn Knight', HERO_POS.x, HERO_POS.y + 26, 19, PAL.cream, 'center', 800);
  bar(ctx, HERO_POS.x - 85, HERO_POS.y + 40, 170, 20, run.hp / run.maxHp, '#c62f45');
  text(ctx, `${run.hp} / ${run.maxHp}`, HERO_POS.x, HERO_POS.y + 50, 15, '#fff', 'center', 800, 'Verdana, sans-serif');
  if (b.block > 0) {
    ctx.beginPath(); ctx.arc(HERO_POS.x + 108, HERO_POS.y - 60, 27, 0, Math.PI * 2);
    ctx.fillStyle = '#1d3a4d'; ctx.fill(); ctx.strokeStyle = PAL.block; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, '🛡', HERO_POS.x + 108, HERO_POS.y - 70, 20, PAL.block, 'center');
    text(ctx, `${b.block}`, HERO_POS.x + 108, HERO_POS.y - 46, 19, PAL.cream, 'center', 800, 'Verdana, sans-serif');
  }
  drawStatusRow(ctx, b.status, HERO_POS.x, HERO_POS.y + 82);
  if (b.powers.length) {
    text(ctx, 'Powers: ' + b.powers.map(c => c.name).join(' · '), HERO_POS.x, 150, 16, '#cdb4ff', 'center', 700, 'Verdana, sans-serif');
  }
  // enemies
  b.enemies.forEach((e, i) => {
    const p = enemyPos(b, i);
    if (!e.alive) {
      ctx.save(); ctx.globalAlpha = 0.35;
      ctx.translate(p.x, p.y); ctx.rotate(1.35); ctx.translate(-p.x, -p.y);
      drawEnemy(ctx, e, p.x, p.y, p.s, t, false);
      ctx.restore();
      text(ctx, '✝', p.x, p.y - 60, 34, PAL.faint, 'center');
      return;
    }
    const targeted = G.selected !== null && G.targetIdx === i;
    drawEnemy(ctx, e, p.x, p.y, p.s, t, targeted);
    drawIntent(ctx, b, e, p.x, p.y - 212 * p.s - 18, t);
    text(ctx, e.name, p.x, p.y + 26, 19, PAL.cream, 'center', 800);
    bar(ctx, p.x - 85, p.y + 40, 170, 20, e.hp / e.maxHp, '#e4572e');
    text(ctx, `${e.hp} / ${e.maxHp}${e.block ? `  🛡${e.block}` : ''}`, p.x, p.y + 50, 15, '#fff', 'center', 800, 'Verdana, sans-serif');
    drawStatusRow(ctx, e.status, p.x, p.y + 82);
    G.hits.push({ rect: { x: p.x - 80, y: p.y - 210 * p.s, w: 160, h: 230 * p.s },
      fn: () => {
        if (G.selected !== null) {
          const card = b.hand.find(c => c.uid === G.selected);
          G.targetIdx = i;
          if (card) tryPlay(card, i);
        } else { G.targetIdx = i; say(`${e.name}: ${e.hp} HP. Intent: ${intentLabel(b, e)}.`); }
      } });
  });
  // piles + energy + end turn
  drawCardBack(ctx, 92, 556, 0.92, b.drawPile.length, 'DRAW');
  drawCardBack(ctx, 1188, 650, 0.8, b.discard.length, 'DISCARD');
  if (b.exhaust.length) text(ctx, `Exhaust ${b.exhaust.length}`, 1188, 592, 14, PAL.faint, 'center', 600, 'Verdana, sans-serif');
  ctx.beginPath(); ctx.arc(196, 640, 46, 0, Math.PI * 2);
  const eg = ctx.createRadialGradient(182, 622, 6, 196, 640, 48);
  eg.addColorStop(0, '#7ff0d4'); eg.addColorStop(1, PAL.tealDark);
  ctx.fillStyle = eg; ctx.fill(); ctx.strokeStyle = PAL.gold; ctx.lineWidth = 3.5; ctx.stroke();
  text(ctx, '⚡', 196, 618, 24, '#06392e', 'center');
  text(ctx, `${b.energy}/${b.maxEnergy}`, 196, 650, 26, '#06392e', 'center', 800, 'Verdana, sans-serif');
  text(ctx, 'ENERGY', 196, 700, 13, PAL.muted, 'center', 800, 'Verdana, sans-serif');
  const endRect = { x: 1036, y: 512, w: 196, h: 62 };
  button(ctx, endRect.x, endRect.y, endRect.w, endRect.h, 'End Turn  ⏎', { hot: inRect(G.mx, G.my, endRect), color: '#a93418' });
  G.hits.push({ rect: endRect, fn: doEndTurn });
  // potions clickable (HUD slots)
  run.potions.forEach((id, i) => {
    if (!id) return;
    G.hits.push({ rect: { x: 1196 - i * 52 - 22, y: 76, w: 44, h: 44 },
      fn: () => { if (usePotion(b, i).ok) { say(`${POTIONS[id].name} used.`); processEvents(); } } });
  });
  // hand (fan)
  const n = b.hand.length;
  const spread = Math.min(150, 880 / Math.max(1, n));
  b.hand.forEach((card, i) => {
    const cx = 640 + (i - (n - 1) / 2) * spread;
    const hover = G.hoverCard === card.uid || G.selected === card.uid;
    const cy = 634 - (hover ? 52 : Math.abs(i - (n - 1) / 2) * 7);
    const rot = (i - (n - 1) / 2) * 0.045;
    const playable = canPlay(b, card);
    drawCard(ctx, card, cx, cy, { scale: hover ? 1.04 : 0.92, rot: hover ? 0 : rot, playable, selected: G.selected === card.uid });
    text(ctx, `${i + 1}`, cx - 62, cy - 96, 15, 'rgba(255,246,221,0.85)', 'center', 800, 'Verdana, sans-serif');
    G.hits.push({ rect: { x: cx - 78, y: cy - 112, w: 156, h: 224 }, cardUid: card.uid, fn: () => clickHandCard(card) });
  });
  if (!n) text(ctx, 'Hand empty — End Turn to draw again.', 640, 600, 22, PAL.muted, 'center', 700);
  drawMsg();
}
function intentLabel(b, e) {
  const it = e.intent;
  if (!it) return 'none';
  if (it.kind === 'atk') return `attack for ${intentDamage(b, e)}`;
  if (it.kind === 'atk2') return `attack ${intentDamage(b, e)} twice`;
  if (it.kind === 'block') return `gain ${it.base} Block`;
  if (it.kind === 'buff') return `gain ${it.base} Strength`;
  if (it.kind === 'poison') return `apply ${it.base} Poison`;
  return 'cast a hex (Weak/Frail/Vulnerable)';
}
function doEndTurn() {
  const b = G.battle;
  if (!b || b.over) return;
  G.selected = null;
  endTurn(b);
  sfx.turn();
  processEvents();
  if (G.screen === 'battle') say(`Turn ${b.turn}. The enemy intents refresh.`);
}
function drawMsg() {
  if (G.msgT > 0 && G.msg) {
    ctx.font = '700 19px Georgia, serif';
    const w = ctx.measureText(G.msg).width + 44;
    panel(ctx, 640 - w / 2, 128, w, 40, 20);
    text(ctx, G.msg, 640, 149, 19, PAL.cream, 'center', 700);
  }
}

function drawReward(t) {
  const run = G.run, r = G.reward;
  drawBackground(ctx, t);
  drawHud(ctx, run);
  drawHero(ctx, 210, 520, 1.05, t);
  text(ctx, r.kind === 'elite' ? 'ELITE SLAIN!' : 'VICTORY!', 640, 150, 52, PAL.gold, 'center', 800);
  text(ctx, `◎ +${r.gold} gold${r.relic ? `   ·   Relic: ${RELICS[r.relic].icon} ${RELICS[r.relic].name}` : ''}`, 640, 202, 24, PAL.cream, 'center', 700, 'Verdana, sans-serif');
  if (r.relic) text(ctx, RELICS[r.relic].desc, 640, 236, 18, PAL.muted, 'center', 600);
  text(ctx, 'Choose a card to add to your deck:', 640, 282, 23, PAL.cream, 'center', 700);
  const n = r.offer.length, spread = 240;
  r.offer.forEach((card, i) => {
    const cx = 640 + (i - (n - 1) / 2) * spread, cy = 452;
    const hover = G.hoverCard === card.uid;
    drawCard(ctx, card, cx, cy - (hover ? 14 : 0), { scale: hover ? 1.04 : 0.98, selected: hover });
    G.hits.push({ rect: { x: cx - 86, y: cy - 130, w: 172, h: 260 }, cardUid: card.uid,
      fn: () => { run.deck.push(card); run.cardsTaken++; say(`${card.name} added to your deck (${run.deck.length} cards).`); sfx.coin(); G.screen = 'map'; } });
  });
  const skip = button(ctx, 545, 620, 190, 52, 'Skip card', { color: PAL.plum2 });
  G.hits.push({ rect: skip, fn: () => { G.screen = 'map'; } });
  text(ctx, `Deck: ${run.deck.length} cards · HP ${run.hp}/${run.maxHp} · ◎ ${run.gold}`, 640, 700, 17, PAL.muted, 'center', 600, 'Verdana, sans-serif');
}

function drawShop(t) {
  const run = G.run, s = G.shop;
  drawBackground(ctx, t);
  drawHud(ctx, run);
  text(ctx, '⚖  THE BRIAR MARKET', 640, 118, 40, PAL.gold, 'center', 800);
  text(ctx, `Your gold: ◎ ${run.gold}   ·   click a card to buy it`, 640, 156, 20, PAL.cream, 'center', 700, 'Verdana, sans-serif');
  if (s.removing) { drawCardGrid(run.deck, 'Choose a card to REMOVE from your deck', card => {
    if (run.gold < s.removePrice) { say('Not enough gold.'); return; }
    gainGold(run, -s.removePrice); run.removeCount++;
    run.deck = run.deck.filter(c => c.uid !== card.uid);
    s.removing = false; say(`${card.name} removed. Deck: ${run.deck.length}.`); sfx.coin();
  }, () => { s.removing = false; }); drawMsg(); return; }
  s.cards.forEach((item, i) => {
    const cx = 190 + i * 225, cy = 330;
    const afford = run.gold >= item.price && !item.sold;
    drawCard(ctx, item.card, cx, cy, { scale: 0.86, price: item.sold ? null : item.price, dim: item.sold || !afford });
    if (item.sold) text(ctx, 'SOLD', cx, cy, 34, PAL.blood, 'center', 800, 'Verdana, sans-serif');
    G.hits.push({ rect: { x: cx - 76, y: cy - 110, w: 152, h: 240 }, cardUid: item.card.uid, fn: () => {
      if (item.sold) return;
      if (run.gold < item.price) { say('Not enough gold for that card.'); return; }
      gainGold(run, -item.price); item.sold = true; run.deck.push(item.card); run.cardsTaken++;
      say(`Bought ${item.card.name}.`); sfx.coin();
    } });
  });
  // relic + potions + removal row
  let x = 150;
  if (s.relic) {
    panel(ctx, x, 500, 300, 96, 14);
    text(ctx, `${RELICS[s.relic.id].icon} ${RELICS[s.relic.id].name}`, x + 150, 528, 21, PAL.gold, 'center', 800);
    wrap(ctx, RELICS[s.relic.id].desc, 272, 15).slice(0, 2).forEach((l, i) =>
      text(ctx, l, x + 150, 556 + i * 19, 15, PAL.muted, 'center', 600));
    text(ctx, s.relic.sold ? 'SOLD' : `◎ ${s.relic.price}`, x + 150, 586, 17, s.relic.sold ? PAL.blood : PAL.gold, 'center', 800, 'Verdana, sans-serif');
    G.hits.push({ rect: { x, y: 500, w: 300, h: 96 }, fn: () => {
      if (s.relic.sold) return;
      if (run.gold < s.relic.price) { say('Not enough gold for the relic.'); return; }
      gainGold(run, -s.relic.price); s.relic.sold = true; addRelic(run, s.relic.id);
      say(`${RELICS[s.relic.id].name} is yours.`); sfx.coin();
    } });
    x += 330;
  }
  s.potions.forEach(p => {
    panel(ctx, x, 500, 128, 96, 14);
    text(ctx, POTIONS[p.id].icon, x + 64, 530, 30, POTIONS[p.id].color, 'center');
    text(ctx, POTIONS[p.id].name, x + 64, 560, 15, PAL.cream, 'center', 700, 'Verdana, sans-serif');
    text(ctx, p.sold ? 'SOLD' : `◎ ${p.price}`, x + 64, 584, 16, p.sold ? PAL.blood : PAL.gold, 'center', 800, 'Verdana, sans-serif');
    G.hits.push({ rect: { x, y: 500, w: 128, h: 96 }, fn: () => {
      if (p.sold) return;
      const slot = run.potions.indexOf(null);
      if (slot < 0) { say('Potion belt is full (2).'); return; }
      if (run.gold < p.price) { say('Not enough gold.'); return; }
      gainGold(run, -p.price); p.sold = true; run.potions[slot] = p.id;
      say(`${POTIONS[p.id].name} bought.`); sfx.potion();
    } });
    x += 146;
  });
  const rm = button(ctx, 940, 500, 230, 62, `Remove a card ◎${s.removePrice}`, { color: '#5b2333', size: 18 });
  G.hits.push({ rect: rm, fn: () => { if (run.gold < s.removePrice) say('Not enough gold to remove a card.'); else s.removing = true; } });
  const leave = button(ctx, 540, 632, 200, 54, 'Leave shop →', { hot: inRect(G.mx, G.my, { x: 540, y: 632, w: 200, h: 54 }) });
  G.hits.push({ rect: leave, fn: () => { G.screen = 'map'; } });
  drawMsg();
}

function drawCardGrid(cards, title, onPick, onBack) {
  panel(ctx, 60, 84, 1160, 612, 20);
  text(ctx, title, 640, 122, 28, PAL.gold, 'center', 800);
  const cols = 7, scale = 0.58;
  cards.slice(0, 28).forEach((card, i) => {
    const cx = 170 + (i % cols) * 157, cy = 232 + Math.floor(i / cols) * 148;
    const hover = G.hoverCard === card.uid;
    drawCard(ctx, card, cx, cy, { scale: hover ? scale * 1.12 : scale, selected: hover });
    if (onPick) G.hits.push({ rect: { x: cx - 52, y: cy - 72, w: 104, h: 144 }, cardUid: card.uid, fn: () => onPick(card) });
  });
  if (cards.length > 28) text(ctx, `…and ${cards.length - 28} more`, 640, 660, 17, PAL.muted, 'center', 600);
  const back = button(ctx, 1060, 632, 130, 48, 'Back', { color: PAL.plum2, size: 18 });
  G.hits.push({ rect: back, fn: onBack });
}

function drawRest(t) {
  const run = G.run;
  drawBackground(ctx, t);
  drawHud(ctx, run);
  if (G.restMode === 'upgrade') {
    drawCardGrid(run.deck.filter(c => !c.upgraded && cardDef(c).type !== 'curse'),
      'Choose a card to UPGRADE (+)', card => {
        card.upgraded = true; card.name += '+';
        say(`${card.name} upgraded.`); sfx.heal(); G.screen = 'map';
      }, () => { G.restMode = null; });
    drawMsg(); return;
  }
  drawHero(ctx, 330, 520, 1.2, t);
  // campfire
  const fx = 640, fy = 540;
  for (const a of [-0.5, 0, 0.5]) {
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(a);
    ctx.fillStyle = '#5a3d00'; ctx.fillRect(-46, -6, 92, 12); ctx.restore();
  }
  for (let i = 0; i < 3; i++) {
    const s = 1 - i * 0.26, wob = Math.sin(t * 7 + i * 2) * 6;
    ctx.beginPath();
    ctx.moveTo(fx + wob, fy - 118 * s);
    ctx.quadraticCurveTo(fx + 42 * s, fy - 40 * s, fx + 26 * s, fy - 6);
    ctx.quadraticCurveTo(fx, fy + 8, fx - 26 * s, fy - 6);
    ctx.quadraticCurveTo(fx - 42 * s, fy - 40 * s, fx + wob, fy - 118 * s);
    ctx.fillStyle = ['#e4572e', '#f28c28', '#f2c14e'][i]; ctx.fill();
  }
  text(ctx, '🔥  REST SITE', 640, 140, 44, PAL.gold, 'center', 800);
  text(ctx, 'The briar is quiet here. Choose one:', 640, 192, 21, PAL.cream, 'center', 600);
  const healAmt = Math.floor(run.maxHp * 0.3);
  const b1 = button(ctx, 360, 250, 560, 72, `Rest — heal ${healAmt} HP  (${run.hp} → ${Math.min(run.maxHp, run.hp + healAmt)})`, { size: 23 });
  G.hits.push({ rect: b1, fn: () => { heal(run, healAmt); say(`Rested. HP ${run.hp}/${run.maxHp}.`); sfx.heal(); G.screen = 'map'; } });
  const b2 = button(ctx, 360, 342, 560, 72, 'Smith — upgrade a card (+)', { color: PAL.plum2, size: 23 });
  G.hits.push({ rect: b2, fn: () => { G.restMode = 'upgrade'; } });
  drawMsg();
}

function drawEvent(t) {
  const run = G.run, e = G.event;
  drawBackground(ctx, t);
  drawHud(ctx, run);
  panel(ctx, 290, 130, 700, 440, 22);
  text(ctx, e.icon, 640, 196, 54, PAL.gold, 'center');
  text(ctx, e.title, 640, 256, 36, PAL.gold, 'center', 800);
  wrap(ctx, e.body, 600, 21).forEach((l, i) => text(ctx, l, 640, 306 + i * 30, 21, PAL.cream, 'center', 600));
  if (e.result) {
    text(ctx, e.result, 640, 420, 22, PAL.teal, 'center', 700);
    const b = button(ctx, 540, 470, 200, 56, 'Continue →', { hot: true });
    G.hits.push({ rect: b, fn: () => { G.screen = run.over ? 'defeat' : 'map'; } });
  } else {
    e.choices.forEach((c, i) => {
      const b = button(ctx, 390, 408 + i * 66, 500, 54, c.label, { color: i ? PAL.plum2 : PAL.tealDark, size: 19 });
      G.hits.push({ rect: b, fn: () => {
        if (c.done) { G.screen = 'map'; return; }
        e.result = c.act(run, e.rng || run.rng);
        sfx.click();
      } });
    });
  }
  drawMsg();
}

function drawEnd(t, won) {
  const run = G.run;
  drawBackground(ctx, t, won ? 'battle' : 'boss');
  if (won) {
    drawHero(ctx, 360, 540, 1.45, t);
    const king = { idx: 0, id: 'king', art: 'king', hue: PAL.gold, shake: 0, flash: 0 };
    ctx.save(); ctx.globalAlpha = 0.5; ctx.translate(920, 545); ctx.rotate(1.3); ctx.translate(-920, -545);
    drawEnemy(ctx, king, 920, 545, 1.3, t, false); ctx.restore();
    text(ctx, '♛ THE HOLLOW KING FALLS', 640, 132, 52, PAL.gold, 'center', 800);
    text(ctx, 'The briar blooms. The hill is yours, Thorn Knight.', 640, 184, 23, PAL.cream, 'center', 600);
  } else {
    drawHero(ctx, 640, 560, 1.3, t, 0.7);
    text(ctx, '☠ THE BRIAR CLAIMS YOU', 640, 132, 52, PAL.blood, 'center', 800);
    text(ctx, `Your run ended on floor ${(run.pos ? run.pos.row + 1 : 1)} of 13. The hill remembers.`, 640, 184, 23, PAL.cream, 'center', 600);
  }
  panel(ctx, 440, 224, 400, 252, 18);
  const mins = Math.max(0, Math.round((performance.now() - run.startedAt) / 1000));
  const rows = [
    ['Floors climbed', `${run.pos ? run.pos.row + 1 : 0} / 13`],
    ['Battles won', `${run.battlesWon}`], ['Enemies slain', `${run.kills}`],
    ['Deck size', `${run.deck.length} cards`], ['Relics', `${run.relics.length}`],
    ['Gold earned', `◎ ${run.goldEarned}`], ['HP remaining', `${run.hp} / ${run.maxHp}`],
    ['Run seed', `${run.seed}`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, 478, 256 + i * 27, 18, PAL.muted, 'left', 600, 'Verdana, sans-serif');
    text(ctx, v, 802, 256 + i * 27, 18, PAL.cream, 'right', 800, 'Verdana, sans-serif');
  });
  if (won) {
    ctx.beginPath(); ctx.arc(640, 540, 44, 0, Math.PI * 2);
    ctx.fillStyle = PAL.gold; ctx.fill(); ctx.strokeStyle = PAL.cream; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, runGrade(run), 640, 542, 48, '#3a2b00', 'center', 800);
    text(ctx, 'RUN GRADE', 640, 602, 14, PAL.muted, 'center', 800, 'Verdana, sans-serif');
  }
  const b = button(ctx, 490, 628, 300, 58, '↻  New Run (R)', { hot: inRect(G.mx, G.my, { x: 490, y: 628, w: 300, h: 58 }) });
  G.hits.push({ rect: b, fn: () => startRun(String(1000 + Math.floor(Math.random() * 9000))) });
}

function drawHelp() {
  panel(ctx, 240, 70, 800, 580, 22);
  text(ctx, 'HOW TO PLAY', 640, 116, 38, PAL.gold, 'center', 800);
  const lines = [
    'Goal: climb 13 floors of branching rooms and slay the Hollow King.',
    '',
    '⚔ BATTLE — Draw 5 cards, spend ⚡ Energy (3/turn). Click a card,',
    'then click an enemy for targeted cards. Keys 1-9 select, Tab cycles',
    'target, Enter plays, E ends turn. Unplayed cards are discarded.',
    'Enemies telegraph intents: ⚔ damage, 🛡 block, ▲ buff, ▼ hex, ☣ poison.',
    '',
    'Statuses: Poison ticks each turn · Weak -25% damage dealt ·',
    'Vulnerable +50% damage taken · Strength adds damage · Block absorbs',
    'damage and expires · Frail -25% Block gained · Thorns reflects.',
    '',
    '🗺 MAP — Pick a glowing connected room: battle, elite (relic!), rest',
    '(heal or upgrade), shop, event, treasure. After battles choose 1 of 3',
    'cards to grow your deck. Potions: click them in the top-right.',
    'D = view deck · H = help · M = mute · R = new run · Esc = close.',
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 162 + i * 27, 19.5, PAL.cream, 'center', 600));
  const b = button(ctx, 550, 584, 180, 50, 'Close (Esc)', { color: PAL.plum2, size: 18 });
  G.hits.push({ rect: b, fn: () => { G.overlay = null; } });
}
function drawDeckOverlay() {
  const run = G.run;
  const sorted = run.deck.slice().sort((a, b) => cardDef(a).type.localeCompare(cardDef(b).type) || a.name.localeCompare(b.name));
  drawCardGrid(sorted, `YOUR DECK — ${run.deck.length} cards`, null, () => { G.overlay = null; });
}

// ---------- input ----------
canvas.addEventListener('mousemove', ev => {
  const r = canvas.getBoundingClientRect();
  G.mx = (ev.clientX - r.left) * W / r.width;
  G.my = (ev.clientY - r.top) * H / r.height;
});
canvas.addEventListener('click', () => {
  for (let i = G.hits.length - 1; i >= 0; i--) {
    if (inRect(G.mx, G.my, G.hits[i].rect)) { G.hits[i].fn(); return; }
  }
  if (G.screen === 'battle') G.selected = null;
});
window.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { setMuted(!isMuted()); say(isMuted() ? 'Muted.' : 'Sound on.'); return; }
  if (k === 'h') { G.overlay = G.overlay === 'help' ? null : 'help'; return; }
  if (k === 'escape') { G.overlay = null; G.selected = null; return; }
  if (G.overlay) return;
  if (G.screen === 'title' && (k === 'enter' || k === ' ')) { startRun(G.titleSeed); return; }
  if ((G.screen === 'victory' || G.screen === 'defeat') && k === 'r') {
    startRun(String(1000 + Math.floor(Math.random() * 9000))); return;
  }
  if (k === 'd' && G.run && G.screen !== 'title') { G.overlay = 'deck'; return; }
  if (G.screen !== 'battle') return;
  const b = G.battle;
  if (/^[1-9]$/.test(k)) {
    const card = b.hand[Number(k) - 1];
    if (card) clickHandCard(card);
  } else if (k === 'tab') {
    ev.preventDefault();
    const alive = b.enemies.filter(e => e.alive);
    const i = alive.findIndex(e => e.idx === G.targetIdx);
    G.targetIdx = alive[(i + 1) % alive.length].idx;
  } else if (k === 'enter') {
    if (G.selected !== null) {
      const card = b.hand.find(c => c.uid === G.selected);
      if (card) tryPlay(card, G.targetIdx);
    } else doEndTurn();
  } else if (k === 'e') doEndTurn();
});

// ---------- self-test (?selftest=1) ----------
function selftest() {
  const out = [];
  const ok = (name, cond) => out.push(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  const run = newRun('selftest');
  ok('map has 13 rows, boss on top', run.map.length === 13 && run.map[12][0].type === 'boss');
  ok('every node reaches the boss', run.map.every((row, r) => row.every(n => r === 12 || n.next.length > 0)));
  ok('reachable from start', reachableNodes(run).length === run.map[0].length);
  ok('starter deck 10', run.deck.length === 10);
  const rng = new Rng('selftest');
  const a = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
  const b2 = new Rng('selftest').shuffle([1, 2, 3, 4, 5, 6, 7, 8]);
  ok('shuffle deterministic', JSON.stringify(a) === JSON.stringify(b2));
  const battle = newBattle(run, new Rng('bt'), 'battle', 0);
  ok('draws 5, energy 3', battle.hand.length === 5 && battle.energy === 3);
  ok('enemy has intent', !!battle.enemies[0].intent);
  const slash = makeCard('slash');
  battle.hand.push(slash);
  const hp0 = battle.enemies[0].hp;
  playCard(battle, slash.uid, 0);
  ok('slash deals 6', battle.enemies[0].hp === hp0 - 6 || !battle.enemies[0].alive);
  ok('energy spent', battle.energy === 2);
  ok('modifiedDamage weak/vuln', modifiedDamage(10, { weak: 1, strength: 0 }, { vulnerable: 1 }) === 10);
  const offer = rewardOffer(run, new Rng('rw'), REWARD_POOL, 5);
  ok('reward offer 3 distinct', offer.length === 3 && new Set(offer.map(c => c.id)).size === 3);
  const bossRun = newRun('boss'); bossRun.deck.push(makeCard('duelist', true), makeCard('cataclysm'));
  const bb = newBattle(bossRun, new Rng('boss'), 'boss', 12);
  ok('boss is the Hollow King 168hp', bb.enemies[0].name.includes('Hollow King') && bb.enemies[0].maxHp === 168);
  bb.enemies[0].hp = 10;
  bb.hand = [makeCard('duelist', true)]; bb.energy = 3;
  playCard(bb, bb.hand[0].uid, 0);
  ok('killing boss wins run', bb.over && bb.won && bossRun.won);
  const loseRun = newRun('lose'); loseRun.hp = 3;
  const lb = newBattle(loseRun, new Rng('lose'), 'battle', 8);
  lb.enemies[0].intent = { kind: 'atk', base: 40 }; lb.block = 0; lb.hand = [];
  endTurn(lb);
  ok('lethal intent loses run', lb.over && !lb.won && loseRun.over);
  const shop = (() => { G.run = newRun('shop'); return makeShop(new Rng('shop')); })();
  ok('shop stocks 5 cards + potions', shop.cards.length === 5 && shop.potions.length === 3);
  ok('intentDamage reads intent', typeof intentDamage(battle, battle.enemies[0]) === 'number');
  const passed = out.filter(l => l.startsWith('PASS')).length;
  document.title = `SELFTEST ${passed}/${out.length}`;
  const pre = document.createElement('pre');
  pre.id = 'selftest';
  pre.textContent = out.join('\n');
  document.body.appendChild(pre);
  window.__selftest = out;
  return out;
}

// ---------- main loop ----------
function frame(now) {
  const t = G.frozenT !== null ? G.frozenT : now / 1000;
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000);
  frame.last = now;
  if (G.frozenT === null) {
    if (G.msgT > 0) G.msgT -= dt;
    G.heroHurt = Math.max(0, G.heroHurt - dt * 2.2);
    if (G.battle) for (const e of G.battle.enemies) {
      e.shake = Math.max(0, e.shake - dt * 3);
      e.flash = Math.max(0, e.flash - dt * 3.5);
    }
    for (const f of G.floaters) { f.t += dt; f.y -= dt * 46; }
    G.floaters = G.floaters.filter(f => f.t < 1.15);
    for (const p of G.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
    G.particles = G.particles.filter(p => p.t < p.life);
  }
  G.hits = [];
  ctx.clearRect(0, 0, W, H);
  if (G.screen === 'title') drawTitle(t);
  else if (G.screen === 'map') {
    drawBackground(ctx, t); drawHud(ctx, G.run);
    const reach = reachableNodes(G.run);
    G.hoverNode = null;
    for (const row of G.run.map) for (const node of row)
      if (Math.hypot(G.mx - node.x, G.my - node.y) < 34) G.hoverNode = node;
    drawMap(ctx, G.run, reach, G.hoverNode, t);
    for (const node of reach)
      G.hits.push({ rect: { x: node.x - 32, y: node.y - 32, w: 64, h: 64 }, fn: () => chooseNode(node) });
    drawMsg();
  }
  else if (G.screen === 'battle') drawBattleScreen(t);
  else if (G.screen === 'reward') drawReward(t);
  else if (G.screen === 'shop') drawShop(t);
  else if (G.screen === 'rest') drawRest(t);
  else if (G.screen === 'event') drawEvent(t);
  else if (G.screen === 'victory') drawEnd(t, true);
  else if (G.screen === 'defeat') drawEnd(t, false);
  if (G.overlay === 'help') drawHelp();
  if (G.overlay === 'deck' && G.run) drawDeckOverlay();
  // hover card tracking for lift effect
  G.hoverCard = null;
  for (let i = G.hits.length - 1; i >= 0; i--)
    if (G.hits[i].cardUid && inRect(G.mx, G.my, G.hits[i].rect)) { G.hoverCard = G.hits[i].cardUid; break; }
  // particles + floaters on top
  for (const p of G.particles) {
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.color; ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of G.floaters) {
    ctx.globalAlpha = Math.min(1, (1.15 - f.t) * 2.4);
    ctx.font = `800 ${f.size}px Verdana, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(23,16,33,0.9)';
    ctx.strokeText(f.txt, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.txt, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}

if (params.get('selftest')) selftest();
if (params.get('shot')) applyShot(G, params.get('shot'), params.get('seed') || '7');
requestAnimationFrame(frame);
