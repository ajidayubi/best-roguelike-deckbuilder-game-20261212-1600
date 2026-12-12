// Card, relic, potion and enemy definitions for THORNBOUND.
// fx fields: dmg, hits, block, draw, energy, poison, weak, vulnerable,
// strength, heal, thorns, regen, frail(self), selfDmg, gold, exhaust,
// retainBlock(power), perTurnStrength(power), cleanse.
export const CARDS = {};
function def(id, name, cost, type, rarity, target, art, fx, up, flavor) {
  CARDS[id] = { id, name, cost, type, rarity, target, art, fx, up: up || {}, flavor: flavor || '' };
}

// ---- starter deck ----
def('slash', 'Thorn Slash', 1, 'attack', 'starter', 'enemy', 'sword', { dmg: 6 }, { dmg: 9 }, 'The briar cuts both ways.');
def('guard', 'Bark Guard', 1, 'skill', 'starter', 'self', 'shield', { block: 5 }, { block: 8 }, 'Old bark, older patience.');
def('spark', 'Seed Spark', 0, 'attack', 'starter', 'enemy', 'seed', { dmg: 3, draw: 1 }, { dmg: 5, draw: 1 }, 'A beginning, thrown hard.');

// ---- common attacks ----
def('heavy', 'Hewing Blow', 2, 'attack', 'common', 'enemy', 'axe', { dmg: 14 }, { dmg: 18 });
def('twin', 'Twin Briars', 1, 'attack', 'common', 'enemy', 'twin', { dmg: 4, hits: 2 }, { dmg: 5, hits: 2 });
def('sweep', 'Briar Sweep', 1, 'attack', 'common', 'all', 'sweep', { dmg: 5 }, { dmg: 7 });
def('venom', 'Venom Kiss', 1, 'attack', 'common', 'enemy', 'venom', { dmg: 3, poison: 3 }, { dmg: 4, poison: 4 });
def('hamstring', 'Root Snare', 1, 'attack', 'common', 'enemy', 'root', { dmg: 5, weak: 2 }, { dmg: 7, weak: 2 });
def('expose', 'Split the Bark', 1, 'attack', 'common', 'enemy', 'split', { dmg: 6, vulnerable: 2 }, { dmg: 8, vulnerable: 2 });
def('reckless', 'Blood Price', 0, 'attack', 'common', 'enemy', 'blood', { dmg: 10, selfDmg: 2 }, { dmg: 13, selfDmg: 2 });
def('pommel', 'Pommel Verse', 1, 'attack', 'common', 'enemy', 'verse', { dmg: 5, draw: 1 }, { dmg: 6, draw: 2 });

// ---- common skills ----
def('brace', 'Ironwood Brace', 1, 'skill', 'common', 'self', 'brace', { block: 8 }, { block: 11 });
def('step', 'Sidestep', 0, 'skill', 'common', 'self', 'step', { block: 3, draw: 1 }, { block: 4, draw: 1 });
def('focus', 'Deep Breath', 0, 'skill', 'common', 'self', 'breath', { draw: 2, exhaust: true }, { draw: 3, exhaust: true });
def('sap', 'Sap Draught', 1, 'skill', 'common', 'self', 'sap', { heal: 4, exhaust: true }, { heal: 7, exhaust: true });
def('shrug', 'Shrug It Off', 1, 'skill', 'common', 'self', 'shrug', { block: 6, cleanse: true }, { block: 8, cleanse: true });

// ---- uncommon ----
def('flurry', 'Thorn Flurry', 2, 'attack', 'uncommon', 'enemy', 'flurry', { dmg: 3, hits: 4 }, { dmg: 4, hits: 4 });
def('execution', 'Headsman\u2019s Toll', 2, 'attack', 'uncommon', 'enemy', 'toll', { dmg: 16, gold: 8 }, { dmg: 20, gold: 12 });
def('plague', 'Spore Cloud', 1, 'attack', 'uncommon', 'all', 'spore', { poison: 4 }, { poison: 6 });
def('wall', 'Hedgewall', 2, 'skill', 'uncommon', 'self', 'wall', { block: 14 }, { block: 18 });
def('surge', 'Second Wind', 1, 'skill', 'uncommon', 'self', 'wind', { energy: 2, exhaust: true }, { energy: 2, draw: 1, exhaust: true });
def('battletrance', 'War Chant', 1, 'skill', 'uncommon', 'self', 'chant', { strength: 2, exhaust: true }, { strength: 3, exhaust: true });
def('thorns', 'Crown of Thorns', 1, 'power', 'uncommon', 'self', 'crown', { thorns: 3 }, { thorns: 5 });
def('regen', 'Mossheart', 1, 'power', 'uncommon', 'self', 'moss', { regen: 3 }, { regen: 4 });
def('riposte', 'Riposte', 1, 'attack', 'uncommon', 'enemy', 'riposte', { dmg: 7, block: 5 }, { dmg: 9, block: 7 });
def('drain', 'Leech Vine', 1, 'attack', 'uncommon', 'enemy', 'leech', { dmg: 6, heal: 3 }, { dmg: 8, heal: 4 });

