// Tidebound Tactics — all drawing. A night-sea causeway: deep teal water,
// amber lantern light, parchment panels. One bold thing (the lantern road),
// everything else quiet and legible: big HP numbers, tabular figures,
// range overlays that tint tiles without hiding the board under them.

import { COLS, ROWS, MISSIONS, TERRAIN, statsOf } from "./data.js";
import { attackRing, key, terrainAt } from "./tactics.js";

export const W = 1280, H = 720;
export const BOARD = { x: 34, y: 104, tile: 64 };
BOARD.w = COLS * BOARD.tile;
BOARD.h = ROWS * BOARD.tile;
export const PANEL = { x: 826, y: 104, w: 420, h: 512 };

const INK = "#f4e8cf";
const DIM = "#b9c8c4";
const AMBER = "#f2b04a";
const JADE = "#3ec6a7";
const CORAL = "#e4573d";
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Trebuchet MS', 'Segoe UI', Verdana, sans-serif";

export function tileCenter(x, y) {
  return { x: BOARD.x + x * BOARD.tile + BOARD.tile / 2, y: BOARD.y + y * BOARD.tile + BOARD.tile / 2 };
}
export function pixelToTile(px, py) {
  const x = Math.floor((px - BOARD.x) / BOARD.tile);
  const y = Math.floor((py - BOARD.y) / BOARD.tile);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

export function buttonsFor(state) {
  const b = [];
  if (state.screen === "menu") {
    MISSIONS.forEach((m, i) => b.push({ id: "mission" + i, x: 250, y: 300 + i * 92, w: 780, h: 78, label: m.title }));
    b.push({ id: "help", x: 520, y: 592, w: 240, h: 48, label: "How to play (H)" });
    return b;
  }
  if (state.screen === "victory" || state.screen === "campaign") {
    b.push({ id: "next", x: 470, y: 500, w: 340, h: 56, label: state.screen === "campaign" ? "Play again (Enter)" : "Next mission (Enter)" });
    b.push({ id: "menu", x: 520, y: 570, w: 240, h: 44, label: "Mission list" });
    return b;
  }
  if (state.screen === "defeat") {
    b.push({ id: "retry", x: 470, y: 500, w: 340, h: 56, label: "Retry mission (R)" });
    b.push({ id: "menu", x: 520, y: 570, w: 240, h: 44, label: "Mission list" });
    return b;
  }
  const sel = state.units.find((u) => u.id === state.selectedId);
  const canAct = state.phase === "player" && sel && !sel.acted && !state.busy;
  b.push({ id: "ability", x: PANEL.x + 18, y: 470, w: 186, h: 52, enabled: canAct && sel.cooldown === 0,
    label: sel ? "Q  " + statsOf(sel).ability + (sel.cooldown ? " (" + sel.cooldown + ")" : "") : "Q  Ability" });
  b.push({ id: "wait", x: PANEL.x + 216, y: 470, w: 186, h: 52, enabled: canAct, label: "Wait (Space)" });
  b.push({ id: "endturn", x: PANEL.x + 18, y: 534, w: 384, h: 62, enabled: state.phase === "player" && !state.busy,
    label: state.phase === "player" ? "END TURN  (E)" : "ENEMY TURN…" });
  b.push({ id: "help", x: 34, y: 640, w: 120, h: 44, label: "Help (H)" });
  b.push({ id: "mute", x: 166, y: 640, w: 120, h: 44, label: state.muted ? "Unmute (M)" : "Mute (M)" });
  b.push({ id: "pause", x: 298, y: 640, w: 120, h: 44, label: state.paused ? "Resume (P)" : "Pause (P)" });
  b.push({ id: "menu", x: 430, y: 640, w: 140, h: 44, label: "Missions" });
  return b;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, s, x, y, size, color = INK, font = SANS, weight = 600, align = "left") {
  ctx.fillStyle = color;
  ctx.font = weight + " " + size + "px " + font;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y);
}
function hash(x, y, n) {
  let h = (x * 374761393 + y * 668265263 + n * 974634) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return ((h * 1274126177) >>> 0) / 4294967296;
}

