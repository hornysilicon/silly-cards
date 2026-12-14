/**
 * Journey proof suite for the malun-maze MCP server (mcp/malun-maze/).
 *
 * It drives the real server exactly the way the card's post-history
 * instructions drive it: a real MCP client over stdio (the transport the
 * frontend spawns), tools/call per turn, and the seen / open lists
 * round-tripped from the tool outputs verbatim — the model is told to copy
 * the SEEN: line, so this suite does too.
 *
 * Five journeys, all starting from the canonical turn 0 (card first_mes):
 *   N / S / W / E — {{user}} walks 1 tile/turn from (5,5) to each gate
 *                   while Malun patrols 1 tile/turn from her start (9,5)
 *                   to the center chamber (5,5) — her first_mes plan,
 *                   "8 turns at patrol" — and hunts him (maze_path
 *                   to_x/to_y) if the run continues past her arrival.
 *   M             — Malun's clean walk (9,5) → (5,5) with the user parked
 *                   at the spawn: isolates her leg and her door openings.
 *
 * v5/v6 design — interlocking rooms, checked as invariants (there is NO
 * parallel reimplementation of the server here; every check asserts a rule
 * of the intended game, the card's own turn-0 block, or the internal
 * consistency of what the tools return):
 *   1. The maze is a checkerboard: rooms and doors strictly alternate —
 *      you are always IN a space, every passage is exactly one door.
 *   2. THE rule: when {{user}} moves to a new tile, no previously unknown
 *      room is discovered that is not adjacent to the current tile —
 *      REVEALED is exactly the entered tile plus its orthogonal
 *      neighbours, minus what was already on the map.
 *   3. The seen list holds the tiles he has BEEN IN (it gains exactly the
 *      tile he entered, never loses any); the open list is exactly the
 *      doors the user and Malun have stepped through; no WARNING lines.
 *   4. The map grid renders tiles he has been in as seen (·), their
 *      unexplored neighbours as D — closed doors AND rooms not yet
 *      entered: a room glimpsed through a doorway stays D until he steps
 *      into it — gates E once on the map, Malun never drawn.
 *   5. Malun's route is contiguous, one tile per turn, to the declared
 *      target; the card's "8 turns at patrol" plan holds.
 *   6. Turn 0 is byte-compared with the card's first_mes (STATE line and
 *      the embedded map block).
 *
 * All turns, checks and rendered maps are compiled into one HTML report:
 * test/journey-report.html.
 *
 * Run: npm run journey   (in mcp/malun-maze/)
 */

import { readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const MCP_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPORT_PATH = join(MCP_DIR, "test", "journey-report.html");
const CARD_PATH = resolve(MCP_DIR, "..", "..", "succubi", "Malun.json");
const MAP_MARKER = "MAP (paste verbatim, do not edit):";

// ============================================================================
// Card fixtures — ground truth from succubi/Malun.json (not from src/)
// ============================================================================

const card = JSON.parse(await readFile(CARD_PATH, "utf8")) as {
  data: { first_mes: string };
};
const firstMes = card.data.first_mes;
/** The card's turn-0 STATE line, e.g. "STATE: U(5,5) · M(9,5) · open: none · seen: (5,5)" */
const cardStateLine = firstMes.match(/^STATE: .*$/m)![0];
/** The turn-0 map block the card embeds (byte-compared against maze_map). */
const cardMapHtml = firstMes
  .slice(
    firstMes.indexOf('<div style="max-width:420px'),
    firstMes.indexOf("<details>"),
  )
  .replace(/\s+$/, "");
/** The seen list the model would copy out of the turn-0 STATE line. */
const cardSeenParam = cardStateLine.match(/seen: (.+)$/m)![1];

// ============================================================================
// The canonical layout as a data table (for invariant / consistency checks —
// NOT a reimplementation of any tool logic).
// ============================================================================

const ROWS: readonly string[] = [
  "####E####",
  "#.D.D.#.#",
  "#D#D#D#D#",
  "#.#.D.#.#",
  "ED#DID#DE",
  "#.##D.#.#",
  "#D#D.D.D#",
  "#.#.D#D.#",
  "####E####",
];

type Dir = "north" | "south" | "east" | "west";
const DIR_ORDER: readonly Dir[] = ["north", "south", "east", "west"];
const DELTA: Readonly<Record<Dir, readonly [number, number]>> = {
  north: [0, -1],
  south: [0, 1],
  west: [-1, 0],
  east: [1, 0],
};
type Tile = "wall" | "floor" | "exit" | "start" | "door";

/** The five special rooms (canonical v5 positions). */
const SPECIAL_ROOMS: Readonly<Record<string, string>> = {
  "2,2": "Sex dungeon",
  "2,4": "Teleport trap",
  "2,6": "Aphrodisiac trap",
  "6,2": "Glory Hole",
  "8,8": "Tentacle trap",
};

const key = (x: number, y: number): string => `${x},${y}`;
const parseKey = (k: string): [number, number] =>
  k.split(",").map(Number) as [number, number];

function tile(x: number, y: number): Tile {
  if (x < 1 || x > 9 || y < 1 || y > 9) return "wall";
  const ch = ROWS[y - 1]!.charAt(x - 1);
  if (ch === "E") return "exit";
  if (ch === "I") return "start";
  if (ch === "D") return "door";
  if (ch === ".") return "floor";
  return "wall";
}
const walkable = (x: number, y: number): boolean => tile(x, y) !== "wall";
const tileOf = (k: string): Tile => tile(...parseKey(k));
const isDoor = (k: string): boolean => tileOf(k) === "door";

/** Walkable orthogonal neighbours of a tile, N,S,E,W order. */
function walkableNeighbours(x: number, y: number): string[] {
  const out: string[] = [];
  for (const d of DIR_ORDER) {
    const [dx, dy] = DELTA[d];
    if (walkable(x + dx, y + dy)) out.push(key(x + dx, y + dy));
  }
  return out;
}

const rowMajor = (keys: Iterable<string>): string[] =>
  [...keys].sort((a, b) => {
    const [ax, ay] = parseKey(a);
    const [bx, by] = parseKey(b);
    return ay - by || ax - bx;
  });
const jsonList = (set: ReadonlySet<string>): string =>
  JSON.stringify(rowMajor(set));
const parenList = (keys: Iterable<string>): string =>
  [...keys].map((t) => `(${t})`).join(" ");

/** What the ROOM: line must say for a tile (data table, not logic). */
function roomLineOf(k: string): string {
  if (SPECIAL_ROOMS[k]) return `ROOM: ${SPECIAL_ROOMS[k]} (special room)`;
  const t = tileOf(k);
  if (t === "exit") return "ROOM: gate — one of the four exits";
  if (t === "start") return "ROOM: Center Chamber (start tile)";
  if (t === "door") return "ROOM: doorway";
  return "ROOM: floor — narrate freely";
}

const GATES: Readonly<Record<string, string>> = {
  "5,1": "North",
  "5,9": "South",
  "1,5": "West",
  "9,5": "East",
};

// ============================================================================
// Check recorder — collect everything, fail loudly at the end, never abort.
// ============================================================================

interface Check {
  name: string;
  pass: boolean;
  expected?: string;
  actual?: string;
  note?: string;
}

function diffAt(expected: string, actual: string): string {
  if (expected === actual) return "";
  let i = 0;
  while (i < Math.min(expected.length, actual.length) && expected[i] === actual[i])
    i++;
  const ctx = (s: string): string =>
    JSON.stringify(s.slice(Math.max(0, i - 30), i + 50));
  return `first divergence at char ${i}: expected ${ctx(expected)} got ${ctx(actual)}`;
}

const checks: Check[] = [];
function record(
  name: string,
  expected: unknown,
  actual: unknown,
): Check {
  const e = typeof expected === "string" ? expected : JSON.stringify(expected);
  const a = typeof actual === "string" ? actual : JSON.stringify(actual);
  const c: Check = { name, pass: e === a, expected: e, actual: a };
  if (!c.pass) c.note = diffAt(e, a);
  checks.push(c);
  return c;
}
function recordSet(
  name: string,
  expected: ReadonlySet<string>,
  actual: ReadonlySet<string>,
): Check {
  const e = new Set(expected);
  const a = new Set(actual);
  const eq =
    e.size === a.size && [...e].every((t) => a.has(t));
  const c: Check = {
    name,
    pass: eq,
    expected: eq ? undefined : jsonList(e),
    actual: eq ? undefined : jsonList(a),
  };
  if (!eq) c.note = "set contents differ (row-major order)";
  checks.push(c);
  return c;
}
function recordBool(name: string, pass: boolean, note?: string): Check {
  const c: Check = { name, pass };
  if (note !== undefined && !pass) c.note = note;
  checks.push(c);
  return c;
}

// ============================================================================
// Turn records for the report
// ============================================================================

interface Output {
  tool: string;
  text: string;
}

interface TurnRecord {
  scenarioId: string;
  turn: number;
  userMove: string; // "— (no move)" for turn 0 / parked user
  malunMove: string;
  malunMode: string;
  losShort: string;
  roomLine: string;
  badges: string[];
  checks: Check[];
  outputs: Output[];
  mapHtml: string;
  stateLine: string;
}

interface ScenarioResult {
  id: string;
  title: string;
  blurb: string;
  route: Dir[];
  turns: TurnRecord[];
  userExit: string | null;
  malunArrivedCenter: number | null;
  malunEnd: string;
  encounters: string[];
  failedChecks: Check[];
  totalChecks: number;
}

// ============================================================================
// Scenarios — {{user}} from (5,5) to each gate; Malun (9,5) → center (5,5).
// The v5 routes walk room → door → room → door → gate.
// ============================================================================

interface ScenarioSpec {
  id: string;
  title: string;
  blurb: string;
  route: Dir[];
  userMoves: boolean;
  /** Tile that ends the run (a gate) — null for the Malun-only walk. */
  target: [number, number] | null;
}

const SCENARIOS: ScenarioSpec[] = [
  {
    id: "N",
    title: "Run to the North gate",
    blurb:
      "{{user}}: (5,5) → (5,4) door → (4,4) NW landing → (4,3) door → (4,2) room → (5,2) door → (5,1) gate. Turn 1 puts the two rooms beyond the first doorway on the map as unexplored D; turn 3 (the reported case) shows the room beyond the second doorway as D, not as seen; turn 4 enters it and reveals exactly its two doors. Malun: (9,5) → center, patrol.",
    route: ["north", "west", "north", "north", "east", "north"],
    userMoves: true,
    target: [5, 1],
  },
  {
    id: "S",
    title: "Run to the South gate",
    blurb:
      "{{user}}: (5,5) → (5,6) door → (5,7) crossroads room → (5,8) door → (5,9) gate. Turn 1 (the other reported case): stepping into the south doorway puts the crossroads room on the map as unexplored D — seen only when he enters it on turn 2. The run ends (turn 4) before Malun finishes her patrol. Malun: (9,5) → center, patrol.",
    route: ["south", "south", "south", "south"],
    userMoves: true,
    target: [5, 9],
  },
  {
    id: "W",
    title: "Run to the West gate",
    blurb:
      "{{user}}: (5,5) → (5,4) → (4,4) → (4,3) → (4,2) → (3,2) → (2,2) → (2,3) → (2,4) → (2,5) → (1,5) — room, door, room, door all the way: through the Sex dungeon, Teleport trap and Aphrodisiac trap rooms (the card makes those narrative traps; the MCP is a geometry oracle, so the walk continues geometrically) to the W gate. Malun reaches the center on turn 8, then hunts (maze_path to_x/to_y) for the last two turns.",
    route: [
      "north",
      "west",
      "north",
      "north",
      "west",
      "west",
      "south",
      "south",
      "south",
      "west",
    ],
    userMoves: true,
    target: [1, 5],
  },
  {
    id: "E",
    title: "Run to the East gate",
    blurb:
      "{{user}}: (5,5) → (6,5) → (6,6) → (6,7) → (7,7) → (8,7) → (8,6) → (8,5) → (9,5) — the exact reverse of Malun's patrol route, so they meet head-on: SPOTTED down the row of rooms on turn 3, same tile (7,7) on turn 4, then cross and both arrive (user at the gate, Malun at the center) on turn 8. Correct geometry, not a failure.",
    route: ["east", "south", "south", "east", "east", "north", "north", "east"],
    userMoves: true,
    target: [9, 5],
  },
  {
    id: "M",
    title: "Malun's clean walk (user parks at the spawn)",
    blurb:
      "{{user}} stays at (5,5); Malun patrols (9,5) → (8,5) → (8,6) → (8,7) → (7,7) → (6,7) → (6,6) → (6,5) → (5,5). His map never changes — the map is drawn by HIS exploration, and her doors do not render for him; her walk is visible only in the STATE line and the LOS verdicts (which flip as she cracks doors open) — until she walks straight into him at the center on turn 8.",
    route: [],
    userMoves: false,
    target: null,
  },
];

// ============================================================================
// Client harness — real MCP client over stdio, like the frontend spawns it.
// ============================================================================

const client = new Client({ name: "journey-suite", version: "1.0.0" });
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [join(MCP_DIR, "dist", "index.js")],
  cwd: MCP_DIR,
  stderr: "inherit",
});
await client.connect(transport);

