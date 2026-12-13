// Tidebound Tactics — hold the lantern causeway.
// Turn-based grid tactics: five keepers (Warden, Archer, Tidecaller,
// Lantern Keeper, Scout) against what the tide brings in, over three
// missions ending at the Drowned Bell. Blue tiles move, red tiles are
// attack range, every strike shows its forecast before it lands.
// Static files, code-drawn art, synthesized sound, no network.

import { MISSIONS, makeUnit, resetIds, statsOf } from "./data.js";
import { dist, forecast, inRange, key, makeRng, pathTo, reachable, terrainAt, unitAt } from "./tactics.js";
import { buttonsFor, draw, pixelToTile, tileCenter } from "./render.js";
import { setMuted, sfx } from "./audio.js";

const canvas = document.getElementById("tidebound");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed")) || 20261213;
const shot = params.get("shot");

const state = {
  screen: "menu", missionIdx: 0, board: MISSIONS[0].map, units: [],
  phase: "player", turn: 1, selectedId: null, activeEnemyId: null,
  reach: null, hover: null, cursor: { x: 1, y: 3 }, mouse: null,
  abilityArmed: false, forecast: null, healForecast: null,
  log: [], floaters: [], particles: [], projectiles: [],
  banner: null, shake: 0, busy: false, paused: false, helpOpen: false,
  muted: false, stats: { turns: 1, kills: 0, dealt: 0, taken: 0, healed: 0 },
  preMove: null,
};
let rng = makeRng(seed);
let queue = [];       // pending animation steps {at, run}
let frozenTime = null; // screenshot staging freezes the clock

const now = () => frozenTime !== null ? frozenTime : performance.now();
const sel = () => state.units.find((u) => u.id === state.selectedId) || null;
const alive = (side) => state.units.filter((u) => u.side === side && !u.dead);
function log(line) { state.log.push(line); if (state.log.length > 30) state.log.shift(); }
function banner(title, sub) { state.banner = { title, sub, until: now() + 1400 }; }
function later(ms, run) { queue.push({ at: now() + ms, run }); }
function floater(unit, textValue, color, size = 24) {
  const c = tileCenter(unit.x, unit.y);
  state.floaters.push({ x: c.x, y: c.y - 52, text: textValue, color, size, t0: now() });
}
function burst(unit, color, n = 16, r = 4) {
  const c = tileCenter(unit.x, unit.y);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng() * 0.6;
    state.particles.push({
      x: c.x, y: c.y, vx: Math.cos(a) * (0.6 + rng()), vy: Math.sin(a) * (0.6 + rng()) - 0.7,
      r: r * (0.6 + rng() * 0.8), color, t0: now(), dur: 550 + rng() * 350,
    });
  }
}

// ---------- mission setup ----------
function startMission(idx) {
  const mission = MISSIONS[idx];
  resetIds();
  rng = makeRng(seed + idx * 7919);
  state.missionIdx = idx;
  state.board = mission.map;
  state.units = [
    ...mission.party.map(([kind, x, y]) => makeUnit(kind, "player", x, y)),
    ...mission.foes.map(([kind, x, y]) => makeUnit(kind, "enemy", x, y)),
  ];
  state.screen = "battle";
  state.phase = "player";
  state.turn = 1;
  state.stats = { turns: 1, kills: 0, dealt: 0, taken: 0, healed: 0 };
  state.log = [];
  state.floaters = []; state.particles = []; state.projectiles = [];
  queue = []; state.busy = false; state.abilityArmed = false; state.preMove = null;
  log(mission.title + " — defeat " + mission.foes.length + " foes.");
  log("Select a keeper: blue tiles move, red tiles are attack range.");
  banner(mission.title.split("—")[1].trim().toUpperCase(), "Turn 1 — your move");
  selectUnit(alive("player")[0]);
  updateForecast();
}

