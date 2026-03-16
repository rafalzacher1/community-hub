/**
 * Database layer: SQLite via sql.js (Node, no native deps) or Cloudflare D1 (production).
 * Same SQL works in both; no MongoDB.
 */

const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

let db = null;
let initPromise = null;

function getDb() {
  if (db) return db;
  if (typeof globalThis !== 'undefined' && globalThis.DB) {
    db = { _d1: true, _binding: globalThis.DB };
    return db;
  }
  throw new Error('Database not initialized. Call initDb() at startup.');
}

async function initDb() {
  if (db) return db;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const initSqlJs = require('sql.js');
    const SQL = await initSqlJs();
    const dataDir = path.join(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    const dbPath = path.join(dataDir, 'ukseds.sqlite');
    let database;
    if (fs.existsSync(dbPath)) {
      const buf = fs.readFileSync(dbPath);
      database = new SQL.Database(new Uint8Array(buf));
    } else {
      database = new SQL.Database();
    }
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');
    database.run(schema);

    const save = () => {
      try {
        const data = database.export();
        fs.writeFileSync(dbPath, Buffer.from(data));
      } catch (e) { /* ignore */ }
    };

    // Seed a demo user for local dev (no registration needed)
    const demoEmail = 'demo@example.com';
    if (!sqljsGet(database, 'SELECT id FROM users WHERE email = ?', [demoEmail])) {
      const hashedPassword = await bcrypt.hash('password', 10);
      sqljsRun(database, `INSERT INTO users (email, password, membership, firstName, lastName) VALUES (?, ?, ?, ?, ?)`, [demoEmail, hashedPassword, 'admin', 'Demo', 'User'], save);
    }

    db = {
      _sqljs: true,
      _db: database,
      _save: save,
    };
    return db;
  })();
  return initPromise;
}

function sqljsGet(database, sql, params) {
  const stmt = database.prepare(sql);
  stmt.bind(params);
  const row = stmt.step() ? stmt.getAsObject() : null;
  stmt.free();
  return row;
}

