/**
 * Test suite for the maze oracle. Run: npm test (builds first).
 * Prints the turn-0 map at the end for pasting into the card's first_mes.
 */

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import {
  LAYOUT,
  SPECIAL_ROOMS,
  allWalkableTiles,
  isWalkable,
  lineOfSight,
  openDirs,
  parseSeen,
  pathTo,
  reachableTiles,
  resolveMove,
  revealFrom,
  tileAt,
} from "../src/maze.js";
import {
  renderHtml,
  renderOpenParam,
  renderSeenParam,
  renderState,
} from "../src/render.js";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`  ok  ${name}`);
}

// ---------------------------------------------------------------- layout ----

test("layout: 9 rows x 9 cols, known alphabet", () => {
  assert.equal(LAYOUT.length, 9);
  for (const row of LAYOUT) {
    assert.equal(row.length, 9, `row "${row}" must be 9 wide`);
    assert.match(row, /^[#.EID]+$/, `row "${row}" has stray chars`);
  }
});

test("layout: borders intact, gates exactly where declared", () => {
  for (let x = 1; x <= 9; x++) {
    assert.equal(tileAt(x, 1), x === 5 ? "exit" : "wall");
    assert.equal(tileAt(x, 9), x === 5 ? "exit" : "wall");
  }
  for (let y = 2; y <= 8; y++) {
    assert.equal(tileAt(1, y), y === 5 ? "exit" : "wall");
    assert.equal(tileAt(9, y), y === 5 ? "exit" : "wall");
  }
});

test("layout: start tile at (5,5) and nowhere else", () => {
  for (let y = 1; y <= 9; y++) {
    for (let x = 1; x <= 9; x++) {
      if (x === 5 && y === 5) assert.equal(tileAt(x, y), "start");
      else assert.notEqual(tileAt(x, y), "start");
    }
  }
});

test("layout: checkerboard — rooms and doors strictly alternate", () => {
  // v5: interlocking rooms. A room tile's orthogonal neighbours are doors or
  // gates only; a door tile's neighbours are rooms only. No corridors, no
  // double doors — you are always IN a space, and every passage between
  // spaces is exactly one door.
  let violations = 0;
  for (let y = 1; y <= 9; y++) {
    for (let x = 1; x <= 9; x++) {
      const t = tileAt(x, y);
      if (t === "wall") continue;
      const roomLike = t === "floor" || t === "start" || t === "exit";
      for (const [nx, ny] of [
        [x, y - 1],
        [x, y + 1],
        [x - 1, y],
        [x + 1, y],
      ]) {
        const nt = tileAt(nx, ny);
        if (nt === "wall") continue;
        if (roomLike && (nt === "floor" || nt === "start" || nt === "exit")) {
          violations++;
          assert.fail(
            `room (${x},${y}) touches room (${nx},${ny}) — rooms must connect through doors only`,
          );
        }
        if (t === "door" && nt === "door") {
          violations++;
          assert.fail(
            `door (${x},${y}) touches door (${nx},${ny}) — you would stand in two doorways at once`,
          );
        }
      }
    }
  }
  assert.equal(violations, 0);
});

test("layout: door tiles are exactly the v5 set", () => {
  const doorTiles = [
    "3,2", "5,2", // the dungeon's door and the N-gate door
    "2,3", "4,3", "6,3", "8,3", // dungeon↔trap wing, north hall, glory, east wing
    "5,4", // start's north door
    "2,5", "4,5", "6,5", "8,5", // trap wing↔W gate, start's west/east doors, E-gate door
    "5,6", // start's south door
    "2,7", "4,7", "6,7", "8,7", // trap wing, crossroads, east
    "5,8", "7,8", // S-gate door, tentacle approach
  ];
  let doorCount = 0;
  for (let y = 1; y <= 9; y++) {
    for (let x = 1; x <= 9; x++) {
      if (tileAt(x, y) === "door") doorCount++;
    }
  }
  assert.equal(doorCount, doorTiles.length);
  for (const k of doorTiles) {
    const [x, y] = k.split(",").map(Number) as [number, number];
    assert.equal(tileAt(x, y), "door", `${k} must be a door tile`);
  }
});

test("layout: every special room sits on a walkable tile", () => {
  for (const [k, name] of Object.entries(SPECIAL_ROOMS)) {
    const [x, y] = k.split(",").map(Number) as [number, number];
    assert.ok(isWalkable(x, y), `${name} at ${k} must be walkable`);
  }
});

test("layout: fully connected — every walkable tile, gate and room reachable from spawn (through doors)", () => {
  const reachable = reachableTiles(5, 5);
  const all = allWalkableTiles();
  const missing = [...all].filter((t) => !reachable.has(t));
  assert.deepEqual(missing, [], "unreachable tiles");
  for (const g of ["5,1", "5,9", "1,5", "9,5"]) {
    assert.ok(reachable.has(g), `gate ${g} must be reachable`);
  }
  for (const k of Object.keys(SPECIAL_ROOMS)) {
    assert.ok(reachable.has(k), `special room ${k} must be reachable`);
  }
});

// -------------------------------------------------------------- movement ----

test("move: blocked by wall", () => {
  const r = resolveMove(4, 5, "west", false); // (3,5) is a wall
  assert.equal(r.status, "blocked");
  assert.equal(r.blockedAt, "3,5");
  assert.deepEqual(r.path, []);
  assert.deepEqual(r.doors, []);
});

test("move: blocked at map edge", () => {
  const r = resolveMove(5, 9, "south", false); // (5,10) out of bounds
  assert.equal(r.status, "blocked");
});

test("move: legal single step", () => {
  const r = resolveMove(4, 4, "north", false);
  assert.equal(r.status, "ok");
  assert.equal(r.to, "4,3");
  assert.deepEqual(r.path, ["4,3"]);
});

test("move: the starting room's four doors are traversable from turn 0", () => {
  for (const [d, at] of [
    ["north", "5,4"],
    ["south", "5,6"],
    ["east", "6,5"],
    ["west", "4,5"],
  ] as Array<["north" | "south" | "east" | "west", string]>) {
    const r = resolveMove(5, 5, d, false);
    assert.equal(r.status, "ok", d);
    assert.equal(r.to, at, d);
    assert.deepEqual(r.doors, [at], d);
  }
});

test("move: doors never block movement — walking through opens them", () => {
  const r = resolveMove(5, 5, "north", false);
  assert.equal(r.status, "ok");
  assert.equal(r.to, "5,4");
  assert.deepEqual(r.doors, ["5,4"]);
  // Sprint from the W-gate doorway into the trap wing: through the
  // teleport room into the next doorway — one door on the path.
  const s = resolveMove(2, 5, "north", true);
  assert.equal(s.status, "ok");
  assert.equal(s.to, "2,3");
  assert.deepEqual(s.doors, ["2,3"]);
});

test("move: legal sprint (2 tiles straight)", () => {
  const r = resolveMove(4, 4, "north", true); // (4,3),(4,2)
  assert.equal(r.status, "ok");
  assert.equal(r.to, "4,2");
  assert.deepEqual(r.path, ["4,3", "4,2"]);
});

test("move: sprint clipped by wall", () => {
  const r = resolveMove(4, 8, "north", true); // (4,7) open, (4,6) wall
  assert.equal(r.status, "ok-partial");
  assert.equal(r.to, "4,7");
  assert.equal(r.blockedAt, "4,6");
});

test("move: sprint blocked outright at first step", () => {
  const r = resolveMove(2, 2, "west", true); // (1,2) wall
  assert.equal(r.status, "blocked");
});

// ---------------------------------------------------------------- reveal ----
// v6: revealFrom(x, y, seen) returns the tiles that newly APPEAR ON THE
// MAP: the entered tile (if not already on the map) and its orthogonal
// neighbours that were not on the map yet ("on the map" = in seen, or a
// walkable neighbour of a seen tile). The seen list itself gains only the
// tile he entered.

test("reveal: spawn matches the card's first_mes exactly", () => {
  // No prior knowledge: the spawn room + its four doors appear.
  const got = new Set(revealFrom(5, 5, new Set()));
  assert.deepEqual(got, new Set(["5,5", "4,5", "6,5", "5,4", "5,6"]));
});

test("reveal: entering the N doorway from the spawn shows the rooms beyond — as unexplored", () => {
  // seen = {spawn}: stepping into doorway (5,4) puts the two rooms it
  // connects on the map (they render as D until he enters them).
  const got = new Set(revealFrom(5, 4, new Set(["5,5"])));
  assert.deepEqual(got, new Set(["4,4", "6,4"]));
});

test("reveal: entering a room shows the doors beyond it, not the rooms beyond those", () => {
  // Coming through doorway (2,5): entering the teleport room (2,4) adds
  // only the next door (2,3) — the dungeon two tiles away stays unknown.
  const got = new Set(revealFrom(2, 4, new Set(["2,5"])));
  assert.deepEqual(got, new Set(["2,3"]));
  assert.ok(!got.has("2,2"), "no tile beyond the neighbourhood may appear");
});

test("reveal: the turn-3 regression — a room glimpsed through a doorway appears, as D", () => {
  // Route (5,5)→(5,4)→(4,4)→(4,3): entering the doorway (4,3) adds the
  // room beyond it, (4,2) — and nothing else (it renders as D).
  const seen = new Set(["5,5", "5,4", "4,4"]);
  const got = new Set(revealFrom(4, 3, seen));
  assert.deepEqual(got, new Set(["4,2"]));
});

test("reveal: the turn-4 regression — entering that room adds only its two doors", () => {
  const seen = new Set(["5,5", "5,4", "4,4", "4,3"]);
  const got = new Set(revealFrom(4, 2, seen));
  assert.deepEqual(got, new Set(["3,2", "5,2"]));
  assert.ok(!got.has("2,2"), "the Sex dungeon is two doors away — unknown");
});

test("reveal: nothing new when re-entering known ground", () => {
  // His whole neighbourhood is already on the map.
  const seen = new Set(["5,5", "5,4", "4,4", "4,3", "4,2"]);
  const got = revealFrom(4, 2, seen);
  assert.deepEqual(got, []);
  // A teleport dump into unknown space: his tile itself appears too.
  const dumped = revealFrom(8, 6, new Set(["5,5"]));
  assert.deepEqual(new Set(dumped), new Set(["8,6", "8,5", "8,7"]));
});

// -------------------------------------------------------------------- LOS ----

test("LOS: clear line from the N-gate door to the gate", () => {
  const r = lineOfSight(5, 2, 5, 1);
  assert.equal(r.sameLine, true);
  assert.equal(r.clear, true);
  assert.equal(r.direction, "north");
  assert.equal(r.distance, 1);
  assert.deepEqual(r.tiles, ["5,2", "5,1"]);
});

test("LOS: blocked by wall on the same line", () => {
  const r = lineOfSight(2, 7, 8, 7); // (3,7) is a wall
  assert.equal(r.sameLine, true);
  assert.equal(r.clear, false);
  assert.equal(r.blockedAt, "3,7");
  assert.equal(r.blockedKind, "wall");
});

test("LOS: the start room's own doors block sight out of it", () => {
  const r = lineOfSight(5, 5, 5, 9); // same column — (5,6) door in the way
  assert.equal(r.sameLine, true);
  assert.equal(r.clear, false);
  assert.equal(r.blockedAt, "5,6");
  assert.equal(r.blockedKind, "door");
});

test("LOS: closed doors block sight", () => {
  const r = lineOfSight(2, 2, 2, 8); // west wing: doors (2,3),(2,4) in the way
  assert.equal(r.sameLine, true);
  assert.equal(r.clear, false);
  assert.equal(r.blockedAt, "2,3");
  assert.equal(r.blockedKind, "door");
});

test("LOS: open doors clear the sightline", () => {
  // The west trap wing is rooms behind doors: (2,3), (2,5) and (2,7) all
  // must be open for the line from the dungeon to the dead end to run clear.
  const r = lineOfSight(2, 2, 2, 8, new Set(["2,3", "2,5", "2,7"]));
  assert.equal(r.clear, true);
  assert.equal(r.distance, 6);
});

test("LOS: not aligned", () => {
  const r = lineOfSight(2, 2, 8, 5);
  assert.equal(r.sameLine, false);
  assert.equal(r.distance, -1);
});

test("LOS: same tile", () => {
  const r = lineOfSight(5, 5, 5, 5);
  assert.equal(r.sameLine, true);
  assert.equal(r.clear, true);
  assert.equal(r.distance, 0);
});

// -------------------------------------------------------------- seen parse ----

test("seen parser: array, string, parens, junk", () => {
  assert.deepEqual(
    [...parseSeen(["5,5", "4,5"]).seen].sort(),
    ["4,5", "5,5"],
  );
  assert.equal(parseSeen("(5,5) (4,5), 6,5").seen.size, 3);
  const r = parseSeen(["5,5", "3,5", "banana", "0,0"]);
  assert.equal(r.seen.size, 1); // 3,5 wall, banana junk, 0,0 out of range
  assert.equal(r.dropped, 3);
  assert.equal(parseSeen(undefined).seen.size, 0);
});

test("seen parser: regression — SEEN: line pasted as a string", () => {
  const r = parseSeen('["5,4","4,5","5,5","6,5","5,6"]');
  assert.equal(r.dropped, 0);
  assert.equal(r.seen.size, 5);
  assert.equal(parseSeen('["5,4", "4,5"]').seen.size, 2);
  assert.equal(parseSeen("['5,4', '4,5']").seen.size, 2);
  assert.equal(parseSeen("[[5,4],[4,5]]").seen.size, 2);
  assert.equal(parseSeen('[{"x":5,"y":4}]').seen.size, 1);
  assert.equal(parseSeen('"5,4" "4,5"').seen.size, 2);
});

// ---------------------------------------------------------------- render ----

test("render: grid structure", () => {
  const seen = new Set(["5,5"]);
  const html = renderHtml(5, 5, seen);
  assert.equal((html.match(/<div class="rw">/g) ?? []).length, 9);
  assert.equal((html.match(/<div class="c /g) ?? []).length, 81);
  assert.equal((html.match(/class="c fog"/g) ?? []).length, 81 - 5);
  assert.ok(html.includes('<div class="c you" title="5,5">U</div>'));
  assert.ok(html.includes("<!-- R9 -->"));
  assert.ok(html.includes("<!-- R1 -->"));
  assert.ok(!html.includes("M</div>"), "Malun must never be on the grid");
  assert.ok(html.includes("gate"), "legend gains the gate entry");
  assert.ok(html.includes("door"), "legend gains the door entry");
  // The wake-up room is sealed: four D cells around U (the frontier).
  for (const t of ["4,5", "5,4", "6,5", "5,6"]) {
    assert.ok(
      html.includes(`<div class="c dr" title="${t}">D</div>`),
      `${t} must render as an unexplored door`,
    );
  }
  assert.ok(html.includes("box-shadow:0 0 8px #ff5f9e66"), "closed doors glow");
});

test("render: a room glimpsed through a doorway stays D until entered", () => {
  // He passed the north doorway (5,4): it renders as a seen tile (·), and
  // the rooms beyond it, (4,4) and (6,4), render as D — the unexplored
  // frontier. The other spawn doors stay D; the spawn room is ·.
  const seen = new Set(["5,5", "5,4"]);
  const html = renderHtml(5, 4, seen);
  assert.ok(html.includes('<div class="c you" title="5,4">U</div>'));
  assert.ok(html.includes('<div class="c fl" title="5,5">·</div>'));
  assert.ok(html.includes('<div class="c dr" title="4,4">D</div>'), "room beyond the doorway stays D");
  assert.ok(html.includes('<div class="c dr" title="6,4">D</div>'), "room beyond the doorway stays D");
  assert.ok(html.includes('<div class="c dr" title="4,5">D</div>'));
  assert.ok(html.includes('<div class="c dr" title="6,5">D</div>'));
  // entering the room turns it into a seen tile (he has moved on to (4,3))
  const entered = renderHtml(4, 3, new Set(["5,5", "5,4", "4,4", "4,3"]));
  assert.ok(entered.includes('<div class="c fl" title="4,4">·</div>'));
  assert.ok(!entered.includes('title="4,4">D<'), "an entered room must not render as D");
  // and the room beyond the NEW doorway (4,2) is the frontier: D
  assert.ok(entered.includes('<div class="c dr" title="4,2">D</div>'));
});

test("render: a discovered gate renders as E", () => {
  // He has been in the N-gate doorway (5,2): the gate itself is frontier.
  const html = renderHtml(5, 2, new Set(["5,5", "5,2"]));
  assert.ok(html.includes('<div class="c ex" title="5,1">E</div>'));
});

test("render: STATE line with open segment", () => {
  const seen = new Set(["5,5", "4,5", "6,5", "5,4", "5,6"]);
  const s = renderState(5, 5, seen, 9, 5);
  assert.equal(
    s,
    "STATE: U(5,5) · M(9,5) · open: none · seen: (5,4) (4,5) (5,5) (6,5) (5,6)",
  );
  const s2 = renderState(5, 5, seen, 9, 5, new Set(["2,4", "8,6"]));
  assert.equal(
    s2,
    "STATE: U(5,5) · M(9,5) · open: (2,4) (8,6) · seen: (5,4) (4,5) (5,5) (6,5) (5,6)",
  );
  assert.equal(renderState(5, 5, seen).includes("M("), false);
  assert.equal(
    renderSeenParam(seen),
    '["5,4","4,5","5,5","6,5","5,6"]',
  );
  assert.equal(renderOpenParam(new Set(["2,4", "8,6"])), '["2,4","8,6"]');
});

// ------------------------------------------------------------------- path ----

test("path: East gate to center — 8 tiles, four doors on the way", () => {
  const r = pathTo(9, 5)!;
  assert.equal(r.steps, 8);
  assert.equal(r.route[0], "9,5");
  assert.equal(r.route[r.route.length - 1], "5,5");
  assert.deepEqual(r.doors, ["8,5", "8,7", "6,7", "6,5"]);
  assert.equal(r.route[1], "8,5");
});

test("path: west wing to center goes through the door chain", () => {
  const r = pathTo(2, 8)!;
  assert.equal(r.steps, 12);
  assert.equal(r.route[0], "2,8");
  assert.equal(r.route[r.route.length - 1], "5,5");
  assert.deepEqual(
    r.doors,
    ["2,7", "2,5", "2,3", "3,2", "4,3", "4,5"],
  );
});

test("path: custom target and edge cases", () => {
  const r = pathTo(5, 5, 5, 9)!;
  assert.equal(r.steps, 4);
  assert.equal(r.route[r.route.length - 1], "5,9");
  assert.equal(pathTo(5, 5)!.steps, 0);
  assert.equal(pathTo(3, 5), null, "(3,5) is a wall");
});

// ------------------------------------------------------------ doors sanity ----

test("doors: spawn has exactly N S E W", () => {
  assert.deepEqual(openDirs(5, 5).sort(), ["east", "north", "south", "west"]);
});

test("doors: dead ends have exactly one", () => {
  assert.equal(openDirs(8, 2).length, 1);
  assert.equal(openDirs(2, 8).length, 1);
});

// ------------------------------------------------------------ stdio smoke ----

async function stdioSmoke(): Promise<void> {
  const proc = spawn("node", ["dist/index.js"], { cwd: process.cwd() });
  proc.stdin.write(
    `${JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "smoke", version: "0.0.0" },
      },
    })}\n`,
  );
  const rl = createInterface({ input: proc.stdout });
  const byId = new Map<number, unknown>();
  const waiters: Array<(msg: unknown) => void> = [];
  const notify = (msg: unknown) => {
    const m = msg as { id?: number };
    if (m.id != null) byId.set(m.id, msg);
    for (const w of waiters.splice(0)) w(msg);
  };
  rl.on("line", (line) => {
    try {
      notify(JSON.parse(line));
    } catch {
      /* ignore noise */
    }
  });

  const awaitId = async (id: number, ms = 8000) => {
    const deadline = Date.now() + ms;
    for (;;) {
      if (byId.has(id)) return byId.get(id);
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new Error(`timeout waiting for id ${id}`);
      await Promise.race([
        new Promise<void>((r) => waiters.push(() => r())),
        new Promise<void>((r) => setTimeout(r, remaining)),
      ]);
    }
  };

  const init = (await awaitId(1)) as {
    result?: { serverInfo?: { name?: string } };
  };
  assert.equal(init.result?.serverInfo?.name, "malun-maze");

  proc.stdin.write(
    `${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`,
  );
  proc.stdin.write(
    `${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" })}\n`,
  );
  const tools = (await awaitId(2)) as {
    result?: { tools?: Array<{ name: string }> };
  };
  assert.deepEqual(
    (tools.result?.tools ?? []).map((t) => t.name).sort(),
    [
      "maze_doors",
      "maze_line_of_sight",
      "maze_map",
      "maze_move",
      "maze_path",
      "maze_room",
    ],
  );

  proc.stdin.write(
    `${JSON.stringify({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "maze_room", arguments: { x: 3, y: 2 } },
    })}\n`,
  );
  const room = (await awaitId(3)) as {
    result?: { content?: Array<{ type: string; text: string }> };
  };
  const roomText = room.result?.content?.[0]?.text ?? "";
  // (3,2) is the Sex dungeon's door — closed, hiding the special room.
  assert.ok(roomText.includes("Sex dungeon"), roomText);
  assert.ok(roomText.includes("CLOSED"), roomText);

  proc.stdin.write(
    `${JSON.stringify({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "maze_move",
        arguments: {
          x: 5,
          y: 5,
          dir: "south",
          seen: ["5,5", "4,5", "6,5", "5,4", "5,6"],
        },
      },
    })}\n`,
  );
  const move = (await awaitId(4)) as {
    result?: { content?: Array<{ type: string; text: string }> };
  };
  const moveText = move.result?.content?.[0]?.text ?? "";
  // Doors never block movement: stepping into the south door opens it.
  assert.ok(moveText.startsWith("OK: (5,5) → (5,6)"), moveText);
  assert.ok(moveText.includes("DOORS OPENED: (5,6) — quiet"), moveText);
  assert.ok(moveText.includes('OPEN: ["5,6"]'), moveText);
  assert.ok(moveText.includes('SEEN: ["5,4"'), moveText);

  // Sloppy input: strings for numbers, capitalized dir, string sprint,
  // seen as [x,y] pairs — everything the model might send. Sprinting
  // through the west-wing door chain is LOUD.
  proc.stdin.write(
    `${JSON.stringify({
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: {
        name: "maze_move",
        arguments: {
          x: "2",
          y: "5",
          dir: "North",
          sprint: "true",
          seen: [
            [2, 5],
            [3, 6],
            [2, 6],
          ],
        },
      },
    })}\n`,
  );
  const sloppyMove = (await awaitId(5)) as {
    result?: { content?: Array<{ type: string; text: string }> };
  };
  const sloppyMoveText = sloppyMove.result?.content?.[0]?.text ?? "";
  assert.ok(
    sloppyMoveText.startsWith("OK: (2,5) → (2,3) (sprint)"),
    sloppyMoveText,
  );
  assert.ok(
    sloppyMoveText.includes("DOORS OPENED: (2,3) — loud (hurried)"),
    sloppyMoveText,
  );

  // The exact failure reported from the field: string malun_x / malun_y.
  proc.stdin.write(
    `${JSON.stringify({
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: {
        name: "maze_map",
        arguments: {
          x: "5",
          y: "7",
          malun_x: "9",
          malun_y: "5",
          seen: "(5,4) (4,5) (5,5) (6,5) (5,6) (6,6) (5,7)",
        },
      },
    })}\n`,
  );
  const sloppyMap = (await awaitId(6)) as {
    result?: { content?: Array<{ type: string; text: string }> };
  };
  const sloppyMapText = sloppyMap.result?.content?.[0]?.text ?? "";
  assert.ok(
    sloppyMapText.startsWith("STATE: U(5,7) · M(9,5) · open: none"),
    sloppyMapText,
  );
  assert.ok(sloppyMapText.includes('title="5,7">U</div>'), sloppyMapText);

  // The exact field incident: seen passed as the pasted SEEN: string.
  proc.stdin.write(
    `${JSON.stringify({
      jsonrpc: "2.0",
      id: 7,
      method: "tools/call",
      params: {
        name: "maze_move",
        arguments: {
          x: 4,
          y: 2,
          dir: "east",
          seen: '["5,4","4,5","5,5","6,5","5,6"]',
        },
      },
    })}\n`,
  );
  const incident = (await awaitId(7)) as {
    result?: { content?: Array<{ type: string; text: string }> };
  };
  const incidentText = incident.result?.content?.[0]?.text ?? "";
  assert.ok(incidentText.startsWith("OK: (4,2) → (5,2)"), incidentText);
  assert.ok(!incidentText.includes("WARNING"), incidentText);
  assert.ok(incidentText.includes('"4,5"'), incidentText);
  assert.ok(incidentText.includes('"5,6"'), incidentText);
  // v6: the N gate is newly on the map (REVEALED line), not in the seen
  // list — the seen list holds only tiles he has been in.
  assert.ok(incidentText.includes("(5,1)"), incidentText);

  // Doors: walking through one opens it, and closed doors still block sight.
  proc.stdin.write(
    `${JSON.stringify({
      jsonrpc: "2.0",
      id: 8,
      method: "tools/call",
      params: {
        name: "maze_move",
        arguments: { x: 2, y: 5, dir: "north", seen: ["2,5"] },
      },
    })}\n`,
  );
  const doorMove = (await awaitId(8)) as {
    result?: { content?: Array<{ type: string; text: string }> };
  };
  const doorMoveText = doorMove.result?.content?.[0]?.text ?? "";
  // (2,5) is a doorway: standing on it opens it; (2,4) is the teleport room.
  assert.ok(doorMoveText.startsWith("OK: (2,5) → (2,4)"), doorMoveText);
  assert.ok(doorMoveText.includes('OPEN: ["2,5"]'), doorMoveText);
  assert.ok(doorMoveText.includes("CLOSED door (2,3)"), doorMoveText);

  proc.stdin.write(
    `${JSON.stringify({
      jsonrpc: "2.0",
      id: 9,
      method: "tools/call",
      params: {
        name: "maze_line_of_sight",
        arguments: {
          from_x: 2,
          from_y: 5,
          to_x: 2,
          to_y: 2,
          open: ["2,4"],
        },
      },
    })}\n`,
  );
  const doorLos = (await awaitId(9)) as {
    result?: { content?: Array<{ type: string; text: string }> };
  };
  const doorLosText = doorLos.result?.content?.[0]?.text ?? "";
  assert.ok(doorLosText.includes("BLOCKED at (2,3) (closed door)"), doorLosText);

  // Malun's path from the East gate.
  proc.stdin.write(
    `${JSON.stringify({
      jsonrpc: "2.0",
      id: 10,
      method: "tools/call",
      params: {
        name: "maze_path",
        arguments: { x: 9, y: 5 },
      },
    })}\n`,
  );
  const path = (await awaitId(10)) as {
    result?: { content?: Array<{ type: string; text: string }> };
  };
  const pathText = path.result?.content?.[0]?.text ?? "";
  assert.ok(pathText.startsWith("PATH (9,5) → (5,5): 8 tiles"), pathText);
  assert.ok(pathText.includes("NEXT: (8,5)"), pathText);
  assert.ok(
    pathText.includes(
      "DOORS ON ROUTE (she opens them, loud — they stay open): (8,5) (8,7) (6,7) (6,5)",
    ),
    pathText,
  );

  proc.kill();
  passed++;
  console.log("  ok  stdio transport smoke test (initialize/tools/call)");
}

// ------------------------------------------------------------- http smoke ----

async function httpSmoke(): Promise<void> {
  const port = 8791;
  const proc = spawn("node", ["dist/index.js", "--http", `--port=${port}`], {
    cwd: process.cwd(),
  });
  try {
    await once(proc.stderr, "data"); // "listening" line goes to stderr
    const post = async (body: unknown) => {
      const res = await fetch(`http://127.0.0.1:${port}/mcp`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
        },
        body: JSON.stringify(body),
      });
      assert.equal(res.status, 200);
      const ct = res.headers.get("content-type") ?? "";
      assert.ok(ct.includes("application/json"), ct);
      return (await res.json()) as {
        result?: Record<string, unknown>;
      };
    };

    const init = await post({
      jsonrpc: "2.0",
      id: 10,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "smoke", version: "0.0.0" },
      },
    });
    assert.equal(
      (init.result?.serverInfo as { name?: string } | undefined)?.name,
      "malun-maze",
    );

    const room = await post({
      jsonrpc: "2.0",
      id: 11,
      method: "tools/call",
      params: { name: "maze_room", arguments: { x: 8, y: 8 } },
    });
    const content = room.result?.content as
      | Array<{ text: string }>
      | undefined;
    assert.ok(content?.[0]?.text.includes("Tentacle trap"));

    const map = await post({
      jsonrpc: "2.0",
      id: 12,
      method: "tools/call",
      params: {
        name: "maze_map",
        arguments: { x: 5, y: 5, seen: ["5,5", "4,5", "6,5", "5,4", "5,6"] },
      },
    });
    const mapText = (
      (map.result?.content as Array<{ text: string }> | undefined) ?? [{ text: "" }]
    )[0].text;
    assert.ok(mapText.includes("STATE: U(5,5)"));
    assert.ok(mapText.includes("<div class=\"c you\" title=\"5,5\">U</div>"));
  } finally {
    proc.kill();
  }
  passed++;
  console.log("  ok  HTTP transport smoke test (initialize/tools/call, stateless)");
}

// ------------------------------------------------------------------ run ----

console.log("maze logic:");
await stdioSmoke();
await httpSmoke();
console.log(`\n${passed} tests passed`);

console.log("\n--- turn-0 block for the card's first_mes ---");
// v6: the seen list holds tiles he has been in — at spawn, only (5,5).
const seen0 = new Set(["5,5"]);
console.log(renderState(5, 5, seen0, 9, 5));
console.log(renderHtml(5, 5, seen0));
