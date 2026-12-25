import test from 'node:test';
import assert from 'node:assert/strict';
import { migrate } from '../server/db.js';
import { startTestServer, addUser } from './helpers.js';

test('migration backfills notes.content from notes.body when content is NULL', async () => {
  const { db, request, close } = await startTestServer();
  try {
    addUser(db, { id: 1, role: 'admin', team: 'sales' });
    const leadRes = db
      .prepare('INSERT INTO leads (name, email, message, team) VALUES (?, ?, ?, ?)')
      .run('Lead 1', 'lead1@example.com', 'Hello', 'sales');
    const leadId = Number(leadRes.lastInsertRowid);

    // Simulate a pre-004 database where 001-003 ran and a note has body set with content NULL.
    db.prepare("DELETE FROM schema_migrations WHERE name = '004_backfill_notes_content.sql'").run();
    db.prepare('INSERT INTO notes (lead_id, author_id, body, content) VALUES (?, ?, ?, NULL)').run(
      leadId,
      1,
      'Important note',
    );

    migrate(db);

    const res = await request(`/api/leads/${leadId}`, { userId: 1 });
    assert.equal(res.status, 200);
    assert.equal(res.body.notes.length, 1);
    assert.equal(res.body.notes[0].text, 'Important note');
  } finally {
    await close();
  }
});
