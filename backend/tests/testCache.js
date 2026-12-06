const cache = require('../src/utils/cache');

console.log('--- Testing In-Memory Cache (JavaScript Map) ---\n');

let passed = 0;

// Test 1: Set and Get
cache.set('summarize:facebook/react', { test: 123 }, 1000);
const item = cache.get('summarize:facebook/react');
if (item && item.test === 123) {
  console.log('✅ Test 1 Passed: In-memory cache set & get works');
  passed++;
} else {
  console.error('❌ Test 1 Failed');
}

// Test 2: Miss on unknown key
const missing = cache.get('nonexistent');
if (missing === null) {
  console.log('✅ Test 2 Passed: Missing key returns null');
  passed++;
} else {
  console.error('❌ Test 2 Failed');
}

// Test 3: Expiration
cache.set('expire-soon', { hello: 'world' }, 50); // 50ms TTL
setTimeout(() => {
  const expired = cache.get('expire-soon');
  if (expired === null) {
    console.log('✅ Test 3 Passed: Cache item expires after TTL');
    passed++;
  } else {
    console.error('❌ Test 3 Failed');
  }

  if (passed === 3) {
    console.log('\nAll cache unit tests passed successfully!');
    process.exit(0);
  } else {
    process.exit(1);
  }
}, 70);
