const {
  saveSummary,
  getSummariesByUser,
  getSummaryById,
  deleteSummary,
} = require('../database/db');

function extractSection(markdown, heading) {
  if (!markdown || typeof markdown !== 'string') return '';
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`###\\s+${escaped}\\s*\\n([\\s\\S]*?)(?=\\n###\\s+|$)`, 'i');
  const match = markdown.match(regex);
  return match ? match[1].trim() : '';
}

function parseBullets(sectionText) {
  if (!sectionText) return [];
  return sectionText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^[-*]\s+/.test(line))
    .map((line) => line.replace(/^[-*]\s+/, '').trim());
}

function safeJsonParse(value, fallback) {
  if (typeof value !== 'string') return value ?? fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function formatRow(row) {
  if (!row) return null;
  return {
    ...row,
    features: safeJsonParse(row.features, []),
    prerequisites: safeJsonParse(row.prerequisites, []),
    commits: safeJsonParse(row.commits, []),
  };
}

/**
 * Saves an AI generation result ({ type, repo, content, ... }) to SQLite,
 * scoped to the given user id.
 */
async function saveHistory(result, userId = 'anonymous') {
  if (!result || !result.repo) return null;

  const { type = 'summary', repo, content = '', commit } = result;

  let overview = '';
  let features = [];
  let prerequisites = [];
  let releaseNotes = '';
  let commits = [];

  if (type === 'summary') {
    overview = extractSection(content, 'Overview') || content;
    features = parseBullets(extractSection(content, 'Key Features'));
    prerequisites = parseBullets(extractSection(content, 'Prerequisites'));
  } else if (type === 'release-notes') {
    releaseNotes = content;
  } else if (type === 'commit-summary') {
    overview = content;
    if (commit) {
      commits = [commit];
    }
  }

  const id = saveSummary({
    repo_name: repo.name || 'unknown',
    owner: repo.owner || 'unknown',
    repo_url: repo.url || '',
    overview,
    features,
    prerequisites,
    release_notes: releaseNotes,
    readme_content: type === 'summary' ? content : '',
    commits,
    record_type: type,
    content,
    user_id: userId,
  });

  return id;
}

async function getHistory(userId) {
  return getSummariesByUser(userId).map(formatRow);
}

async function getHistoryById(id, userId) {
  return formatRow(getSummaryById(id, userId));
}

async function removeHistory(id, userId) {
  return deleteSummary(id, userId);
}

module.exports = {
  saveHistory,
  getHistory,
  getHistoryById,
  removeHistory,
};
