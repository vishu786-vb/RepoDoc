const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const {
  summarize,
  getReleaseNotes,
  getCommitSummary,
  listSummaries,
  getSummary,
  deleteSummaryRecord,
} = require('../controllers/repoController');

// Health check endpoint (exempt from rate limiting)
router.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

// Rate limiter: 30 requests per 15 minutes per IP
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 30, // Limit each IP to 30 requests per windowMs
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  statusCode: 429,
  message: { error: 'Too many requests, please try again later' },
});

// Apply rate limiting to all endpoints below
router.use(apiLimiter);

// Summarize repository README
router.post('/summarize', summarize);

// Generate release notes from recent commits
router.post('/release-notes', getReleaseNotes);

// Summarize single commit
router.post('/commit-summary', getCommitSummary);

// Retrieve and manage saved summaries
router.get('/summaries', listSummaries);
router.get('/summaries/:id', getSummary);
router.delete('/summaries/:id', deleteSummaryRecord);

module.exports = router;