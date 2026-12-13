#!/usr/bin/env node
/**
 * Malun maze MCP server — stateless oracle over the canonical 9x9 maze.
 *
 * Transports:
 *   node dist/index.js                     stdio (default — frontend spawns it)
 *   node dist/index.js --http --port 8765  streamable HTTP at /mcp (stateless,
 *                                           JSON responses — curl-friendly)
 */

import { createServer } from "node:http";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { registerTools } from "./tools.js";

function makeServer(): McpServer {
  const server = new McpServer({
    name: "malun-maze",
    version: "0.1.0",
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
const useHttp = args.includes("--http");

if (!useHttp) {
  const server = makeServer();
  await server.connect(new StdioServerTransport());
} else {
  const portIdx = args.indexOf("--port");
  let port = 8765;
  if (portIdx !== -1 && args[portIdx + 1]) {
    port = Number(args[portIdx + 1]);
  } else {
    const eq = args.find((a) => a.startsWith("--port="));
    if (eq) port = Number(eq.slice("--port=".length));
  }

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

  await new Promise<void>((resolve) => httpServer.listen(port, resolve));
  console.error(`malun-maze MCP server (stateless HTTP) on http://127.0.0.1:${port}/mcp`);
}