async function call(
  scenarioTurn: { scenarioId: string; turn: number },
  tool: string,
  args: Record<string, unknown>,
): Promise<string> {
  const res = await client.callTool({ name: tool, arguments: args });
  const text = (res.content ?? [])
    .filter((b): b is { type: "text"; text: string } => b.type === "text")
    .map((b) => b.text)
    .join("");
  if (res.isError) {
    recordBool(
      `${scenarioTurn.scenarioId} t${scenarioTurn.turn}: tools/call ${tool} returns success`,
      false,
      `tool returned isError: ${text}`,
    );
    throw new Error(`${tool} isError: ${text}`);
  }
  return text;
}

// ============================================================================
// Output parsing (regexes over the tool text — like the model reading it)
// ============================================================================

const tilesOf = (line: string): string[] =>
  [...line.matchAll(/\((\d,\d)\)/g)].map((m) => m[1]!);
/** Extract the `SEEN: …` payload (the JSON array) from a tool output. */
function seenParamOf(text: string): string | null {
  const m = /^SEEN: (.+)$/m.exec(text);
  return m ? m[1]! : null;
}
function seenSetOf(text: string): Set<string> | null {
  const p = seenParamOf(text);
  if (p === null) return null;
  try {
    return new Set(JSON.parse(p) as string[]);
  } catch {
    return null;
  }
}
/** Extract the `OPEN: …` payload from a maze_move output (absent when empty). */
function openSetOf(text: string): Set<string> | null {
  const m = /^OPEN: (.+)$/m.exec(text);
  if (!m) return new Set<string>();
  try {
    return new Set(JSON.parse(m[1]!) as string[]);
  } catch {
    return null;
  }
}
function revealedOf(text: string): string[] | null {
  const m = /^REVEALED: (.*)$/m.exec(text);
  if (!m) return null;
  if (m[1] === "nothing new") return [];
  return tilesOf(m[1]!);
}
function roomLineOfText(text: string): string | null {
  const m = /^ROOM: .*$/m.exec(text);
  return m ? m[0] : null;
}
/** Directions listed on the `DOORS at (x,y): …` line. */
function doorsDirsOf(text: string): string[] | null {
  const m = /^DOORS at \((\d,\d)\): (.*)$/m.exec(text);
  if (!m) return null;
  if (m[2] === "none") return [];
  return m[2]!
    .split(";")
    .map((seg) => /^(north|south|east|west)\b/.exec(seg.trim()))
    .filter((r): r is RegExpExecArray => r !== null)
    .map((r) => r[1]!);
}
function headerOf(text: string): { from: string; to: string } | null {
  const m = /^OK: \((\d,\d)\) → \((\d,\d)\)/m.exec(text);
  return m ? { from: m[1]!, to: m[2]! } : null;
}
function nextOf(text: string): string | null {
  const m = /^NEXT: \((\d,\d)\)$/m.exec(text);
  return m ? m[1]! : null;
}
function routeOf(text: string): { from: string; to: string; steps: number; route: string[] } | null {
  const m = /^PATH \((\d,\d)\) → \((\d,\d)\): (\d+) tiles/m.exec(text);
  if (!m) return null;
  const rm = /^ROUTE: (.*)$/m.exec(text);
  return {
    from: m[1]!,
    to: m[2]!,
    steps: Number(m[3]!),
    route: rm ? tilesOf(rm[1]!) : [],
  };
}
const adjacent = (a: string, b: string): boolean => {
  const [ax, ay] = parseKey(a);
  const [bx, by] = parseKey(b);
  return Math.abs(ax - bx) + Math.abs(ay - by) === 1;
};

// ============================================================================
// Journey engine — the card's TURN ORDER: user moves, then Malun, then map.
// State round-trips through the tool outputs exactly like the model does.
// ============================================================================

interface JourneyState {
  user: [number, number];
  malun: [number, number];
  malunMode: "patrol" | "hunt";
  seenParam: string; // verbatim `seen` string (copied from the last tool result)
  seen: Set<string>; // parsed from seenParam — what the model re-sends
  mergedOpen: Set<string>; // the STATE `open:` list the model maintains
}

function jsonParam(set: ReadonlySet<string>): string {
  return jsonList(set);
}

