import { defineConfig } from "drizzle-kit";

const url = process.env.MIGRATION_DATABASE_URL;
if (url && new URL(url).username !== "sepherix_migrator") {
  throw new Error("MIGRATION_DATABASE_URL must use sepherix_migrator");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  migrations: { schema: "sepherix_migrations" },
  ...(url ? { dbCredentials: { url } } : {}),
});
