// Battle engine: piles, energy, statuses, intents, potions, relic hooks.
// Pure logic — rendering and animation live in render.js / main.js. Every
// mutation reports floaters through battle.events for the view to play.
import { HERO } from './config.js';
import { ENEMIES, ELITES, BOSS, cardDef, cardFx, cardCost } from './cards.js';
import { hasRelic, heal, hurtRun, gainGold } from './run.js';

function blankStatus() {
  return { poison: 0, weak: 0, vulnerable: 0, strength: 0, frail: 0, regen: 0, thorns: 0 };
}

export function pickEncounter(rng, kind, row) {
  if (kind === 'boss') return [{ def: BOSS, id: 'king' }];
  if (kind === 'elite') {
    const id = rng.pick(Object.keys(ELITES));
    return [{ def: ELITES[id], id }];
  }
  const early = ['imp', 'sporecap', 'spider', 'hag'];
  const mid = ['imp', 'hag', 'golem', 'stag', 'sporecap', 'spider', 'wraith', 'acolyte'];
  const late = ['golem', 'stag', 'knight', 'wraith', 'brute', 'acolyte', 'hag', 'spider'];
  const table = row <= 2 ? early : row <= 7 ? mid : late;
  const count = row === 0 ? 1 : rng.weighted([[1, 3], [2, 5], [3, row >= 5 ? 2 : 0]]);
  const out = [];
  for (let i = 0; i < count; i++) {
    const id = rng.pick(table);
    out.push({ def: ENEMIES[id], id });
  }
  return out;
}

export function newBattle(run, rng, kind, row) {
  const scale = 1 + row * 0.045 + (kind === 'elite' ? 0.05 : 0);
  const enemies = pickEncounter(rng, kind, row).map((e, i) => {
    const hp = Math.round(rng.int(e.def.hp[0], e.def.hp[1]) * (kind === 'boss' ? 1 : scale));
    return {
      idx: i, id: e.id, def: e.def, name: e.def.name, art: e.def.art, hue: e.def.hue,
      hp, maxHp: hp, block: 0, status: blankStatus(), intent: null,
      alive: true, phase2: false, shake: 0, flash: 0,
    };
  });
  const battle = {
    run, rng, kind, row, enemies,
    drawPile: rng.shuffle(run.deck), hand: [], discard: [], exhaust: [], powers: [],
    energy: HERO.energy, maxEnergy: HERO.energy, block: 0,
    status: blankStatus(), turn: 0, over: false, won: false,
    retainBlock: false, strengthPerTurn: 0, firstAttackUsed: false,
    events: [], log: [],
  };
  if (hasRelic(run, 'warbanner')) battle.status.strength += 1;
  if (hasRelic(run, 'stonebark')) battle.block += 8;
  if (hasRelic(run, 'thornring')) battle.status.thorns += 2;
  for (const e of enemies) rollIntent(battle, e);
  startTurn(battle, true);
  return battle;
}

export function rollIntent(battle, e) {
  const moves = e.def.moves;
  let [kind, base] = battle.rng.weighted(moves.map(m => [[m[0], m[1]], m[2]]));
  if (e.id === 'king' && e.phase2 && battle.rng.chance(0.4)) { kind = 'atk'; base = 17; }
  // avoid three identical attacks in a row feeling scripted: reroll buffs late
  e.intent = { kind, base };
  return e.intent;
}

// Damage the hero would take from this intent right now (weak/vuln/str).
export function intentDamage(battle, e) {
  if (!e.intent || (e.intent.kind !== 'atk' && e.intent.kind !== 'atk2')) return 0;
  return modifiedDamage(e.intent.base, e.status, battle.status);
}
export function modifiedDamage(base, attacker, defender) {
  let d = base + (attacker.strength || 0);
  if (attacker.weak > 0) d = Math.floor(d * 0.75);
  if (defender.vulnerable > 0) d = Math.floor(d * 1.5);
  return Math.max(0, d);
}

function drawCards(battle, n) {
  let drawn = 0;
  for (let i = 0; i < n; i++) {
    if (!battle.drawPile.length) {
      if (!battle.discard.length) break;
      battle.drawPile = battle.rng.shuffle(battle.discard);
      battle.discard = [];
      battle.events.push({ type: 'shuffle' });
    }
    if (battle.hand.length >= 10) break;
    battle.hand.push(battle.drawPile.pop());
    drawn++;
  }
  return drawn;
}

