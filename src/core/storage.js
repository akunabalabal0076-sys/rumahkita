/**
 * Storage Adapter Abstraction
 * ---------------------------
 * Saat ini menggunakan LocalStorage di browser agar langsung jalan tanpa server.
 * Nanti saat pindah ke backend (Node.js/SQLite/Cloud), cukup ganti implementasi
 * adapter ini tanpa mengubah satu pun modul fitur.
 */

export const STORAGE_KEY = 'rumahkita.app.v1';
export const SCHEMA_VERSION = 1;

export class LocalStorageAdapter {
  constructor(key = STORAGE_KEY) {
    this.key = key;
  }

  load() {
    try {
      const raw = window.localStorage.getItem(this.key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      return parsed;
    } catch (err) {
      console.warn('[RumahKita] Gagal membaca data lokal:', err);
      return null;
    }
  }

  save(state) {
    try {
      const payload = {
        ...state,
        schemaVersion: SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(this.key, JSON.stringify(payload));
      return true;
    } catch (err) {
      console.warn('[RumahKita] Gagal menyimpan data lokal:', err);
      return false;
    }
  }

  clear() {
    try {
      window.localStorage.removeItem(this.key);
    } catch {
      // ignore
    }
  }
}

export const defaultStorage = new LocalStorageAdapter();

export function buildBackupPayload(state) {
  return {
    app: 'RumahKita',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: state,
  };
}

export function parseBackupPayload(jsonText) {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Format file cadangan tidak valid.');
  }
  const data = parsed.app === 'RumahKita' && parsed.data ? parsed.data : parsed;
  if (!Array.isArray(data.members) || !data.enabledModules) {
    throw new Error('File bukan cadangan RumahKita yang lengkap.');
  }
  return data;
}
