process.on('unhandledRejection', (err) => console.error('UNHANDLED REJECTION:', err));
process.on('uncaughtException', (err) => console.error('UNCAUGHT EXCEPTION:', err));

const path = require('path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');

// Load environment variables from .env
dotenv.config({ path: path.resolve(__dirname, '../.env') });
if (!process.env.AI_API_KEY && !process.env.GEMINI_API_KEY) {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
}

const apiRoutes = require('./routes/api');
const errorHandler = require('./middleware/errorHandler');
const { attachUserId } = require('./middleware/userId');

const app = express();
const PORT = process.env.PORT || 5000;

// Needed on Render/Vercel so rate limiting sees the real client IP
app.set('trust proxy', 1);

// Enable CORS and JSON body parser BEFORE routes
// x-user-id is the anonymous per-browser identity header
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  allowedHeaders: ['Content-Type', 'x-user-id'],
  exposedHeaders: ['RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset'],
}));
app.use(express.json());

// Attach req.userId (from x-user-id header) to every request
app.use(attachUserId);

// Basic root route
app.get('/', (req, res) => {
  res.json({ message: 'GitSummarizer Backend API is running' });
});

// Mount API routes
app.use('/api', apiRoutes);

// Global Error Handler mounted AFTER routes
app.use(errorHandler);

// Start server
const server = app.listen(PORT, (err) => {
  if (err) {
    console.error(`Could not start server on port ${PORT}:`, err.message);
    process.exit(1);
  }
  console.log(`Server running on port ${PORT}`);
});


module.exports = app;