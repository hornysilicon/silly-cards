/**
 * Malun's maze — canonical layout and pure geometry functions.
 *
 * Coordinate convention: (x,y) = column,row, both 1..9 — the convention the
 * card declares and its HTML grid titles use.
 *
 * Canonicalization notes (the card's "fixed" layout was self-contradictory):
 *  - Row 7 in the card is only 8 tiles, and with any 9-tile completion the
 *    east wing, SE chamber and East gate were unreachable from the spawn.
 *    Canonical row 7 (opens (6,7) and (8,7)) fixes it: every walkable tile,
 *    all four gates and all special rooms are reachable (asserted by
 *    test/run.ts).
 *  - Teleport trap: card says (3,5) — a wall tile. Canonical: (2,4).
 *    Glory Hole: card says (6,1) — a wall tile. Canonical: (6,2).
 *  - v5: the maze is a CHECKERBOARD of interlocking rooms — walkable tiles
 *    strictly alternate room / door (every room's neighbours are doors or
 *    gates, every door's neighbours are rooms; asserted by test/run.ts).
 *    You are always IN a space: from a room you see only the doors on its
 *    walls; stepping into a doorway reveals the rooms it connects; nothing
 *    beyond the entered tile's neighbourhood is ever revealed. The special
 *    rooms are real rooms behind their own doors (the Sex dungeon at (2,2)
 *    is entered through (3,2), etc.). Doors never block movement, only
 *    sight; traversing a door opens it (quietly unless hurried). Malun
 *    passes through doors, loudly. The open-door set is tracked by the
 *    caller (round-tripped like the seen list).
 *  - v6: the map's seen list holds the tiles {{user}} has BEEN IN. The
 *    render derives everything else: tiles he has been in render as seen
 *    (·) — including doorways he passed through (an open, walked-through
 *    door is just explored space); their walkable neighbours he has NOT
 *    entered render as D — the unexplored frontier: closed doors AND
 *    rooms glimpsed through a doorway. A room stays D until he steps into
 *    it; a gate shows E once it is on the map. The open list no longer
 *    affects rendering — it is sight (LOS) and door-state bookkeeping.
 *  - Aphrodisiac trap: card says (2,3) — a door-parity tile on the
 *    checkerboard. Canonical v5: (2,6), the room mid-way down the west
 *    trap wing (dungeon → teleport → aphrodisiac, each behind its door).
 */

export const WIDTH = 9;
export const HEIGHT = 9;

export const LAYOUT: readonly string[] = [
  "####E####", // row 1 — N gate at (5,1)
  "#.D.D.#.#", // row 2 — (2,2) Sex dungeon, (3,2) its door, (4,2) room, (5,2) door, (6,2) Glory Hole, (8,2) closet
  "#D#D#D#D#", // row 3 — doors: dungeon↔north hall (2,3), (4,3), glory (6,3), east wing (8,3)
  "#.#.D.#.#", // row 4 — (2,4) Teleport trap, (4,4) NW landing, (5,4) start N door, (6,4) NE room, (8,4) east-wing room
  "ED#DID#DE", // row 5 — W gate, (2,5) door, (4,5)+(6,5) start-room doors, start (5,5), (8,5) E-gate door, E gate
  "#.##D.#.#", // row 6 — (2,6) Aphrodisiac trap, (5,6) start S door, (6,6) SE room, (8,6) east-wing room
  "#D#D.D.D#", // row 7 — doors (2,7) (4,7) (6,7) (8,7), (5,7) crossroads room, (7,7) east room
  "#.#.D#D.#", // row 8 — (2,8) west dead-end room, (4,8) S room, (5,8) S-gate door, (7,8) door, (8,8) Tentacle trap
  "####E####", // row 9 — S gate at (5,9)
];

export type TileType = "wall" | "floor" | "exit" | "start" | "door";
export type Dir = "north" | "south" | "east" | "west";