async function runScenario(spec: ScenarioSpec): Promise<ScenarioResult> {
  const turns: TurnRecord[] = [];
  const encounters: string[] = [];
  let userExit: string | null = null;
  let malunArrivedCenter: number | null = null;
  const firstTurnChecks = checks.length;

  const st: JourneyState = {
    user: [5, 5],
    malun: [9, 5],
    malunMode: "patrol",
    seenParam: cardSeenParam, // copied verbatim out of the turn-0 STATE line
    seen: new Set<string>(
      cardSeenParam
        .replace(/[()]/g, "")
        .split(/\s+/)
        .filter((s) => s.length > 0),
    ),
    mergedOpen: new Set<string>(),
  };

  const pushTurn = (t: TurnRecord): void => {
    t.checks = checks.splice(firstTurnChecks, checks.length - firstTurnChecks);
    turns.push(t);
  };

  // ---------------------------------------------------------------- turn 0 --
  {
    const outputs: Output[] = [];
    // Her plan from the East gate — the card says "8 turns at patrol".
    const pathText = await call(
      { scenarioId: spec.id, turn: 0 },
      "maze_path",
      { x: st.malun[0], y: st.malun[1] },
    );
    outputs.push({ tool: "maze_path (Malun's plan)", text: pathText });
    const plan = routeOf(pathText);
    recordBool(
      "t0 Malun's plan is 8 tiles — the card's first_mes says '8 turns at patrol'",
      plan?.to === "5,5" && plan?.steps === 8,
      plan ? `plan: ${plan.steps} tiles to (${plan.to})` : "no PATH line",
    );
    recordBool(
      "t0 her ROUTE is contiguous from (9,5) to the center",
      plan !== null &&
        plan.route[0] === "9,5" &&
        plan.route[plan.route.length - 1] === "5,5" &&
        plan.route.every((k, i) => i === 0 || adjacent(plan.route[i - 1]!, k)),
    );

    // The turn-0 map, rendered from the card's own STATE line.
    const mapText = await call(
      { scenarioId: spec.id, turn: 0 },
      "maze_map",
      {
        x: st.user[0],
        y: st.user[1],
        seen: st.seenParam,
        open: "[]",
        malun_x: st.malun[0],
        malun_y: st.malun[1],
      },
    );
    outputs.push({ tool: "maze_map (turn 0)", text: mapText });
    const mapHtml = mapText.slice(
      mapText.indexOf(MAP_MARKER) + MAP_MARKER.length + 1,
    );
    const stateLine = mapText.split("\n")[0]!;
    record(
      "t0 STATE line matches the card's first_mes STATE (ground truth)",
      cardStateLine,
      stateLine,
    );
    record(
      "t0 map HTML matches the card's first_mes map block (ground truth)",
      cardMapHtml,
      mapHtml,
    );
    recordBool(
      "t0 no WARNING — nothing was dropped",
      !mapText.includes("WARNING"),
    );
    // seed the round-trip from the tool output, like the model does
    const seen0 = seenSetOf(mapText);
    recordSet(
      "t0 SEEN param round-trips the card's spawn tile",
      st.seen,
      seen0 ?? new Set<string>(),
    );
    if (seen0) {
      st.seen = seen0;
      st.seenParam = seenParamOf(mapText) ?? st.seenParam;
    }

    const losText = await call(
      { scenarioId: spec.id, turn: 0 },
      "maze_line_of_sight",
      {
        from_x: st.malun[0],
        from_y: st.malun[1],
        to_x: st.user[0],
        to_y: st.user[1],
        open: jsonParam(st.mergedOpen),
      },
    );
    outputs.push({ tool: "maze_line_of_sight (M → U)", text: losText });

    pushTurn({
      scenarioId: spec.id,
      turn: 0,
      userMove: "spawn — no move yet",
      malunMove: "outside, at the East gate — enters turn 1",
      malunMode: "patrol",
      losShort: losText.replace(/^LOS [^:]+: /, "").split("\n")[0]!,
      roomLine: "ROOM: Center Chamber (start tile)",
      badges: ["TURN 0"],
      checks: [],
      outputs,
      mapHtml,
      stateLine,
    });
  }

  // ------------------------------------------------------------ turns 1..N --
  const totalTurns = spec.userMoves ? spec.route.length : 8; // M: her 8-tile walk
  for (let t = 1; t <= totalTurns; t++) {
    const outputs: Output[] = [];
    const badges: string[] = [];
    const userBefore: [number, number] = [...st.user] as [number, number];
    const malunBefore: [number, number] = [...st.malun] as [number, number];
    const prevSeen = new Set(st.seen);
    const prevOpen = new Set(st.mergedOpen);
    let roomLineForTurn = "—";
    const tag = `${spec.id} t${t}`;

    // 1. Resolve {{user}}'s move (the card's turn order: him first).
    if (spec.userMoves) {
      const dir = spec.route[t - 1]!;
      const [dx, dy] = DELTA[dir];
      const moveText = await call(
        { scenarioId: spec.id, turn: t },
        "maze_move",
        {
          x: st.user[0],
          y: st.user[1],
          dir,
          seen: st.seenParam,
          open: jsonParam(st.mergedOpen),
        },
      );
      outputs.push({ tool: `maze_move (${dir})`, text: moveText });

      const header = headerOf(moveText);
      recordBool(
        `${tag} move: OK header — (${userBefore[0]},${userBefore[1]}) → (${userBefore[0] + dx},${userBefore[1] + dy}), one step ${dir}`,
        header?.from === key(userBefore[0], userBefore[1]) &&
          header?.to === key(userBefore[0] + dx, userBefore[1] + dy),
        header ? `header says (${header.from}) → (${header.to})` : "no OK header",
      );
      const dest = header ? header.to : key(userBefore[0], userBefore[1]);
      st.user = [...parseKey(dest)] as [number, number];

      // THE rule: a move puts only the entered tile's neighbourhood on the
      // map — tiles that were not on it yet (not been-in, not frontier).
      const revealed = revealedOf(moveText);
      const [dxD, dyD] = parseKey(dest);
      const known = new Set<string>(prevSeen);
      for (const k of prevSeen) {
        for (const n of walkableNeighbours(...parseKey(k))) known.add(n);
      }
      const expectedReveal = new Set<string>([
        dest,
        ...walkableNeighbours(dxD, dyD),
      ]);
      for (const k of expectedReveal) if (known.has(k)) expectedReveal.delete(k);
      recordSet(
        `${tag} reveal: only the entered tile + its orthogonal neighbours appear on the map (nothing beyond is discovered)`,
        expectedReveal,
        new Set(revealed ?? []),
      );

      // seen list: the tiles he has BEEN IN — previous + the tile he entered.
      const seenNow = seenSetOf(moveText);
      const expectedSeen = new Set(prevSeen);
      expectedSeen.add(dest);
      recordSet(
        `${tag} seen list: SEEN == previous + the tile he entered — never loses tiles (${expectedSeen.size} tiles been in)`,
        expectedSeen,
        seenNow ?? new Set<string>(),
      );

      // open list: exactly previous ∪ the doors he stood on / stepped through.
      const openNow = openSetOf(moveText);
      const expectedOpen = new Set(prevOpen);
      if (isDoor(key(userBefore[0], userBefore[1]))) expectedOpen.add(key(userBefore[0], userBefore[1]));
      if (isDoor(dest)) expectedOpen.add(dest);
      recordSet(
        `${tag} open list: OPEN == previous OPEN ∪ the doors he stepped through (${expectedOpen.size} doors)`,
        expectedOpen,
        openNow ?? new Set<string>(),
      );

      recordBool(`${tag} no WARNING — nothing was dropped`, !moveText.includes("WARNING"));

      // ROOM line: the right room for the tile (table lookup).
      record(
        `${tag} ROOM line names the right room for (${dest})`,
        roomLineOf(dest),
        roomLineOfText(moveText) ?? "(no ROOM line)",
      );

      // DOORS line: covers exactly the tile's walkable neighbours.
      const dirs = doorsDirsOf(moveText);
      const [dx0, dy0] = parseKey(dest);
      const walkableDirs = DIR_ORDER.filter((d) => {
        const [ddx, ddy] = DELTA[d];
        return walkable(dx0 + ddx, dy0 + ddy);
      });
      recordBool(
        `${tag} DOORS line covers exactly the walkable neighbours of (${dest})`,
        dirs !== null &&
          dirs.length === walkableDirs.length &&
          walkableDirs.every((d) => dirs.includes(d)),
        dirs === null
          ? "no DOORS line"
          : `listed: ${dirs.join(",") || "none"} — walkable: ${walkableDirs.join(",") || "none"}`,
      );

      roomLineForTurn = roomLineOfText(moveText) ?? "—";
      // round-trip: copy the SEEN: line verbatim, merge the tool's OPEN list
      st.seenParam = seenParamOf(moveText) ?? st.seenParam;
      st.seen = seenNow ?? st.seen;
      st.mergedOpen = openNow ?? st.mergedOpen;
    }

    // 2. Move Malun after him — 1 tile along her route (patrol: to the
    //    center; hunt: to_x/to_y = user's position).
    const hunt = st.malunMode === "hunt";
    const target = hunt
      ? key(st.user[0], st.user[1])
      : "5,5";
    const pathArgs: Record<string, unknown> = hunt
      ? { x: st.malun[0], y: st.malun[1], to_x: st.user[0], to_y: st.user[1] }
      : { x: st.malun[0], y: st.malun[1] };
    const pathText = await call(
      { scenarioId: spec.id, turn: t },
      "maze_path",
      pathArgs,
    );
    outputs.push({
      tool: hunt ? "maze_path (hunt → user)" : "maze_path (patrol → center)",
      text: pathText,
    });
    if (key(st.malun[0], st.malun[1]) === target) {
      record(
        `${tag} path: she is at the target → "already the target"`,
        `PATH: (${st.malun[0]},${st.malun[1]}) is already the target.`,
        pathText,
      );
    } else {
      const path = routeOf(pathText);
      recordBool(
        `${tag} path: ROUTE is contiguous, starts at her tile, ends at the target (${target})`,
        path !== null &&
          path.from === key(st.malun[0], st.malun[1]) &&
          path.to === target &&
          path.route.length === path.steps + 1 &&
          path.route.every((k, i) => i === 0 || adjacent(path.route[i - 1]!, k)),
        path
          ? `route has ${path.route.length} tiles for ${path.steps} steps`
          : "no PATH line",
      );
      const next = nextOf(pathText);
      recordBool(
        `${tag} path: NEXT is one tile from her position`,
        next !== null && adjacent(key(st.malun[0], st.malun[1]), next),
        next === null ? "no NEXT line" : `NEXT (${next})`,
      );
      if (next) {
        st.malun = [...parseKey(next)] as [number, number];
        if (isDoor(next)) {
          // she cracks doors loudly — the card says add them to the open list
          st.mergedOpen.add(next);
          badges.push(`MALUN OPENS (${next})`);
        }
      }
    }
    if (st.malunMode === "patrol" && st.malun[0] === 5 && st.malun[1] === 5) {
      malunArrivedCenter = t;
      badges.push("MALUN AT CENTER");
      if (t < totalTurns) {
        st.malunMode = "hunt";
        badges.push("SWITCHES TO HUNT");
      }
    }

    // 3. Render the map the model pastes into the reply.
    const mapText = await call(
      { scenarioId: spec.id, turn: t },
      "maze_map",
      {
        x: st.user[0],
        y: st.user[1],
        seen: st.seenParam,
        open: jsonParam(st.mergedOpen),
        malun_x: st.malun[0],
        malun_y: st.malun[1],
      },
    );
    outputs.push({ tool: "maze_map", text: mapText });
    const mapHtml = mapText.slice(
      mapText.indexOf(MAP_MARKER) + MAP_MARKER.length + 1,
    );
    const stateLine = mapText.split("\n")[0]!;

    // STATE line: full compare against the trackers (card format, no count).
    const expectedState =
      `STATE: U(${st.user[0]},${st.user[1]}) · M(${st.malun[0]},${st.malun[1]}) · ` +
      `open: ${st.mergedOpen.size > 0 ? parenList(rowMajor(st.mergedOpen)) : "none"} · ` +
      `seen: ${parenList(rowMajor(st.seen))}`;
    record(
      `${tag} STATE line matches the trackers (U, M, open list, been-in list)`,
      expectedState,
      stateLine,
    );

    // Map grid (v6): · = tiles he has been in; D = their walkable
    // neighbours he has not entered (the frontier — closed doors AND
    // rooms not yet entered); E = gates on the map; ? = fog. Malun is
    // never drawn. The open list plays no part in rendering.
    const cells = [
      ...mapHtml.matchAll(
        /<div class="c ([a-z ]+)" title="(\d,\d)">([^<]*)<\/div>/g,
      ),
    ].map((m) => ({ cls: m[1]!, title: m[2]!, label: m[3]! }));
    const frontier = new Set<string>();
    for (const k of st.seen) {
      for (const n of walkableNeighbours(...parseKey(k))) frontier.add(n);
    }
    for (const k of st.seen) frontier.delete(k);
    const userKey = key(st.user[0], st.user[1]);
    const cellDiff =
      cells.length !== 81
        ? `expected 81 cells, got ${cells.length}`
        : cells
            .map((g) => {
              const t = g.title;
              let cls: string;
              let label: string;
              if (t === userKey) {
                cls = "you";
                label = "U";
              } else if (tileOf(t) === "exit" && (st.seen.has(t) || frontier.has(t))) {
                cls = "ex";
                label = "E";
              } else if (st.seen.has(t)) {
                // tiles he has been in: rooms and walked-through doorways
                cls = "fl";
                label = "·";
              } else if (frontier.has(t)) {
                // unexplored: closed doors and rooms not yet entered
                cls = "dr";
                label = "D";
              } else {
                cls = "fog";
                label = "?";
              }
              return g.cls === cls && g.label === label
                ? null
                : `(${t}): want class=${cls} label=${JSON.stringify(label)}, got class=${g.cls} label=${JSON.stringify(g.label)}`;
            })
            .filter((s): s is string => s !== null)
            .slice(0, 8)
            .join("; ");
    recordBool(
      `${tag} map grid: 81 cells — been-in tiles ·, unexplored neighbours D, gates E, fog elsewhere`,
      cellDiff === "",
      cellDiff || undefined,
    );
    recordBool(
      `${tag} map structure: 9 rows, R1..R9 comments, legend complete, Malun never drawn`,
      (mapHtml.match(/<div class="rw">/g) ?? []).length === 9 &&
        [1, 2, 3, 4, 5, 6, 7, 8, 9].every((r) =>
          mapHtml.includes(`<!-- R${r} -->`),
        ) &&
        !mapHtml.includes(">M<") &&
        mapHtml.includes("unknown") &&
        mapHtml.includes("door") &&
        mapHtml.includes("gate"),
    );
    recordBool(`${tag} map: no WARNING — nothing was dropped`, !mapText.includes("WARNING"));
    if (!spec.userMoves) {
      // parked user: the map's SEEN param is the round-trip source
      const seenNow = seenSetOf(mapText);
      recordSet(
        `${tag} seen list: SEEN unchanged for the parked user`,
        st.seen,
        seenNow ?? new Set<string>(),
      );
      if (seenNow) {
        st.seen = seenNow;
        st.seenParam = seenParamOf(mapText) ?? st.seenParam;
      }
      roomLineForTurn = roomLineOf(key(st.user[0], st.user[1]));
    }

    // 4. Encounter check — reported (not asserted): the unit tests cover
    //    the LOS logic; here it is game information for the report.
    const losText = await call(
      { scenarioId: spec.id, turn: t },
      "maze_line_of_sight",
      {
        from_x: st.malun[0],
        from_y: st.malun[1],
        to_x: st.user[0],
        to_y: st.user[1],
        open: jsonParam(st.mergedOpen),
      },
    );
    outputs.push({ tool: "maze_line_of_sight (M → U)", text: losText });
    const losShort = losText.replace(/^LOS [^:]+: /, "").split("\n")[0]!;
    if (st.malun[0] === st.user[0] && st.malun[1] === st.user[1]) {
      badges.push("SAME TILE — encounter");
      encounters.push(`t${t}: same tile (${key(st.user[0], st.user[1])})`);
    } else if (losText.includes("CLEAR")) {
      badges.push("SPOTTED — clear sightline");
      encounters.push(
        `t${t}: clear LOS (${key(st.user[0], st.user[1])} ↔ ${key(st.malun[0], st.malun[1])})`,
      );
    }

    // 5. Did he make it out?
    const uk = key(st.user[0], st.user[1]);
    if (tileOf(uk) === "exit") {
      userExit = uk;
      badges.push(`EXIT — ${GATES[uk]} gate`);
    }

    pushTurn({
      scenarioId: spec.id,
      turn: t,
      userMove: spec.userMoves
        ? `(${userBefore[0]},${userBefore[1]}) → (${st.user[0]},${st.user[1]}) ${spec.route[t - 1]}`
        : "parked at (5,5)",
      malunMove: `(${malunBefore[0]},${malunBefore[1]}) → (${st.malun[0]},${st.malun[1]})`,
      malunMode: st.malunMode,
      losShort,
      roomLine: roomLineForTurn,
      badges,
      checks: [],
      outputs,
      mapHtml,
      stateLine,
    });

    if (userExit !== null) break; // he's out — run over
  }

  // end-of-scenario assertions — folded into the last turn's record
  if (spec.target) {
    recordBool(
      `${spec.id}: {{user}} ends on the ${GATES[key(spec.target[0], spec.target[1])]} gate (${key(spec.target[0], spec.target[1])})`,
      st.user[0] === spec.target[0] && st.user[1] === spec.target[1],
      `final tile: (${st.user[0]},${st.user[1]})`,
    );
  }
  if (spec.id === "M") {
    recordBool(
      "M: Malun ends on the center chamber (5,5) after her 8-tile walk",
      st.malun[0] === 5 && st.malun[1] === 5,
    );
  }
  if (turns.length > 0) {
    turns[turns.length - 1]!.checks.push(
      ...checks.splice(firstTurnChecks, checks.length - firstTurnChecks),
    );
  } else {
    checks.splice(firstTurnChecks, checks.length - firstTurnChecks);
  }

  const scenarioChecks = turns.flatMap((r) => r.checks);
  return {
    id: spec.id,
    title: spec.title,
    blurb: spec.blurb,
    route: spec.route,
    turns,
    userExit,
    malunArrivedCenter,
    malunEnd: `(${st.malun[0]},${st.malun[1]})`,
    encounters,
    failedChecks: scenarioChecks.filter((c) => !c.pass),
    totalChecks: scenarioChecks.length,
  };
}

