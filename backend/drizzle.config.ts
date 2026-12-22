import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'drizzle-kit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const rawDbPath = process.env.DB_PATH?.trim() || 'data/chemora.db';
const dbUrl =
  rawDbPath === ':memory:' || path.isAbsolute(rawDbPath)
    ? rawDbPath
    : path.resolve(ROOT_DIR, rawDbPath);

export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
  dbCredentials: {
    url: dbUrl,
  },
  strict: true,
  verbose: true,
});
