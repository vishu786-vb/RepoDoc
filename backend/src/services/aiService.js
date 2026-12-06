const path = require('path');
const dotenv = require('dotenv');

// Load .env from project root
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
// Fallback if .env is placed in parent directory
if (!process.env.AI_API_KEY && !process.env.GEMINI_API_KEY) {
  dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
}

const { GoogleGenAI } = require('@google/genai');

/**
 * Initializes and returns the GoogleGenAI client instance.
 * Throws a clear error if the API key is not configured.
 */
function getGenAIClient() {
  const apiKey = process.env.AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const error = new Error('AI API Key is missing. Please set AI_API_KEY (or GEMINI_API_KEY) in your .env file.');
    error.statusCode = 500;
    throw error;
  }

  return new GoogleGenAI({ apiKey });
}

/**
 * Helper to extract clean error message from Gemini SDK errors.
 */
function formatErrorMessage(error) {
  if (typeof error.message === 'string') {
    try {
      const parsed = JSON.parse(error.message);
      if (parsed.error && parsed.error.message) {
        return parsed.error.message;
      }
    } catch {
      // Not a JSON string
    }
  }
  return error.message;
}

/**
 * Cleans and standardizes AI-generated output:
 * 1. Strips leading indentation from all lines (both non-bullet and bullet lines)
 * 2. Ensures bullet points (- or *) start at column 0 without extra leading or trailing spaces
 * 3. Replaces more than 2 blank lines with exactly 2 blank lines
 * 4. Trims leading and trailing whitespace from the final text
 *
 * @param {string} text
 * @returns {string}
 */
function cleanOutput(text) {
  if (!text || typeof text !== 'string') {
    return '';
  }

  // 1. Process line-by-line: remove leading spaces from non-bullet and bullet lines
  const cleanedLines = text
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trimStart();
      // If it's a bullet line (- or *), ensure no extra spaces before or after bullet
      if (/^[-*]\s+/.test(trimmed)) {
        return trimmed.replace(/^([-*])\s+/, '$1 ');
      }
      return trimmed;
    })
    .join('\n');

  // 2. Replace 3 or more blank lines (4 or more newlines) with exactly 2 blank lines (3 newlines)
  const normalizedBlankLines = cleanedLines.replace(/\n{4,}/g, '\n\n\n');

  // 3. Final trim
  return normalizedBlankLines.trim();
}

/**
 * Calls Gemini with incremental retry logic:
 * - Up to 3 retries (intervals: 2s, 5s, 10s)
 * - Retries if error message contains: 'high demand', '503', '429', or 'overloaded'
 * - Prints "Retrying (1/3)..." on each attempt
 * - Quota exceeded errors are immediately thrown without retry
 * - On the last retry, switches to process.env.AI_FALLBACK_MODEL if configured
 *
 * @param {GoogleGenAI} ai - GenAI client instance
 * @param {string} contents - Prompt text
 * @param {string} primaryModel - Primary model name
 * @returns {Promise<any>}
 */
async function callGeminiWithRetry(ai, contents, primaryModel) {
  const delays = [2000, 5000, 10000];
  const maxRetries = 3;
  const fallbackModel = process.env.AI_FALLBACK_MODEL;

  let currentModel = primaryModel;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await ai.models.generateContent({
        model: currentModel,
        contents,
      });
    } catch (error) {
      const lowerMsg = String(error.message || '').toLowerCase();

      // Quota exceeded: do NOT retry, throw clear error immediately
      const isQuota =
        lowerMsg.includes('quota') ||
        lowerMsg.includes('resource_exhausted');
      if (isQuota) {
        throw error;
      }

      // Check if error is transient and retryable
      const isRetryable =
        lowerMsg.includes('high demand') ||
        lowerMsg.includes('503') ||
        lowerMsg.includes('429') ||
        lowerMsg.includes('overloaded');

      if (isRetryable && attempt < maxRetries) {
        const retryNumber = attempt + 1;
        console.log(`Retrying (${retryNumber}/${maxRetries})...`);

        // If this is the last retry and fallback model is configured, use it
        if (retryNumber === maxRetries && fallbackModel) {
          currentModel = fallbackModel;
        }

        const waitTime = delays[attempt] || 10000;
        await new Promise((resolve) => setTimeout(resolve, waitTime));
        continue;
      }

      throw error;
    }
  }
}

