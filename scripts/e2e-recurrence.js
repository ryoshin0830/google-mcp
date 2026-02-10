/**
 * E2E test for recurring calendar events.
 * Tests create/get/update/delete of recurring events against live Google Calendar API.
 * Usage: node scripts/e2e-recurrence.js
 */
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
    if (!process.env[key]) process.env[key] = value;
  }
}

let passed = 0;
let failed = 0;
const cleanupIds = [];

function assert(condition, msg) {
  if (condition) {
    console.log(`  PASS: ${msg}`);
    passed++;
  } else {
    console.error(`  FAIL: ${msg}`);
    failed++;
  }
}

async function run() {
  loadEnvLocal();

  const { createEvent, getEvent, updateEvent, deleteEvent, listEvents } = require('../lib/googleCalendar');

  const now = new Date();
  const startTime = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const endTime = new Date(startTime.getTime() + 60 * 60 * 1000);
  const tz = 'Asia/Tokyo';
  const fmt = d => d.toISOString().replace(/\.\d{3}Z$/, '+09:00');

  // ── Test 1: Create recurring event ──
  console.log('\n1. Create recurring event (weekly Mon/Wed/Fri)');
  const created = await createEvent({
    summary: '[E2E Test] Weekly Recurring',
    description: 'E2E test - safe to delete',
    start: fmt(startTime),
    end: fmt(endTime),
    timeZone: tz,
    recurrence: ['RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR;COUNT=4']
  });
  cleanupIds.push(created.id);
  assert(created.id, 'Event created with ID: ' + created.id);
  assert(Array.isArray(created.recurrence), 'Response contains recurrence array');
  assert(
    created.recurrence && created.recurrence[0].includes('FREQ=WEEKLY'),
    'Recurrence rule contains FREQ=WEEKLY'
  );

  // ── Test 2: Get event and verify recurrence fields ──
  console.log('\n2. Get event and verify recurrence fields');
  const fetched = await getEvent({ eventId: created.id });
  assert(Array.isArray(fetched.recurrence), 'getEvent returns recurrence array');
  assert(fetched.recurrence[0] === created.recurrence[0], 'Recurrence rule matches');
  assert(fetched.recurringEventId === undefined, 'Parent event has no recurringEventId');

  // ── Test 3: Update recurrence only (no start/end) ──
  console.log('\n3. Update recurrence only (change to daily)');
  const updatedRecurrence = await updateEvent({
    eventId: created.id,
    recurrence: ['RRULE:FREQ=DAILY;COUNT=3']
  });
  assert(Array.isArray(updatedRecurrence.recurrence), 'Updated event has recurrence');
  assert(
    updatedRecurrence.recurrence[0].includes('FREQ=DAILY'),
    'Recurrence changed to DAILY'
  );
  assert(updatedRecurrence.summary === '[E2E Test] Weekly Recurring', 'Summary preserved after recurrence-only update');

  // ── Test 4: Update start/end + recurrence together ──
  console.log('\n4. Update start/end AND recurrence together');
  const newStart = new Date(startTime.getTime() + 2 * 60 * 60 * 1000);
  const newEnd = new Date(newStart.getTime() + 30 * 60 * 1000);
  const updatedBoth = await updateEvent({
    eventId: created.id,
    start: fmt(newStart),
    end: fmt(newEnd),
    timeZone: tz,
    recurrence: ['RRULE:FREQ=WEEKLY;COUNT=5']
  });
  assert(
    updatedBoth.recurrence[0].includes('FREQ=WEEKLY'),
    'Recurrence updated to WEEKLY'
  );
  assert(updatedBoth.start.dateTime !== undefined, 'Start time updated');

  // ── Test 5: Clear recurrence with null ──
  console.log('\n5. Clear recurrence with null');
  const cleared = await updateEvent({
    eventId: created.id,
    recurrence: null
  });
  assert(
    !cleared.recurrence || cleared.recurrence.length === 0,
    'Recurrence cleared (null or empty): ' + JSON.stringify(cleared.recurrence)
  );

  // ── Test 6: Create normal event (regression) ──
  console.log('\n6. Create normal (non-recurring) event - regression check');
  const normal = await createEvent({
    summary: '[E2E Test] Non-recurring',
    description: 'E2E test - safe to delete',
    start: fmt(startTime),
    end: fmt(endTime),
    timeZone: tz
  });
  cleanupIds.push(normal.id);
  assert(normal.id, 'Normal event created with ID: ' + normal.id);
  assert(normal.recurrence === undefined, 'Normal event has no recurrence');

  // ── Test 7: All-day recurring event ──
  console.log('\n7. Create all-day recurring event');
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const dayAfter = new Date(tomorrow.getTime() + 24 * 60 * 60 * 1000);
  const dateFmt = d => d.toISOString().slice(0, 10);
  const allDay = await createEvent({
    summary: '[E2E Test] Yearly All-Day',
    description: 'E2E test - safe to delete',
    start: dateFmt(tomorrow),
    end: dateFmt(dayAfter),
    allDay: true,
    recurrence: ['RRULE:FREQ=YEARLY;COUNT=3']
  });
  cleanupIds.push(allDay.id);
  assert(allDay.id, 'All-day recurring event created');
  assert(allDay.start.date !== undefined, 'Uses date-only format');
  assert(
    allDay.recurrence && allDay.recurrence[0].includes('FREQ=YEARLY'),
    'All-day event has YEARLY recurrence'
  );

  // ── Test 8: list_events with singleEvents=false shows recurrence ──
  console.log('\n8. List events with singleEvents=false');
  const list = await listEvents({
    timeMin: now.toISOString(),
    timeMax: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    singleEvents: false,
    orderBy: 'updated',
    q: '[E2E Test]'
  });
  const recurring = list.items.filter(e => e.recurrence && e.recurrence.length > 0);
  assert(recurring.length > 0, `Found ${recurring.length} recurring event(s) in list`);

  // ── Cleanup ──
  console.log('\n--- Cleanup ---');
  for (const id of cleanupIds) {
    try {
      await deleteEvent({ eventId: id });
      console.log(`  Deleted: ${id}`);
    } catch (err) {
      console.error(`  Failed to delete ${id}: ${err.message}`);
    }
  }

  // ── Summary ──
  console.log(`\n========================================`);
  console.log(`E2E Results: ${passed} passed, ${failed} failed`);
  console.log(`========================================`);
  if (failed > 0) process.exit(1);
}

run().catch(err => {
  console.error('E2E test crashed:', err.message || err);
  // Attempt cleanup on crash
  (async () => {
    loadEnvLocal();
    const { deleteEvent } = require('../lib/googleCalendar');
    for (const id of cleanupIds) {
      try { await deleteEvent({ eventId: id }); } catch (_) {}
    }
  })().finally(() => process.exit(1));
});
