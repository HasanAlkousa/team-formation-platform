// Entry point: opens the database and starts the HTTP server.
import { existsSync } from 'node:fs';
import { openDb, DB_PATH } from './db.js';
import { createApp } from './app.js';

if (!existsSync(DB_PATH)) {
  console.error('No database found. Run "npm run seed" from the project root first.');
  process.exit(1);
}

const db = openDb();
// The Sprint 2 database has a users table. An older database must be recreated.
if (!db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'users'").get()) {
  console.error('The database is from an older version. Run "npm run seed" from the project root to recreate it.');
  process.exit(1);
}

const PORT = process.env.PORT ?? 3001;
const app = createApp(db);
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
