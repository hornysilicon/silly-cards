# @hornysilicon/malun-maze-mcp

Stateless MCP (Model Context Protocol) server for the **[Malun](https://hornysilicon.github.io/silly-cards/card.html?id=malun)** character card from [Horny Silicon's ST Cards](https://github.com/hornysilicon/silly-cards).

It acts as the deterministic geometry oracle for Malun's 9×9 labyrinth — resolving movement, walls, doors, rooms, line of sight, BFS pathfinding for Malun, and the live HTML fog-of-war map — so the LLM can focus purely on narration and hunting you. It holds no server-side state and sends nothing over the network.

## Quick start (stdio — recommended)

Use with any MCP-capable frontend (built and tested on [Lumiverse](https://github.com/prolix-oc/Lumiverse)):

```bash
npx -y @hornysilicon/malun-maze-mcp
```

In Lumiverse (**Settings → MCP Servers → + Add MCP Server**):
- First, allow `npx` and approve the package by adding these explicit `export` lines at the start of Lumiverse's `start.sh` (or your backend environment) and restarting Lumiverse:
  ```bash
  export MCP_STDIO_ALLOWED_COMMANDS=npx
  export MCP_STDIO_ALLOWED_PACKAGES=@hornysilicon/malun-maze-mcp
  ```
- **Transport:** `Stdio (Subprocess)`
- **Command:** `npx`
- **Arguments** *(comma-separated)*: `-y,@hornysilicon/malun-maze-mcp`

*(If you clone and build from source below and run with `node` or `bun` directly, you don't need those environment variables — `node` and `bun` are allowed by default in Lumiverse.)*

If your machine only has Bun installed (no Node/npm):

```bash
bunx --bun @hornysilicon/malun-maze-mcp
```

## Streamable HTTP transport (optional)

```bash
npx -y @hornysilicon/malun-maze-mcp --http --port 8765
```

Exposes stateless Streamable HTTP JSON-RPC at `http://127.0.0.1:8765/mcp` (pass `--host 0.0.0.0` if you need LAN access).

## Exposed tools

- `maze_move` — resolve player movement (1 tile, or 2 with `sprint: true`), open traversed doors, update fog-of-war `SEEN`/`OPEN` sets
- `maze_doors` — inspect passages, closed/open doors, and gates around a tile
- `maze_room` — inspect what lies on or behind a tile
- `maze_line_of_sight` — check straight-corridor sightlines between two tiles (respecting walls and closed doors)
- `maze_path` — BFS shortest path for Malun (defaults to center chamber `(5,5)` or any target tile)
- `maze_map` — render the `STATE` tracker line and verbatim HTML fog-of-war grid

## Running from source

```bash
git clone https://github.com/hornysilicon/silly-cards.git
cd silly-cards/mcp/malun-maze
npm install
npm run build
node dist/index.js
```

Run tests:

```bash
npm test
npm run journey
```

## License

MIT