// ---- rare ----
def('avalanche', 'Falling Crown', 3, 'attack', 'rare', 'all', 'crownfall', { dmg: 18, vulnerable: 1 }, { dmg: 24, vulnerable: 1 });
def('duelist', 'Duelist\u2019s Oath', 2, 'attack', 'rare', 'enemy', 'oath', { dmg: 8, hits: 3 }, { dmg: 10, hits: 3 });
def('immortal', 'Undying Root', 2, 'power', 'rare', 'self', 'rootking', { regen: 2, strengthPerTurn: 1 }, { regen: 3, strengthPerTurn: 1 });
def('bulwark', 'Living Bulwark', 2, 'power', 'rare', 'self', 'bulwark', { block: 6, retainBlock: true }, { block: 10, retainBlock: true });
def('phoenix', 'Phoenix Seed', 1, 'skill', 'rare', 'self', 'phoenix', { heal: 10, energy: 1, exhaust: true }, { heal: 14, energy: 1, exhaust: true });
def('cataclysm', 'Briar Cataclysm', 3, 'attack', 'rare', 'all', 'cataclysm', { dmg: 12, poison: 5, weak: 1 }, { dmg: 15, poison: 7, weak: 1 });
def('time', 'Stolen Hour', 0, 'skill', 'rare', 'self', 'hour', { energy: 2, draw: 2, exhaust: true }, { energy: 3, draw: 2, exhaust: true });

// ---- curse (events only) ----
def('doubt', 'Doubt', 1, 'curse', 'curse', 'self', 'doubt', { frail: 1, exhaust: true }, {}, 'It whispers in your own voice.');

export const REWARD_POOL = Object.values(CARDS).filter(c => ['common', 'uncommon', 'rare'].includes(c.rarity));
export const STARTER_DECK = ['slash', 'slash', 'slash', 'slash', 'slash', 'guard', 'guard', 'guard', 'guard', 'spark'];

let uid = 1;
export function makeCard(id, upgraded) {
  const base = CARDS[id];
  return { uid: uid++, id, upgraded: !!upgraded, name: base.name + (upgraded ? '+' : '') };
}
export function cardDef(card) { return CARDS[card.id]; }
export function cardFx(card) {
  const b = CARDS[card.id];
  return card.upgraded ? { ...b.fx, ...b.up } : { ...b.fx };
}
export function cardCost(card) {
  const b = CARDS[card.id];
  return card.upgraded && b.up.cost !== undefined ? b.up.cost : b.cost;
}

// Human rules text, built from fx so upgrades always read correctly.
export function cardText(card) {
  const fx = cardFx(card), b = CARDS[card.id], parts = [];
  if (fx.dmg) parts.push(`Deal ${fx.dmg} damage${fx.hits > 1 ? ` ${fx.hits} times` : ''}${b.target === 'all' ? ' to ALL enemies' : ''}.`);
  if (fx.poison) parts.push(`Apply ${fx.poison} Poison${b.target === 'all' ? ' to ALL' : ''}.`);
  if (fx.weak) parts.push(`Apply ${fx.weak} Weak.`);
  if (fx.vulnerable) parts.push(`Apply ${fx.vulnerable} Vulnerable.`);
  if (fx.block) parts.push(`Gain ${fx.block} Block.`);
  if (fx.strength) parts.push(`Gain ${fx.strength} Strength.`);
  if (fx.thorns) parts.push(`Gain ${fx.thorns} Thorns.`);
  if (fx.regen) parts.push(`Gain ${fx.regen} Regen.`);
  if (fx.strengthPerTurn) parts.push(`At turn start, gain ${fx.strengthPerTurn} Strength.`);
  if (fx.retainBlock) parts.push('Block no longer expires.');
  if (fx.draw) parts.push(`Draw ${fx.draw} card${fx.draw > 1 ? 's' : ''}.`);
  if (fx.energy) parts.push(`Gain ${fx.energy} Energy.`);
  if (fx.heal) parts.push(`Heal ${fx.heal} HP.`);
  if (fx.cleanse) parts.push('Remove Weak, Frail and Vulnerable.');
  if (fx.frail) parts.push(`Gain ${fx.frail} Frail.`);
  if (fx.selfDmg) parts.push(`Lose ${fx.selfDmg} HP.`);
  if (fx.gold) parts.push(`Gain ${fx.gold} gold.`);
  if (fx.exhaust) parts.push('Exhaust.');
  return parts.join(' ');
}

