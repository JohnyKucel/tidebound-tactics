// Tidebound Tactics — grid maths: movement, ranges, damage forecasts.
// Pure functions over the board; no drawing, no input, no randomness here
// except the seeded roll the caller passes in.

import { COLS, ROWS, TERRAIN, statsOf } from "./data.js";

export const key = (x, y) => x + "," + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(board, x, y) {
  return TERRAIN[board[y][x]] || TERRAIN["."];
}
export function unitAt(units, x, y) {
  return units.find((u) => !u.dead && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Enemies block; allies can be passed through
// but not stopped on. Returns Map key -> {x, y, cost, prev}.
export function reachable(board, units, unit) {
  const budget = statsOf(unit).move - (unit.slowed > 0 ? 2 : 0);
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  const seen = new Map([[key(unit.x, unit.y), start]]);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const step = terrainAt(board, x, y).cost;
      if (!isFinite(step)) continue;
      const occupant = unitAt(units, x, y);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const old = seen.get(key(x, y));
      if (old && old.cost <= cost) continue;
      const node = { x, y, cost, prev: cur };
      seen.set(key(x, y), node);
      queue.push(node);
    }
  }
  // Cannot end the move standing on an ally.
  for (const [k, node] of [...seen]) {
    const occupant = unitAt(units, node.x, node.y);
    if (occupant && occupant !== unit) seen.delete(k);
  }
  return seen;
}

export function pathTo(reach, x, y) {
  const path = [];
  let node = reach.get(key(x, y));
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.prev; }
  return path;
}

// Every tile this unit could attack from where it stands (range ring).
export function attackRing(unit, from = unit) {
  const s = statsOf(unit);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= s.minRange && d <= s.maxRange) tiles.push({ x, y });
  }
  return tiles;
}

export function inRange(attacker, target, from = attacker) {
  const s = statsOf(attacker);
  const d = Math.abs(target.x - from.x) + Math.abs(target.y - from.y);
  return d >= s.minRange && d <= s.maxRange;
}

export function isFlanking(units, attacker, target) {
  return units.some((u) =>
    !u.dead && u.side === attacker.side && u !== attacker &&
    Math.abs(u.x - target.x) + Math.abs(u.y - target.y) === 1);
}

// The forecast the player reads before committing: damage, hit, crit,
// and what comes back. Ability modifiers fold in here so the panel and
// the resolution can never disagree.
export function forecast(board, units, attacker, target, ability = false) {
  const a = statsOf(attacker);
  const cover = ability && attacker.kind === "archer" ? 0 : terrainAt(board, target.x, target.y).cover;
  const high = terrainAt(board, attacker.x, attacker.y).high;
  const flank = isFlanking(units, attacker, target);
  let dmg = a.dmg + (high ? 2 : 0) + (flank && attacker.kind === "scout" ? 3 : 0);
  if (ability && attacker.kind === "archer") dmg += 3;
  if (ability && attacker.kind === "mage") dmg += 3;
  if (ability && attacker.kind === "warden") dmg = Math.max(1, dmg - 4);
  const guard = units.some((u) =>
    !u.dead && u.kind === "warden" && u.side === target.side && u !== target &&
    Math.abs(u.x - target.x) + Math.abs(u.y - target.y) === 1);
  if (guard) dmg = Math.max(1, dmg - 3);
  const hit = Math.max(30, Math.min(100,
    a.hit - cover + (high ? 10 : 0) + (flank ? 15 : 0)));
  const crit = a.crit + (flank ? 10 : 0);
  const strikes = ability && attacker.kind === "scout" ? 2 : 1;
  const splash = !!a.splash;
  const counter = !target.dead && inRange(target, attacker)
    ? Math.max(1, Math.round(statsOf(target).dmg / 2)) : 0;
  const notes = [];
  if (cover) notes.push("reedbed cover −" + cover + " hit");
  if (high) notes.push("high ground +2 dmg");
  if (flank) notes.push("flanking +15 hit");
  if (guard) notes.push("Warden guard −3 dmg");
  if (splash) notes.push("splashes neighbours");
  if (ability) notes.push(a.ability);
  return { dmg, hit, crit, strikes, splash, counter, notes, lethal: dmg * strikes >= target.hp };
}

// Seeded RNG (mulberry32) so a seed replays the same battle.
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
