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

  const { listCalendars } = require('../lib/googleCalendar');
  const { getProfile, listLabels } = require('../lib/googleGmail');
  const { listTaskLists } = require('../lib/googleTasks');
  const { listFiles } = require('../lib/googleDrive');

  const calendars = await listCalendars();
  console.log('Calendars:', calendars.length);

  const profile = await getProfile({});
  console.log('Gmail profile email:', profile.emailAddress);

  const labels = await listLabels({});
  console.log('Gmail labels:', labels.length);

  const tasklists = await listTaskLists();
  console.log('Tasklists:', tasklists.length);

  const files = await listFiles({ pageSize: 5 });
  console.log('Drive files:', files.files.length);

  const { config } = require('../lib/env');
  if (config.google.customSearchKey && config.google.customSearchEngineId) {
    const { search } = require('../lib/googleSearch');
    const searchResult = await search({ q: 'test', num: 3 });
    console.log('Custom Search results:', searchResult.items.length);
  } else {
    console.log('Custom Search: skipped (env vars not set)');
  }
}

run().catch(err => {
  console.error('Smoke test failed:', err.message || err);
  process.exit(1);
});
