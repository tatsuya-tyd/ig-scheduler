import { execSync } from "child_process";
import { existsSync, unlinkSync } from "fs";
import path from "path";

const TEST_DB_PATH = path.resolve(__dirname, "../prisma/test.db");

function removeTestDb() {
  if (existsSync(TEST_DB_PATH)) unlinkSync(TEST_DB_PATH);
  if (existsSync(`${TEST_DB_PATH}-journal`)) unlinkSync(`${TEST_DB_PATH}-journal`);
}

export async function setup() {
  removeTestDb();
  execSync("npx prisma db push --skip-generate --schema=./prisma/schema.prisma", {
    cwd: path.resolve(__dirname, ".."),
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
    stdio: "inherit",
  });
}

export async function teardown() {
  removeTestDb();
}
