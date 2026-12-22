import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { DB_FILE_PATH } from '../config/env.js';
import * as schema from './schema.js';

if (DB_FILE_PATH !== ':memory:') {
  fs.mkdirSync(path.dirname(DB_FILE_PATH), { recursive: true });
}

export const sqlite = new Database(DB_FILE_PATH);

// Optimal SQLite runtime configuration for read-heavy LMS + concurrent exam writes
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');
sqlite.pragma('synchronous = NORMAL');
sqlite.pragma('busy_timeout = 5000');
sqlite.pragma('cache_size = -16000');
sqlite.pragma('temp_store = MEMORY');

export const db = drizzle(sqlite, { schema });

export async function closeDb(): Promise<void> {
  if (sqlite.open) {
    sqlite.close();
  }
}
