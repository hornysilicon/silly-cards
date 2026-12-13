/**
 * Rendering: the player-facing HTML fog grid and the STATE tracker line the
 * model copies into its reply.
 *
 * The map model (v6): tiles {{user}} has BEEN IN render as seen (·) —
 * entered rooms and doorways he walked through (an open, walked-through
 * door is just explored space). The walkable neighbours of those tiles
 * that he has NOT entered render as D — the unexplored frontier: closed
 * doors and rooms glimpsed through a doorway; a room stays D until he
 * steps into it. Gates render E once they are on the map. Everything else
 * is fog. No open list is needed for rendering — it is LOS/door
 * bookkeeping.
 *
 * Malun is NEVER drawn on the HTML grid — she exists only in the STATE line.
 */

import { key, rowMajorSort, tileAt } from "./maze.js";

const CSS = `.mz{display:inline-block;background:#050308;padding:8px;border:1px solid #2c2342;border-radius:8px}
.rw{display:flex;gap:2px;margin:2px 0}
.c{width:34px;height:34px;display:flex;align-items:center;justify-content:center;font-weight:bold;border-radius:3px;font-family:monospace}
.fog{background:#0c0913;color:#231a36}
.fl{background:#3d3357;color:#9c8fc7}
.ex{background:#2c2342;color:#ffd23f}
.dr{background:#7a1f4d;color:#ffd6ea;box-shadow:0 0 8px #ff5f9e66}
.do{background:#66569b;color:#ece5ff}
.you{background:#4a3f66;color:#ffd23f;box-shadow:0 0 10px #ffd23f88}
.lg{display:flex;gap:12px;flex-wrap:wrap;font-size:11px;color:#9c8fc7;margin-top:6px}
.ch{display:inline-block;width:12px;height:12px;border-radius:2px;vertical-align:-2px;margin-right:4px}`;

function cell(cls: string, x: number, y: number, label: string): string {
  return `<div class="c ${cls}" title="${x},${y}">${label}</div>`;
}

/**
 * Render the map grid. `seen` must already contain the user's tile and
 * holds the tiles he has BEEN IN. · = those tiles; D = their walkable
 * neighbours he has not entered (closed doors AND rooms glimpsed through
 * a doorway — a room stays D until he steps into it); E = gates on the
 * map; ? = fog.
 */
export function renderHtml(
  userX: number,
  userY: number,
  seen: ReadonlySet<string>,
): string {
  // the unexplored frontier: walkable neighbours of seen tiles, minus seen
  const frontier = new Set<string>();
  for (const k of seen) {
    const [kx, ky] = k.split(",").map(Number) as [number, number];
    for (const [dx, dy] of [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ] as const) {
      if (tileAt(kx + dx, ky + dy) !== "wall") frontier.add(key(kx + dx, ky + dy));
    }
  }
  for (const k of seen) frontier.delete(k);
  const rows: string[] = [];
  for (let y = 1; y <= 9; y++) {
    const cells: string[] = [];
    for (let x = 1; x <= 9; x++) {
      const k = key(x, y);
      const isExit = tileAt(x, y) === "exit";
      if (x === userX && y === userY) {
        cells.push(cell("you", x, y, "U"));
      } else if (seen.has(k)) {
        // tiles he has been in: rooms and walked-through doorways
        cells.push(cell(isExit ? "ex" : "fl", x, y, isExit ? "E" : "·"));
      } else if (frontier.has(k)) {
        // unexplored: closed doors AND rooms not yet entered
        cells.push(cell(isExit ? "ex" : "dr", x, y, isExit ? "E" : "D"));
      } else {
        cells.push(cell("fog", x, y, "?"));
      }
    }
    rows.push(`<!-- R${y} -->\n<div class="rw">${cells.join("")}</div>`);
  }
  return `<div style="max-width:420px;font-family:monospace;">
<style>
${CSS}
</style>
<div class="mz">
${rows.join("\n")}
</div>
<div class="lg">
<span><span class="ch" style="background:#0c0913"></span>unknown</span>
<span><span class="ch" style="background:#3d3357"></span>seen</span>
<span><span class="ch" style="background:#7a1f4d"></span>door</span>
<span><span class="ch" style="background:#66569b"></span>door (open)</span>
<span><span class="ch" style="background:#2c2342"></span>gate</span>
<span><span class="ch" style="background:#4a3f66;box-shadow:0 0 6px #ffd23f88"></span>you</span>
</div>
</div>`;
}

/**
 * STATE tracker line (card format, no seen count):
 * `STATE: U(5,6) · M(9,5) · open: (2,4) · seen: (5,5) (4,5) …`
 */
export function renderState(
  userX: number,
  userY: number,
  seen: ReadonlySet<string>,
  malunX?: number,
  malunY?: number,
  open?: ReadonlySet<string>,
): string {
  const sorted = rowMajorSort(seen);
  const m =
    malunX != null && malunY != null ? ` · M(${malunX},${malunY})` : "";
  const openSorted = open ? rowMajorSort(open) : [];
  const openSeg =
    openSorted.length > 0
      ? ` · open: ${openSorted.map((t) => `(${t})`).join(" ")}`
      : " · open: none";
  const list = sorted.map((t) => `(${t})`).join(" ");
  return `STATE: U(${userX},${userY})${m}${openSeg} · seen: ${list}`;
}

/** The SEEN line the model passes back to the next tool call. */
export function renderSeenParam(seen: ReadonlySet<string>): string {
  return `["${rowMajorSort(seen).join('","')}"]`;
}

/** The OPEN line (open doors) in tool-call parameter form. */
export function renderOpenParam(open: ReadonlySet<string>): string {
  return `["${rowMajorSort(open).join('","')}"]`;
}
