const {
  getRepoMetadata,
  getReadme,
  getRecentCommits,
} = require('../src/services/githubService');

async function testGithub() {
  const owner = 'facebook';
  const repo = 'react';

  console.log(`=== Testing GitHub Service with ${owner}/${repo} ===\n`);

  try {
    // 1. Test getRepoMetadata
    console.log('1. Fetching Repository Metadata...');
    const metadata = await getRepoMetadata(owner, repo);
    console.log('Metadata Result:', JSON.stringify(metadata, null, 2));

    // 2. Test getReadme
    console.log('\n2. Fetching README...');
    const readme = await getReadme(owner, repo);
    console.log(`README fetched successfully! (Total length: ${readme.length} chars)`);
    console.log('--- First 300 characters of README ---');
    console.log(readme.substring(0, 300));
    console.log('------------------------------------');

    // 3. Test getRecentCommits
    console.log('\n3. Fetching Recent Commits (limit: 5)...');
    const commits = await getRecentCommits(owner, repo, 5);
    console.log(`Fetched ${commits.length} commits:`);
    commits.forEach((c, i) => {
      const firstLine = c.message.split('\n')[0];
      console.log(`  [${i + 1}] ${c.date} | ${c.author}: ${firstLine}`);
    });

    console.log('\n✅ All 3 GitHub service functions executed successfully!');
  } catch (error) {
    console.error('\n❌ Test failed with error:', error.message);
    process.exitCode = 1;
  }
}

testGithub();
