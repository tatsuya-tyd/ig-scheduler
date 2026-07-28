import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  test: {
    environment: "node",
    globalSetup: "./tests/globalSetup.ts",
    // All test files share one physical SQLite file (test.db) and each
    // file's beforeEach wipes every table, so running files in parallel
    // races across files. Force sequential file execution.
    fileParallelism: false,
    env: {
      DATABASE_URL: "file:./test.db",
      TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
      SESSION_SECRET: "test-only-session-secret",
    },
  },
});