export function startTurn(battle, first = false) {
  const run = battle.run;
  battle.turn++;
  if (!first) {
    if (battle.status.poison > 0) { hurtRun(run, battle.status.poison); battle.status.poison--; }
    if (battle.status.regen > 0) heal(run, battle.status.regen);
    if (battle.strengthPerTurn) battle.status.strength += battle.strengthPerTurn;
    if (hasRelic(run, 'crownshard') && battle.turn % 2 === 0) battle.status.strength += 1;
    for (const k of ['weak', 'vulnerable', 'frail']) if (battle.status[k] > 0) battle.status[k]--;
  }
  if (!battle.retainBlock) battle.block = first ? battle.block : 0;
  battle.energy = battle.maxEnergy;
  if (first && hasRelic(run, 'emberheart')) battle.energy += 1;
  if (hasRelic(run, 'hourglass') && battle.turn % 3 === 0) battle.energy += 1;
  let draw = HERO.draw;
  if (first && hasRelic(run, 'quill')) draw += 1;
  drawCards(battle, draw);
  battle.log.push(`Turn ${battle.turn}: drew ${draw}, energy ${battle.energy}.`);
  if (run.hp <= 0) finishBattle(battle, false);
}

export function canPlay(battle, card) {
  return !battle.over && cardCost(card) <= battle.energy;
}

function damageEnemy(battle, e, base, source) {
  if (!e.alive) return 0;
  let d = modifiedDamage(base, battle.status, e.status);
  if (source === 'attack' && !battle.firstAttackUsed && hasRelic(battle.run, 'whetstone')) {
    d += 4; battle.firstAttackUsed = true;
  }
  const blocked = Math.min(e.block, d);
  e.block -= blocked;
  const dealt = d - blocked;
  e.hp -= dealt;
  e.shake = 1; e.flash = 1;
  battle.events.push({ type: 'hit', enemy: e.idx, amount: dealt, blocked });
  if (e.id === 'king' && !e.phase2 && e.hp <= e.maxHp / 2 && e.hp > 0) {
    e.phase2 = true; e.status.strength += 3;
    battle.events.push({ type: 'phase', enemy: e.idx, text: 'THE KING ENRAGES!' });
    battle.log.push('The Hollow King enrages: +3 Strength.');
  }
  if (e.hp <= 0 && e.alive) {
    e.alive = false; e.hp = 0;
    battle.run.kills++;
    battle.events.push({ type: 'death', enemy: e.idx });
    battle.log.push(`${e.name} falls.`);
  }
  return dealt;
}

function damageHero(battle, base, attacker) {
  const run = battle.run;
  let d = modifiedDamage(base, attacker ? attacker.status : {}, battle.status);
  const blocked = Math.min(battle.block, d);
  battle.block -= blocked;
  const dealt = d - blocked;
  if (dealt > 0) hurtRun(run, dealt);
  battle.events.push({ type: 'heroHit', amount: dealt, blocked });
  if (attacker && battle.status.thorns > 0 && attacker.alive) {
    attacker.hp -= battle.status.thorns;
    battle.events.push({ type: 'hit', enemy: attacker.idx, amount: battle.status.thorns, blocked: 0, thorns: true });
    if (attacker.hp <= 0) { attacker.alive = false; attacker.hp = 0; battle.run.kills++; battle.events.push({ type: 'death', enemy: attacker.idx }); }
  }
  if (run.hp <= 0) finishBattle(battle, false);
  return dealt;
}

export function playCard(battle, cardUid, targetIdx) {
  const i = battle.hand.findIndex(c => c.uid === cardUid);
  if (i < 0 || battle.over) return { ok: false, why: 'not in hand' };
  const card = battle.hand[i];
  const def = cardDef(card), fx = cardFx(card), cost = cardCost(card);
  if (cost > battle.energy) return { ok: false, why: 'not enough energy' };
  let target = null;
  if (def.target === 'enemy') {
    target = battle.enemies[targetIdx];
    if (!target || !target.alive) target = battle.enemies.find(e => e.alive);
    if (!target) return { ok: false, why: 'no target' };
  }
  battle.energy -= cost;
  battle.hand.splice(i, 1);
  const run = battle.run;
  const targets = def.target === 'all' ? battle.enemies.filter(e => e.alive) : target ? [target] : [];
  if (fx.dmg) for (const e of targets) for (let h = 0; h < (fx.hits || 1); h++) damageEnemy(battle, e, fx.dmg, 'attack');
  for (const e of targets) {
    if (fx.poison) e.status.poison += fx.poison;
    if (fx.weak) e.status.weak += fx.weak;
    if (fx.vulnerable) e.status.vulnerable += fx.vulnerable;
  }
  if (fx.block) {
    const gain = battle.status.frail > 0 ? Math.floor(fx.block * 0.75) : fx.block;
    battle.block += gain;
    battle.events.push({ type: 'block', amount: gain });
  }
  if (fx.strength) battle.status.strength += fx.strength;
  if (fx.thorns) battle.status.thorns += fx.thorns;
  if (fx.regen) battle.status.regen += fx.regen;
  if (fx.strengthPerTurn) battle.strengthPerTurn += fx.strengthPerTurn;
  if (fx.retainBlock) battle.retainBlock = true;
  if (fx.heal) heal(run, fx.heal);
  if (fx.cleanse) { battle.status.weak = 0; battle.status.frail = 0; battle.status.vulnerable = 0; }
  if (fx.frail) battle.status.frail += fx.frail;
  if (fx.selfDmg) hurtRun(run, fx.selfDmg);
  if (fx.gold) gainGold(run, fx.gold);
  if (fx.energy) battle.energy += fx.energy;
  if (fx.draw) drawCards(battle, fx.draw);
  if (def.type === 'power') battle.powers.push(card);
  else if (fx.exhaust) battle.exhaust.push(card);
  else battle.discard.push(card);
  battle.events.push({ type: 'play', card: card.name, target: target ? target.idx : -1 });
  battle.log.push(`Played ${card.name}.`);
  if (battle.enemies.every(e => !e.alive)) finishBattle(battle, true);
  else if (run.hp <= 0) finishBattle(battle, false);
  return { ok: true };
}