export const SPECIAL_ROOMS: Readonly<Record<string, string>> = {
  "2,2": "Sex dungeon",
  "2,4": "Teleport trap",
  "2,6": "Aphrodisiac trap",
  "6,2": "Glory Hole",
  "8,8": "Tentacle trap",
};

export const CENTER: { x: number; y: number } = { x: 5, y: 5 };

export const DIRS: Readonly<Record<Dir, readonly [number, number]>> = {
  north: [0, -1],
  south: [0, 1],
  west: [-1, 0],
  east: [1, 0],
};

const ALL_DIRS: readonly Dir[] = ["north", "south", "east", "west"];

export const key = (x: number, y: number): string => `${x},${y}`;

export function tileAt(x: number, y: number): TileType {
  if (x < 1 || x > WIDTH || y < 1 || y > HEIGHT) return "wall";
  const ch = LAYOUT[y - 1]?.[x - 1] ?? "#";
  if (ch === "E") return "exit";
  if (ch === "I") return "start";
  if (ch === "D") return "door";
  if (ch === ".") return "floor";
  return "wall";
}

/** Physically passable (a closed door still counts — it can be opened). */
export function isWalkable(x: number, y: number): boolean {
  const t = tileAt(x, y);
  return t === "floor" || t === "exit" || t === "start" || t === "door";
}

/** Sight passes floors, gates and OPEN doors; walls and closed doors stop it. */
export function sightPassable(
  x: number,
  y: number,
  open: ReadonlySet<string>,
): boolean {
  const t = tileAt(x, y);
  if (t === "door") return open.has(key(x, y));
  return t !== "wall";
}

export function openDirs(x: number, y: number): Dir[] {
  const out: Dir[] = [];
  for (const d of ALL_DIRS) {
    const [dx, dy] = DIRS[d];
    if (isWalkable(x + dx, y + dy)) out.push(d);
  }
  return out;
}

export type OpeningKind = "passage" | "gate" | "door-closed" | "door-open";
export interface Opening {
  dir: Dir;
  tile: string;
  kind: OpeningKind;
  room?: string;
}

/**
 * What lies in each compass direction: passage, gate, or a door (closed/open).
 * A door's `room` is the special room it hides (the special neighbour other
 * than the tile you stand on — a door between two specials names the one
 * you are NOT in); a passage's `room` is the special room itself, when the
 * neighbouring tile is one.
 */
export function openings(
  x: number,
  y: number,
  open: ReadonlySet<string>,
): Opening[] {
  const out: Opening[] = [];
  for (const d of ALL_DIRS) {
    const [dx, dy] = DIRS[d];
    const nx = x + dx;
    const ny = y + dy;
    if (!isWalkable(nx, ny)) continue;
    const t = tileAt(nx, ny);
    const k = key(nx, ny);
    let room: string | undefined;
    if (t === "door") {
      // the special room this door hides, seen from (x,y)
      for (const dd of ALL_DIRS) {
        const [ddx, ddy] = DIRS[dd];
        const rx = nx + ddx;
        const ry = ny + ddy;
        if ((rx === x && ry === y) || !isWalkable(rx, ry)) continue;
        const r = SPECIAL_ROOMS[key(rx, ry)];
        if (r) {
          room = r;
          break;
        }
      }
    } else {
      room = SPECIAL_ROOMS[k];
    }
    const kind: OpeningKind =
      t === "exit"
        ? "gate"
        : t === "door"
          ? open.has(k)
            ? "door-open"
            : "door-closed"
          : "passage";
    out.push({ dir: d, tile: k, kind, room });
  }
  return out;
}

export function specialRoomAt(x: number, y: number): string | undefined {
  return SPECIAL_ROOMS[key(x, y)];
}