export const RELICS = {
  emberheart: { name: 'Emberheart', icon: '♥', desc: 'Start each battle with 1 extra Energy on turn 1.' },
  warbanner: { name: 'War Banner', icon: '⚑', desc: 'Start each battle with 1 Strength.' },
  stonebark: { name: 'Stonebark Charm', icon: '⬢', desc: 'Start each battle with 8 Block.' },
  quill: { name: 'Cartographer\u2019s Quill', icon: '✒', desc: 'Draw 1 extra card on turn 1.' },
  coinpurse: { name: 'Coinpurse', icon: '◎', desc: 'Gain 25% more gold from battles.' },
  bloodvial: { name: 'Blood Vial', icon: '⚱', desc: 'Heal 6 HP after elite and boss battles.' },
  ironroot: { name: 'Ironroot', icon: '♣', desc: 'Gain 12 Max HP (and heal 12).' },
  thornring: { name: 'Thorn Ring', icon: '◍', desc: 'Start each battle with 2 Thorns.' },
  hourglass: { name: 'Cracked Hourglass', icon: '⧗', desc: 'Every 3rd turn, gain 1 Energy.' },
  whetstone: { name: 'Whetstone', icon: '◆', desc: 'Your first Attack each battle deals +4 damage.' },
  lantern: { name: 'Hollow Lantern', icon: '☀', desc: 'Card rewards offer 4 choices instead of 3.' },
  crownshard: { name: 'Crown Shard', icon: '♛', desc: 'Gain 1 Strength at the start of every 2nd turn.' },
};
export const RELIC_IDS = Object.keys(RELICS);

export const POTIONS = {
  heal: { name: 'Sap Potion', icon: '✚', color: '#7fb069', desc: 'Heal 14 HP.' },
  fire: { name: 'Ember Flask', icon: '✹', color: '#e4572e', desc: 'Deal 16 damage to ALL enemies.' },
  energy: { name: 'Storm Draught', icon: '⚡', color: '#f2c14e', desc: 'Gain 2 Energy and draw 2.' },
};

// Enemy roster. moves: [kind, base, weight] kind: atk, atk2 (two hits),
// block, buff (strength), debuff (weak/frail/vuln on hero), poison.
export const ENEMIES = {
  imp: { name: 'Briar Imp', hp: [24, 30], art: 'imp', hue: '#7fb069', moves: [['atk', 6, 3], ['atk', 4, 1], ['debuff', 1, 1]] },
  hag: { name: 'Crow Hag', hp: [30, 38], art: 'hag', hue: '#8b5cf6', moves: [['atk', 7, 2], ['poison', 2, 2], ['buff', 1, 1]] },
  golem: { name: 'Moss Golem', hp: [44, 54], art: 'golem', hue: '#5b8e7d', moves: [['atk', 10, 2], ['block', 10, 2], ['atk', 6, 1]] },
  stag: { name: 'Pale Stag', hp: [34, 42], art: 'stag', hue: '#d8cfc0', moves: [['atk2', 4, 2], ['atk', 9, 2], ['buff', 1, 1]] },
  sporecap: { name: 'Sporecap', hp: [26, 34], art: 'sporecap', hue: '#e4572e', moves: [['poison', 3, 2], ['atk', 5, 2], ['block', 6, 1]] },
  knight: { name: 'Drowned Knight', hp: [48, 58], art: 'knight', hue: '#4a7a9e', moves: [['atk', 11, 2], ['block', 12, 1], ['debuff', 1, 1]] },
  spider: { name: 'Thorn Spider', hp: [28, 36], art: 'spider', hue: '#c62f45', moves: [['atk2', 3, 2], ['poison', 2, 1], ['atk', 8, 2]] },
  wraith: { name: 'Candle Wraith', hp: [32, 40], art: 'wraith', hue: '#f2c14e', moves: [['atk', 8, 2], ['debuff', 1, 2], ['buff', 2, 1]] },
  brute: { name: 'Hollow Brute', hp: [56, 68], art: 'brute', hue: '#a93418', moves: [['atk', 13, 3], ['atk', 8, 1], ['buff', 1, 1]] },
  acolyte: { name: 'Ash Acolyte', hp: [30, 38], art: 'acolyte', hue: '#ff6b81', moves: [['atk', 6, 2], ['buff', 2, 1], ['poison', 2, 1]] },
};
export const ELITES = {
  thornmother: { name: 'The Thornmother', hp: [96, 104], art: 'thornmother', hue: '#c62f45', moves: [['atk', 12, 2], ['atk2', 5, 2], ['poison', 3, 1], ['buff', 1, 1]] },
  bellkeeper: { name: 'Bellkeeper', hp: [88, 96], art: 'bellkeeper', hue: '#f2c14e', moves: [['atk', 10, 2], ['block', 16, 1], ['debuff', 2, 1], ['atk', 15, 1]] },
  stagking: { name: 'Stag of Thorns', hp: [104, 114], art: 'stagking', hue: '#7fb069', moves: [['atk2', 6, 2], ['atk', 14, 2], ['buff', 2, 1]] },
};
export const BOSS = { name: 'The Hollow King', hp: [168, 168], art: 'king', hue: '#f2c14e',
  moves: [['atk', 14, 2], ['atk2', 6, 2], ['debuff', 1, 1], ['block', 18, 1], ['buff', 2, 1]] };