function selectUnit(unit) {
  if (!unit) { state.selectedId = null; state.reach = null; return; }
  state.selectedId = unit.id;
  state.abilityArmed = false;
  state.reach = unit.moved || unit.acted ? null : reachable(state.board, state.units, unit);
  state.cursor = { x: unit.x, y: unit.y };
  updateForecast();
}

function refreshReach() {
  const u = sel();
  state.reach = u && !u.moved && !u.acted ? reachable(state.board, state.units, u) : null;
}

function updateForecast() {
  state.forecast = null;
  state.healForecast = null;
  const u = sel();
  if (!u || u.acted || state.phase !== "player" || !state.hover) return;
  const target = unitAt(state.units, state.hover.x, state.hover.y);
  if (!target) return;
  if (target.side === "enemy" && inRange(u, target)) {
    const f = forecast(state.board, state.units, u, target, state.abilityArmed);
    state.forecast = { ...f, targetName: statsOf(target).name };
  } else if (target.side === "player" && u.kind === "healer" && target.hp < target.maxHp &&
             dist(u, target) <= 2) {
    state.healForecast = { name: target.name, amount: Math.min(statsOf(u).heal, target.maxHp - target.hp) };
  }
}

// ---------- combat resolution ----------
function applyDamage(attacker, target, amount, isCounter = false) {
  target.hp = Math.max(0, target.hp - amount);
  target.flash = 6;
  if (attacker.side === "player" && !isCounter) state.stats.dealt += amount;
  if (target.side === "player") state.stats.taken += amount;
  burst(target, target.side === "player" ? "#ffb04a" : "#ff8a6a", 12, 4);
  if (target.hp <= 0 && !target.dead) {
    target.dead = true;
    burst(target, statsOf(target).color, 30, 5);
    floater(target, "DEFEATED", "#ffe08a", 22);
    sfx.death();
    log(statsOf(target).name + " is defeated.");
    if (target.side === "enemy") state.stats.kills++;
    if (target.kind === "bellkeeper") { sfx.bell(); state.shake = 1; }
  }
}

function strike(attacker, target, ability, done) {
  const f = forecast(state.board, state.units, attacker, target, ability);
  const ranged = statsOf(attacker).maxRange > 1;
  const from = tileCenter(attacker.x, attacker.y);
  const to = tileCenter(target.x, target.y);
  attacker.lungeX = Math.sign(target.x - attacker.x) * (ranged ? 4 : 14);
  attacker.lungeY = Math.sign(target.y - attacker.y) * (ranged ? 4 : 14);
  if (ranged) {
    sfx.shoot();
    state.projectiles.push({
      x0: from.x, y0: from.y - 18, x1: to.x, y1: to.y - 14,
      t0: now(), dur: 300, color: statsOf(attacker).color, big: !!statsOf(attacker).splash,
    });
  } else sfx.swing();
  later(ranged ? 300 : 160, () => {
    attacker.lungeX = 0; attacker.lungeY = 0;
    let total = 0;
    for (let i = 0; i < f.strikes; i++) {
      if (target.dead) break;
      const roll = rng() * 100;
      if (roll > f.hit) {
        floater(target, "MISS", "#cfd8d5", 22);
        sfx.miss();
        log(attacker.name + " misses " + statsOf(target).name +
          (f.notes.some((n) => n.includes("cover")) ? " — reedbed cover!" : "."));
        continue;
      }
      const crit = rng() * 100 < f.crit;
      const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
      total += dmg;
      applyDamage(attacker, target, dmg);
      floater(target, (crit ? "CRIT " : "") + "-" + dmg, crit ? "#ffd76a" : "#ffffff", crit ? 30 : 26);
      if (crit) { sfx.crit(); state.shake = Math.max(state.shake, 0.45); } else sfx.hit();
    }
    if (total > 0) {
      log(attacker.name + " hits " + statsOf(target).name + " for " + total + ".");
      if (f.splash) {
        sfx.splash();
        for (const other of state.units) {
          if (other.dead || other === target || other.side !== target.side) continue;
          if (Math.abs(other.x - target.x) + Math.abs(other.y - target.y) === 1) {
            const splashDmg = Math.max(1, Math.round(f.dmg / 2));
            applyDamage(attacker, other, splashDmg);
            floater(other, "-" + splashDmg + " splash", "#9fd8ff", 19);
          }
        }
      }
      if (ability && attacker.kind === "warden" && !target.dead) {
        target.stunned = 1;
        floater(target, "STUNNED", "#ffe08a", 21);
        log(statsOf(target).name + " is stunned by the Shield Slam.");
      }
      if (ability && attacker.kind === "archer" && !target.dead) {
        target.slowed = 2;
        floater(target, "PINNED", "#bfe6ff", 21);
      }
    }
    // counterattack: defender still standing and attacker in its range
    if (!target.dead && f.counter > 0 && total >= 0 && rng() * 100 < 80) {
      later(340, () => {
        if (attacker.dead || target.dead) { done(); return; }
        applyDamage(target, attacker, f.counter, true);
        floater(attacker, "-" + f.counter + " counter", "#ffb59d", 20);
        sfx.hit();
        log(statsOf(target).name + " counters " + attacker.name + " for " + f.counter + ".");
        later(260, done);
      });
    } else later(300, done);
  });
}

