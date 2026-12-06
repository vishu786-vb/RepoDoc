const assert = require('assert');
const {
  saveHistory,
  getHistory,
  getHistoryById,
  removeHistory,
} = require('../src/services/historyService');

async function runDatabaseTests() {
  console.log('\n--- Testing SQLite Database Integration ---\n');

  const sampleResult = {
    type: 'summary',
    repo: {
      owner: 'octocat',
      name: 'Hello-World',
      url: 'https://github.com/octocat/Hello-World',
      description: 'My first repository on GitHub!',
      stars: 4066,
      language: null,
    },
    content: [
      '### Overview',
      'Hello-World is a sample GitHub repository.',
      '',
      '### Key Features',
      '- Simple README starter',
      '- Public GitHub workflow example',
      '',
      '### Prerequisites',
      '- Git',
      '- GitHub account',
    ].join('\n'),
    truncated: false,
    generatedAt: new Date().toISOString(),
  };

  const TEST_USER = 'test-user-1';
  const OTHER_USER = 'test-user-2';

  const insertedId = await saveHistory(sampleResult, TEST_USER);
  assert(insertedId > 0, 'Expected saveHistory to return a valid row ID');
  console.log(`✅ Test 1 Passed: Saved summary record with ID ${insertedId} for user "${TEST_USER}"`);

  const record = await getHistoryById(insertedId, TEST_USER);
  assert(record, 'Expected getHistoryById to return the inserted record');
  assert.strictEqual(record.owner, 'octocat');
  assert.strictEqual(record.repo_name, 'Hello-World');
  assert.strictEqual(record.overview, 'Hello-World is a sample GitHub repository.');
  assert.deepStrictEqual(record.features, ['Simple README starter', 'Public GitHub workflow example']);
  assert.deepStrictEqual(record.prerequisites, ['Git', 'GitHub account']);
  assert.strictEqual(record.user_id, TEST_USER, 'Expected record to be scoped to the saving user');
  console.log('✅ Test 2 Passed: Parsed and stored Overview, Key Features, and Prerequisites accurately');

  const all = await getHistory(TEST_USER);
  assert(all.some((row) => row.id === Number(insertedId)), 'Expected inserted record in getHistory() for its user');
  console.log('✅ Test 3 Passed: getHistory() lists saved summaries for the requesting user');

  // Isolation: another user must not see or fetch this record
  const otherUserRecords = await getHistory(OTHER_USER);
  assert(
    !otherUserRecords.some((row) => row.id === Number(insertedId)),
    'Expected other user to NOT see this record'
  );
  const crossFetch = await getHistoryById(insertedId, OTHER_USER);
  assert.strictEqual(crossFetch, null, 'Expected getHistoryById to return null for another user');
  console.log('✅ Test 4 Passed: Records are isolated between users');

  const deleted = await removeHistory(insertedId, TEST_USER);
  assert.strictEqual(deleted.changes, 1, 'Expected removeHistory to delete 1 row');
  const afterDelete = await getHistoryById(insertedId, TEST_USER);
  assert.strictEqual(afterDelete, null, 'Expected deleted record to be gone');
  console.log('✅ Test 5 Passed: removeHistory() deletes record cleanly');

  // Another user cannot delete a record they do not own
  const secondId = await saveHistory(sampleResult, TEST_USER);
  const foreignDelete = await removeHistory(secondId, OTHER_USER);
  assert.strictEqual(foreignDelete.changes, 0, 'Expected other user delete to affect 0 rows');
  await removeHistory(secondId, TEST_USER); // cleanup
  console.log('✅ Test 6 Passed: Other users cannot delete records they do not own');

  console.log('\nAll SQLite database integration tests passed!\n');
}

runDatabaseTests().catch((err) => {
  console.error('❌ Database test failed:', err);
  process.exit(1);
});
