import path from "path";
import { config } from "dotenv";
config({ path: path.resolve(__dirname, "../.env.local") });

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerPostTools } from "./tools";

async function main() {
  const server = new McpServer({ name: "ig-scheduler", version: "0.1.0" });
  registerPostTools(server);

  const transport = new StdioServerTransport();
  await server.connect(transport);
  // stdout is reserved for the JSON-RPC channel — log to stderr only.
  console.error("[ig-scheduler-mcp] ready (stdio)");
}

main().catch((err) => {
  console.error("[ig-scheduler-mcp] fatal", err);
  process.exit(1);
});