/**
 * Tiles that newly APPEAR ON THE MAP when {{user}} enters (x,y): his new
 * tile (only if it was not on the map yet — e.g. a teleport dump) and its
 * orthogonal walkable neighbours that were not on the map yet.
 *
 * The map model (v6): the seen list holds the tiles he has BEEN IN —
 * entered rooms and doorways he has passed through (which is why an open,
 * walked-through door renders as a plain seen tile). Everything else on
 * the map is the frontier: the walkable neighbours of seen tiles he has
 * not set foot in. Frontier tiles render as D — a closed door, or a room
 * glimpsed through a doorway — and only become · when he enters them.
 * Walls are never on the map (fog), so "already on the map" means: in the
 * seen list, or a walkable neighbour of a seen tile.
 *
 * With no prior knowledge this degenerates to the card's spawn reveal:
 *   entering (5,5) reveals (5,5) (4,5) (6,5) (5,4) (5,6) — nothing more.
 */
export function revealFrom(
  x: number,
  y: number,
  seen: ReadonlySet<string>,
): string[] {
  // everything already on the map
  const known = new Set<string>(seen);
  for (const k of seen) {
    const [kx, ky] = k.split(",").map(Number) as [number, number];
    for (const d of ALL_DIRS) {
      const [dx, dy] = DIRS[d];
      if (isWalkable(kx + dx, ky + dy)) known.add(key(kx + dx, ky + dy));
    }
  }
  const out: string[] = [key(x, y)];
  for (const d of ALL_DIRS) {
    const [dx, dy] = DIRS[d];
    const nx = x + dx;
    const ny = y + dy;
    if (!isWalkable(nx, ny)) continue; // wall: never on the map
    out.push(key(nx, ny)); // the door face / room / gate next to you
  }
  return out.filter((k) => !known.has(k));
}

export interface MoveOutcome {
  status: "ok" | "ok-partial" | "blocked";
  from: string;
  /** Final tile (when status is ok / ok-partial). */
  to?: string;
  destination?: { x: number; y: number };
  /** Tiles entered, in order (empty when blocked). */
  path: string[];
  /** Door tiles on the path — traversing a door opens it. */
  doors: string[];
  /** The wall that stopped the move. */
  blockedAt?: string;
}

/**
 * Resolve a move: 1 tile, or 2 with sprint (straight line only).
 * Doors NEVER block movement — only sight — so a door on the path is simply
 * reported in `doors` (the caller marks it open).
 */
export function resolveMove(
  x: number,
  y: number,
  dir: Dir,
  sprint = false,
): MoveOutcome {
  const [dx, dy] = DIRS[dir];
  const from = key(x, y);
  const steps = sprint ? 2 : 1;
  let cx = x;
  let cy = y;
  const path: string[] = [];
  const doors = () =>
    path.filter(
      (t) => tileAt(...(t.split(",").map(Number) as [number, number])) === "door",
    );
  for (let i = 0; i < steps; i++) {
    const nx = cx + dx;
    const ny = cy + dy;
    if (tileAt(nx, ny) === "wall") {
      if (i === 0) {
        return {
          status: "blocked",
          from,
          path,
          doors: doors(),
          blockedAt: key(nx, ny),
        };
      }
      return {
        status: "ok-partial",
        from,
        to: key(cx, cy),
        destination: { x: cx, y: cy },
        path,
        doors: doors(),
        blockedAt: key(nx, ny),
      };
    }
    cx = nx;
    cy = ny;
    path.push(key(cx, cy));
  }
  return {
    status: "ok",
    from,
    to: key(cx, cy),
    destination: { x: cx, y: cy },
    path,
    doors: doors(),
  };
}

export interface LosResult {
  /** Same tile, or same row / same column. */
  sameLine: boolean;
  /** No wall or closed door between the two points (endpoints included). */
  clear: boolean;
  direction?: Dir;
  /** Tiles between the two points; -1 when not aligned. */
  distance: number;
  blockedAt?: string;
  blockedKind?: "wall" | "door";
  /** Corridor from a to b, inclusive — only when aligned. */
  tiles: string[];
}

