import * as SQLite from 'expo-sqlite';

let databasePromise = null;

const getDatabase = () => {
  if (!databasePromise) {
    databasePromise = (async () => {
      const db = await SQLite.openDatabaseAsync('shoplite.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS scans (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          code TEXT NOT NULL,
          scanned_at TEXT NOT NULL
        );
      `);
      return db;
    })();
  }
  return databasePromise;
};

export const saveScan = async (code) => {
  const db = await getDatabase();
  await db.runAsync('INSERT INTO scans (code, scanned_at) VALUES (?, ?)', code, new Date().toISOString());
};

export const getRecentScans = async () => {
  const db = await getDatabase();
  return db.getAllAsync('SELECT * FROM scans ORDER BY id DESC LIMIT 20');
};

export const clearScans = async () => {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM scans');
};