// ============================================================================
// Report builder — every turn's map, checks and raw outputs in one file.
// ============================================================================

const esc = (s: string): string =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function checkHtml(c: Check): string {
  if (c.pass) {
    return `<div class="rep-check ok"><span class="rep-mark">✓</span> ${esc(c.name)}</div>`;
  }
  return `<div class="rep-check fail"><span class="rep-mark">✗</span> ${esc(c.name)}${c.note ? `<div class="rep-note">${esc(c.note)}</div>` : ""}${c.expected !== undefined ? `<details class="rep-diff"><summary>expected vs actual</summary><pre>EXPECTED:\n${esc(c.expected)}\n\nACTUAL:\n${esc(c.actual ?? "")}</pre></details>` : ""}</div>`;
}

function turnHtml(r: TurnRecord): string {
  const fail = r.checks.some((c) => !c.pass);
  const badges = r.badges
    .map(
      (b) =>
        `<span class="rep-badge ${b.includes("SAME TILE") || b.includes("SPOTTED") ? "hot" : b.startsWith("EXIT") ? "exit" : ""}">${esc(b)}</span>`,
    )
    .join("");
  const outputs = r.outputs
    .map(
      (o) =>
        `<div class="rep-call"><span class="rep-tool">${esc(o.tool)}</span><pre>${esc(o.text)}</pre></div>`,
    )
    .join("\n");
  return `  <div class="rep-turn ${fail ? "fail" : "ok"}" id="${r.scenarioId}-t${r.turn}">
    <div class="rep-turnhead">
      <span class="rep-t">Turn ${r.turn}</span>
      <span class="rep-move">U ${esc(r.userMove)}</span>
      <span class="rep-move">M ${esc(r.malunMove)} <em>(${esc(r.malunMode)})</em></span>
      <span class="rep-los">LOS: ${esc(r.losShort)}</span>
      ${badges}
      <span class="rep-count ${fail ? "fail" : "ok"}">${r.checks.filter((c) => c.pass).length}/${r.checks.length}</span>
    </div>
    <div class="rep-room">${esc(r.roomLine)}</div>
    <div class="rep-state">${esc(r.stateLine)}</div>
    <div class="rep-body">
      <div class="rep-mapbox">${r.mapHtml}</div>
      <div class="rep-side">
        <div class="rep-checks">${r.checks.map(checkHtml).join("\n")}</div>
        <details class="rep-raw"><summary>raw tool outputs (${r.outputs.length} calls)</summary>
${outputs}
        </details>
      </div>
    </div>
  </div>`;
}

