/**
 * The six maze tools. All stateless, pure functions over the canonical
 * layout: the model (the card's post-history instructions) owns everything
 * narrative, including Malun's position — these tools only answer geometry.
 *
 * The seen-tile list and the open-door list are caller-tracked state that
 * round-trips through tool results (the SEEN:/STATE lines).
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  isWalkable,
  key,
  lineOfSight,
  openings,
  parseSeen,
  parseTileList,
  pathTo,
  resolveMove,
  revealFrom,
  specialRoomAt,
  tileAt,
  type Dir,
  type Opening,
} from "./maze.js";
import {
  renderHtml,
  renderOpenParam,
  renderSeenParam,
  renderState,
} from "./render.js";

const xSchema = z
  .preprocess(
    (v) => (v === null || v === "" ? undefined : v),
    z.coerce.number().int().min(1).max(9),
  )
  .describe("column, 1-9");
const ySchema = z
  .preprocess(
    (v) => (v === null || v === "" ? undefined : v),
    z.coerce.number().int().min(1).max(9),
  )
  .describe("row, 1-9");
const xOpt = z.preprocess(
  (v) => (v === null || v === "" ? undefined : v),
  z.coerce.number().int().min(1).max(9).optional(),
);
const yOpt = z.preprocess(
  (v) => (v === null || v === "" ? undefined : v),
  z.coerce.number().int().min(1).max(9).optional(),
);

const dirSchema = z
  .preprocess((v) => {
    if (typeof v !== "string") return v;
    const s = v.trim().toLowerCase();
    const aliases: Record<string, string> = {
      n: "north",
      north: "north",
      up: "north",
      s: "south",
      south: "south",
      down: "south",
      e: "east",
      east: "east",
      right: "east",
      w: "west",
      west: "west",
      left: "west",
    };
    return aliases[s] ?? s;
  }, z.enum(["north", "south", "east", "west"]))
  .describe("north / south / east / west");

const sprintSchema = z
  .preprocess((v) => {
    if (v === null || v === undefined || v === "") return undefined;
    if (v === "true" || v === 1 || v === "1") return true;
    if (v === "false" || v === 0 || v === "0") return false;
    return v;
  }, z.boolean().optional())
  .describe("run 2 tiles in a straight line (loud)");

const tileListPre = (v: unknown) => {
  if (v === null || v === undefined) return undefined;
  if (Array.isArray(v)) {
    // [[5,5],[4,5]] or [{x:5,y:5}] → ["5,5","4,5"]
    return v.map((el) => {
      if (typeof el === "string") return el;
      if (typeof el === "number") return String(el);
      if (Array.isArray(el) && el.length >= 2) return `${el[0]},${el[1]}`;
      if (el && typeof el === "object") {
        const o = el as Record<string, unknown>;
        if (o.x != null && o.y != null) return `${o.x},${o.y}`;
      }
      return String(el ?? "");
    });
  }
  return v;
};

const seenSchema = z
  .preprocess(
    tileListPre,
    z.union([z.string(), z.array(z.string())]).optional(),
  )
  .describe('tiles {{user}} has been in, copied from the last SEEN: line, e.g. ["5,5","4,5"]');

const openSchema = z
  .preprocess(
    tileListPre,
    z.union([z.string(), z.array(z.string())]).optional(),
  )
  .describe(
    'doors that have been opened, e.g. ["2,4","8,6"] — from the open: part of the last STATE line',
  );

type Text = { type: "text"; text: string };

const text = (t: string): { content: Text[] } => ({
  content: [{ type: "text", text: t }],
});

const error = (t: string): { content: Text[]; isError: true } => ({
  content: [{ type: "text", text: t }],
  isError: true,
});

function openingStr(o: Opening): string {
  switch (o.kind) {
    case "gate":
      return `${o.dir}: gate`;
    case "door-closed":
      return `${o.dir}: CLOSED door (${o.tile})${o.room ? ` — ${o.room}` : ""}`;
    case "door-open":
      return `${o.dir}: open door (${o.tile})${o.room ? ` — ${o.room}` : ""}`;
    default:
      return o.room ? `${o.dir}: ${o.room}` : o.dir;
  }
}

function doorLine(x: number, y: number, open: ReadonlySet<string>): string {
  const list = openings(x, y, open).map(openingStr).join("; ");
  return `DOORS at (${x},${y}): ${list.length > 0 ? list : "none"}`;
}

function roomLine(x: number, y: number, _open: ReadonlySet<string>): string {
  const special = specialRoomAt(x, y);
  if (special) {
    return `ROOM: ${special} (special room)`;
  }
  const t = tileAt(x, y);
  if (t === "exit") return "ROOM: gate — one of the four exits";
  if (t === "start") return "ROOM: Center Chamber (start tile)";
  if (t === "door") return "ROOM: doorway";
  return "ROOM: floor — narrate freely";
}

function userTileError(x: number, y: number): string | null {
  if (!isWalkable(x, y)) {
    return `(${x},${y}) is a wall — pass his current tile, not a wall.`;
  }
  return null;
}

export function registerTools(server: McpServer): void {
  server.registerTool(
    "maze_move",
    {
      description:
        "Resolve {{user}}'s movement in the maze. Input: his current coordinates, the direction, sprint=true if he runs (2 tiles, straight), plus the seen list (tiles he has been in) and the open-doors list from the last tool result. Doors never block movement — walking through a door OPENS it (reported as DOORS OPENED, counts as noise). BLOCKED only ever means a wall. Returns his new coordinates, the tiles newly on the map (the neighbours of his new tile that weren't on it yet — they show as unexplored D until he enters them), the updated SEEN and OPEN lists, doors and room at his tile. Call this BEFORE narrating any movement.",
      inputSchema: {
        x: xSchema,
        y: ySchema,
        dir: dirSchema,
        sprint: sprintSchema,
        seen: seenSchema,
        open: openSchema,
      },
    },
    ({ x, y, dir, sprint, seen, open }) => {
      const { seen: seenSet, dropped } = parseSeen(seen);
      const { seen: openSet, dropped: openDropped } = parseTileList(open);
      const note =
        (dropped > 0
          ? `\nWARNING: ${dropped} seen entries could not be read and were dropped — tiles he has been in will render as fogged. The seen list must be the full accumulated set: copy the SEEN: line from the last tool result (a JSON array of "x,y" strings) or the seen: list from your last STATE line, and re-send it.`
          : "") +
        (openDropped > 0
          ? `\nWARNING: ${openDropped} open-door entries could not be read — resend the open: list from your last STATE line.`
          : "");

      const bad = userTileError(x, y);
      if (bad) return error(bad);

      // Standing on a door means it was opened; walking through one opens it.
      if (tileAt(x, y) === "door") openSet.add(key(x, y));
      const out = resolveMove(x, y, dir as Dir, sprint === true);
      const newlyOpened = out.doors.filter((t) => !openSet.has(t));
      for (const t of out.doors) openSet.add(t);

      if (out.status === "blocked") {
        return text(
          `BLOCKED: wall at (${out.blockedAt}). U stays at (${x},${y}).\n${doorLine(x, y, openSet)}\n${roomLine(x, y, openSet)}${note}`,
        );
      }

      const dest = out.destination!;
      // Tiles that newly appear on the map: his new tile's neighbours that
      // were not on the map yet (they render as unexplored doors — D —
      // until he enters them). The seen list is the tiles he has BEEN IN,
      // so it gains exactly the tile he entered.
      const revealed = revealFrom(dest.x, dest.y, seenSet);
      seenSet.add(key(dest.x, dest.y));

      const header =
        out.status === "ok-partial"
          ? `OK (sprint clipped): (${x},${y}) → (${dest.x},${dest.y}) — wall at (${out.blockedAt})`
          : `OK: (${x},${y}) → (${dest.x},${dest.y})${sprint ? " (sprint)" : ""}`;

      const doorsOpenedLine =
        newlyOpened.length > 0
          ? `\nDOORS OPENED: ${newlyOpened.map((t) => `(${t})`).join(" ")}${sprint ? " — loud (hurried)" : " — quiet"}`
          : "";
      const openLine =
        openSet.size > 0 ? `\nOPEN: ${renderOpenParam(openSet)}` : "";

      return text(
        `${header}${doorsOpenedLine}\nREVEALED: ${revealed.length > 0 ? revealed.map((t) => `(${t})`).join(" ") : "nothing new"}\nSEEN: ${renderSeenParam(seenSet)}${openLine}\n${doorLine(dest.x, dest.y, openSet)}\n${roomLine(dest.x, dest.y, openSet)}${note}`,
      );
    },
  );

  server.registerTool(
    "maze_doors",
    {
      description:
        "What lies in each compass direction of a maze tile: open passages, gates, and doors (open or closed, with the room they hide). Use when {{user}} looks around or listens without moving.",
      inputSchema: { x: xSchema, y: ySchema, open: openSchema },
    },
    ({ x, y, open }) => {
      const { seen: openSet, dropped } = parseTileList(open);
      const bad = userTileError(x, y);
      if (bad) return error(bad);
      const note =
        dropped > 0
          ? `\nWARNING: ${dropped} open-door entries could not be read — resend the open: list from your last STATE line.`
          : "";
      return text(`${doorLine(x, y, openSet)}\n${roomLine(x, y, openSet)}${note}`);
    },
  );

  server.registerTool(
    "maze_room",
    {
      description:
        "What is at a maze tile: floor, gate, or a door (closed/open) with the special room it hides (sex dungeon, glory hole, aphrodisiac trap, tentacle trap, teleport trap). Also lists what lies in each direction.",
      inputSchema: { x: xSchema, y: ySchema, open: openSchema },
    },
    ({ x, y, open }) => {
      const { seen: openSet, dropped } = parseTileList(open);
      const t = tileAt(x, y);
      if (t === "wall") {
        return text(`TILE (${x},${y}): wall — nothing there.`);
      }
      const note =
        dropped > 0
          ? `\nWARNING: ${dropped} open-door entries could not be read — resend the open: list from your last STATE line.`
          : "";
      if (t === "door") {
        const isOpen = openSet.has(key(x, y));
        // the special rooms reachable through this door (a door between two
        // specials names both)
        const rooms = [
          ["north", 0, -1] as const,
          ["south", 0, 1] as const,
          ["east", 1, 0] as const,
          ["west", -1, 0] as const,
        ]
          .map(([, dx, dy]) => specialRoomAt(x + dx, y + dy))
          .filter((r): r is string => r !== undefined);
        const room = rooms.length > 0 ? rooms.join(" / ") : "a mundane room";
        return text(
          `TILE (${x},${y}): door — ${isOpen ? "OPEN" : "CLOSED"}, hides ${room}.\n${doorLine(x, y, openSet)}${note}`,
        );
      }
      return text(
        `TILE (${x},${y}): ${t}\n${roomLine(x, y, openSet)}\n${doorLine(x, y, openSet)}${note}`,
      );
    },
  );

  server.registerTool(
    "maze_line_of_sight",
    {
      description:
        "Is there a clear straight corridor between two tiles (same row or column, no wall or CLOSED door between)? Open doors and gates don't block sight. Returns the direction, the tile distance and what blocks it. Pass the open-doors list. Use to check whether Malun can see {{user}}, or he can see down a hall.",
      inputSchema: {
        from_x: xSchema,
        from_y: ySchema,
        to_x: xSchema,
        to_y: ySchema,
        open: openSchema,
      },
    },
    ({ from_x, from_y, to_x, to_y, open }) => {
      const { seen: openSet } = parseTileList(open);
      const r = lineOfSight(from_x, from_y, to_x, to_y, openSet);
      if (!r.sameLine) {
        return text(
          `LOS (${from_x},${from_y}) → (${to_x},${to_y}): not aligned (different row and column) — no straight sightline.`,
        );
      }
      if (r.distance === 0) {
        return text(
          `LOS (${from_x},${from_y}) → (${to_x},${to_y}): same tile.`,
        );
      }
      if (r.clear) {
        return text(
          `LOS (${from_x},${from_y}) → (${to_x},${to_y}): aligned ${r.direction}, CLEAR, ${r.distance} tile${r.distance === 1 ? "" : "s"} between.\nPATH: ${r.tiles.map((t) => `(${t})`).join(" ")}`,
        );
      }
      return text(
        `LOS (${from_x},${from_y}) → (${to_x},${to_y}): aligned ${r.direction}, BLOCKED at (${r.blockedAt}) (${r.blockedKind === "door" ? "closed door" : "wall"}).`,
      );
    },
  );

  server.registerTool(
    "maze_path",
    {
      description:
        "Malun's shortest route between two tiles (BFS). Pass her coordinates; the target defaults to the center chamber (5,5) — pass to_x/to_y (e.g. {{user}}'s position) to route the chase instead. Doors never block movement, only sight — she cracks them loudly as she goes, and the doors on her route are listed (add them to the open list once she passes). Returns the route, her next tile, and how many turns at 1 or 2 tiles/turn. Call this instead of computing her path yourself.",
      inputSchema: {
        x: xSchema,
        y: ySchema,
        to_x: xOpt,
        to_y: yOpt,
      },
    },
    ({ x, y, to_x, to_y }) => {
      if (!isWalkable(x, y)) {
        return error(`(${x},${y}) is not walkable — pass Malun's real tile.`);
      }
      const tx = to_x ?? 5;
      const ty = to_y ?? 5;
      const r = pathTo(x, y, tx, ty);
      if (!r) {
        return error(
          `No route exists from (${x},${y}) to (${tx},${ty}) — check the coordinates.`,
        );
      }
      if (r.steps === 0) {
        return text(`PATH: (${x},${y}) is already the target.`);
      }
      const doors =
        r.doors.length > 0
          ? `DOORS ON ROUTE (she opens them, loud — they stay open): ${r.doors.map((t) => `(${t})`).join(" ")}`
          : "DOORS ON ROUTE: none";
      return text(
        `PATH (${x},${y}) → (${tx},${ty}): ${r.steps} tiles — ${r.steps} turns at 1 tile/turn, ${Math.ceil(r.steps / 2)} at 2 (fresh noise/scent).\nROUTE: ${r.route.map((t) => `(${t})`).join(" ")}\nNEXT: (${r.route[1]})\n${doors}`,
      );
    },
  );

  server.registerTool(
    "maze_map",
    {
      description:
        "Render the map block for the reply. Input: {{user}}'s coordinates, the seen list (the tiles he has been in — copied from the last tool result / STATE line), the open-doors list, and Malun's coordinates (for the STATE tracker only). Returns the STATE line and the HTML map grid — paste the MAP block VERBATIM at the end of the reply and never edit it. On the grid: tiles he has been in render as seen, their unexplored neighbours as D (closed doors and rooms not yet entered — a room stays D until he steps into it), gates as E; Malun is never drawn.",
      inputSchema: {
        x: xSchema,
        y: ySchema,
        seen: seenSchema,
        open: openSchema,
        malun_x: xOpt,
        malun_y: yOpt,
      },
    },
    ({ x, y, seen, open, malun_x, malun_y }) => {
      const { seen: seenSet, dropped } = parseSeen(seen);
      const { seen: openSet, dropped: openDropped } = parseTileList(open);
      const bad = userTileError(x, y);
      if (bad) return error(bad);
      if ((malun_x == null) !== (malun_y == null)) {
        return error("Pass both malun_x and malun_y, or neither.");
      }
      if (malun_x != null && malun_y != null && !isWalkable(malun_x, malun_y)) {
        return error(
          `(${malun_x},${malun_y}) is a wall — Malun cannot stand there. Pass her real tile or omit her coordinates.`,
        );
      }
      // Standing on a door means it was opened — render it open.
      if (tileAt(x, y) === "door") openSet.add(key(x, y));

      seenSet.add(key(x, y));
      const notes: string[] = [];
      if (dropped > 0) {
        notes.push(
          `WARNING: ${dropped} seen entries could not be read and were dropped — the map below is missing tiles that were already explored. Re-send the full list (SEEN: line or your last STATE line) and render again.`,
        );
      }
      if (openDropped > 0) {
        notes.push(
          `WARNING: ${openDropped} open-door entries could not be read — resend the open: list from your last STATE line.`,
        );
      }

      return text(
        `${notes.length > 0 ? notes.join("\n") + "\n" : ""}${renderState(x, y, seenSet, malun_x, malun_y, openSet)}\nSEEN: ${renderSeenParam(seenSet)}\nMAP (paste verbatim, do not edit):\n${renderHtml(x, y, seenSet)}`,
      );
    },
  );
}
