/**
 * Parses a GitHub repository URL to extract owner and repo name.
 * Handles trailing slashes, .git extensions, extra paths (like /tree/main),
 * and throws clear errors for invalid URLs.
 *
 * @param {string} url - The GitHub repository URL to parse.
 * @returns {{ owner: string, repo: string }} Extracted owner and repo names.
 * @throws {Error} If the URL is missing, invalid, or not a valid GitHub repo URL.
 */
function parseGithubUrl(url) {
  if (!url || typeof url !== 'string' || url.trim() === '') {
    throw new Error('Invalid GitHub URL: URL must be a non-empty string.');
  }

  const cleanUrl = url.trim();

  // Accepts: https://github.com/owner/repo, .git, trailing slash,
  // and extra paths like /tree/main, /issues/1, ?tab=readme
  const httpsRegex = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+?)(?:\.git)?(?:[\/?#].*)?$/i;
  const sshRegex = /^git@github\.com:([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+?)(?:\.git)?\/?$/i;

  const match = cleanUrl.match(httpsRegex) || cleanUrl.match(sshRegex);

  if (!match) {
    throw new Error(`Invalid GitHub repository URL: "${url}". Expected format: https://github.com/owner/repo`);
  }

  const [, owner, repo] = match;

  if (!owner || !repo) {
    throw new Error(`Invalid GitHub repository URL: Unable to extract owner and repository from "${url}".`);
  }

  return { owner, repo };
}

module.exports = parseGithubUrl;
module.exports.parseGithubUrl = parseGithubUrl;