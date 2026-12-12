// Run state and the branching map of rooms that ends at the Hollow King.
import { Rng } from './random.js';
import { HERO, MAP_ROWS } from './config.js';
import { STARTER_DECK, makeCard, RELIC_IDS } from './cards.js';

export function newRun(seed) {
  const rng = new Rng(seed);
  const run = {
    seed, rng,
    hp: HERO.maxHp, maxHp: HERO.maxHp, gold: HERO.gold,
    deck: STARTER_DECK.map(id => makeCard(id)),
    relics: [], potions: ['heal', null],
    map: buildMap(rng.stream('map')),
    pos: null, // {row, col} once a node is entered
    visited: [], kills: 0, battlesWon: 0, cardsTaken: 0, goldEarned: 0,
    startedAt: 0, over: false, won: false, removeCount: 0,
  };
  return run;
}

// Rows 0..11 climb; row 12 holds only the boss. Each node links to 1-2
// nodes in the next row (nearest columns), guaranteeing a path to the top.
export function buildMap(rng) {
  const rows = [];
  for (let r = 0; r < MAP_ROWS; r++) {
    const count = r === MAP_ROWS - 1 ? 1 : rng.int(3, 4);
    const row = [];
    for (let c = 0; c < count; c++) {
      row.push({ row: r, col: c, type: nodeType(rng, r), next: [], done: false, x: 0, y: 0 });
    }
    rows.push(row);
  }
  for (let r = 0; r < MAP_ROWS - 1; r++) {
    const cur = rows[r], nxt = rows[r + 1];
    for (const node of cur) {
      const frac = cur.length === 1 ? 0.5 : node.col / (cur.length - 1);
      const near = nxt.map(n => ({ n, d: Math.abs((nxt.length === 1 ? 0.5 : n.col / (nxt.length - 1)) - frac) }))
        .sort((a, b) => a.d - b.d);
      node.next.push(near[0].n.col);
      if (near[1] && rng.chance(0.55)) node.next.push(near[1].n.col);
      node.next = [...new Set(node.next)].sort((a, b) => a - b);
    }
    // every next-row node must be reachable from somewhere
    for (const n of nxt) {
      if (!cur.some(c => c.next.includes(n.col))) {
        const frac = nxt.length === 1 ? 0.5 : n.col / (nxt.length - 1);
        const best = cur.slice().sort((a, b) =>
          Math.abs(a.col / Math.max(1, cur.length - 1) - frac) - Math.abs(b.col / Math.max(1, cur.length - 1) - frac))[0];
        best.next = [...new Set([...best.next, n.col])].sort((a, b) => a - b);
      }
    }
  }
  return rows;
}

function nodeType(rng, r) {
  if (r === MAP_ROWS - 1) return 'boss';
  if (r === 0) return 'battle';
  if (r === MAP_ROWS - 2) return 'rest'; // breather before the King
  if (r === 6) return rng.pick(['treasure', 'rest', 'shop']);
  const table = [['battle', 46], ['event', 14], ['rest', 12], ['shop', 10], ['treasure', 5]];
  if (r >= 3) table.push(['elite', 13]);
  return rng.weighted(table);
}

export function reachableNodes(run) {
  if (!run.pos) return run.map[0];
  const cur = run.map[run.pos.row][run.pos.col];
  if (run.pos.row >= MAP_ROWS - 1) return [];
  return cur.next.map(c => run.map[run.pos.row + 1][c]);
}

export function enterNode(run, node) {
  node.done = true;
  run.pos = { row: node.row, col: node.col };
  run.visited.push(node);
}

export function gainGold(run, n) {
  if (n > 0) run.goldEarned += n;
  run.gold = Math.max(0, run.gold + n);
  return n;
}
export function heal(run, n) {
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + n);
  return run.hp - before;
}
export function hurtRun(run, n) {
  run.hp = Math.max(0, run.hp - n);
  if (run.hp <= 0) { run.over = true; run.won = false; }
  return n;
}
export function hasRelic(run, id) { return run.relics.includes(id); }
export function randomRelic(run, rng) {
  const left = RELIC_IDS.filter(id => !run.relics.includes(id));
  return left.length ? rng.pick(left) : null;
}
export function addRelic(run, id) {
  if (!id || run.relics.includes(id)) return false;
  run.relics.push(id);
  if (id === 'ironroot') { run.maxHp += 12; heal(run, 12); }
  return true;
}

// Card reward offer: rarity odds improve with depth; no duplicates in an offer.
export function rewardOffer(run, rng, pool, row) {
  const count = hasRelic(run, 'lantern') ? 4 : 3;
  const rareP = 0.04 + row * 0.012, uncP = 0.30 + row * 0.01;
  const offer = [], seen = new Set();
  let guard = 0;
  while (offer.length < count && guard++ < 200) {
    const roll = rng.next();
    const rarity = roll < rareP ? 'rare' : roll < rareP + uncP ? 'uncommon' : 'common';
    const cands = pool.filter(c => c.rarity === rarity && !seen.has(c.id));
    if (!cands.length) continue;
    const pick = rng.pick(cands);
    seen.add(pick.id);
    offer.push(makeCard(pick.id, rng.chance(0.08 + row * 0.02)));
  }
  return offer;
}

export function runGrade(run) {
  if (!run.won) return '—';
  const score = run.hp / run.maxHp + run.deck.length / 40 + run.relics.length / 8;
  return score > 1.55 ? 'S' : score > 1.25 ? 'A' : score > 0.95 ? 'B' : 'C';
}
