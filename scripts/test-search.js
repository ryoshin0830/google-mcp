const fs = require('fs');
const path = require('path');

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\n/);
  for (const line of lines) {
    if (!line || line.startsWith('#')) continue;
    const idx = line.indexOf('=');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

async function run() {
  loadEnvLocal();

  const { config } = require('../lib/env');
  if (!config.google.customSearchKey || !config.google.customSearchEngineId) {
    console.error('GOOGLE_CUSTOM_SEARCH_KEY and GOOGLE_CUSTOM_SEARCH_ENGINE_ID must be set in .env.local');
    process.exit(1);
  }

  const { search } = require('../lib/googleSearch');

  console.log('--- Test 1: Basic search ---');
  const result1 = await search({ q: 'OpenAI' });
  console.log('Total results:', result1.searchInformation.totalResults);
  console.log('Items returned:', result1.items.length);
  console.log('First result:', result1.items[0]?.title);

  console.log('\n--- Test 2: Pagination ---');
  const result2 = await search({ q: 'OpenAI', start: 11, num: 5 });
  console.log('Items returned:', result2.items.length);
  console.log('First result:', result2.items[0]?.title);

  console.log('\n--- Test 3: Japanese language ---');
  const result3 = await search({ q: '人工知能', lr: 'lang_ja' });
  console.log('Items returned:', result3.items.length);
  console.log('First result:', result3.items[0]?.title);

  console.log('\nAll tests passed.');
}

run().catch(err => {
  console.error('Search test failed:', err.message || err);
  process.exit(1);
});
