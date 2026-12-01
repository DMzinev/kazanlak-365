import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const projectRoot = process.cwd();
const schemaPath = path.join(projectRoot, "prisma", "schema.prisma");
const envPath = path.join(projectRoot, ".env");

let dbUrl = process.env.DATABASE_URL || "";
if (!dbUrl && fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, "utf8");
  const match = envContent.match(/^DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/m);
  if (match) {
    dbUrl = match[1];
  }
}

if (process.env.RENDER === "true" && !dbUrl) {
  console.error(
    "[prepare-db] ERROR: DATABASE_URL is missing in Render Environment Variables. Add a Neon/Supabase/Render PostgreSQL connection string (postgresql://...) and redeploy."
  );
  process.exit(1);
}

const isPostgres =
  dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://");
const targetProvider = isPostgres ? "postgresql" : "sqlite";

let schema = fs.readFileSync(schemaPath, "utf8");
const updatedSchema = schema.replace(
  /provider\s*=\s*"(sqlite|postgresql)"/,
  `provider = "${targetProvider}"`
);

if (schema !== updatedSchema) {
  fs.writeFileSync(schemaPath, updatedSchema, "utf8");
  console.log(`[prepare-db] Switched Prisma datasource provider to "${targetProvider}".`);
} else {
  console.log(`[prepare-db] Prisma datasource provider is "${targetProvider}".`);
}

const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";
execSync(`${npxCmd} prisma generate`, { stdio: "inherit" });
