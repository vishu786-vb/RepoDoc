const parseGithubUrl = require('../utils/parseGithubUrl');
const { getRepoMetadata, getReadme, getRecentCommits, getCommit } = require('../services/githubService');
const { summarizeReadme, generateReleaseNotes, summarizeCommit } = require('../services/aiService');
const { saveHistory, getHistory, getHistoryById, removeHistory } = require('../services/historyService');
const cache = require('../utils/cache');

const README_LIMIT = 8000;

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function requireRepoUrl(repoUrl) {
  if (!repoUrl || typeof repoUrl !== 'string' || repoUrl.trim() === '') {
    throw badRequest('Repository URL is required');
  }
}

/**
 * Builds the common response shape used by all endpoints:
 * { type, repo, content, truncated, generatedAt, ...extra }
 */
function buildResponse(type, metadata, content, extra = {}) {
  return {
    type,
    repo: {
      owner: metadata.owner,
      name: metadata.name,
      url: metadata.url,
      description: metadata.description,
      stars: metadata.stars,
      language: metadata.language,
    },
    content,
    truncated: false,
    generatedAt: new Date().toISOString(),
    ...extra,
  };
}

/**
 * Saves to history (scoped to the requesting user) without breaking the API response.
 */
async function safeSaveHistory(result, userId) {
  try {
    await saveHistory(result, userId);
  } catch (err) {
    console.error('History save failed:', err.message);
  }
}

/**
 * POST /api/summarize
 * Body: { repoUrl }
 */
async function summarize(req, res, next) {
  try {
    const { repoUrl } = req.body || {};
    requireRepoUrl(repoUrl);

    const { owner, repo } = parseGithubUrl(repoUrl);
    const cacheKey = `summarize:${owner}/${repo}`.toLowerCase();

    const cachedResult = cache.get(cacheKey);
    if (cachedResult) {
      return res.status(200).json({ ...cachedResult, cached: true });
    }

    // Metadata first, so a missing repo gives the correct error
    const metadata = await getRepoMetadata(owner, repo);
    const readme = await getReadme(owner, repo);

    const summary = await summarizeReadme(readme, metadata);

    const responseData = buildResponse('summary', metadata, summary, {
      truncated: readme.length > README_LIMIT,
    });

    cache.set(cacheKey, responseData);
    await safeSaveHistory(responseData, req.userId);

    res.status(200).json({ ...responseData, cached: false });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/release-notes
 * Body: { repoUrl }
 */
async function getReleaseNotes(req, res, next) {
  try {
    const { repoUrl } = req.body || {};
    requireRepoUrl(repoUrl);

    const { owner, repo } = parseGithubUrl(repoUrl);
    const cacheKey = `release-notes:${owner}/${repo}`.toLowerCase();

    const cachedResult = cache.get(cacheKey);
    if (cachedResult) {
      return res.status(200).json({ ...cachedResult, cached: true });
    }

    const metadata = await getRepoMetadata(owner, repo);
    const commits = await getRecentCommits(owner, repo, 10);

    const releaseNotes = await generateReleaseNotes(commits);

    const responseData = buildResponse('release-notes', metadata, releaseNotes);

    cache.set(cacheKey, responseData);
    await safeSaveHistory(responseData, req.userId);

    res.status(200).json({ ...responseData, cached: false });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/commit-summary
 * Body: { repoUrl, sha, language }
 */
async function getCommitSummary(req, res, next) {
  try {
    const { repoUrl, sha, language = 'en' } = req.body || {};
    requireRepoUrl(repoUrl);

    if (!sha || typeof sha !== 'string' || sha.trim() === '') {
      throw badRequest('Commit SHA is required');
    }

    const cleanSha = sha.trim();
    if (!/^[0-9a-fA-F]{7,64}$/.test(cleanSha)) {
      throw badRequest('Invalid commit SHA format. SHA must be a hexadecimal string of at least 7 characters.');
    }

    const normalizedLang = String(language || 'en').toLowerCase().trim() === 'hi' ? 'hi' : 'en';

    const { owner, repo } = parseGithubUrl(repoUrl);
    const cacheKey = `commit-summary:${owner}/${repo}:${cleanSha}:${normalizedLang}`.toLowerCase();

    const cachedResult = cache.get(cacheKey);
    if (cachedResult) {
      return res.status(200).json({ ...cachedResult, cached: true });
    }

    const metadata = await getRepoMetadata(owner, repo);
    const commitData = await getCommit(owner, repo, cleanSha);

    const summary = await summarizeCommit(commitData, normalizedLang);

    const responseData = buildResponse('commit-summary', metadata, summary, {
      truncated: commitData.diffTruncated,
      language: normalizedLang,
      commit: {
        sha: commitData.sha,
        message: commitData.message,
        author: commitData.author,
        date: commitData.date,
        files: commitData.files,
      },
    });

    cache.set(cacheKey, responseData);
    await safeSaveHistory(responseData, req.userId);

    res.status(200).json({ ...responseData, cached: false });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/summaries
 */
async function listSummaries(req, res, next) {
  try {
    const summaries = await getHistory(req.userId);
    res.status(200).json({
      success: true,
      count: summaries.length,
      data: summaries,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/summaries/:id
 */
async function getSummary(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw badRequest('Invalid summary ID.');
    }

    const summary = await getHistoryById(id, req.userId);
    if (!summary) {
      const error = new Error('Summary not found.');
      error.statusCode = 404;
      throw error;
    }

    res.status(200).json({
      success: true,
      data: summary,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/summaries/:id
 */
async function deleteSummaryRecord(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw badRequest('Invalid summary ID.');
    }

    const result = await removeHistory(id, req.userId);
    if (!result || result.changes === 0) {
      const error = new Error('Summary not found.');
      error.statusCode = 404;
      throw error;
    }

    res.status(200).json({
      success: true,
      message: 'Summary deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  summarize,
  getReleaseNotes,
  getCommitSummary,
  listSummaries,
  getSummary,
  deleteSummaryRecord,
};