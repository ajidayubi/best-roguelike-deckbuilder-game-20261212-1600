// THORNBOUND — shared constants: canvas, palette, layout, balance knobs.
export const W = 1280;
export const H = 720;

export const PAL = {
  ink: '#171021', deep: '#241433', plum: '#38204f', plum2: '#4a2a63',
  parchment: '#f3e5c3', parchment2: '#e6d2a4', paperEdge: '#b98d4f',
  gold: '#f2c14e', goldDim: '#c9932f', cream: '#fff6dd',
  teal: '#2ec4a6', tealDark: '#177e6c', red: '#e4572e', redDark: '#a93418',
  blood: '#c62f45', violet: '#8b5cf6', sky: '#7dd3fc', leaf: '#7fb069',
  poison: '#9be15d', weak: '#f0a35e', vuln: '#ff6b81', block: '#8ecae6',
  muted: '#cbb8dd', faint: '#9a86b8', panel: 'rgba(23,16,33,0.82)',
  panelEdge: 'rgba(242,193,78,0.55)',
};

export const TYPE_COLOR = {
  attack: '#c62f45', skill: '#177e6c', power: '#8b5cf6', curse: '#4b3556',
};
export const RARITY_COLOR = {
  starter: '#9a86b8', common: '#d8cfc0', uncommon: '#2ec4a6', rare: '#f2c14e',
  curse: '#8b5cf6',
};

export const HERO = { maxHp: 72, energy: 3, draw: 5, gold: 99 };
export const MAP_ROWS = 13; // rows 0..11 climb, row 12 is the Hollow King
export const SHOP = { removeBase: 50, potion: 45, relic: 150 };
export const CARD_PRICE = { common: 48, uncommon: 78, rare: 145, starter: 40 };

export const NODE_META = {
  battle: { icon: '⚔', label: 'Battle', color: '#e4572e' },
  elite: { icon: '☠', label: 'Elite', color: '#c62f45' },
  rest: { icon: '🔥', label: 'Rest', color: '#f2c14e' },
  shop: { icon: '⚖', label: 'Shop', color: '#2ec4a6' },
  event: { icon: '?', label: 'Event', color: '#8b5cf6' },
  treasure: { icon: '◆', label: 'Treasure', color: '#f2c14e' },
  boss: { icon: '♛', label: 'The Hollow King', color: '#ff6b81' },
};

export const STATUS_META = {
  poison: { icon: '☣', label: 'Poison', color: PAL.poison, desc: 'Loses this much HP at turn start, then Poison -1.' },
  weak: { icon: '▼', label: 'Weak', color: PAL.weak, desc: 'Deals 25% less attack damage.' },
  vulnerable: { icon: '✦', label: 'Vulnerable', color: PAL.vuln, desc: 'Takes 50% more attack damage.' },
  strength: { icon: '▲', label: 'Strength', color: PAL.red, desc: 'Attacks deal this much more damage.' },
  frail: { icon: '◇', label: 'Frail', color: PAL.sky, desc: 'Gains 25% less Block from cards.' },
  regen: { icon: '✿', label: 'Regen', color: PAL.leaf, desc: 'Heals this much at turn start.' },
  thorns: { icon: '♆', label: 'Thorns', color: PAL.teal, desc: 'Attackers take this much damage back.' },
};
