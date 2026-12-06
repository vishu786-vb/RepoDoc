/**
 * Centralized error handling middleware.
 * Returns consistent error responses in { error: 'message' } format.
 *
 * Status code mapping:
 * - 400: Invalid repository URL, missing parameters
 * - 404: Repository not found or private
 * - 429: GitHub rate limit exceeded or AI high demand
 * - 500: Internal server errors
 */
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || err.status;
  const message = err.message || 'Internal Server Error';
  const lowerMsg = message.toLowerCase();

  if (!statusCode) {
    if (
      lowerMsg.includes('invalid') ||
      lowerMsg.includes('required') ||
      lowerMsg.includes('expected format') ||
      lowerMsg.includes('url must be')
    ) {
      statusCode = 400;
    } else if (
      lowerMsg.includes('not found') ||
      lowerMsg.includes('not found or private')
    ) {
      statusCode = 404;
    } else if (
      lowerMsg.includes('rate limit') ||
      lowerMsg.includes('rate-limit') ||
      lowerMsg.includes('quota') ||
      lowerMsg.includes('resource_exhausted') ||
      lowerMsg.includes('high demand') ||
      lowerMsg.includes('too many requests')
    ) {
      statusCode = 429;
    } else {
      statusCode = 500;
    }
  }

  res.status(statusCode).json({ error: message });
}

module.exports = errorHandler;