function healUnit(healer, target, amount) {
  const real = Math.min(amount, target.maxHp - target.hp);
  target.hp += real;
  state.stats.healed += real;
  burst(target, "#7dff9a", 18, 3.5);
  floater(target, "+" + real + " HP", "#7dff9a", 25);
  sfx.heal();
  log(healer.name + " mends " + target.name + " for " + real + " HP.");
}

function finishAction(unit) {
  unit.acted = true;
  unit.moved = true;
  state.abilityArmed = false;
  state.preMove = null;
  state.busy = false;
  if (checkEnd()) return;
  const next = alive("player").find((u) => !u.acted);
  if (next) selectUnit(next);
  else { state.selectedId = null; state.reach = null; log("All keepers have acted — press END TURN (E)."); }
  updateForecast();
}

function checkEnd() {
  if (alive("enemy").length === 0) {
    state.screen = state.missionIdx === MISSIONS.length - 1 ? "campaign" : "victory";
    state.stats.turns = state.turn;
    sfx.victory();
    if (state.screen === "campaign") sfx.bell();
    return true;
  }
  if (alive("player").length === 0) {
    state.screen = "defeat";
    state.stats.turns = state.turn;
    sfx.defeat();
    return true;
  }
  return false;
}

// ---------- movement animation ----------
function animateMove(unit, path, done) {
  if (path.length <= 1) { done(); return; }
  state.busy = true;
  let i = 1;
  const step = () => {
    const from = path[i - 1], to = path[i];
    const t0 = now();
    const tick = () => {
      const t = Math.min(1, (now() - t0) / 150);
      unit.px = from.x + (to.x - from.x) * t;
      unit.py = from.y + (to.y - from.y) * t;
      if (t < 1) later(16, tick);
      else {
        unit.x = to.x; unit.y = to.y; unit.px = to.x; unit.py = to.y;
        sfx.step();
        i++;
        if (i < path.length) step();
        else { state.busy = false; done(); }
      }
    };
    tick();
  };
  step();
}

// ---------- player actions ----------
function playerAttack(target) {
  const u = sel();
  if (!u || u.acted || state.busy) return;
  const ability = state.abilityArmed;
  if (ability && u.cooldown > 0) { sfx.denied(); return; }
  state.busy = true;
  if (ability) u.cooldown = 3;
  strike(u, target, ability, () => finishAction(u));
}

function playerHeal(target) {
  const u = sel();
  if (!u || u.acted || state.busy) return;
  state.busy = true;
  if (state.abilityArmed && u.kind === "healer") {
    u.cooldown = 3;
    for (const ally of alive("player")) if (dist(u, ally) <= 2) healUnit(u, ally, 7);
    banner("RADIANCE", "The lantern light mends every keeper nearby");
  } else healUnit(u, target, statsOf(u).heal);
  later(420, () => finishAction(u));
}

