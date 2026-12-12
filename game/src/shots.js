// Deterministic screenshot poses (?shot=cover|map|reward|victory&seed=N).
// Each pose builds a real mid-run state through the game's own systems, so
// screenshots are honest renders of play, frozen at a fixed animation time.
import { newRun, enterNode, addRelic } from './run.js';
import { newBattle } from './battle.js';
import { makeCard } from './cards.js';
import { Rng } from './random.js';

function midRun(seed) {
  const run = newRun(seed);
  // walk a plausible path up the hill
  for (let r = 0; r <= 5; r++) {
    const node = r === 0 ? run.map[0][1] : run.map[r][run.map[r - 1][run.pos.col].next[0]];
    enterNode(run, node);
  }
  run.hp = 54; run.gold = 137; run.kills = 9; run.battlesWon = 6; run.cardsTaken = 6;
  for (const id of ['flurry', 'wall', 'venom', 'thorns', 'riposte', 'plague']) run.deck.push(makeCard(id));
  run.deck[0].upgraded = true; run.deck[0].name += '+';
  addRelic(run, 'emberheart'); addRelic(run, 'stonebark'); addRelic(run, 'whetstone');
  run.potions = ['fire', 'energy'];
  return run;
}

export function applyShot(G, name, seed) {
  const run = midRun(seed);
  G.run = run;
  G.frozenT = 2.4;
  if (name === 'map') { G.screen = 'map'; return; }
  if (name === 'reward') {
    G.screen = 'reward';
    G.reward = {
      gold: 34, relic: null, kind: 'battle',
      offer: [makeCard('duelist'), makeCard('bulwark', true), makeCard('cataclysm')],
    };
    return;
  }
  if (name === 'victory') {
    run.won = true; run.over = true; run.hp = 31; run.kills = 21; run.battlesWon = 13;
    run.cardsTaken = 12; run.goldEarned = 486; run.gold = 203;
    addRelic(run, 'bloodvial'); addRelic(run, 'crownshard');
    for (let r = 6; r < 13; r++) {
      const node = run.map[r][run.map[r - 1][run.pos.col].next[0]];
      enterNode(run, node);
    }
    G.screen = 'victory';
    return;
  }
  // cover: a mid-run battle against two foes, hand full of choices
  const rng = new Rng(seed).stream('cover');
  const battle = newBattle(run, rng, 'battle', 6);
  // force a readable pairing: Drowned Knight + Crow Hag
  const { ENEMIES } = G._cards;
  battle.enemies = ['knight', 'hag'].map((id, i) => {
    const def = ENEMIES[id];
    return {
      idx: i, id, def, name: def.name, art: def.art, hue: def.hue,
      hp: i === 0 ? 41 : 23, maxHp: i === 0 ? 58 : 38, block: i === 0 ? 12 : 0,
      status: { poison: i === 1 ? 4 : 0, weak: 0, vulnerable: i === 0 ? 2 : 0, strength: i === 0 ? 1 : 0, frail: 0, regen: 0, thorns: 0 },
      intent: i === 0 ? { kind: 'atk', base: 11 } : { kind: 'poison', base: 2 },
      alive: true, phase2: false, shake: 0, flash: 0,
    };
  });
  battle.hand = [makeCard('flurry'), makeCard('wall'), makeCard('venom'), makeCard('thorns'), makeCard('slash', true)];
  battle.energy = 2; battle.block = 9; battle.turn = 3;
  battle.status.strength = 1; battle.status.thorns = 3;
  battle.drawPile = run.deck.slice(0, 7);
  battle.discard = run.deck.slice(7, 11);
  battle.powers = [makeCard('thorns')];
  G.battle = battle;
  G.screen = 'battle';
  G.selected = null; G.targetIdx = 0;
}