function scenarioHtml(s: ScenarioResult): string {
  const ok = s.failedChecks.length === 0;
  const turns = s.turns.map(turnHtml).join("\n");
  const enc =
    s.encounters.length > 0
      ? `<div class="rep-enc">encounters: ${esc(s.encounters.join(" · "))}</div>`
      : "";
  return `<section class="rep-scenario ${ok ? "ok" : "fail"}" id="${s.id}">
  <h2>${esc(s.id)} — ${esc(s.title)}</h2>
  <div class="rep-blurb">${esc(s.blurb)}</div>
  <div class="rep-stats">turns: ${s.turns.length - 1} of movement · user ${s.userExit ? `exited at (${esc(s.userExit)})` : "parked at (5,5)"} · Malun ${s.malunArrivedCenter ? `reached the center on turn ${s.malunArrivedCenter}` : `ended at ${esc(s.malunEnd)}`} · checks: ${s.totalChecks - s.failedChecks.length}/${s.totalChecks} ${ok ? "✓ all pass" : `✗ ${s.failedChecks.length} FAILED`}</div>
  ${enc}
${turns}
</section>`;
}

function buildReport(results: ScenarioResult[], serverInfo: string): string {
  const allChecks = results.flatMap((r) => r.turns.flatMap((t) => t.checks));
  const failed = allChecks.filter((c) => !c.pass);
  const totalTurns = results.reduce((n, r) => n + r.turns.length, 0);
  const ok = failed.length === 0;
  const now = new Date().toISOString().replace("T", " ").slice(0, 19);

  const summary = results
    .map(
      (r) =>
        `<tr class="${r.failedChecks.length === 0 ? "ok" : "fail"}"><td><a href="#${r.id}">${esc(r.id)}</a></td><td>${esc(r.title)}</td><td>${r.turns.length - 1}</td><td>${r.userExit ? `(${esc(r.userExit)})` : "—"}</td><td>${r.malunArrivedCenter ? `center @ t${r.malunArrivedCenter}` : esc(r.malunEnd)}</td><td>${esc(r.encounters.join(" · ") || "—")}</td><td>${r.totalChecks - r.failedChecks.length}/${r.totalChecks}</td></tr>`,
    )
    .join("\n");

  const failureIndex = ok
    ? ""
    : `<div class="rep-failidx"><h3>Failures (${failed.length})</h3><ul>${failed
        .map((c) => {
          const turn = results
            .flatMap((r) => r.turns)
            .find((t) => t.checks.includes(c))!;
          return `<li><a href="#${turn.scenarioId}-t${turn.turn}">${esc(turn.scenarioId)} turn ${turn.turn}</a> — ${esc(c.name)}</li>`;
        })
        .join("\n")}</ul></div>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Malun maze MCP — journey proof report</title>
<style>
body{background:#0b0813;color:#cfc7e8;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;margin:0;padding:24px;line-height:1.45}
a{color:#ffd23f}
.rep-head{max-width:1100px;margin:0 auto 18px}
.rep-head h1{font-size:20px;color:#ece5ff;margin:0 0 6px}
.rep-meta{font-size:12px;color:#9c8fc7}
.rep-verdict{margin:14px 0;padding:10px 14px;border-radius:8px;font-weight:bold;font-size:15px}
.rep-verdict.ok{background:#0e2417;color:#46c680;border:1px solid #2c5c3f}
.rep-verdict.fail{background:#2a0f18;color:#ff5f7e;border:1px solid #6e1f36}
.rep-sum{max-width:1100px;margin:0 auto 22px}
.rep-sum table{border-collapse:collapse;width:100%;font-size:12px}
.rep-sum th,.rep-sum td{padding:6px 10px;border:1px solid #2c2342;text-align:left}
.rep-sum th{background:#141021;color:#9c8fc7}
.rep-sum tr.ok td{color:#cfc7e8}
.rep-sum tr.fail td{color:#ff5f7e}
.rep-failidx{max-width:1100px;margin:0 auto 22px;border:1px solid #6e1f36;border-radius:8px;padding:10px 16px;background:#1a0c12}
.rep-failidx h3{margin:0 0 6px;color:#ff5f7e;font-size:13px}
.rep-failidx ul{margin:0;padding-left:18px;font-size:12px}
.rep-howto{max-width:1100px;margin:0 auto 22px;font-size:12px;color:#9c8fc7;border:1px dashed #2c2342;border-radius:8px;padding:10px 16px}
.rep-scenario{max-width:1100px;margin:0 auto 34px}
.rep-scenario h2{font-size:16px;color:#ffd23f;border-bottom:1px solid #2c2342;padding-bottom:6px}
.rep-scenario.fail h2{color:#ff5f7e}
.rep-blurb{font-size:12px;color:#9c8fc7;margin:8px 0}
.rep-stats{font-size:12px;color:#cfc7e8;margin:6px 0 14px}
.rep-enc{font-size:12px;color:#ffb3c6;margin:0 0 14px}
.rep-turn{border:1px solid #2c2342;border-radius:10px;background:#120d1e;margin:14px 0;padding:12px 14px}
.rep-turn.fail{border-color:#6e1f36;background:#170e17}
.rep-turnhead{display:flex;flex-wrap:wrap;gap:10px;align-items:baseline;font-size:12px}
.rep-t{font-weight:bold;color:#ece5ff;font-size:14px}
.rep-move em{color:#9c8fc7;font-style:normal}
.rep-los{color:#9c8fc7}
.rep-count{margin-left:auto;font-weight:bold}
.rep-count.ok{color:#46c680}.rep-count.fail{color:#ff5f7e}
.rep-badge{background:#241b3d;border:1px solid #3d3357;border-radius:4px;padding:1px 7px;font-size:11px;color:#cfc7e8}
.rep-badge.hot{background:#3d1226;border-color:#7a1f4d;color:#ffb3c6}
.rep-badge.exit{background:#1e2410;border-color:#4a5c22;color:#ffd23f}
.rep-room,.rep-state{font-size:12px;color:#9c8fc7;margin:4px 0}
.rep-state{color:#cfc7e8}
.rep-body{display:flex;gap:18px;flex-wrap:wrap;margin-top:8px}
.rep-mapbox{flex:0 0 auto;padding:4px}
.rep-side{flex:1 1 340px;min-width:320px}
.rep-checks{font-size:12px}
.rep-check{margin:2px 0}
.rep-check.ok .rep-mark{color:#46c680}
.rep-check.fail{color:#ff5f7e}
.rep-check.fail .rep-mark{color:#ff5f7e;font-weight:bold}
.rep-note{color:#e8a9b8;font-size:11px;margin:2px 0 4px 16px}
.rep-diff summary{cursor:pointer;color:#ffd23f;font-size:11px;margin-left:16px}
.rep-diff pre{background:#050308;border:1px solid #2c2342;border-radius:6px;padding:8px;margin:6px 0 6px 16px;font-size:11px;white-space:pre-wrap;word-break:break-all;color:#cfc7e8}
.rep-raw{margin-top:10px}
.rep-raw summary{cursor:pointer;font-size:11px;color:#9c8fc7}
.rep-call{margin:8px 0}
.rep-tool{font-size:11px;color:#ffd23f}
.rep-call pre{background:#050308;border:1px solid #2c2342;border-radius:6px;padding:8px;font-size:11px;white-space:pre-wrap;word-break:break-all;color:#9c8fc7;margin:4px 0 0}
</style>
</head>
<body>
<div class="rep-head">
  <h1>Malun maze MCP — journey proof report</h1>
  <div class="rep-meta">server: ${esc(serverInfo)} · client: journey-suite 1.0 (MCP over stdio, tools/call per turn) · generated ${now} · ${results.length} journeys · ${totalTurns} turn records · ${allChecks.length} checks · ${failed.length} failures</div>
  <div class="rep-verdict ${ok ? "ok" : "fail"}">${ok ? "ALL CHECKS PASS — the design invariants hold on every turn of every journey" : `${failed.length} CHECK${failed.length === 1 ? "" : "S"} FAILED — see the failure index and the red turn cards`}</div>
</div>
<div class="rep-howto">
<b>How to read this:</b> each card below is one turn of one journey, driven the way the card drives the model —
maze_move for {{user}} (seen/open lists copied verbatim from the previous tool result), maze_path for Malun
(1 tile/turn, patrol to the center then hunt), maze_map rendered with her coordinates for the STATE line,
maze_line_of_sight for the encounter check. The maze is a checkerboard of interlocking rooms (rooms and doors
strictly alternate), and the checked rules are: a move puts <b>only the entered tile and its orthogonal
neighbours on the map</b> — a room two tiles away is never discovered — and the map renders tiles he has
<b>been in</b> as seen (·), including walked-through doorways, while their unexplored neighbours render as <b>D
until he steps into them</b> — closed doors and glimpsed rooms alike; gates show E once on the map. The map is
the exact HTML the tool returned; the check list asserts the game's rules, the round-tripped state and the
card's own first_mes at turn 0 — there is no parallel implementation of the server. The E run and the M run
are <i>supposed</i> to end in an encounter — they are the same wing walked from both ends.
</div>
<div class="rep-sum">
<table>
<tr><th>run</th><th>journey</th><th>turns</th><th>user exit</th><th>Malun</th><th>encounters</th><th>checks</th></tr>
${summary}
</table>
</div>
${failureIndex}
${results.map(scenarioHtml).join("\n")}
</body>
</html>
`;
}

