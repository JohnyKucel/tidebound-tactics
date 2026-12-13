// Tidebound Tactics — classes, enemies and the three missions.
// The causeway lanterns are going out one by one. Five keepers hold the
// stone road across the night sea against the things the tide brings in.

export const COLS = 12;
export const ROWS = 8;

// Terrain letters used by the mission maps below.
//   . causeway stone   f reedbed (cover)   ^ high ground (bonus)
//   ~ open water       # reef rock          * lantern shrine (heals)
export const TERRAIN = {
  ".": { name: "Causeway stone", cost: 1, cover: 0, high: false },
  f: { name: "Reedbed — cover, shots miss more", cost: 2, cover: 30, high: false },
  "^": { name: "High ground — +2 damage, +10 hit", cost: 2, cover: 0, high: true },
  "~": { name: "Open water — impassable", cost: Infinity, cover: 0, high: false },
  "#": { name: "Reef rock — impassable", cost: Infinity, cover: 0, high: false },
  "*": { name: "Lantern shrine — heals 6 at turn start", cost: 1, cover: 0, high: false },
};

export const CLASSES = {
  warden: {
    name: "Warden", role: "Melee wall", hp: 34, move: 4, minRange: 1, maxRange: 1,
    dmg: 10, hit: 90, crit: 10, color: "#3ec6a7", dark: "#14532d",
    ability: "Shield Slam", abilityText: "Stun the target for a turn",
    blurb: "Holds the road. Adjacent allies take 3 less damage.",
  },
  archer: {
    name: "Archer", role: "Long shot", hp: 22, move: 4, minRange: 2, maxRange: 3,
    dmg: 8, hit: 85, crit: 20, color: "#f2b04a", dark: "#7c4a12",
    ability: "Pinning Shot", abilityText: "+3 damage, ignores cover, slows",
    blurb: "Range 2–3. Cannot shoot what stands next to her.",
  },
  mage: {
    name: "Tidecaller", role: "Splash mage", hp: 20, move: 3, minRange: 1, maxRange: 2,
    dmg: 7, hit: 85, crit: 10, color: "#5aa9e6", dark: "#1d4e79", splash: true,
    ability: "Tide Surge", abilityText: "Bigger splash, +3 damage",
    blurb: "Every bolt splashes onto neighbours for half.",
  },
  healer: {
    name: "Lantern Keeper", role: "Healer", hp: 22, move: 4, minRange: 1, maxRange: 2,
    dmg: 4, hit: 90, crit: 5, color: "#ffe08a", dark: "#8a6414", heal: 10,
    ability: "Radiance", abilityText: "Heal every ally in range 2 for 7",
    blurb: "Click a hurt ally to mend 10 HP instead of attacking.",
  },
  scout: {
    name: "Scout", role: "Fast knife", hp: 24, move: 6, minRange: 1, maxRange: 1,
    dmg: 7, hit: 92, crit: 30, color: "#c792ea", dark: "#4a2a6b",
    ability: "Twin Knives", abilityText: "Strike twice",
    blurb: "Move 6. Flanking with an ally: +15 hit, +3 damage.",
  },
};

