// Comprehensive API Test Script - v2 (with correct endpoint URLs)
const BASE = 'http://localhost:3001';

async function testAPI(name, url, options = {}) {
  try {
    const res = await fetch(url, options);
    const json = await res.json();
    const status = res.ok ? '✅' : '❌';
    const preview = JSON.stringify(json).substring(0, 200);
    console.log(`${status} [${res.status}] ${name}: ${preview}...`);
    return { name, ok: res.ok, data: json };
  } catch (err) {
    console.log(`❌ ${name}: ${err.message}`);
    return { name, ok: false, error: err.message };
  }
}

async function main() {
  console.log('🧪 Bible Mind Backend - Full API Test Suite v2\n');
  console.log('='.repeat(60));

  let passed = 0, failed = 0;

  async function runTest(name, url, options = {}) {
    const r = await testAPI(name, url, options);
    if (r.ok) passed++; else failed++;
    return r;
  }

  // 1. Health Check
  await runTest('Health', `${BASE}/health`);

  // 2. API Info
  await runTest('API Info', `${BASE}/api`);

  // 3. Books
  const booksRes = await runTest('Books List', `${BASE}/api/books`);
  if (booksRes.ok && booksRes.data?.data) {
    const first = booksRes.data.data[0];
    console.log(`   📖 First: ${first.bookName} (${first.shortName}), ${first.chapterCount}ch`);
    console.log(`   📊 Total books: ${booksRes.data.data.length}`);
  }

  // 4. Single Book
  await runTest('Book by ID (1)', `${BASE}/api/books/1`);

  // 5. Chapter Verses
  const chRes = await runTest('Chapter Gen 1', `${BASE}/api/verses/1/1`);
  if (chRes.ok && chRes.data?.data?.verses) {
    console.log(`   📊 Genesis 1: ${chRes.data.data.verses.length} verses`);
  }

  // 6. Single Verse
  const vRes = await runTest('Verse Gen 1:1', `${BASE}/api/verses/1/1/1`);
  if (vRes.ok && vRes.data?.data) {
    const v = vRes.data.data;
    console.log(`   📖 id=${v.id}, ref=${v.reference}`);
  }

  // 7. Telugu Chapter
  const tChRes = await runTest('Telugu Gen 1', `${BASE}/api/telugu/1/1`);
  if (tChRes.ok && tChRes.data?.data?.verses) {
    console.log(`   📊 Telugu Gen 1: ${tChRes.data.data.verses.length} verses`);
  }

  // 8. Telugu Single Verse
  await runTest('Telugu Gen 1:1', `${BASE}/api/telugu/1/1/1`);

  // 9. Telugu Search (THE FIX!)
  const tsRes = await runTest('Telugu Search "devudu"', `${BASE}/api/telugu/search?q=devudu&limit=3`);
  if (tsRes.ok && tsRes.data?.data) {
    console.log(`   📊 Telugu search found ${tsRes.data.data.length} results`);
  }

  // 10. English Search
  const searchRes = await runTest('Search "love"', `${BASE}/api/search?q=love&limit=5`);
  if (searchRes.ok && searchRes.data?.data) {
    console.log(`   📊 Found ${searchRes.data.data.length} results`);
  }

  // 11. Cross References
  const crRes = await runTest('Cross Refs John 3:16', `${BASE}/api/cross-references/43/3/16?limit=5`);
  if (crRes.ok && crRes.data?.data?.crossReferences) {
    console.log(`   📊 ${crRes.data.data.crossReferences.length} cross refs`);
  }

  // 12. Strong's
  await runTest("Strong's H0430", `${BASE}/api/strongs/H0430`);

  // 13. Strong's Search
  await runTest("Strong's Search 'love'", `${BASE}/api/strongs/search?q=love`);

  // 14. Daily Verse
  await runTest('Daily Verse', `${BASE}/api/daily-verse`);

  // 15. Character of Day
  await runTest('Character of Day', `${BASE}/api/character-of-day`);

  // 16. Quiz Today (correct endpoint)
  await runTest('Quiz Today', `${BASE}/api/quiz/today`);

  // 17. Verse Meanings (THE FIX - uses dataStore now!)
  const vmRes = await runTest('Verse Meanings Gen 1:1', `${BASE}/api/verse-meanings/1/1/1`);
  if (vmRes.ok && vmRes.data?.data) {
    console.log(`   📊 Got ${vmRes.data.data.length} word meanings`);
  }

  // 18. Concordance (correct format - by Strong's number)
  await runTest('Concordance H0430', `${BASE}/api/concordance/H0430`);

  // 19. Word Dictionary
  await runTest('Word Dictionary "love"', `${BASE}/api/dictionary/search?q=love&limit=3`);

  // 20. Languages
  await runTest('Languages', `${BASE}/api/languages`);

  // 21. Parallel Verses (correct format - reference string)
  await runTest('Parallel Verses Gen 1:1', `${BASE}/api/verses/parallel/${encodeURIComponent('Genesis 1:1')}`);

  // 22. Gallery
  await runTest('Gallery', `${BASE}/api/gallery`);

  // 23. Telugu Books list
  await runTest('Telugu Books', `${BASE}/api/telugu/books`);

  // 24. AI Study route test
  await runTest('AI Study Route', `${BASE}/api/ai-study`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic: 'faith', userName: 'Test User' })
  });

  // 25. Verse Meanings Test endpoint
  await runTest('Verse Meanings Test', `${BASE}/api/verse-meanings/test`);

  console.log('\n' + '='.repeat(60));
  console.log(`🏁 Results: ${passed} passed, ${failed} failed out of ${passed + failed} tests`);
  if (failed === 0) {
    console.log('🎉 ALL TESTS PASSED! 🎉');
  }
  console.log('');
}

main().catch(err => console.error('Test suite error:', err));
