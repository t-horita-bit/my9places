import dotenv from "dotenv";
import { resolve } from "path";
import { defineConfig } from "prisma/config";

// Next と同様、.env のあと .env.local で上書き（migrate でも Supabase の DATABASE_URL を読む）
dotenv.config({ path: resolve(process.cwd(), ".env") });
dotenv.config({ path: resolve(process.cwd(), ".env.local"), override: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
