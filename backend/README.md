# GitSummarizer: Backend API

GitSummarizer is a REST API built with Node.js and Express that makes public GitHub repositories easy to understand. It fetches repository metadata, README files, recent commits and commit diffs from the GitHub REST API, then uses Google Gemini to turn them into beginner-friendly summaries, plain-language release notes and single-commit explanations.

## Features

- **Repository summary:** Overview, Key Features and Prerequisites generated from the README.
- **Release notes:** recent commits converted into clean, non-technical notes.
- **Commit explainer:** a single commit and its diff explained in simple English (or Hinglish).
- **Grounded output:** prompts instruct the model to use only the provided README, commits or diff, and to write "Not mentioned in the README" instead of inventing details.
- **Consistent responses:** all endpoints return the same JSON shape.
- **Reliability:** automatic retry with backoff when Gemini reports high demand, in-memory caching, rate limiting and centralized error handling.

## Tech Stack

| Area | Technology |
|---|---|
| Runtime and framework | Node.js, Express.js |
| AI | Google Gemini via `@google/genai` (model is configurable) |
| HTTP client | Axios |
| Middleware and utilities | express-rate-limit, cors, dotenv |

## Prerequisites

- Node.js 18 or higher and npm
- A Google Gemini API key (create one at Google AI Studio)
- Optional: a GitHub personal access token (raises the GitHub API limit from 60 to 5,000 requests per hour; no scopes are needed for public repositories)

## Getting Started

### 1. Clone and install

```bash
git clone https://github.com/Vaishnavi-Chougale/gitsummarizer.git
cd gitsummarizer/Backend
npm install
```

### 2. Configure environment variables

Copy the template and fill in your values.

```bash
# macOS / Linux / Git Bash
cp .env.example .env

# Windows (Command Prompt or PowerShell)
copy .env.example .env
```

| Variable | Required | Description |
|---|---|---|
| PORT | No | Server port (default 5000) |
| AI_API_KEY | Yes | Your Gemini API key |
| AI_MODEL | No | Gemini model name. Set it to a model your key can use |
| AI_FALLBACK_MODEL | No | Model used on the last retry if the primary model is overloaded |
| GITHUB_TOKEN | No | GitHub token for a higher rate limit |
| FRONTEND_URL | No | Frontend URL allowed by CORS (default: any origin). Set this when deploying |

Never commit your `.env` file. It is already listed in `.gitignore`.

### 3. Run the server

```bash
# Production mode
npm start

# Development mode (restarts on file changes)
npm run dev
```

The API is now available at http://localhost:5000. Run only one server instance at a time, otherwise the port will be busy.

## Quick Test

```bash
curl -X POST http://localhost:5000/api/summarize \
  -H "Content-Type: application/json" \
  -d '{"repoUrl":"https://github.com/octocat/Hello-World"}'
```

On Windows PowerShell:

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:5000/api/summarize `
  -ContentType "application/json" `
  -Body '{"repoUrl":"https://github.com/octocat/Hello-World"}' | ConvertTo-Json -Depth 6
