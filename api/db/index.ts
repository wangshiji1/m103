import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, 'store.db');
const initSqlPath = path.join(__dirname, 'init.sql');
const mockDataSqlPath = path.join(__dirname, 'mockData.sql');

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    const isNewDb = !fs.existsSync(dbPath);
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');

    if (isNewDb) {
      const initSql = fs.readFileSync(initSqlPath, 'utf8');
      db.exec(initSql);

      const mockDataSql = fs.readFileSync(mockDataSqlPath, 'utf8');
      db.exec(mockDataSql);

      console.log('Database initialized with mock data');
    }
  }
  return db;
}

export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
  }
}

export default getDb;
