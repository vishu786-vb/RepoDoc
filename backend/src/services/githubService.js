const axios = require('axios');
const dotenv = require('dotenv');
const parseGithubUrl = require('../utils/parseGithubUrl');

dotenv.config();

/**
 * Builds HTTP headers for GitHub API requests.
 * Uses GITHUB_TOKEN if available in environment variables.
 */
function getHeaders() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'GitSummarizer-App',
  };

  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  return headers;
}

/**
 * Resolves owner and repo parameters.
 * Supports passing (owner, repo) or a full GitHub URL as the first argument.
 */
function resolveOwnerRepo(owner, repo) {
  if (!repo && typeof owner === 'string' && (owner.includes('github.com') || owner.includes('/'))) {
    return parseGithubUrl(owner);
  }
  if (!owner || !repo) {
    throw new Error('Both owner and repo are required, or provide a valid GitHub repository URL.');
  }
  return { owner: String(owner).trim(), repo: String(repo).trim() };
}

/**
 * Translates GitHub API errors into user-friendly errors with statusCode.
 */
function handleGithubError(error) {
  if (error.response) {
    const { status, headers = {}, data } = error.response;
    const apiMessage = (data && data.message) || error.message;
    let message;
    let code = status;

    if (status === 404) {
      message = 'Repository not found or private';
    } else if (status === 409) {
      message = 'This repository is empty (no commits yet)';
    } else if (
      status === 429 ||
      (status === 403 && (headers['x-ratelimit-remaining'] === '0' || /rate limit/i.test(apiMessage)))
    ) {
      code = 429;
      message = 'GitHub rate limit exceeded. Please try again later.';
    } else if (status === 403) {
      message = 'Access to this repository is forbidden';
    } else {
      code = 502;
      message = `GitHub API Error (${status}): ${apiMessage}`;
    }

    const err = new Error(message);
    err.statusCode = code;
    throw err;
  }
  throw error;
}

/**
 * Fetches repository metadata (owner, name, url, description, stars, language).
 *
 * @param {string} owner - GitHub username/org or repository URL
 * @param {string} [repo] - GitHub repository name
 * @returns {Promise<{ owner: string, name: string, url: string, description: string|null, stars: number, language: string|null }>}
 */
async function getRepoMetadata(owner, repo) {
  const resolved = resolveOwnerRepo(owner, repo);
  try {
    const response = await axios.get(
      `https://api.github.com/repos/${resolved.owner}/${resolved.repo}`,
      { headers: getHeaders() }
    );

    const { name, description, stargazers_count, language, html_url, owner: ownerInfo } = response.data;

    return {
      owner: ownerInfo ? ownerInfo.login : resolved.owner,
      name,
      url: html_url,
      description: description || null,
      stars: stargazers_count,
      language: language || null,
    };
  } catch (error) {
    handleGithubError(error);
  }
}

/**
 * Fetches and decodes the repository's README text.
 *
 * @param {string} owner - GitHub username/org or repository URL
 * @param {string} [repo] - GitHub repository name
 * @returns {Promise<string>} Decoded README content in UTF-8
 */
async function getReadme(owner, repo) {
  const resolved = resolveOwnerRepo(owner, repo);
  try {
    const response = await axios.get(
      `https://api.github.com/repos/${resolved.owner}/${resolved.repo}/readme`,
      { headers: getHeaders() }
    );

    const content = response.data.content;
    const decoded = Buffer.from(content, 'base64').toString('utf-8');

    return decoded;
  } catch (error) {
    if (error.response && error.response.status === 404) {
      const err = new Error('This repository has no README');
      err.statusCode = 404;
      throw err;
    }
    handleGithubError(error);
  }
}

/**
 * Fetches recent commits from the repository.
 *
 * @param {string} owner - GitHub username/org or repository URL
 * @param {string} [repo] - GitHub repository name
 * @param {number} [limit=10] - Number of recent commits to fetch
 * @returns {Promise<Array<{ message: string, author: string, date: string|null }>>}
 */
async function getRecentCommits(owner, repo, limit = 10) {
  const resolved = resolveOwnerRepo(owner, repo);
  try {
    const response = await axios.get(
      `https://api.github.com/repos/${resolved.owner}/${resolved.repo}/commits`,
      {
        params: { per_page: limit },
        headers: getHeaders(),
      }
    );

    return response.data.map((item) => ({
      message: item.commit.message,
      author: (item.commit.author && item.commit.author.name) || (item.author && item.author.login) || 'Unknown',
      date: (item.commit.author && item.commit.author.date) || null,
    }));
  } catch (error) {
    handleGithubError(error);
  }
}

/**
 * Fetches a single commit with its message, author, date, and diff/patch of changed files.
 * Truncates combined diff to first 6000 characters if too large.
 *
 * @param {string} owner - GitHub username/org or repository URL
 * @param {string} repo - GitHub repository name
 * @param {string} sha - Commit SHA or reference
 * @returns {Promise<{ sha: string, message: string, author: string, date: string|null, files: Array<any>, diff: string, diffTruncated: boolean }>}
 */
async function getCommit(owner, repo, sha) {
  const resolved = resolveOwnerRepo(owner, repo);
  if (!sha || typeof sha !== 'string' || sha.trim() === '') {
    const error = new Error('Commit SHA is required');
    error.statusCode = 400;
    throw error;
  }

  const cleanSha = sha.trim();
  const shaRegex = /^[0-9a-fA-F]{7,64}$/;
  if (!shaRegex.test(cleanSha)) {
    const error = new Error('Invalid commit SHA format. SHA must be a hexadecimal string of at least 7 characters.');
    error.statusCode = 400;
    throw error;
  }

  try {
    const response = await axios.get(
      `https://api.github.com/repos/${resolved.owner}/${resolved.repo}/commits/${cleanSha}`,
      { headers: getHeaders() }
    );

    const data = response.data;
    const message = data.commit?.message || '';
    const author =
      (data.commit?.author && data.commit.author.name) ||
      (data.author && data.author.login) ||
      'Unknown';
    const date = data.commit?.author && data.commit.author.date ? data.commit.author.date : null;

    const files = (data.files || []).map((f) => ({
      filename: f.filename,
      status: f.status,
      additions: f.additions,
      deletions: f.deletions,
      patch: f.patch || null,
    }));

    let combinedDiff = (data.files || [])
      .map((f) => `--- File: ${f.filename} (${f.status})\n${f.patch || 'No patch available'}`)
      .join('\n\n');

    const diffTruncated = combinedDiff.length > 6000;
    if (diffTruncated) {
      combinedDiff = combinedDiff.slice(0, 6000);
    }

    return {
      sha: data.sha || sha.trim(),
      message,
      author,
      date,
      files,
      diff: combinedDiff,
      diffTruncated,
    };
  } catch (error) {
    if (error.response && (error.response.status === 404 || error.response.status === 422)) {
      const err = new Error('Commit not found');
      err.statusCode = 404;
      throw err;
    }
    handleGithubError(error);
  }
}

module.exports = {
  getRepoMetadata,
  getReadme,
  getRecentCommits,
  getCommit,
};