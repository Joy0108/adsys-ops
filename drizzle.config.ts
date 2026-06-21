import type { Config } from "drizzle-kit";

// drizzle-kit only talks to a real Postgres server (cloud/Supabase) for
// push/generate/studio. Local dev uses PGlite, whose schema is created in-process
// via `npm run setup` (lib/db/setup.ts). For cloud, set DATABASE_URL.
export default {
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgresql://localhost:5432/postgres",
  },
  verbose: true,
  strict: true,
} satisfies Config;