function sqljsAll(database, sql, params = []) {
  const stmt = database.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function sqljsRun(database, sql, params, save) {
  const stmt = database.prepare(sql);
  stmt.bind(params);
  stmt.step();
  stmt.free();
  if (save) save();
}

// --- Users ---
function getUserByEmail(email) {
  const d = getDb();
  if (d._d1) return d._binding.prepare('SELECT * FROM users WHERE email = ?').bind(email).first() || null;
  if (d._sqljs) return sqljsGet(d._db, 'SELECT * FROM users WHERE email = ?', [email]);
  return null;
}

function getUserById(id) {
  const d = getDb();
  const numId = parseInt(id, 10);
  if (isNaN(numId)) return null;
  if (d._d1) return d._binding.prepare('SELECT * FROM users WHERE id = ?').bind(numId).first() || null;
  if (d._sqljs) return sqljsGet(d._db, 'SELECT * FROM users WHERE id = ?', [numId]);
  return null;
}

function createUser(row) {
  const d = getDb();
  const stmt = `INSERT INTO users (membership, firstName, lastName, password, about, photo, email, studentEmail, country, city, dob, spaceWord, website, facebook, twitterX, instagram, linkedin, comments) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
  const params = [row.membership ?? null, row.firstName ?? null, row.lastName ?? null, row.password ?? null, row.about ?? null, row.photo ?? null, row.email ?? null, row.studentEmail ?? null, row.country ?? null, row.city ?? null, row.dob ?? null, row.spaceWord ?? null, row.website ?? null, row.facebook ?? null, row.twitterX ?? null, row.instagram ?? null, row.linkedin ?? null, row.comments ?? null];
  if (d._d1) { const r = d._binding.prepare(stmt).bind(...params).run(); return { lastInsertRowid: String(r.meta.last_row_id) }; }
  if (d._sqljs) { sqljsRun(d._db, stmt, params, d._save); return { lastInsertRowid: '1' }; }
  return {};
}

function getUsers() {
  const d = getDb();
  if (d._d1) return d._binding.prepare('SELECT * FROM users ORDER BY id').all();
  if (d._sqljs) return sqljsAll(d._db, 'SELECT * FROM users ORDER BY id');
  return [];
}

// --- Pages ---
function getPageBySlug(slug) {
  const d = getDb();
  if (d._d1) return d._binding.prepare('SELECT * FROM pages WHERE slug = ?').bind(slug).first() || null;
  if (d._sqljs) return sqljsGet(d._db, 'SELECT * FROM pages WHERE slug = ?', [slug]);
  return null;
}

function getPages() {
  const d = getDb();
  if (d._d1) return d._binding.prepare('SELECT * FROM pages ORDER BY id').all();
  if (d._sqljs) return sqljsAll(d._db, 'SELECT * FROM pages ORDER BY id');
  return [];
}

function createPage(row) {
  const d = getDb();
  const stmt = `INSERT INTO pages (title, slug, content, status) VALUES (?, ?, ?, ?)`;
  const params = [row.title, row.slug, row.content ?? null, row.status ?? 'active'];
  if (d._d1) { const r = d._binding.prepare(stmt).bind(...params).run(); return { lastInsertRowid: String(r.meta.last_row_id) }; }
  if (d._sqljs) { sqljsRun(d._db, stmt, params, d._save); return { lastInsertRowid: '1' }; }
  return {};
}

function updatePageBySlug(oldSlug, updates) {
  const d = getDb();
  if (d._d1) { const r = d._binding.prepare('UPDATE pages SET title = ?, slug = ? WHERE slug = ?').bind(updates.title, updates.slug, oldSlug).run(); return r.meta.changes > 0; }
  if (d._sqljs) { sqljsRun(d._db, 'UPDATE pages SET title = ?, slug = ? WHERE slug = ?', [updates.title, updates.slug, oldSlug], d._save); return true; }
  return false;
}

// --- Subscribers ---
function getSubscriberByEmail(email) {
  const d = getDb();
  if (d._d1) return d._binding.prepare('SELECT * FROM subscribers WHERE email = ?').bind(email).first() || null;
  if (d._sqljs) return sqljsGet(d._db, 'SELECT * FROM subscribers WHERE email = ?', [email]);
  return null;
}

function createSubscriber(email) {
  const d = getDb();
  if (d._d1) { d._binding.prepare('INSERT INTO subscribers (email) VALUES (?)').bind(email).run(); return; }
  if (d._sqljs) sqljsRun(d._db, 'INSERT INTO subscribers (email) VALUES (?)', [email], d._save);
}

// --- Navigation ---
function getNavigation() {
  const d = getDb();
  let row;
  if (d._d1) row = d._binding.prepare('SELECT * FROM navigation ORDER BY id DESC LIMIT 1').first();
  else if (d._sqljs) row = sqljsGet(d._db, 'SELECT * FROM navigation ORDER BY id DESC LIMIT 1', []);
  else row = null;
  if (!row) return null;
  return { selectedLinks: row.selectedLinks ? JSON.parse(row.selectedLinks) : null, createdAt: row.createdAt };
}

function insertNavigation(selectedLinks) {
  const d = getDb();
  const json = JSON.stringify(selectedLinks);
  if (d._d1) { d._binding.prepare('INSERT INTO navigation (selectedLinks) VALUES (?)').bind(json).run(); return; }
  if (d._sqljs) sqljsRun(d._db, 'INSERT INTO navigation (selectedLinks) VALUES (?)', [json], d._save);
}

// --- Mail ---
function getMail() {
  const d = getDb();
  if (d._d1) return d._binding.prepare('SELECT * FROM mail ORDER BY id').all();
  if (d._sqljs) return sqljsAll(d._db, 'SELECT * FROM mail ORDER BY id');
  return [];
}

module.exports = {
  initDb,
  getDb,
  getUserByEmail,
  getUserById,
  createUser,
  getUsers,
  getPageBySlug,
  getPages,
  createPage,
  updatePageBySlug,
  getSubscriberByEmail,
  createSubscriber,
  getNavigation,
  insertNavigation,
  getMail,
};