/**
 * Generates a beginner-friendly summary from a repository README.
 * Truncates README to 8000 characters if too long.
 *
 * @param {string} readmeText - Raw or decoded README text.
 * @param {object} [repoMetadata] - Optional metadata (name, description, stars, language).
 * @returns {Promise<string>} Markdown formatted summary with Overview, Key Features, and Prerequisites.
 */
async function summarizeReadme(readmeText, repoMetadata = {}) {
  try {
    const ai = getGenAIClient();

    if (!readmeText || typeof readmeText !== 'string' || readmeText.trim() === '') {
      const error = new Error('README text is empty or invalid.');
      error.statusCode = 400;
      throw error;
    }

    // Truncate to first 8000 characters if too long
    const truncatedReadme = readmeText.length > 8000 ? readmeText.slice(0, 8000) : readmeText;

    const metadataContext = repoMetadata && (repoMetadata.name || repoMetadata.description)
      ? `Repository Info:
- Name: ${repoMetadata.name || 'N/A'}
- Description: ${repoMetadata.description || 'N/A'}
- Primary Language: ${repoMetadata.language || 'N/A'}
- Stars: ${repoMetadata.stars != null ? repoMetadata.stars : 'N/A'}\n\n`
      : '';

    // Left-aligned template string without indentation to prevent AI copying leading spaces
    const prompt = `You are a helpful software documentation assistant. Summarize the following GitHub repository README for beginners.

${metadataContext}README Content:
"""
${truncatedReadme}
"""

CRITICAL INSTRUCTIONS & STRICT RULES:
1. ONLY use information explicitly stated in the provided README text and repository info. Do NOT invent, assume, fabricate, or hallucinate any features, tools, commands, or details that are not in the text.
2. If the README is very brief, minimal, or does not contain information for Key Features or Prerequisites:
- For "### Key Features": Output exactly "- Not mentioned in the README." Do NOT invent or make up any features.
- For "### Prerequisites": Output exactly "- Not mentioned in the README." Do NOT invent or make up any prerequisites.
3. Do NOT add any leading spaces or indentation to section titles or paragraphs. Every section title and text line must start at the beginning of the line without spaces.
4. Provide a clear, beginner-friendly Markdown summary with EXACTLY these 3 sections:

### Overview
A 2-3 simple lines explanation based strictly on the provided content. If the content is minimal, accurately describe what little is stated without embellishing.

### Key Features
A bulleted list of features mentioned in the README. Each bullet must start with "- " at the beginning of the line without spaces. If none are stated or the README is minimal, write "- Not mentioned in the README."

### Prerequisites
What tools, runtimes, knowledge, or dependencies are explicitly mentioned. Each bullet must start with "- " at the beginning of the line without spaces. If none are mentioned, write "- Not mentioned in the README."

Return the response directly in clean Markdown format without unnecessary meta-chatter.`;

    const model = process.env.AI_MODEL || 'gemini-3.8-flash';
    const response = await callGeminiWithRetry(ai, prompt, model);

    const rawSummary = (response && response.text ? response.text : '').trim();
    if (!rawSummary) {
      const error = new Error('Google Gemini returned an empty response for README summary.');
      error.statusCode = 500;
      throw error;
    }

    return cleanOutput(rawSummary);
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    const apiError = formatErrorMessage(error);
    const err = new Error(`AI Service Error (summarizeReadme): ${apiError}`);
    const lower = apiError.toLowerCase();

    if (
      lower.includes('quota') ||
      lower.includes('rate limit') ||
      lower.includes('rate-limit') ||
      lower.includes('resource_exhausted') ||
      lower.includes('high demand') ||
      lower.includes('too many requests') ||
      lower.includes('429')
    ) {
      err.statusCode = 429;
    } else {
      err.statusCode = 500;
    }

    throw err;
  }
}

