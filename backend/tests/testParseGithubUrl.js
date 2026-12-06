const parseGithubUrl = require('../src/utils/parseGithubUrl');

const testCases = [
  {
    name: 'Standard HTTPS GitHub URL',
    url: 'https://github.com/facebook/react',
    shouldFail: false,
    expected: { owner: 'facebook', repo: 'react' },
  },
  {
    name: 'URL with trailing slash',
    url: 'https://github.com/expressjs/express/',
    shouldFail: false,
    expected: { owner: 'expressjs', repo: 'express' },
  },
  {
    name: 'URL with .git extension',
    url: 'https://github.com/nodejs/node.git',
    shouldFail: false,
    expected: { owner: 'nodejs', repo: 'node' },
  },
  {
    name: 'URL with .git extension and trailing slash',
    url: 'https://github.com/axios/axios.git/',
    shouldFail: false,
    expected: { owner: 'axios', repo: 'axios' },
  },
  {
    name: 'URL with /tree/main path',
    url: 'https://github.com/facebook/react/tree/main',
    shouldFail: false,
    expected: { owner: 'facebook', repo: 'react' },
  },
  {
    name: 'URL with /issues/1 path',
    url: 'https://github.com/facebook/react/issues/1',
    shouldFail: false,
    expected: { owner: 'facebook', repo: 'react' },
  },
  {
    name: 'Invalid domain (GitLab)',
    url: 'https://gitlab.com/owner/repo',
    shouldFail: true,
  },
  {
    name: 'Invalid path (missing repository name)',
    url: 'https://github.com/facebook',
    shouldFail: true,
  },
];

console.log('--- Running parseGithubUrl Tests ---\n');

let passed = 0;

testCases.forEach((tc, index) => {
  try {
    const result = parseGithubUrl(tc.url);
    if (tc.shouldFail) {
      console.error(`❌ Test ${index + 1} Failed: "${tc.name}" - Expected error but got result:`, result);
    } else if (result.owner === tc.expected.owner && result.repo === tc.expected.repo) {
      console.log(`✅ Test ${index + 1} Passed: "${tc.name}" ->`, result);
      passed++;
    } else {
      console.error(`❌ Test ${index + 1} Failed: "${tc.name}" - Expected`, tc.expected, 'but got', result);
    }
  } catch (error) {
    if (tc.shouldFail) {
      console.log(`✅ Test ${index + 1} Passed: "${tc.name}" -> Correctly caught error: [${error.message}]`);
      passed++;
    } else {
      console.error(`❌ Test ${index + 1} Failed: "${tc.name}" - Unexpected error:`, error.message);
    }
  }
});

console.log(`\nResults: ${passed}/${testCases.length} tests passed.`);

if (passed !== testCases.length) {
  process.exit(1);
}