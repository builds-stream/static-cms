import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseCSV } from './csv.js';

// Each source returns an array of plain row objects.
export const sources = {
  // A local file, or an https URL such as a Google Sheet published as CSV.
  // A URL is read once, at build time. Visitors never fetch it.
  async csv({ file, url }, root) {
    if (!url) return parseCSV(await readFile(path.join(root, file), 'utf8'));
    if (!url.startsWith('https://')) throw new Error('CSV url must start with https://');
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    // Failing here keeps the last good deploy instead of publishing an empty site.
    if (!res.ok) throw new Error(`CSV url returned HTTP ${res.status}`);
    if ((res.headers.get('content-type') || '').includes('text/html')) {
      throw new Error('CSV url returned a web page, not CSV. Is the sheet published as CSV?');
    }
    const rows = parseCSV(await res.text());
    if (!rows.length || !('title' in rows[0])) throw new Error('CSV url has no rows with a "title" column.');
    return rows;
  },

  async json({ file }, root) {
    return JSON.parse(await readFile(path.join(root, file), 'utf8'));
  },

  // A .sql text file (git friendly), loaded into an in-memory database.
  async sql({ file, query = 'SELECT * FROM posts' }, root) {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(':memory:');
    try {
      db.exec(await readFile(path.join(root, file), 'utf8'));
      return db.prepare(query).all().map((r) => ({ ...r }));
    } finally { db.close(); }
  },

  async sqlite({ file, query = 'SELECT * FROM posts' }, root) {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(path.join(root, file), { readOnly: true });
    try {
      return db.prepare(query).all().map((r) => ({ ...r }));
    } finally { db.close(); }
  },

};