/**
 * Converts commit messages into clean, user-friendly release notes grouped by category.
 *
 * @param {Array<{ message: string, author?: string, date?: string }>} commits - List of recent commits.
 * @returns {Promise<string>} Markdown formatted release notes.
 */
async function generateReleaseNotes(commits) {
  try {
    const ai = getGenAIClient();

    if (!Array.isArray(commits) || commits.length === 0) {
      const error = new Error('Commits array is empty or invalid.');
      error.statusCode = 400;
      throw error;
    }

    // Format commit messages simply
    const formattedCommits = commits
      .map((c, i) => {
        const msg = typeof c === 'string' ? c : c.message || '';
        const author = typeof c === 'object' && c.author ? ` (${c.author})` : '';
        return `${i + 1}. ${msg.split('\n')[0]}${author}`;
      })
      .join('\n');

    // Left-aligned template string without indentation to prevent AI copying leading spaces
    const prompt = `You are an expert product release manager. Convert the following git commit messages into clean, user-friendly release notes.

Commit Messages:
"""
${formattedCommits}
"""

CRITICAL INSTRUCTIONS & STRICT RULES:
1. Every single bullet point MUST come from an actual, provided commit message. Do NOT create, invent, or fabricate any bullet points on your own.
2. Do NOT infer, guess, or assume any features or changes from branch names (such as "patch-1", "branch-xyz", etc.). Only use the actual description stated in the commit message.
3. If a category has NO matching commits, OMIT that entire category heading completely. Do NOT write filler lines like "- No significant changes.", "- None", or "- N/A". Only output categories that contain at least one real commit bullet.
4. For merge commits, write them as they are in simple, plain language (e.g., "- Merged pull request from..."), without inventing details about what was merged.
5. Translate technical jargon (e.g. obscure variable names, internal hashes, internal refactor details) into simple, human-readable language while preserving factual accuracy.
6. Do NOT add any leading spaces or indentation to section titles or bullet points. Every section title and bullet must start at the beginning of the line without spaces.
7. Available categories to use (ONLY include a category if it has at least one matching commit):

### 🚀 New Features
(Only if there are commits adding new features or capabilities. Each bullet starts with "- " at the beginning of the line)

### 🐛 Bug Fixes
(Only if there are commits fixing bugs or issues. Each bullet starts with "- " at the beginning of the line)

### 🔄 Other Changes
(Only if there are maintenance, documentation, dependency, or merge commits. Each bullet starts with "- " at the beginning of the line)

Return the response directly in clean Markdown format without unnecessary commentary.`;

    const model = process.env.AI_MODEL || 'gemini-3.8-flash';
    const response = await callGeminiWithRetry(ai, prompt, model);

    const rawReleaseNotes = (response && response.text ? response.text : '').trim();
    if (!rawReleaseNotes) {
      const error = new Error('Google Gemini returned an empty response for release notes.');
      error.statusCode = 500;
      throw error;
    }

    return cleanOutput(rawReleaseNotes);
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    const apiError = formatErrorMessage(error);
    const err = new Error(`AI Service Error (generateReleaseNotes): ${apiError}`);
    const lower = apiError.toLowerCase();

    if (
      lower.includes('quota') ||
      lower.includes('rate limit') ||
      lower.includes('rate-limit') ||
      lower.includes('resource_exhausted') ||
      lower.includes('high demand') ||
      lower.includes('too many requests') ||
      lower.includes('429')
    ) {
      err.statusCode = 429;
    } else {
      err.statusCode = 500;
    }

    throw err;
  }
}