```

## API Reference

All endpoints are prefixed with `/api`. Request bodies are JSON and need the header `Content-Type: application/json`.

### Common Response Format

All three POST endpoints return the same shape:

| Field | Description |
|---|---|
| type | `summary`, `release-notes` or `commit-summary` |
| repo | `{ owner, name, url, description, stars, language }` |
| content | AI-generated Markdown text |
| truncated | `true` if the README (over 8,000 characters) or the diff (over 6,000 characters) was cut before being sent to the model |
| generatedAt | ISO timestamp of when the result was generated |
| cached | `true` if the result came from the 1-hour cache |

`/api/commit-summary` also returns `commit` and `language`.

The `repo` object always holds the canonical owner and URL as reported by GitHub, which can differ from the URL the user typed if the repository was renamed or moved.

### GET /api/health

Checks that the server is running. Exempt from rate limiting.

```json
{ "status": "ok" }
```

### POST /api/summarize

Returns a three-part summary of a repository: Overview, Key Features and Prerequisites.

Request:

```json
{ "repoUrl": "https://github.com/octocat/Hello-World" }
```

The URL may include extra paths such as `/tree/main`, a `.git` suffix or a trailing slash.

Response 200 OK (sample):

```json
{
  "type": "summary",
  "repo": {
    "owner": "octocat",
    "name": "Hello-World",
    "url": "https://github.com/octocat/Hello-World",
    "description": "My first repository on GitHub!",
    "stars": 4066,
    "language": null
  },
  "content": "### Overview\nHello-World is a repository described as \"My first repository on GitHub!\"...\n\n### Key Features\n- Not mentioned in the README.\n\n### Prerequisites\n- Not mentioned in the README.",
  "truncated": false,
  "generatedAt": "2026-11-28T10:28:16.924Z",
  "cached": false
}
```

### POST /api/release-notes

Converts the 10 most recent commits into release notes. Only the groups that contain real commits are returned (New Features, Bug Fixes, Other Changes).

Request:

```json
{ "repoUrl": "https://github.com/octocat/Hello-World" }
```

Response 200 OK (sample):

```json
{
  "type": "release-notes",
  "repo": {
    "owner": "octocat",
    "name": "Hello-World",
    "url": "https://github.com/octocat/Hello-World",
    "description": "My first repository on GitHub!",
    "stars": 4066,
    "language": null
  },
  "content": "### 🔄 Other Changes\n- Merged pull request #6 from Spaceghost/patch-1\n- Added a new line at the end of the file\n- Initial commit",
  "truncated": false,
  "generatedAt": "2026-11-28T10:30:27.166Z",
  "cached": false
}
```

### POST /api/commit-summary

Explains a single commit using its message and diff. Diffs longer than 6,000 characters are truncated before being sent to the model (`truncated` is then `true`).

Request:

| Field | Required | Description |
|---|---|---|
| repoUrl | Yes | Public GitHub repository URL |
| sha | Yes | Commit SHA (hexadecimal, at least 7 characters) |
| language | No | `en` (default) or `hi` for Hinglish |

```json
{
  "repoUrl": "https://github.com/octocat/Hello-World",
  "sha": "7fd1a60b01f91b314f59955a4e4d4e80d8edf11d",
  "language": "en"
}
```

Response 200 OK (sample):

```json
{
  "type": "commit-summary",
  "repo": {
    "owner": "octocat",
    "name": "Hello-World",
    "url": "https://github.com/octocat/Hello-World",
    "description": "My first repository on GitHub!",
    "stars": 4066,
    "language": null
  },
  "content": "### What Changed\n...\n\n### Why It Matters\n...\n\n### Files Affected\n...",
  "truncated": false,
  "generatedAt": "2026-11-28T10:30:37.714Z",
  "language": "en",
  "commit": {
    "sha": "7fd1a60b01f91b314f59955a4e4d4e80d8edf11d",
    "message": "Merge pull request #6 from Spaceghost/patch-1\n\nNew line at end of file.",
    "author": "The Octocat",
    "date": "2012-03-06T23:06:50Z",
    "files": [
      {
        "filename": "README",
        "status": "modified",
        "additions": 1,
        "deletions": 1,
        "patch": "@@ -1 +1 @@\n-Hello World!\n\\ No newline at end of file\n+Hello World!"
      }
    ]
  },
  "cached": false
}
```

## Caching and Rate Limiting

**Caching.** Results of `/api/summarize`, `/api/release-notes` and `/api/commit-summary` are stored in an in-memory Map for 1 hour. A repeated request for the same repository (or commit) returns immediately without calling GitHub or Gemini, with `"cached": true`. The cache is cleared whenever the server restarts.

**Rate limiting.** All `/api` routes allow 30 requests per 15 minutes per IP address. Above that, the API returns 429 with `{ "error": "Too many requests, please try again later" }`. `/api/health` is exempt.

**Gemini quota.** Free-tier Gemini keys have daily request limits, and a model can report "high demand" at busy times. The API retries up to 3 times with increasing delays for temporary overload errors, but it does not retry when the daily quota is exhausted.

## Error Handling

Every error uses the same JSON shape:

```json
{ "error": "Description of what went wrong" }
```

| Status | Meaning | Common causes |
|---|---|---|
| 400 Bad Request | Invalid input | Missing repoUrl, non-GitHub URL, missing sha, or invalid SHA format |
| 403 Forbidden | Access blocked | GitHub denied access to the repository |
| 404 Not Found | Resource not found | Repository does not exist or is private, repository has no README, or the commit does not exist |
| 409 Conflict | Empty repository | The repository has no commits yet |
| 429 Too Many Requests | Limit reached | API rate limit, GitHub rate limit, or Gemini quota or high demand |
| 502 Bad Gateway | GitHub error | GitHub returned an unexpected error |
| 500 Internal Server Error | Unexpected failure | Unhandled server error |

## Saving History (for the database module)

After every successful request, the controllers call `saveHistory(result)` from `src/services/historyService.js`. The function currently does nothing; the database module replaces its body with a real insert. `result` contains `type`, `repo` (`owner`, `name`, `url`, ...), `content`, `truncated` and `generatedAt`. A failure inside `saveHistory` is logged and never breaks the API response.

## Project Structure

```
Backend/
├── src/
│   ├── controllers/
│   │   └── repoController.js      # Handlers for summarize, release-notes, commit-summary
│   ├── middleware/
│   │   └── errorHandler.js        # Centralized error formatting
│   ├── routes/
│   │   └── api.js                 # Route definitions and rate limiter
│   ├── services/
│   │   ├── aiService.js           # Gemini integration, prompts, retries, output cleanup
│   │   ├── githubService.js       # GitHub REST API calls
│   │   └── historyService.js      # Hook where the database module saves results
│   ├── utils/
│   │   ├── cache.js               # In-memory cache with 1-hour TTL
│   │   └── parseGithubUrl.js      # GitHub URL validation and parsing
│   └── server.js                  # App setup and entry point
├── tests/
│   ├── testAI.js                  # Gemini service tests
│   ├── testCache.js               # Cache tests
│   ├── testGithub.js              # GitHub service tests
│   ├── testOctocatSummarize.js    # End-to-end summarize check
│   ├── testParseGithubUrl.js      # URL parser unit tests
│   └── testServerEndpoints.js     # Endpoint and error-handling tests
├── .env.example                   # Environment variable template
├── .gitignore
├── package.json
└── README.md
```

## Testing

```bash
# URL parser and cache unit tests (no network or API calls)
npm test

# GitHub service tests (calls the GitHub API)
npm run test:github

# Gemini service tests (calls Gemini and uses quota)
npm run test:ai

# Endpoint and error-handling tests (starts its own server, so stop any running server first)
npm run test:api
```

## Known Limitations

- Only public repositories are supported.
- The cache is in memory, so it is not shared between instances and resets on restart.
- Output quality depends on the README and commit messages: a nearly empty README produces a short summary by design.
- Very large READMEs and diffs are truncated before being sent to the model (reported through the `truncated` field).
- Saving history to a database is handled by a separate module (`historyService.js`).

## License

ISC