function drawBackdrop(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0a2530");
  g.addColorStop(0.55, "#0d2b33");
  g.addColorStop(1, "#071a21");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // far stars over the sea
  for (let i = 0; i < 46; i++) {
    const x = hash(i, 3, 1) * W, y = hash(i, 7, 2) * 90;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(time / 900 + i));
    ctx.fillStyle = "#ffe9bb";
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawTerrain(ctx, state, time) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = BOARD.x + x * BOARD.tile, py = BOARD.y + y * BOARD.tile, t = BOARD.tile;
    const kind = state.board[y][x];
    const v = hash(x, y, 5);
    if (kind === "~") {
      ctx.fillStyle = v > 0.5 ? "#11404f" : "#0f3846";
      ctx.fillRect(px, py, t, t);
      ctx.strokeStyle = "rgba(140,210,220,0.35)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const wy = py + 18 + i * 26 + Math.sin(time / 700 + x + i * 2) * 2;
        ctx.beginPath();
        ctx.moveTo(px + 8 + v * 10, wy);
        ctx.quadraticCurveTo(px + 24, wy - 5, px + 40, wy);
        ctx.quadraticCurveTo(px + 50, wy + 4, px + 58, wy);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = (x + y) % 2 ? "#8a7a5c" : "#97855f";
      if (kind === "f") ctx.fillStyle = (x + y) % 2 ? "#4d6b4a" : "#557550";
      if (kind === "^") ctx.fillStyle = "#a08a63";
      if (kind === "#") ctx.fillStyle = "#5c666d";
      ctx.fillRect(px, py, t, t);
      ctx.strokeStyle = "rgba(20,30,28,0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
      if (kind === ".") {
        ctx.fillStyle = "rgba(60,48,30,0.25)";
        ctx.beginPath(); ctx.ellipse(px + 14 + v * 36, py + 16 + v * 30, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
      }
      if (kind === "f") {
        ctx.strokeStyle = "#2e4d2c"; ctx.lineWidth = 3; ctx.lineCap = "round";
        for (let i = 0; i < 5; i++) {
          const rx = px + 10 + hash(x, y, i) * 44;
          const sway = Math.sin(time / 800 + x * 2 + i) * 3;
          ctx.beginPath(); ctx.moveTo(rx, py + 56);
          ctx.quadraticCurveTo(rx + sway, py + 34, rx + sway * 2, py + 14 + hash(x, y, i + 9) * 12); ctx.stroke();
        }
        ctx.fillStyle = "#c9a86a";
        for (let i = 0; i < 3; i++) ctx.fillRect(px + 14 + hash(x, y, i + 20) * 36, py + 12 + hash(x, y, i + 30) * 10, 4, 9);
      }
      if (kind === "^") {
        ctx.fillStyle = "rgba(255,240,200,0.5)";
        ctx.beginPath();
        ctx.moveTo(px + 8, py + 54); ctx.lineTo(px + 32, py + 18); ctx.lineTo(px + 56, py + 54);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#6e5a38"; ctx.lineWidth = 2; ctx.stroke();
        text(ctx, "▲", px + 32, py + 42, 15, "#5c4a26", SANS, 800, "center");
      }
      if (kind === "#") {
        ctx.fillStyle = "#79838b";
        ctx.beginPath();
        ctx.moveTo(px + 8, py + 54); ctx.lineTo(px + 18, py + 20); ctx.lineTo(px + 38, py + 10);
        ctx.lineTo(px + 56, py + 34); ctx.lineTo(px + 54, py + 54); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#39424a"; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.beginPath(); ctx.moveTo(px + 20, py + 22); ctx.lineTo(px + 36, py + 14); ctx.stroke();
      }
      if (kind === "*") {
        const glow = ctx.createRadialGradient(px + 32, py + 30, 2, px + 32, py + 30, 34);
        glow.addColorStop(0, "rgba(255,205,110,0.75)");
        glow.addColorStop(1, "rgba(255,205,110,0)");
        ctx.fillStyle = glow; ctx.fillRect(px - 4, py - 4, t + 8, t + 8);
        ctx.strokeStyle = "#4a3520"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(px + 32, py + 58); ctx.lineTo(px + 32, py + 22); ctx.stroke();
        ctx.fillStyle = "#ffcf7a"; rr(ctx, px + 22, py + 10, 20, 24, 4); ctx.fill();
        ctx.strokeStyle = "#7c4a12"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#fff3d0";
        ctx.beginPath(); ctx.arc(px + 32, py + 22, 5 + Math.sin(time / 300 + x) * 1, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.strokeStyle = "#2a1f12"; ctx.lineWidth = 4;
  ctx.strokeRect(BOARD.x - 2, BOARD.y - 2, BOARD.w + 4, BOARD.h + 4);
}

function drawOverlays(ctx, state, time) {
  const sel = state.units.find((u) => u.id === state.selectedId);
  if (!sel || sel.dead || state.phase !== "player") return;
  const pulse = 0.5 + 0.18 * Math.sin(time / 260);
  // attack ring first (red), move tiles over it (blue) — both stay visible
  for (const t of attackRing(sel)) {
    const px = BOARD.x + t.x * BOARD.tile, py = BOARD.y + t.y * BOARD.tile;
    ctx.fillStyle = "rgba(228,87,61," + (0.30 * pulse + 0.16) + ")";
    ctx.fillRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4);
    ctx.strokeStyle = "rgba(255,120,90,0.8)"; ctx.lineWidth = 2;
    ctx.strokeRect(px + 3, py + 3, BOARD.tile - 6, BOARD.tile - 6);
  }
  if (state.reach && !sel.moved) {
    for (const node of state.reach.values()) {
      if (node.x === sel.x && node.y === sel.y) continue;
      const px = BOARD.x + node.x * BOARD.tile, py = BOARD.y + node.y * BOARD.tile;
      ctx.fillStyle = "rgba(64,150,255," + (0.38 * pulse + 0.2) + ")";
      ctx.fillRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4);
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath(); ctx.arc(px + 32, py + 32, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // heal targets glow green for the Lantern Keeper
  if (sel.kind === "healer") {
    for (const u of state.units) {
      if (u.dead || u.side !== "player" || u.hp >= u.maxHp) continue;
      const d = Math.abs(u.x - sel.x) + Math.abs(u.y - sel.y);
      if (d > 2) continue;
      const c = tileCenter(u.x, u.y);
      ctx.strokeStyle = "#7dff9a"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(c.x, c.y, 27 + Math.sin(time / 240) * 2, 0, Math.PI * 2); ctx.stroke();
      text(ctx, "+", c.x + 20, c.y - 22, 24, "#7dff9a", SANS, 900, "center");
    }
  }
  // targetable enemies get a white-hot frame
  for (const u of state.units) {
    if (u.dead || u.side !== "enemy") continue;
    const s = statsOf(sel);
    const d = Math.abs(u.x - sel.x) + Math.abs(u.y - sel.y);
    if (d < s.minRange || d > s.maxRange) continue;
    const px = BOARD.x + u.x * BOARD.tile, py = BOARD.y + u.y * BOARD.tile;
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 3;
    const m = 6, l = 14;
    ctx.beginPath();
    ctx.moveTo(px + m, py + m + l); ctx.lineTo(px + m, py + m); ctx.lineTo(px + m + l, py + m);
    ctx.moveTo(px + 64 - m - l, py + m); ctx.lineTo(px + 64 - m, py + m); ctx.lineTo(px + 64 - m, py + m + l);
    ctx.moveTo(px + 64 - m, py + 64 - m - l); ctx.lineTo(px + 64 - m, py + 64 - m); ctx.lineTo(px + 64 - m - l, py + 64 - m);
    ctx.moveTo(px + m + l, py + 64 - m); ctx.lineTo(px + m, py + 64 - m); ctx.lineTo(px + m, py + 64 - m - l);
    ctx.stroke();
  }
  const c = tileCenter(sel.x, sel.y);
  ctx.strokeStyle = "#ffe08a"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(c.x, c.y, 29, 0, Math.PI * 2); ctx.stroke();
}

function drawUnitBody(ctx, u, cx, cy, time) {
  const s = statsOf(u);
  const bob = Math.sin(time / 420 + u.id * 1.7) * 1.6;
  const big = u.kind === "brute" ? 1.18 : u.kind === "bellkeeper" ? 1.3 : 1;
  ctx.save();
  ctx.translate(cx + (u.lungeX || 0), cy + bob + (u.lungeY || 0));
  ctx.scale(big, big);
  // shadow + team ring
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath(); ctx.ellipse(0, 22, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.side === "player" ? JADE : CORAL;
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.ellipse(0, 21, 20, 7, 0, 0, Math.PI * 2); ctx.stroke();
  const body = u.flash > 0 ? "#ffffff" : s.color;
  const dark = s.dark;
  ctx.lineCap = "round";
  if (u.kind === "skitter") {
    ctx.strokeStyle = dark; ctx.lineWidth = 4;
    for (const dir of [-1, 1]) for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(dir * 8, 4 + i * 6);
      ctx.lineTo(dir * 24, -4 + i * 9); ctx.lineTo(dir * 27, 12 + i * 6); ctx.stroke();
    }
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 4, 15, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(-5, 0, 3.4, 0, Math.PI * 2); ctx.arc(5, 0, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#20140a";
    ctx.beginPath(); ctx.arc(-5, 0, 1.7, 0, Math.PI * 2); ctx.arc(5, 0, 1.7, 0, Math.PI * 2); ctx.fill();
  } else if (u.kind === "wraith" || u.kind === "bellkeeper") {
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-15, 20);
    ctx.quadraticCurveTo(-18, -16, 0, -20);
    ctx.quadraticCurveTo(18, -16, 15, 20);
    ctx.lineTo(8, 13); ctx.lineTo(2, 20); ctx.lineTo(-4, 13); ctx.lineTo(-10, 20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#101c26";
    ctx.beginPath(); ctx.arc(-6, -8, 3.6, 0, Math.PI * 2); ctx.arc(6, -8, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd76a";
    ctx.beginPath(); ctx.arc(-6, -8, 1.5, 0, Math.PI * 2); ctx.arc(6, -8, 1.5, 0, Math.PI * 2); ctx.fill();
    if (u.kind === "bellkeeper") {
      ctx.fillStyle = "#f2b04a";
      ctx.beginPath();
      ctx.moveTo(-9, 16); ctx.quadraticCurveTo(-9, 2, 0, 0); ctx.quadraticCurveTo(9, 2, 9, 16);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#7c4a12"; ctx.fillRect(-11, 15, 22, 4);
      ctx.beginPath(); ctx.arc(0, 22, 3.4, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // cloak / torso
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-14, 21); ctx.quadraticCurveTo(-15, -4, -8, -10);
    ctx.lineTo(8, -10); ctx.quadraticCurveTo(15, -4, 14, 21);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-14, 12, 28, 5);
    // head
    ctx.fillStyle = u.side === "player" ? "#f2c99a" : "#c9b8a3";
    ctx.beginPath(); ctx.arc(0, -16, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#20140a";
    ctx.beginPath(); ctx.arc(-3.4, -16, 1.5, 0, Math.PI * 2); ctx.arc(3.4, -16, 1.5, 0, Math.PI * 2); ctx.fill();
    if (u.side === "enemy") {
      ctx.strokeStyle = "#20140a"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-6, -21); ctx.lineTo(-1, -18.4); ctx.moveTo(6, -21); ctx.lineTo(1, -18.4); ctx.stroke();
    }
  }
  // class gear — silhouette is the class
  ctx.strokeStyle = dark; ctx.fillStyle = dark; ctx.lineWidth = 3.4;
  if (u.kind === "warden") {
    ctx.fillStyle = "#d8e2e0";
    ctx.beginPath();
    ctx.moveTo(-22, -12); ctx.lineTo(-8, -12); ctx.lineTo(-8, 8);
    ctx.quadraticCurveTo(-15, 18, -22, 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#7c8a86"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(-15, -2, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#e8eef0"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(14, 10); ctx.lineTo(24, -16); ctx.stroke();
  } else if (u.kind === "archer") {
    ctx.strokeStyle = "#6e4a22"; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.arc(16, -2, 17, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = "#f4e8cf"; ctx.lineWidth = 1.6;
    const bx = 16 + Math.cos(1.25) * 17, by = Math.sin(1.25) * 17;
    ctx.beginPath(); ctx.moveTo(bx, -by); ctx.lineTo(bx, by); ctx.stroke();
    ctx.fillStyle = "#4d6b4a";
    ctx.beginPath(); ctx.moveTo(-10, -20); ctx.quadraticCurveTo(0, -30, 10, -20); ctx.lineTo(6, -16); ctx.lineTo(-6, -16); ctx.closePath(); ctx.fill();
  } else if (u.kind === "mage" || u.kind === "wraith") {
    ctx.strokeStyle = "#5c4020"; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(16, 20); ctx.lineTo(19, -18); ctx.stroke();
    const glow = ctx.createRadialGradient(19, -22, 1, 19, -22, 13);
    glow.addColorStop(0, "rgba(160,220,255,0.95)"); glow.addColorStop(1, "rgba(90,169,230,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(19, -22, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#bfe6ff"; ctx.beginPath(); ctx.arc(19, -22, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1d4e79";
    ctx.beginPath(); ctx.moveTo(-11, -19); ctx.lineTo(0, -34); ctx.lineTo(11, -19); ctx.closePath(); ctx.fill();
  } else if (u.kind === "healer") {
    ctx.strokeStyle = "#5c4020"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(14, 20); ctx.lineTo(17, -14); ctx.stroke();
    const glow = ctx.createRadialGradient(17, -20, 1, 17, -20, 16);
    glow.addColorStop(0, "rgba(255,214,120,0.95)"); glow.addColorStop(1, "rgba(255,190,80,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(17, -20, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffcf7a"; rr(ctx, 10, -29, 14, 17, 3); ctx.fill();
    ctx.strokeStyle = "#7c4a12"; ctx.lineWidth = 2; ctx.stroke();
  } else if (u.kind === "scout") {
    ctx.fillStyle = "#4a2a6b";
    ctx.beginPath(); ctx.moveTo(-10, -14); ctx.quadraticCurveTo(0, -30, 11, -14);
    ctx.quadraticCurveTo(0, -9, -10, -14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#e8eef0"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(13, 6); ctx.lineTo(23, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-13, 6); ctx.lineTo(-22, -4); ctx.stroke();
  } else if (u.kind === "husk" || u.kind === "brute") {
    ctx.strokeStyle = dark; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-24, 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(24, 12); ctx.stroke();
    ctx.strokeStyle = "#e8dcc4"; ctx.lineWidth = 2.4;
    for (const dir of [-1, 1]) for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(dir * 24 + i * 3, 12); ctx.lineTo(dir * 27 + i * 4, 19); ctx.stroke();
    }
    if (u.kind === "brute") {
      ctx.fillStyle = "#8a97a3"; rr(ctx, -17, -12, 34, 12, 4); ctx.fill();
      ctx.fillStyle = "#f2b04a"; ctx.beginPath(); ctx.arc(0, -6, 4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (u.kind === "spitter") {
    ctx.fillStyle = "#ffd3de";
    ctx.beginPath(); ctx.ellipse(0, -4, 10, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#a63d5c";
    ctx.beginPath(); ctx.arc(0, -13, 4.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawUnits(ctx, state, time) {
  const sorted = [...state.units].filter((u) => !u.dead).sort((a, b) => a.py - b.py);
  for (const u of sorted) {
    const cx = BOARD.x + u.px * BOARD.tile + 32;
    const cy = BOARD.y + u.py * BOARD.tile + 34;
    if (u.acted && u.side === "player") ctx.globalAlpha = 0.55;
    drawUnitBody(ctx, u, cx, cy, time);
    ctx.globalAlpha = 1;
    // HP bar + number, readable at thumbnail size
    const bw = 52, bx = cx - bw / 2, by = cy - 44;
    ctx.fillStyle = "rgba(8,18,22,0.85)"; rr(ctx, bx - 2, by - 2, bw + 4, 15, 4); ctx.fill();
    ctx.fillStyle = "#3a2a2a"; ctx.fillRect(bx, by, bw, 11);
    const frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = u.side === "player" ? (frac > 0.35 ? "#46d98a" : "#ffb04a") : "#ff6a4d";
    ctx.fillRect(bx, by, bw * frac, 11);
    text(ctx, u.hp + "/" + u.maxHp, cx, by + 6, 11.5, "#fff", SANS, 800, "center");
    if (u.stunned > 0) text(ctx, "★ STUNNED", cx, cy + 40, 12, "#ffe08a", SANS, 900, "center");
    else if (u.slowed > 0) text(ctx, "SLOWED", cx, cy + 40, 11, "#bfe6ff", SANS, 900, "center");
    if (u.acted && u.side === "player") text(ctx, "done", cx, cy + 40, 11, DIM, SANS, 700, "center");
  }
}

function drawTurnOrder(ctx, state) {
  text(ctx, "TURN ORDER", 34, 30, 14, AMBER, SANS, 900);
  const order = [...state.units].filter((u) => !u.dead).sort((a, b) => {
    const rank = (u) => (u.side === "player" ? (u.acted ? 2 : 0) : 1);
    return rank(a) - rank(b) || a.id - b.id;
  });
  let x = 34;
  for (const u of order) {
    const s = statsOf(u);
    const active = u.id === state.selectedId || u.id === state.activeEnemyId;
    ctx.fillStyle = active ? "#ffe08a" : "rgba(244,232,207,0.14)";
    rr(ctx, x, 44, 62, 44, 9); ctx.fill();
    ctx.strokeStyle = u.side === "player" ? JADE : CORAL; ctx.lineWidth = active ? 4 : 2.5;
    rr(ctx, x, 44, 62, 44, 9); ctx.stroke();
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(x + 17, 62, 11, 0, Math.PI * 2); ctx.fill();
    text(ctx, (u.side === "player" ? u.name : s.name)[0], x + 17, 63, 13, "#10202a", SANS, 900, "center");
    text(ctx, u.hp + " HP", x + 42, 56, 12.5, active ? "#10202a" : INK, SANS, 800, "center");
    text(ctx, u.side === "player" ? (u.acted ? "done" : "ready") : "enemy", x + 42, 74, 11, active ? "#5c4a26" : DIM, SANS, 700, "center");
    x += 68;
    if (x > 800) break;
  }
  const mission = MISSIONS[state.missionIdx];
  text(ctx, mission.title, 1246, 28, 19, INK, SERIF, 700, "right");
  text(ctx, "Turn " + state.turn + "  ·  " +
    (state.phase === "player" ? "YOUR MOVE" : "ENEMY TURN") +
    "  ·  foes left " + state.units.filter((u) => u.side === "enemy" && !u.dead).length,
    1246, 58, 16, state.phase === "player" ? JADE : CORAL, SANS, 900, "right");
  text(ctx, mission.brief, 1246, 82, 13.5, DIM, SANS, 600, "right");
}

function drawPanel(ctx, state) {
  ctx.fillStyle = "rgba(16,38,46,0.92)";
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14); ctx.fill();
  ctx.strokeStyle = "rgba(242,176,74,0.55)"; ctx.lineWidth = 2;
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14); ctx.stroke();
  const sel = state.units.find((u) => u.id === state.selectedId);
  const hoverUnit = state.hover ? state.units.find((u) => !u.dead && u.x === state.hover.x && u.y === state.hover.y) : null;
  const focus = hoverUnit || sel;
  let y = PANEL.y + 34;
  if (focus) {
    const s = statsOf(focus);
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(PANEL.x + 40, y + 8, 22, 0, Math.PI * 2); ctx.fill();
    text(ctx, (focus.side === "player" ? focus.name : s.name)[0], PANEL.x + 40, y + 9, 22, "#10202a", SERIF, 900, "center");
    text(ctx, focus.side === "player" ? focus.name + " the " + s.name : s.name, PANEL.x + 76, y, 23, INK, SERIF, 700);
    text(ctx, s.role + "  ·  HP " + focus.hp + "/" + focus.maxHp, PANEL.x + 76, y + 27, 15.5,
      focus.side === "player" ? JADE : CORAL, SANS, 800);
    y += 56;
    const range = s.minRange === s.maxRange ? s.minRange : s.minRange + "–" + s.maxRange;
    const stats = [
      ["Move", s.move], ["Range", range], ["Damage", s.dmg],
      ["Hit", s.hit + "%"], ["Crit", s.crit + "%"],
      [focus.side === "player" ? "Ability" : "Threat", focus.side === "player" ? (focus.cooldown ? "in " + focus.cooldown : "ready") : (s.boss ? "BOSS" : "—")],
    ];
    stats.forEach(([label, value], i) => {
      const sx = PANEL.x + 18 + (i % 3) * 130;
      const sy = y + Math.floor(i / 3) * 52;
      ctx.fillStyle = "rgba(244,232,207,0.09)";
      rr(ctx, sx, sy, 120, 44, 8); ctx.fill();
      text(ctx, label, sx + 60, sy + 13, 12, DIM, SANS, 700, "center");
      text(ctx, String(value), sx + 60, sy + 32, 18, INK, SANS, 900, "center");
    });
    y += 106;
    text(ctx, s.blurb, PANEL.x + 20, y, 14.5, DIM, SANS, 600);
    y += 22;
    if (focus.side === "player") {
      text(ctx, "Ability: " + s.ability + " — " + s.abilityText, PANEL.x + 20, y, 14.5, AMBER, SANS, 700);
      y += 24;
    }
  } else {
    text(ctx, "Select a keeper", PANEL.x + 20, y + 10, 24, INK, SERIF, 700);
    y += 60;
  }
  // damage forecast — the decision, spelled out before you commit
  const f = state.forecast;
  if (f && sel) {
    ctx.fillStyle = "rgba(228,87,61,0.16)";
    rr(ctx, PANEL.x + 18, y, PANEL.w - 36, 94, 10); ctx.fill();
    ctx.strokeStyle = CORAL; ctx.lineWidth = 2;
    rr(ctx, PANEL.x + 18, y, PANEL.w - 36, 94, 10); ctx.stroke();
    text(ctx, "FORECAST  " + sel.name + " → " + f.targetName, PANEL.x + 34, y + 18, 16, "#ffb59d", SANS, 900);
    text(ctx, f.dmg + (f.strikes > 1 ? " ×" + f.strikes : "") + " dmg", PANEL.x + 34, y + 48, 27, "#fff", SANS, 900);
    text(ctx, f.hit + "% hit · " + f.crit + "% crit", PANEL.x + 190, y + 48, 18, INK, SANS, 800);
    const bits = [];
    if (f.lethal) bits.push("LETHAL");
    if (f.counter) bits.push("counter " + f.counter + " dmg");
    if (f.notes.length) bits.push(f.notes.join(" · "));
    text(ctx, bits.join("  ·  ") || "clean shot", PANEL.x + 34, y + 78, 14, f.lethal ? "#7dff9a" : DIM, SANS, 700);
    y += 104;
  } else if (state.healForecast && sel) {
    ctx.fillStyle = "rgba(70,217,138,0.15)";
    rr(ctx, PANEL.x + 18, y, PANEL.w - 36, 72, 10); ctx.fill();
    ctx.strokeStyle = "#46d98a"; ctx.lineWidth = 2;
    rr(ctx, PANEL.x + 18, y, PANEL.w - 36, 72, 10); ctx.stroke();
    text(ctx, "MEND  " + state.healForecast.name + "  +" + state.healForecast.amount + " HP",
      PANEL.x + 34, y + 26, 19, "#a8ffc4", SANS, 900);
    text(ctx, "Click the ally to heal instead of attacking.", PANEL.x + 34, y + 52, 14, DIM, SANS, 600);
    y += 84;
  } else {
    text(ctx, sel && !sel.acted
      ? (sel.moved ? "Click a framed enemy to attack, or Wait." : "Blue = move · Red = attack range. Click blue to move.")
      : "Tab cycles keepers. Hover any unit to inspect it.",
      PANEL.x + 20, y + 12, 14.5, DIM, SANS, 600);
    y += 40;
  }
  // legend
  const legend = [["#4096ff", "move"], ["#e4573d", "attack range"], ["#46d98a", "heal"], ["#f2b04a", "shrine / high ground"]];
  let lx = PANEL.x + 20;
  for (const [color, label] of legend) {
    ctx.fillStyle = color; rr(ctx, lx, 442, 16, 16, 4); ctx.fill();
    text(ctx, label, lx + 21, 451, 12.5, DIM, SANS, 700);
    lx += 30 + label.length * 7.2;
  }
}

function drawButtons(ctx, state) {
  for (const b of buttonsFor(state)) {
    if (state.screen === "menu" && b.id.startsWith("mission")) continue; // cards draw themselves
    const enabled = b.enabled !== false;
    const hot = state.mouse && state.mouse.x >= b.x && state.mouse.x <= b.x + b.w &&
      state.mouse.y >= b.y && state.mouse.y <= b.y + b.h;
    const primary = b.id === "endturn" || b.id === "next" || b.id === "retry";
    ctx.fillStyle = !enabled ? "rgba(90,100,100,0.35)"
      : primary ? (hot ? "#ffc46a" : AMBER)
      : hot ? "rgba(244,232,207,0.28)" : "rgba(244,232,207,0.13)";
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = primary ? "#7c4a12" : "rgba(244,232,207,0.4)";
    ctx.lineWidth = 2; rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, primary ? 21 : 16,
      !enabled ? "#8fa3a0" : primary ? "#2a1a08" : INK, SANS, 900, "center");
  }
}

function drawLog(ctx, state) {
  ctx.fillStyle = "rgba(10,28,36,0.88)";
  rr(ctx, 592, 632, 654, 72, 10); ctx.fill();
  ctx.strokeStyle = "rgba(244,232,207,0.25)"; ctx.lineWidth = 1.5;
  rr(ctx, 592, 632, 654, 72, 10); ctx.stroke();
  state.log.slice(-3).forEach((line, i) => {
    text(ctx, line, 612, 650 + i * 20, 14.5, i === 2 ? INK : DIM, SANS, i === 2 ? 700 : 600);
  });
  if (state.hover && state.board[state.hover.y]) {
    const t = terrainAt(state.board, state.hover.x, state.hover.y);
    text(ctx, t.name, 612, 632 - 14, 13.5, AMBER, SANS, 800);
  }
}

function drawFx(ctx, state, time) {
  for (const p of state.projectiles) {
    const t = Math.min(1, (time - p.t0) / p.dur);
    const x = p.x0 + (p.x1 - p.x0) * t;
    const y = p.y0 + (p.y1 - p.y0) * t - Math.sin(t * Math.PI) * 46;
    ctx.strokeStyle = p.color; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x - (p.x1 - p.x0) * 0.06, y + 8); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(x, y, p.big ? 8 : 5, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of state.particles) {
    const t = (time - p.t0) / p.dur;
    if (t > 1) continue;
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x + p.vx * t * 60, p.y + p.vy * t * 60 + t * t * 40, p.r * (1 - t * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    const t = (time - f.t0) / 1100;
    if (t > 1) continue;
    ctx.globalAlpha = 1 - t * t;
    text(ctx, f.text, f.x, f.y - t * 44, f.size || 24, f.color, SANS, 900, "center");
  }
  ctx.globalAlpha = 1;
  if (state.banner && time < state.banner.until) {
    const remain = (state.banner.until - time) / 1400;
    ctx.globalAlpha = Math.min(1, remain * 2);
    ctx.fillStyle = "rgba(7,20,26,0.72)";
    rr(ctx, 240, 300, 560, 92, 16); ctx.fill();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2.5; rr(ctx, 240, 300, 560, 92, 16); ctx.stroke();
    text(ctx, state.banner.title, 520, 332, 40, INK, SERIF, 900, "center");
    text(ctx, state.banner.sub, 520, 366, 17, AMBER, SANS, 800, "center");
    ctx.globalAlpha = 1;
  }
}

function drawMenu(ctx, state, time) {
  drawBackdrop(ctx, time);
  // a causeway strip with lanterns across the middle distance
  ctx.fillStyle = "#14333f"; ctx.fillRect(0, 210, W, 46);
  for (let i = 0; i < 9; i++) {
    const x = 90 + i * 140;
    const glow = ctx.createRadialGradient(x, 222, 2, x, 222, 42);
    glow.addColorStop(0, "rgba(255,205,110,0.8)"); glow.addColorStop(1, "rgba(255,205,110,0)");
    ctx.fillStyle = glow; ctx.fillRect(x - 44, 178, 88, 88);
    ctx.fillStyle = "#ffcf7a"; rr(ctx, x - 8, 208, 16, 22, 4); ctx.fill();
  }
  text(ctx, "TIDEBOUND TACTICS", 640, 104, 72, INK, SERIF, 900, "center");
  text(ctx, "Hold the lantern causeway. Five keepers, three missions, one drowned bell.",
    640, 156, 21, AMBER, SANS, 700, "center");
  text(ctx, "Turn-based grid tactics — move in blue, strike in red, read the forecast, end the turn.",
    640, 186, 16.5, DIM, SANS, 600, "center");
  MISSIONS.forEach((m, i) => {
    const b = buttonsFor(state).find((x) => x.id === "mission" + i);
    const hot = state.mouse && state.mouse.x >= b.x && state.mouse.x <= b.x + b.w &&
      state.mouse.y >= b.y && state.mouse.y <= b.y + b.h;
    ctx.fillStyle = hot ? "rgba(242,176,74,0.28)" : "rgba(16,38,46,0.92)";
    rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2; rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.stroke();
    text(ctx, m.title, b.x + 28, b.y + 27, 24, INK, SERIF, 800);
    text(ctx, m.brief, b.x + 28, b.y + 55, 15.5, DIM, SANS, 600);
    text(ctx, m.foes.length + " foes", b.x + b.w - 28, b.y + 39, 18, CORAL, SANS, 900, "right");
  });
  drawButtons(ctx, state);
  text(ctx, "Mouse + keyboard · Tab cycle · E end turn · Q ability · H help · M mute",
    640, 672, 15, DIM, SANS, 600, "center");
}

function drawEnd(ctx, state, time) {
  drawBattle(ctx, state, time, true);
  ctx.fillStyle = "rgba(5,14,19,0.72)";
  ctx.fillRect(0, 0, W, H);
  const won = state.screen !== "defeat";
  text(ctx, state.screen === "campaign" ? "THE BELL FALLS SILENT"
    : won ? "MISSION COMPLETE" : "THE LANTERNS GO OUT",
    640, 210, 58, won ? "#ffe08a" : CORAL, SERIF, 900, "center");
  text(ctx, won
    ? (state.screen === "campaign"
      ? "Dawn comes up over a quiet sea. The causeway holds."
      : "The road is clear — for now. The tide is already turning.")
    : "The keepers fall back into the fog. Light the lanterns and try again.",
    640, 262, 20, INK, SANS, 700, "center");
  const s = state.stats;
  const rows = [
    ["Turns taken", s.turns], ["Foes defeated", s.kills],
    ["Keepers standing", state.units.filter((u) => u.side === "player" && !u.dead).length + " / 5"],
    ["Damage dealt", s.dealt], ["Damage taken", s.taken], ["Healing done", s.healed],
  ];
  rows.forEach(([label, value], i) => {
    const x = 340 + (i % 3) * 220, y = 330 + Math.floor(i / 3) * 84;
    ctx.fillStyle = "rgba(16,38,46,0.94)";
    rr(ctx, x, y, 200, 68, 12); ctx.fill();
    ctx.strokeStyle = "rgba(242,176,74,0.5)"; ctx.lineWidth = 1.5; rr(ctx, x, y, 200, 68, 12); ctx.stroke();
    text(ctx, label, x + 100, y + 20, 13.5, DIM, SANS, 700, "center");
    text(ctx, String(value), x + 100, y + 46, 26, INK, SANS, 900, "center");
  });
  drawButtons(ctx, state);
}

function drawHelp(ctx, state) {
  ctx.fillStyle = "rgba(5,14,19,0.82)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#10262f";
  rr(ctx, 240, 60, 800, 600, 18); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2.5; rr(ctx, 240, 60, 800, 600, 18); ctx.stroke();
  text(ctx, "How to hold the causeway", 640, 104, 36, INK, SERIF, 900, "center");
  const lines = [
    ["Goal", "Defeat every foe. Clear all three missions to silence the Bellkeeper."],
    ["Your turn", "Each keeper may move once (blue tiles) and act once: attack a framed enemy,"],
    ["", "heal an ally (Lantern Keeper), use an ability (Q), or Wait. Then press END TURN (E)."],
    ["Ranges", "Red tiles are the selected keeper's attack range from where they stand."],
    ["Forecast", "Hover an enemy in range: damage, hit %, crit %, counter — before you commit."],
    ["Terrain", "Reedbeds: cover (−30 enemy hit, cost 2). High ground: +2 damage,"],
    ["", "+10 hit. Water and reef rock block movement. Lantern shrines heal 6 at turn start."],
    ["Combos", "Flanking (+15 hit) · Warden guards neighbours (−3 damage taken) · Tidecaller"],
    ["", "splashes clusters · Pinning Shot ignores cover · Scout strikes twice."],
    ["Keys", "Click / Enter select · Arrows or WASD cursor · Tab next keeper · Q ability · E end turn"],
    ["", "Space wait · Esc undo move / close · H help · P pause · M mute · R restart mission"],
  ];
  lines.forEach(([head, body], i) => {
    const y = 152 + i * 38;
    if (head) text(ctx, head, 290, y, 17, AMBER, SANS, 900);
    text(ctx, body, 410, y, 15.5, INK, SANS, 600);
  });
  text(ctx, "Press H or Esc, or click anywhere, to return to the battle.", 640, 618, 16, DIM, SANS, 700, "center");
}

function drawBattle(ctx, state, time, dimmed = false) {
  drawBackdrop(ctx, time);
  ctx.save();
  if (state.shake > 0) {
    const m = state.shake * 7;
    ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
  }
  drawTurnOrder(ctx, state);
  drawTerrain(ctx, state, time);
  drawOverlays(ctx, state, time);
  // hover / keyboard cursor frame
  const cursor = state.hover || state.cursor;
  if (cursor && !dimmed) {
    const px = BOARD.x + cursor.x * BOARD.tile, py = BOARD.y + cursor.y * BOARD.tile;
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3;
    ctx.strokeRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4);
  }
  drawUnits(ctx, state, time);
  drawFx(ctx, state, time);
  ctx.restore();
  drawPanel(ctx, state);
  if (!dimmed) { drawButtons(ctx, state); drawLog(ctx, state); }
  if (state.abilityArmed) {
    ctx.fillStyle = "rgba(242,176,74,0.95)";
    rr(ctx, 34, 640 - 52, 520, 40, 10); ctx.fill();
    const sel = state.units.find((u) => u.id === state.selectedId);
    text(ctx, "ABILITY ARMED — " + (sel ? statsOf(sel).ability : "") + ": click a target (Q cancels)",
      294, 640 - 31, 16, "#2a1a08", SANS, 900, "center");
  }
  if (state.paused && !dimmed) {
    ctx.fillStyle = "rgba(5,14,19,0.6)"; ctx.fillRect(0, 0, W, H);
    text(ctx, "PAUSED", 640, 340, 56, INK, SERIF, 900, "center");
    text(ctx, "Press P to resume.", 640, 392, 19, DIM, SANS, 700, "center");
  }
}

export function draw(ctx, state, time) {
  ctx.clearRect(0, 0, W, H);
  if (state.screen === "menu") drawMenu(ctx, state, time);
  else if (state.screen === "victory" || state.screen === "defeat" || state.screen === "campaign") drawEnd(ctx, state, time);
  else drawBattle(ctx, state, time);
  if (state.helpOpen) drawHelp(ctx, state);
}
export { key as tileKey };