/**
 * Generates a beginner-friendly summary for a single commit.
 * Supports English output by default ('en') and Hinglish ('hi').
 *
 * @param {object} commit - Commit object containing message, author, date, diff, files
 * @param {string} [language='en'] - Output language ('en' for English, 'hi' for Hinglish)
 * @returns {Promise<string>} Markdown summary with What Changed, Why It Matters, Files Affected
 */
async function summarizeCommit(commit, language = 'en') {
  try {
    const ai = getGenAIClient();

    if (!commit || typeof commit !== 'object') {
      const error = new Error('Commit data is empty or invalid.');
      error.statusCode = 400;
      throw error;
    }

    const isHinglish =
      String(language || '').toLowerCase() === 'hi' ||
      String(language || '').toLowerCase() === 'hinglish';

    const commitMessage = commit.message || 'No commit message provided';
    const author = commit.author || 'Unknown';
    const diff = commit.diff || 'No diff available';
    const fileList = Array.isArray(commit.files)
      ? commit.files.map((f) => `- ${f.filename} (${f.status || 'modified'}, +${f.additions || 0}/-${f.deletions || 0})`).join('\n')
      : 'No files listed';

    const sectionConfig = isHinglish
      ? {
          s1: '### Kya badla',
          s2: '### Kyun important hai',
          s3: '### Kaun si files',
          langRule: 'Write the response in natural, beginner-friendly Hinglish (conversational Hindi written in Roman script mixed with simple English words).',
        }
      : {
          s1: '### What Changed',
          s2: '### Why It Matters',
          s3: '### Files Affected',
          langRule: 'Write the response in simple, clear, beginner-friendly English with plain words. Avoid dense technical jargon.',
        };

    // Left-aligned template string without indentation to prevent AI copying leading spaces
    const prompt = `You are a helpful software documentation assistant. Summarize the following Git commit for beginners.

Commit Info:
- Message: ${commitMessage}
- Author: ${author}

Changed Files:
${fileList}

Diff Content (may be truncated to first 6000 characters):
"""
${diff}
"""

CRITICAL INSTRUCTIONS & STRICT RULES:
1. ONLY use information explicitly visible in the commit message, changed files, and code diff provided above. Do NOT invent, assume, fabricate, or hallucinate any unmentioned features, fixes, or details.
2. ${sectionConfig.langRule}
3. Do NOT add any leading spaces or indentation to section titles or paragraphs. Every line must start at the beginning of the line without spaces.
4. Provide a clear, beginner-friendly Markdown summary with EXACTLY these 3 sections:

${sectionConfig.s1}
A simple, plain-language explanation of what code or behavior was actually changed.

${sectionConfig.s2}
Why this change matters based strictly on what is stated in the commit message and diff. If the context is minimal, accurately state what is known without embellishing.

${sectionConfig.s3}
A brief summary of which files were modified/added/deleted and what each file's role in this change was, based strictly on the diff.

Return the response directly in clean Markdown format without unnecessary commentary.`;

    const model = process.env.AI_MODEL || 'gemini-3.8-flash';
    const response = await callGeminiWithRetry(ai, prompt, model);

    const rawSummary = (response && response.text ? response.text : '').trim();
    if (!rawSummary) {
      const error = new Error('Google Gemini returned an empty response for commit summary.');
      error.statusCode = 500;
      throw error;
    }

    return cleanOutput(rawSummary);
  } catch (error) {
    if (error.statusCode) {
      throw error;
    }

    const apiError = formatErrorMessage(error);
    const err = new Error(`AI Service Error (summarizeCommit): ${apiError}`);
    const lower = apiError.toLowerCase();

    if (
      lower.includes('quota') ||
      lower.includes('rate limit') ||
      lower.includes('rate-limit') ||
      lower.includes('resource_exhausted') ||
      lower.includes('high demand') ||
      lower.includes('too many requests') ||
      lower.includes('429')
    ) {
      err.statusCode = 429;
    } else {
      err.statusCode = 500;
    }

    throw err;
  }
}

module.exports = {
  summarizeReadme,
  generateReleaseNotes,
  summarizeCommit,
  cleanOutput,
};
