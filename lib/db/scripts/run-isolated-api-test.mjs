import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import process from "node:process";
import pg from "pg";

const { Client } = pg;
const isCi = process.env.CI === "true" || process.env.CI === "1";
const baseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const testFiles =
  process.argv.length > 2
    ? process.argv.slice(2)
    : ["test/organization-isolation-db.test.ts"];

if (!baseUrl) {
  if (isCi) {
    throw new Error(
      "DATABASE_URL or TEST_DATABASE_URL is required for database-backed API tests in CI",
    );
  }
  console.log(
    "Skipping database-backed API test: DATABASE_URL is unavailable locally",
  );
  process.exit(0);
}

function run(command, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      env,
      stdio: "inherit",
      shell: false,
    });
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `${command} exited with ${signal ? `signal ${signal}` : `code ${code}`}`,
          ),
        );
      }
    });
  });
}

const suppliedTestUrl = process.env.TEST_DATABASE_URL;
let adminClient;
let testDatabaseName;
let testUrl;

try {
  if (suppliedTestUrl) {
    if (suppliedTestUrl === process.env.DATABASE_URL) {
      throw new Error(
        "TEST_DATABASE_URL must not be the same database as DATABASE_URL",
      );
    }
    testUrl = suppliedTestUrl;
  } else {
    const parsedUrl = new URL(baseUrl);
    testDatabaseName = `opsfix_test_${randomUUID().replaceAll("-", "")}`;
    adminClient = new Client({ connectionString: baseUrl });
    await adminClient.connect();
    await adminClient.query(`CREATE DATABASE "${testDatabaseName}"`);
    parsedUrl.pathname = `/${testDatabaseName}`;
    testUrl = parsedUrl.toString();
  }

  const env = {
    ...process.env,
    DATABASE_URL: testUrl,
    TEST_DATABASE_URL: testUrl,
  };
  // The search-text column index uses pg_trgm. Provision only the isolated test DB.
  const extensionClient = new Client({ connectionString: testUrl });
  await extensionClient.connect();
  try { await extensionClient.query("CREATE EXTENSION IF NOT EXISTS pg_trgm"); }
  finally { await extensionClient.end(); }
  await run(
    "pnpm",
    ["--filter", "@workspace/db", "run", "push-force"],
    env,
  );
  await run(
    "pnpm",
    ["exec", "tsx", "--test", ...testFiles],
    env,
  );
} finally {
  if (adminClient && testDatabaseName) {
    await adminClient.query(
      "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()",
      [testDatabaseName],
    );
    await adminClient.query(`DROP DATABASE IF EXISTS "${testDatabaseName}"`);
    await adminClient.end();
  }
}