function playerMoveTo(tile) {
  const u = sel();
  if (!u || u.moved || u.acted || state.busy || !state.reach) return false;
  const node = state.reach.get(key(tile.x, tile.y));
  if (!node || (tile.x === u.x && tile.y === u.y)) return false;
  state.preMove = { x: u.x, y: u.y };
  const path = pathTo(state.reach, tile.x, tile.y);
  u.moved = true;
  state.reach = null;
  sfx.move();
  animateMove(u, path, () => {
    log(u.name + " moves to " + terrainAt(state.board, u.x, u.y).name.split(" —")[0].toLowerCase() + ".");
    updateForecast();
  });
  return true;
}

function undoMove() {
  const u = sel();
  if (!u || !state.preMove || u.acted || state.busy) return;
  u.x = state.preMove.x; u.y = state.preMove.y;
  u.px = u.x; u.py = u.y;
  u.moved = false;
  state.preMove = null;
  refreshReach();
  log(u.name + " steps back. Move undone.");
}

// ---------- enemy phase ----------
function enemyPlan(enemy) {
  const reach = reachable(state.board, state.units, enemy);
  let best = null;
  for (const node of reach.values()) {
    for (const target of alive("player")) {
      if (!inRange(enemy, target, node)) continue;
      const probe = { ...enemy, x: node.x, y: node.y };
      const f = forecast(state.board, state.units, probe, target, false);
      let score = f.dmg * f.hit / 100 + (f.lethal ? 40 : 0) + (target.kind === "healer" ? 4 : 0);
      if (statsOf(enemy).splash) {
        score += alive("player").filter((p) => p !== target &&
          Math.abs(p.x - target.x) + Math.abs(p.y - target.y) === 1).length * 3;
      }
      if (terrainAt(state.board, node.x, node.y).cover) score += 1.5;
      if (terrainAt(state.board, node.x, node.y).high) score += 1.5;
      score -= node.cost * 0.15;
      if (!best || score > best.score) best = { node, target, score };
    }
  }
  if (best) return best;
  // no shot available: advance toward the nearest keeper, prefer cover
  let bestNode = null, bestScore = -Infinity;
  for (const node of reach.values()) {
    const nearest = Math.min(...alive("player").map((p) =>
      Math.abs(p.x - node.x) + Math.abs(p.y - node.y)));
    let score = -nearest * 2 - node.cost * 0.1;
    if (terrainAt(state.board, node.x, node.y).cover) score += 1;
    if (score > bestScore) { bestScore = score; bestNode = node; }
  }
  return { node: bestNode, target: null, score: 0 };
}

function endTurn() {
  if (state.phase !== "player" || state.busy || state.screen !== "battle") return;
  state.phase = "enemy";
  state.selectedId = null;
  state.reach = null;
  state.forecast = null;
  banner("ENEMY TURN", "The tide moves against you");
  sfx.enemyTurn();
  log("— Enemy turn —");
  const foes = alive("enemy");
  let i = 0;
  const nextEnemy = () => {
    if (checkEnd()) return;
    if (i >= foes.length) { startPlayerTurn(); return; }
    const enemy = foes[i++];
    if (enemy.dead) { nextEnemy(); return; }
    state.activeEnemyId = enemy.id;
    if (enemy.stunned > 0) {
      enemy.stunned--;
      floater(enemy, "STUNNED — skips", "#ffe08a", 20);
      log(statsOf(enemy).name + " is stunned and loses its turn.");
      later(650, nextEnemy);
      return;
    }
    const plan = enemyPlan(enemy);
    const reach = reachable(state.board, state.units, enemy);
    const path = plan.node ? pathTo(reach, plan.node.x, plan.node.y) : [{ x: enemy.x, y: enemy.y }];
    animateMove(enemy, path, () => {
      state.busy = true;
      const target = plan.target && !plan.target.dead && inRange(enemy, plan.target)
        ? plan.target
        : alive("player").find((p) => inRange(enemy, p));
      if (target) {
        if (enemy.kind === "bellkeeper") sfx.bell();
        strike(enemy, target, false, () => { state.busy = false; later(180, nextEnemy); });
      } else {
        state.busy = false;
        later(220, nextEnemy);
      }
    });
  };
  later(750, nextEnemy);
}

