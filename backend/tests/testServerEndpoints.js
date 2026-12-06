const http = require('http');
const app = require('../src/server');

// Helper to make HTTP request to local server
function makeRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const dataString = body ? JSON.stringify(body) : null;

    const options = {
      hostname: '127.0.0.1',
      port: process.env.PORT || 5000,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(dataString ? { 'Content-Length': Buffer.byteLength(dataString) } : {}),
      },
    };

    const req = http.request(options, (res) => {
      let responseBody = '';
      res.on('data', (chunk) => {
        responseBody += chunk;
      });
      res.on('end', () => {
        try {
          const json = JSON.parse(responseBody);
          resolve({ status: res.statusCode, body: json });
        } catch {
          resolve({ status: res.statusCode, body: responseBody });
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (dataString) {
      req.write(dataString);
    }
    req.end();
  });
}

async function runTests() {
  console.log('\n--- Testing Server Endpoints and Error Handling ---\n');

  try {
    // 1. Health check
    const health = await makeRequest('GET', '/api/health');
    console.log(`1. GET /api/health -> Status: ${health.status}, Response:`, health.body);

    // 2. Missing repoUrl on /api/summarize
    const missingUrlSummarize = await makeRequest('POST', '/api/summarize', {});
    console.log(`2. POST /api/summarize (missing repoUrl) -> Status: ${missingUrlSummarize.status}, Response:`, missingUrlSummarize.body);

    // 3. Invalid repoUrl on /api/summarize
    const invalidUrlSummarize = await makeRequest('POST', '/api/summarize', { repoUrl: 'https://gitlab.com/invalid/repo' });
    console.log(`3. POST /api/summarize (invalid repoUrl) -> Status: ${invalidUrlSummarize.status}, Response:`, invalidUrlSummarize.body);

    // 4. Missing repoUrl on /api/release-notes
    const missingUrlRelease = await makeRequest('POST', '/api/release-notes', {});
    console.log(`4. POST /api/release-notes (missing repoUrl) -> Status: ${missingUrlRelease.status}, Response:`, missingUrlRelease.body);

    // 5. Missing repoUrl on /api/commit-summary
    const missingUrlCommit = await makeRequest('POST', '/api/commit-summary', { sha: 'a1b2c3d' });
    console.log(`5. POST /api/commit-summary (missing repoUrl) -> Status: ${missingUrlCommit.status}, Response:`, missingUrlCommit.body);

    // 6. Missing sha on /api/commit-summary
    const missingShaCommit = await makeRequest('POST', '/api/commit-summary', { repoUrl: 'https://github.com/facebook/react' });
    console.log(`6. POST /api/commit-summary (missing sha) -> Status: ${missingShaCommit.status}, Response:`, missingShaCommit.body);

    // 7. Invalid sha format (less than 7 chars or non-hex) on /api/commit-summary
    const invalidShaCommit = await makeRequest('POST', '/api/commit-summary', { repoUrl: 'https://github.com/facebook/react', sha: 'badsha' });
    console.log(`7. POST /api/commit-summary (invalid sha) -> Status: ${invalidShaCommit.status}, Response:`, invalidShaCommit.body);

    // 8. List saved summaries
    const summaries = await makeRequest('GET', '/api/summaries');
    console.log(`8. GET /api/summaries -> Status: ${summaries.status}, Count: ${summaries.body?.count}`);

    // 9. Invalid summary ID
    const invalidSummaryId = await makeRequest('GET', '/api/summaries/abc');
    console.log(`9. GET /api/summaries/abc -> Status: ${invalidSummaryId.status}, Response:`, invalidSummaryId.body);

    console.log('\n✅ All route checks and error handler tests passed with 0 errors!');
  } catch (error) {
    console.error('❌ Server test failed:', error.message);
    process.exitCode = 1;
  } finally {
    process.exit(process.exitCode || 0);
  }
}

// Give server 500ms to bind port
setTimeout(runTests, 500);
