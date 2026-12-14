#!/usr/bin/env node
/**
 * Malun maze MCP server — stateless oracle over the canonical 9x9 maze.
 *
 * Transports:
 *   node dist/index.js                     stdio (default — frontend spawns it)
 *   node dist/index.js --http --port 8765  streamable HTTP at /mcp (stateless,
 *                                           JSON responses — curl-friendly)
 *                                           binds 127.0.0.1; --host to change
 *
 * Flags: --help / --version print and exit.
 */

import { createServer } from "node:http";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { registerTools } from "./tools.js";

const VERSION = "0.1.0";

function makeServer(): McpServer {
  const server = new McpServer({
    name: "malun-maze",
    version: VERSION,
  });
  registerTools(server);
  return server;
}

function readBody(req: import("node:http").IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (raw.length === 0) return resolve(undefined);
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

const args = process.argv.slice(2);

if (args.includes("--help") || args.includes("-h")) {
  console.log(`malun-maze-mcp v${VERSION} — stateless 9x9 maze oracle MCP server for the Malun card

Usage:
  malun-maze-mcp                                  stdio transport (default)
  malun-maze-mcp --http [--port 8765] [--host 127.0.0.1]
                                                  stateless Streamable HTTP at /mcp

Options:
  --http          Run over Streamable HTTP instead of stdio
  --port <num>    HTTP port (default: 8765)
  --host <addr>   HTTP bind address (default: 127.0.0.1)
  -v, --version   Print version and exit
  -h, --help      Show this help message`);
  process.exit(0);
}

if (args.includes("--version") || args.includes("-v")) {
  console.log(VERSION);
  process.exit(0);
}

function flagValue(name: string): string | undefined {
  const idx = args.indexOf(name);
  if (idx !== -1 && args[idx + 1]) return args[idx + 1];
  const eq = args.find((a) => a.startsWith(`${name}=`));
  return eq ? eq.slice(name.length + 1) : undefined;
}

const useHttp = args.includes("--http");

if (!useHttp) {
  const server = makeServer();
  await server.connect(new StdioServerTransport());
} else {
  const port = Number(flagValue("--port") ?? 8765);
  const host = flagValue("--host") ?? "127.0.0.1";

  const httpServer = createServer(async (req, res) => {
    const url = (req.url ?? "/").split("?")[0];
    if (req.method === "POST" && (url === "/mcp" || url === "/")) {
      try {
        const body = await readBody(req);
        // Stateless: a fresh server + transport per request, no session ids.
        const server = makeServer();
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: undefined,
          enableJsonResponse: true,
        });
        res.on("close", () => {
          transport.close();
          server.close();
        });
        await server.connect(transport);
        await transport.handleRequest(req, res, body);
      } catch (e) {
        if (!res.headersSent) {
          res.writeHead(400, { "content-type": "application/json" });
        }
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            error: { code: -32700, message: "Parse error" },
            id: null,
          }),
        );
      }
      return;
    }
    res.writeHead(405, { allow: "POST" }).end();
  });

  await new Promise<void>((resolve) => httpServer.listen(port, host, resolve));
  console.error(`malun-maze MCP server (stateless HTTP) on http://${host}:${port}/mcp`);
}