function startPlayerTurn() {
  state.phase = "player";
  state.activeEnemyId = null;
  state.turn++;
  state.stats.turns = state.turn;
  for (const u of state.units) {
    if (u.dead) continue;
    if (u.side === "player") {
      u.acted = false; u.moved = false;
      if (u.cooldown > 0) u.cooldown--;
      if (state.board[u.y][u.x] === "*" && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + 6);
        floater(u, "+6 shrine", "#ffcf7a", 19);
      }
    }
    if (u.slowed > 0) u.slowed--;
  }
  banner("YOUR TURN", "Turn " + state.turn + " — hold the causeway");
  sfx.turn();
  log("— Turn " + state.turn + ": your move —");
  const first = alive("player")[0];
  if (first) selectUnit(first);
  updateForecast();
}

// ---------- input ----------
function handleTile(tile) {
  if (state.screen !== "battle" || state.phase !== "player" || state.busy || state.paused) return;
  const clicked = unitAt(state.units, tile.x, tile.y);
  const u = sel();
  if (u && !u.acted && clicked && clicked.side === "enemy" && inRange(u, clicked)) {
    playerAttack(clicked);
    return;
  }
  if (u && !u.acted && u.kind === "healer" && clicked && clicked.side === "player" &&
      clicked.hp < clicked.maxHp && dist(u, clicked) <= 2) {
    playerHeal(clicked);
    return;
  }
  if (clicked && clicked.side === "player" && !clicked.acted) {
    if (u && u.id !== clicked.id) { selectUnit(clicked); sfx.select(); }
    return;
  }
  if (u && !u.moved && playerMoveTo(tile)) return;
  if (clicked && clicked.side === "enemy") {
    log(statsOf(clicked).name + ": " + statsOf(clicked).blurb);
    sfx.select();
  }
}

function handleButton(id) {
  if (id.startsWith("mission")) { startMission(Number(id.slice(7))); sfx.turn(); return; }
  if (id === "help") { state.helpOpen = !state.helpOpen; return; }
  if (id === "mute") { state.muted = !state.muted; setMuted(state.muted); return; }
  if (id === "pause") { state.paused = !state.paused; return; }
  if (id === "menu") { state.screen = "menu"; state.helpOpen = false; return; }
  if (id === "next") {
    startMission(state.screen === "campaign" ? 0 : Math.min(MISSIONS.length - 1, state.missionIdx + 1));
    return;
  }
  if (id === "retry") { startMission(state.missionIdx); return; }
  if (id === "endturn") { endTurn(); return; }
  if (id === "wait") { const u = sel(); if (u && !u.acted) { log(u.name + " waits, lantern raised."); finishAction(u); } return; }
  if (id === "ability") toggleAbility();
}

