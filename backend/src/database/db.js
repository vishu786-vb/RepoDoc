const Database = require('better-sqlite3');
const path = require('path');

// Connect to SQLite database
// DB_PATH env var lets Render (or any host) point to a writable directory.
// Falls back to the local src/database/ folder for development.
const dbPath = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(__dirname, 'gitsummarizer.db');
const db = new Database(dbPath);

// Create database table
db.exec(`
  CREATE TABLE IF NOT EXISTS saved_summaries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    repo_name TEXT NOT NULL,
    owner TEXT NOT NULL,
    repo_url TEXT NOT NULL,
    overview TEXT,
    features TEXT,
    prerequisites TEXT,
    release_notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Add columns if they do not already exist
const existingColumns = db.prepare('PRAGMA table_info(saved_summaries)').all();
const columnNames = existingColumns.map((column) => column.name);

if (!columnNames.includes('readme_content')) {
  db.exec('ALTER TABLE saved_summaries ADD COLUMN readme_content TEXT');
}

if (!columnNames.includes('commits')) {
  db.exec('ALTER TABLE saved_summaries ADD COLUMN commits TEXT');
}

if (!columnNames.includes('record_type')) {
  db.exec("ALTER TABLE saved_summaries ADD COLUMN record_type TEXT DEFAULT 'summary'");
}

if (!columnNames.includes('content')) {
  db.exec('ALTER TABLE saved_summaries ADD COLUMN content TEXT');
}

// Anonymous per-browser identity: every record belongs to a user_id.
// Legacy rows (created before this column existed) default to 'anonymous'.
if (!columnNames.includes('user_id')) {
  db.exec("ALTER TABLE saved_summaries ADD COLUMN user_id TEXT NOT NULL DEFAULT 'anonymous'");
}

console.log('SQLite database connected successfully!');

function saveSummary(data) {
  const sql = `
    INSERT INTO saved_summaries (
      repo_name,
      owner,
      repo_url,
      overview,
      features,
      prerequisites,
      release_notes,
      readme_content,
      commits,
      record_type,
      content,
      user_id
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const statement = db.prepare(sql);

  const values = [
    data.repo_name,
    data.owner,
    data.repo_url,
    data.overview || '',
    JSON.stringify(data.features || []),
    JSON.stringify(data.prerequisites || []),
    data.release_notes || '',
    data.readme_content || '',
    JSON.stringify(data.commits || []),
    data.record_type || 'summary',
    data.content || '',
    data.user_id || 'anonymous',
  ];

  const result = statement.run(...values);
  return result.lastInsertRowid;
}

// All records belonging to one user, newest first.
function getSummariesByUser(userId) {
  return db.prepare(`
    SELECT * FROM saved_summaries
    WHERE user_id = ?
    ORDER BY created_at DESC, id DESC
  `).all(userId);
}

// One record, only if it belongs to the requesting user.
function getSummaryById(id, userId) {
  return db.prepare(`
    SELECT * FROM saved_summaries WHERE id = ? AND user_id = ?
  `).get(id, userId);
}

function deleteSummary(id, userId) {
  return db.prepare(`
    DELETE FROM saved_summaries WHERE id = ? AND user_id = ?
  `).run(id, userId);
}

module.exports = {
  db,
  saveSummary,
  getSummariesByUser,
  getSummaryById,
  deleteSummary,
};