export const ENEMIES = {
  husk: {
    name: "Drowned Husk", role: "Melee", hp: 20, move: 4, minRange: 1, maxRange: 1,
    dmg: 7, hit: 80, crit: 5, color: "#e4573d", dark: "#6e2417",
    blurb: "Shambles straight at the nearest keeper.",
  },
  spitter: {
    name: "Brine Spitter", role: "Ranged", hp: 16, move: 3, minRange: 2, maxRange: 3,
    dmg: 6, hit: 78, crit: 10, color: "#e88ca0", dark: "#6e2a3a",
    blurb: "Lobs brine from range 2–3. Fragile up close.",
  },
  skitter: {
    name: "Reef Skitter", role: "Fast", hp: 15, move: 6, minRange: 1, maxRange: 1,
    dmg: 6, hit: 88, crit: 20, color: "#f08c4a", dark: "#6e3c14",
    blurb: "Move 6 and crits often. Kill it before it flanks you.",
  },
  brute: {
    name: "Ballast Brute", role: "Tank", hp: 40, move: 3, minRange: 1, maxRange: 1,
    dmg: 11, hit: 75, crit: 5, color: "#c94f4f", dark: "#571d1d",
    blurb: "Slow, huge, hits like a falling mast.",
  },
  wraith: {
    name: "Fog Wraith", role: "Splash", hp: 18, move: 4, minRange: 1, maxRange: 2,
    dmg: 7, hit: 82, crit: 10, color: "#9fb7c9", dark: "#33475c", splash: true,
    blurb: "Its fog bolt splashes. Do not stand together.",
  },
  bellkeeper: {
    name: "The Bellkeeper", role: "BOSS", hp: 58, move: 3, minRange: 1, maxRange: 2,
    dmg: 10, hit: 85, crit: 15, color: "#ff5d5d", dark: "#5c1414", splash: true, boss: true,
    blurb: "Rings the drowned bell. Splash damage, huge HP.",
  },
};

// Player start slots are shared; each mission fields its own enemy force.
const PARTY = [
  ["warden", 1, 3], ["archer", 0, 1], ["mage", 0, 5], ["healer", 1, 6], ["scout", 2, 2],
];
const NAMES = { warden: "Bram", archer: "Sella", mage: "Ivo", healer: "Maren", scout: "Pip" };

export const MISSIONS = [
  {
    title: "Mission 1 — The Lantern Causeway",
    brief: "Hold the stone road. Defeat every creature the tide sent.",
    map: [
      "~~..f....f~~",
      "~...^^..#..~",
      "..f....f....",
      "....##...*..",
      "....##......",
      "..f....^^.f.",
      "~...f.......",
      "~~....f...~~",
    ],
    party: PARTY,
    foes: [
      ["husk", 9, 2], ["husk", 10, 5], ["spitter", 11, 3],
      ["skitter", 8, 6], ["husk", 9, 4], ["spitter", 10, 1],
    ],
  },
  {
    title: "Mission 2 — Reedmarsh Ambush",
    brief: "Reedbeds hide shots both ways. Use cover, watch the skitters.",
    map: [
      ".f..~~..f.f.",
      "..f.~~.f....",
      "f...^^...f#.",
      "...f..f..*..",
      ".#..f....f..",
      "...^^..~~...",
      ".f....f.~~f.",
      "..f..#....f.",
    ],
    party: PARTY,
    foes: [
      ["skitter", 9, 1], ["husk", 10, 3], ["wraith", 11, 4], ["husk", 9, 5],
      ["spitter", 11, 6], ["skitter", 8, 7], ["brute", 10, 2],
    ],
  },
  {
    title: "Mission 3 — The Drowned Bell",
    brief: "The Bellkeeper rings at the far shrine. End the tolling.",
    map: [
      "~~..f.^^..~~",
      "~..#....#..~",
      "...f.~~.f...",
      ".^...~~...^.",
      "....*..*....",
      ".f..####..f.",
      "...f....f...",
      "~~..^^^^..~~",
    ],
    party: PARTY,
    foes: [
      ["bellkeeper", 10, 3], ["wraith", 9, 1], ["brute", 9, 5], ["skitter", 8, 2],
      ["spitter", 11, 6], ["husk", 8, 6], ["wraith", 10, 6],
    ],
  },
];

let nextId = 1;
export function makeUnit(kind, side, x, y) {
  const base = side === "player" ? CLASSES[kind] : ENEMIES[kind];
  return {
    id: nextId++, kind, side, x, y,
    name: side === "player" ? NAMES[kind] : base.name,
    hp: base.hp, maxHp: base.hp, acted: false, moved: false,
    cooldown: 0, stunned: 0, slowed: 0, dead: false,
    px: x, py: y, flash: 0, lungeX: 0, lungeY: 0,
  };
}
export function statsOf(unit) {
  return unit.side === "player" ? CLASSES[unit.kind] : ENEMIES[unit.kind];
}
export function resetIds() { nextId = 1; }