function toggleAbility() {
  const u = sel();
  if (!u || u.acted || state.phase !== "player") return;
  if (u.cooldown > 0) { sfx.denied(); log(u.name + "'s ability is ready in " + u.cooldown + " turns."); return; }
  if (u.kind === "healer") { state.abilityArmed = true; playerHeal(u); return; }
  state.abilityArmed = !state.abilityArmed;
  sfx.select();
  log(state.abilityArmed
    ? statsOf(u).ability + " armed — click a target in range."
    : "Ability lowered.");
  updateForecast();
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener("mousemove", (event) => {
  const pos = canvasPos(event);
  state.mouse = pos;
  const tile = pixelToTile(pos.x, pos.y);
  state.hover = tile;
  if (tile) state.cursor = tile;
  updateForecast();
});
canvas.addEventListener("click", (event) => {
  if (state.helpOpen) { state.helpOpen = false; return; }
  const pos = canvasPos(event);
  const button = buttonsFor(state).find((b) => b.enabled !== false &&
    pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h);
  if (button) { handleButton(button.id); return; }
  const tile = pixelToTile(pos.x, pos.y);
  if (tile) handleTile(tile);
});
canvas.addEventListener("contextmenu", (event) => { event.preventDefault(); undoMove(); });

window.addEventListener("keydown", (event) => {
  const k = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(k)) event.preventDefault();
  if (k === "h") { state.helpOpen = !state.helpOpen; return; }
  if (state.helpOpen) { if (k === "escape") state.helpOpen = false; return; }
  if (k === "m") { handleButton("mute"); return; }
  if (state.screen === "menu") {
    if (k === "1" || k === "2" || k === "3") startMission(Number(k) - 1);
    if (k === "enter") startMission(0);
    return;
  }
  if (state.screen === "victory" || state.screen === "campaign") {
    if (k === "enter") handleButton("next");
    return;
  }
  if (state.screen === "defeat") {
    if (k === "r" || k === "enter") startMission(state.missionIdx);
    return;
  }
  if (k === "p") { state.paused = !state.paused; return; }
  if (state.paused) return;
  if (k === "r") { startMission(state.missionIdx); return; }
  if (k === "e") { endTurn(); return; }
  if (k === "q") { toggleAbility(); return; }
  if (k === "escape") { if (state.abilityArmed) { state.abilityArmed = false; updateForecast(); } else undoMove(); return; }
  if (k === "tab") {
    const ready = alive("player").filter((u) => !u.acted);
    if (ready.length) {
      const idx = ready.findIndex((u) => u.id === state.selectedId);
      selectUnit(ready[(idx + 1) % ready.length]);
      sfx.select();
    }
    return;
  }
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    state.cursor = {
      x: Math.max(0, Math.min(11, state.cursor.x + moves[k][0])),
      y: Math.max(0, Math.min(7, state.cursor.y + moves[k][1])),
    };
    state.hover = state.cursor;
    updateForecast();
    return;
  }
  if (k === "enter") { handleTile(state.cursor); return; }
  if (k === " ") { handleButton("wait"); }
});

