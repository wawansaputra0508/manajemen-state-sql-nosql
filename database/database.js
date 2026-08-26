const path = require('path');
const Database = require('better-sqlite3');

// Database SQLite otomatis dibuat saat aplikasi pertama kali dijalankan
const dbPath = path.join(__dirname, 'tasks.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('Belum Selesai', 'Selesai')) DEFAULT 'Belum Selesai',
    priority TEXT NOT NULL CHECK(priority IN ('Rendah', 'Sedang', 'Tinggi')) DEFAULT 'Sedang',
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  )
`);

module.exports = db;