// ============================================================================
// main
// ============================================================================

const serverVersion = client.getServerVersion();
const serverInfo = `${serverVersion?.name ?? "?"} ${serverVersion?.version ?? "?"}`;
const tools = (await client.listTools()).tools.map((t) => t.name).sort();
record(
  "tools/list — the six maze tools are advertised",
  [
    "maze_doors",
    "maze_line_of_sight",
    "maze_map",
    "maze_move",
    "maze_path",
    "maze_room",
  ].join(","),
  tools.join(","),
);
{
  // v5 invariant, checked over the canonical layout: rooms and doors
  // strictly alternate — you are always IN a space, every passage between
  // two spaces is exactly one door. Gates and the start count as rooms.
  let violations = 0;
  const bad: string[] = [];
  for (let y = 1; y <= 9; y++) {
    for (let x = 1; x <= 9; x++) {
      const t = tile(x, y);
      if (t === "wall") continue;
      const roomLike = t === "floor" || t === "start" || t === "exit";
      for (const [dx, dy] of [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
      ]) {
        const nt = tile(x + dx, y + dy);
        if (nt === "wall") continue;
        const nRoomLike =
          nt === "floor" || nt === "start" || nt === "exit";
        if (roomLike === nRoomLike) {
          violations++;
          if (bad.length < 5)
            bad.push(`(${x},${y}) and (${x + dx},${y + dy})`);
        }
      }
    }
  }
  recordBool(
    "layout invariant: checkerboard — rooms and doors strictly alternate (no corridors, no double doors)",
    violations === 0,
    violations === 0 ? undefined : `same-kind adjacencies: ${bad.join(", ")}`,
  );
  // the four gates and the five special rooms exist on walkable tiles
  recordBool(
    "layout invariant: the four gates and the five special rooms are in place",
    Object.keys(GATES).every((k) => tileOf(k) === "exit") &&
      Object.keys(SPECIAL_ROOMS).every((k) => walkable(...parseKey(k))),
  );
}
const startupChecks = checks.splice(0, checks.length);

