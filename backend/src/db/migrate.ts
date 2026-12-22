import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { closeDb, db } from './index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runMigrations(): Promise<void> {
  const migrationsFolder = path.resolve(__dirname, 'migrations');

  try {
    migrate(db, { migrationsFolder });
    console.log('Migration SQLite hoàn tất thành công.');
  } finally {
    await closeDb();
  }
}

runMigrations().catch((err) => {
  console.error('Lỗi khi chạy migration SQLite:', err);
  process.exit(1);
});