// ---------- screenshot staging (?shot=...) ----------
// Deterministic scenes of real gameplay states, frozen mid-decision.
function stageShot(name) {
  frozenTime = 4200;
  if (name === "cover") {
    startMission(0);
    state.banner = null;
    const archer = state.units.find((u) => u.kind === "archer");
    const husk = state.units.find((u) => u.kind === "husk");
    // walk the party into a readable mid-battle line
    const spots = { warden: [5, 3], archer: [4, 2], mage: [4, 5], healer: [3, 4], scout: [6, 6] };
    for (const u of alive("player")) { const [x, y] = spots[u.kind]; u.x = x; u.y = y; u.px = x; u.py = y; }
    const foeSpots = [[7, 2], [8, 4], [9, 3], [8, 6], [7, 5], [10, 1]];
    alive("enemy").forEach((u, i) => { u.x = foeSpots[i][0]; u.y = foeSpots[i][1]; u.px = u.x; u.py = u.y; });
    husk.hp = 13;
    state.turn = 3;
    selectUnit(archer);
    state.hover = { x: husk.x, y: husk.y };
    state.cursor = state.hover;
    log("Reedbed cover cuts Sella to 55% — Pinning Shot (Q) would ignore it.");
    updateForecast();
  } else if (name === "splash") {
    startMission(1);
    state.banner = null;
    const mage = state.units.find((u) => u.kind === "mage");
    const spots = { warden: [5, 3], archer: [3, 1], mage: [6, 4], healer: [4, 5], scout: [6, 2] };
    for (const u of alive("player")) { const [x, y] = spots[u.kind]; u.x = x; u.y = y; u.px = x; u.py = y; }
    const foeSpots = [[8, 4], [8, 3], [9, 4], [8, 5], [11, 6], [7, 1], [10, 2]];
    alive("enemy").forEach((u, i) => { u.x = foeSpots[i][0]; u.y = foeSpots[i][1]; u.px = u.x; u.py = u.y; });
    const wraith = state.units.find((u) => u.kind === "wraith");
    wraith.hp = 11;
    state.units.find((u) => u.kind === "warden").hp = 21;
    state.turn = 4;
    selectUnit(mage);
    state.abilityArmed = true;
    state.hover = { x: 8, y: 4 };
    state.cursor = state.hover;
    log("Ivo arms Tide Surge — the splash will catch three foes at once.");
    updateForecast();
  } else if (name === "boss") {
    startMission(2);
    state.banner = null;
    const healer = state.units.find((u) => u.kind === "healer");
    const spots = { warden: [6, 3], archer: [5, 1], mage: [5, 5], healer: [6, 5], scout: [7, 2] };
    for (const u of alive("player")) {
      const [x, y] = spots[u.kind]; u.x = x; u.y = y; u.px = x; u.py = y;
    }
    state.units.find((u) => u.kind === "warden").hp = 14;
    state.units.find((u) => u.kind === "scout").hp = 9;
    const boss = state.units.find((u) => u.kind === "bellkeeper");
    boss.x = 9; boss.y = 3; boss.px = 9; boss.py = 3; boss.hp = 34;
    const foeSpots = [[8, 1], [8, 5], [8, 2], [11, 6], [8, 6], [10, 6]];
    let foeIdx = 0;
    for (const u of alive("enemy")) {
      if (u.kind === "bellkeeper") continue;
      const spot = foeSpots[foeIdx++];
      u.x = spot[0]; u.y = spot[1]; u.px = u.x; u.py = u.y;
    }
    state.turn = 6;
    selectUnit(healer);
    const warden = state.units.find((u) => u.kind === "warden");
    state.hover = { x: warden.x, y: warden.y };
    state.cursor = state.hover;
    log("The Bellkeeper tolls. Maren mends Bram before the next ring.");
    updateForecast();
  } else if (name === "victory") {
    startMission(2);
    state.banner = null;
    for (const u of alive("enemy")) { u.dead = true; u.hp = 0; }
    const spots = { warden: [6, 3], archer: [5, 2], mage: [5, 5], healer: [6, 5], scout: [7, 3] };
    for (const u of alive("player")) { const [x, y] = spots[u.kind]; u.x = x; u.y = y; u.px = x; u.py = y; }
    state.hover = null;
    state.units.find((u) => u.kind === "warden").hp = 18;
    state.units.find((u) => u.kind === "scout").hp = 12;
    state.turn = 8;
    state.stats = { turns: 8, kills: 7, dealt: 168, taken: 74, healed: 41 };
    state.screen = "campaign";
    log("The Bellkeeper is defeated. The causeway holds.");
  }
}

// ---------- main loop ----------
function frame() {
  const t = now();
  if (!state.paused) {
    const due = queue.filter((q) => q.at <= t);
    queue = queue.filter((q) => q.at > t);
    for (const q of due) q.run();
    for (const u of state.units) if (u.flash > 0) u.flash--;
    state.floaters = state.floaters.filter((f) => t - f.t0 < 1150);
    state.particles = state.particles.filter((p) => t - p.t0 < p.dur + 50);
    state.projectiles = state.projectiles.filter((p) => t - p.t0 < p.dur + 30);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 0.04);
  }
  draw(ctx, state, t);
  requestAnimationFrame(frame);
}

if (shot) stageShot(shot);
window.__tidebound = state; // playtest hook: read-only inspection
requestAnimationFrame(frame);