const results: ScenarioResult[] = [];
for (const spec of SCENARIOS) {
  console.log(`journey ${spec.id}: ${spec.title}…`);
  results.push(await runScenario(spec));
}

await client.close();

// fold the startup checks into the first scenario's turn 0 for the report
results[0]!.turns[0]!.checks.unshift(...startupChecks);

const report = buildReport(results, serverInfo);
await writeFile(REPORT_PATH, report, "utf8");

const allChecks = results.flatMap((r) => r.turns.flatMap((t) => t.checks));
const failed = allChecks.filter((c) => !c.pass);
console.log("");
for (const r of results) {
  const status =
    r.failedChecks.length === 0 ? "ok" : `${r.failedChecks.length} FAILED`;
  console.log(
    `  ${r.id}: ${r.turns.length - 1} turns, ${r.totalChecks - r.failedChecks.length}/${r.totalChecks} checks — ${status}`,
  );
}
console.log(
  `\n${allChecks.length - failed.length}/${allChecks.length} checks passed${failed.length > 0 ? `, ${failed.length} FAILED` : ""}`,
);
for (const c of failed) {
  console.log(`  FAIL: ${c.name}`);
  if (c.note) console.log(`        ${c.note}`);
  if (c.expected !== undefined) {
    console.log(`        expected: ${c.expected.slice(0, 160)}`);
    console.log(`        actual:   ${(c.actual ?? "").slice(0, 160)}`);
  }
}
console.log(`\nreport: ${REPORT_PATH}`);
process.exitCode = failed.length > 0 ? 1 : 0;