export function lineOfSight(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  open?: ReadonlySet<string>,
): LosResult {
  const op = open ?? new Set<string>();
  if (ax === bx && ay === by) {
    return { sameLine: true, clear: true, distance: 0, tiles: [key(ax, ay)] };
  }
  if (ax !== bx && ay !== by) {
    return { sameLine: false, clear: false, distance: -1, tiles: [] };
  }
  // Endpoints are where the two parties stand — only walls there block;
  // closed doors strictly between are the real sight blockers.
  const blockedKindAt = (
    x: number,
    y: number,
    isEndpoint: boolean,
  ): "wall" | "door" | undefined => {
    const t = tileAt(x, y);
    if (t === "wall") return "wall";
    if (!isEndpoint && t === "door" && !op.has(key(x, y))) return "door";
    return undefined;
  };
  const tiles: string[] = [];
  let blockedAt: string | undefined;
  let blockedKind: "wall" | "door" | undefined;
  const scan = (
    fixed: number,
    from: number,
    to: number,
    vertical: boolean,
  ) => {
    const step = to > from ? 1 : -1;
    for (let v = from; v !== to + step; v += step) {
      const x = vertical ? fixed : v;
      const y = vertical ? v : fixed;
      const t = key(x, y);
      tiles.push(t);
      if (blockedAt === undefined) {
        const isEndpoint = v === from || v === to;
        const k = blockedKindAt(x, y, isEndpoint);
        if (k) {
          blockedAt = t;
          blockedKind = k;
        }
      }
    }
  };
  const direction: Dir =
    ax === bx ? (by > ay ? "south" : "north") : bx > ax ? "east" : "west";
  if (ax === bx) {
    scan(ax, ay, by, true);
  } else {
    scan(ay, ax, bx, false);
  }
  return {
    sameLine: true,
    clear: blockedAt === undefined,
    direction,
    distance: Math.abs(bx - ax) + Math.abs(by - ay),
    blockedAt,
    blockedKind,
    tiles,
  };
}

export interface PathResult {
  steps: number;
  /** Route from start to target, inclusive. */
  route: string[];
  /** Door tiles on the route (Malun opens any that are closed — loudly). */
  doors: string[];
}

/**
 * BFS shortest route between two tiles. Closed doors do not block the route —
 * Malun opens them as she goes — so doors are listed for the narration.
 * Deterministic (neighbour order N, S, E, W).
 */
export function pathTo(
  x: number,
  y: number,
  tx: number = CENTER.x,
  ty: number = CENTER.y,
): PathResult | null {
  if (!isWalkable(x, y) || !isWalkable(tx, ty)) return null;
  const start = key(x, y);
  const target = key(tx, ty);
  const pred = new Map<string, string>([[start, ""]]);
  const queue: Array<[number, number]> = [[x, y]];
  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    if (key(cx, cy) === target) break;
    for (const d of ALL_DIRS) {
      const [dx, dy] = DIRS[d];
      const nx = cx + dx;
      const ny = cy + dy;
      const k = key(nx, ny);
      if (!pred.has(k) && isWalkable(nx, ny)) {
        pred.set(k, key(cx, cy));
        queue.push([nx, ny]);
      }
    }
  }
  if (!pred.has(target)) return null;
  const route: string[] = [];
  for (let cur = target; cur !== ""; cur = pred.get(cur)!) {
    route.push(cur);
  }
  route.reverse();
  return {
    steps: route.length - 1,
    route,
    doors: route.filter((t) => tileAt(...(t.split(",").map(Number) as [number, number])) === "door"),
  };
}

/** BFS — all walkable tiles reachable from (sx,sy). Used by tests. */
export function reachableTiles(sx: number, sy: number): Set<string> {
  const seen = new Set<string>([key(sx, sy)]);
  const queue: Array<[number, number]> = [[sx, sy]];
  while (queue.length > 0) {
    const [x, y] = queue.shift()!;
    for (const d of ALL_DIRS) {
      const [dx, dy] = DIRS[d];
      const nx = x + dx;
      const ny = y + dy;
      const k = key(nx, ny);
      if (!seen.has(k) && isWalkable(nx, ny)) {
        seen.add(k);
        queue.push([nx, ny]);
      }
    }
  }
  return seen;
}