export function usePotion(battle, slot) {
  const run = battle.run, id = run.potions[slot];
  if (!id || battle.over) return { ok: false };
  run.potions[slot] = null;
  if (id === 'heal') heal(run, 14);
  if (id === 'energy') { battle.energy += 2; drawCards(battle, 2); }
  if (id === 'fire') for (const e of battle.enemies.filter(x => x.alive)) {
    e.hp -= 16; e.shake = 1; e.flash = 1;
    battle.events.push({ type: 'hit', enemy: e.idx, amount: 16, blocked: 0 });
    if (e.hp <= 0) { e.alive = false; e.hp = 0; run.kills++; battle.events.push({ type: 'death', enemy: e.idx }); }
  }
  battle.events.push({ type: 'potion', id });
  if (battle.enemies.every(e => !e.alive)) finishBattle(battle, true);
  return { ok: true };
}

export function endTurn(battle) {
  if (battle.over) return;
  battle.discard.push(...battle.hand);
  battle.hand = [];
  for (const e of battle.enemies) {
    if (!e.alive) continue;
    if (e.status.poison > 0) {
      e.hp -= e.status.poison;
      battle.events.push({ type: 'hit', enemy: e.idx, amount: e.status.poison, blocked: 0, poison: true });
      e.status.poison--;
      if (e.hp <= 0) { e.alive = false; e.hp = 0; battle.run.kills++; battle.events.push({ type: 'death', enemy: e.idx }); continue; }
    }
    e.block = 0;
    const it = e.intent;
    if (it.kind === 'atk') damageHero(battle, it.base, e);
    else if (it.kind === 'atk2') { damageHero(battle, it.base, e); if (!battle.over) damageHero(battle, it.base, e); }
    else if (it.kind === 'block') { e.block += it.base; battle.events.push({ type: 'enemyBlock', enemy: e.idx, amount: it.base }); }
    else if (it.kind === 'buff') { e.status.strength += it.base; battle.events.push({ type: 'enemyBuff', enemy: e.idx, amount: it.base }); }
    else if (it.kind === 'debuff') {
      const which = battle.rng.pick(['weak', 'frail', 'vulnerable']);
      battle.status[which] += it.base;
      battle.events.push({ type: 'debuff', which, amount: it.base });
    } else if (it.kind === 'poison') {
      battle.status.poison += it.base;
      battle.events.push({ type: 'debuff', which: 'poison', amount: it.base });
    }
    for (const k of ['weak', 'vulnerable']) if (e.status[k] > 0) e.status[k]--;
    if (battle.over) return;
    if (e.alive) rollIntent(battle, e);
  }
  if (battle.enemies.every(e => !e.alive)) { finishBattle(battle, true); return; }
  startTurn(battle);
}

function finishBattle(battle, won) {
  if (battle.over) return;
  battle.over = true; battle.won = won;
  const run = battle.run;
  if (won) {
    run.battlesWon++;
    let gold = battle.kind === 'boss' ? 0
      : battle.kind === 'elite' ? battle.rng.int(38, 55)
      : battle.rng.int(14, 26) + battle.row;
    if (hasRelic(run, 'coinpurse')) gold = Math.round(gold * 1.25);
    battle.goldReward = gainGold(run, gold);
    if ((battle.kind === 'elite' || battle.kind === 'boss') && hasRelic(run, 'bloodvial')) heal(run, 6);
    if (battle.kind === 'boss') { run.over = true; run.won = true; }
  } else {
    run.over = true; run.won = false;
  }
  battle.events.push({ type: 'finish', won });
}
