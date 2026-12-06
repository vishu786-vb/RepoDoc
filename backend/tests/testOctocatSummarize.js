const app = require('../src/server');

async function testOctocat() {
  console.log('Testing POST /api/summarize for https://github.com/octocat/Hello-World ...\n');

  try {
    const res = await fetch('http://127.0.0.1:5000/api/summarize', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        repoUrl: 'https://github.com/octocat/Hello-World',
      }),
    });

    console.log('HTTP Status Code:', res.status);
    const data = await res.json();
    console.log('\n--- Response Body ---');
    console.log(JSON.stringify(data, null, 2));

    process.exit(0);
  } catch (err) {
    console.error('Request Error:', err.message);
    process.exit(1);
  }
}

setTimeout(testOctocat, 800);