export function allWalkableTiles(): Set<string> {
  const out = new Set<string>();
  for (let y = 1; y <= HEIGHT; y++) {
    for (let x = 1; x <= WIDTH; x++) {
      if (isWalkable(x, y)) out.add(key(x, y));
    }
  }
  return out;
}

/**
 * Parse a tile list supplied by the model ("seen" or "open doors").
 * Accepts, in any mixture:
 *  - a JSON array of "x,y" strings — as a real array OR as a string
 *    (models copy the SEEN: line verbatim, quotes and all)
 *  - arrays of [x,y] pairs or {x,y} objects
 *  - free-form strings: "(5,5) (4,5), 6,5", '["5,4", "4,5"]' — quotes,
 *    brackets, parens, braces and commas around tokens are tolerated
 * Unreadable entries are dropped and counted.
 */
export function parseSeen(input: unknown): {
  seen: Set<string>;
  dropped: number;
} {
  const seen = new Set<string>();
  const dropped = { n: 0 };
  collectSeen(input, seen, dropped, 0);
  return { seen, dropped: dropped.n };
}

/** Same parser, for the open-doors list. */
export const parseTileList = parseSeen;

function collectSeen(
  input: unknown,
  seen: Set<string>,
  dropped: { n: number },
  depth: number,
): void {
  if (input == null || input === "") return;

  if (typeof input === "string") {
    const t = input.trim();
    // A string that is itself JSON (a pasted SEEN: line) — parse and recurse.
    if (
      depth < 4 &&
      ((t.startsWith("[") && t.endsWith("]")) ||
        (t.startsWith("{") && t.endsWith("}")))
    ) {
      try {
        collectSeen(JSON.parse(t), seen, dropped, depth + 1);
        return;
      } catch {
        /* not JSON — tokenize below */
      }
    }
    // Token soup: strip quotes, brackets, parens, braces — keep the "x,y"
    // cores. Commas inside a token are part of it, so never split on commas.
    const parts = t
      .replace(/["'`()[\]{}]/g, " ")
      .split(/[\s;]+/)
      .map((s) => s.replace(/^,+|,+$/g, ""))
      .filter((s) => s.length > 0);
    for (const p of parts) addSeenToken(seen, dropped, p);
    return;
  }

  if (Array.isArray(input)) {
    // A JSON [x,y] pair — from "[[5,4],[4,5]]" and friends.
    if (
      input.length === 2 &&
      typeof input[0] === "number" &&
      typeof input[1] === "number"
    ) {
      addSeenToken(seen, dropped, `${input[0]},${input[1]}`);
      return;
    }
    for (const el of input) collectSeen(el, seen, dropped, depth);
    return;
  }

  if (typeof input === "number") {
    addSeenToken(seen, dropped, String(input));
    return;
  }

  if (typeof input === "object") {
    const o = input as Record<string, unknown>;
    if (o.x != null && o.y != null) {
      addSeenToken(seen, dropped, `${o.x},${o.y}`);
      return;
    }
    if (o.seen != null) {
      collectSeen(o.seen, seen, dropped, depth + 1);
      return;
    }
    addSeenToken(seen, dropped, JSON.stringify(input));
    return;
  }

  addSeenToken(seen, dropped, String(input));
}

function addSeenToken(
  seen: Set<string>,
  dropped: { n: number },
  p: string,
): void {
  const m = /^(\d{1,2})[,.:](\d{1,2})$/.exec(p);
  if (m) {
    const x = Number(m[1]);
    const y = Number(m[2]);
    if (x >= 1 && x <= WIDTH && y >= 1 && y <= HEIGHT && isWalkable(x, y)) {
      seen.add(key(x, y));
      return;
    }
  }
  dropped.n++;
}

/** Row-major sort for stable output: (1,1) (2,1) … (9,1) (1,2) … */
export function rowMajorSort(keys: Iterable<string>): string[] {
  return [...keys].sort((a, b) => {
    const [ax, ay] = a.split(",").map(Number) as [number, number];
    const [bx, by] = b.split(",").map(Number) as [number, number];
    return ay - by || ax - bx;
  });
}
