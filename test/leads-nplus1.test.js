import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

test('GET /api/leads avoids N+1 queries when listing many leads', async () => {
  const { db, request, close } = await startTestServer();
  try {
    addUser(db, { id: 1, role: 'admin', team: 'sales' });

    const insertLead = db.prepare(
      'INSERT INTO leads (name, email, message, team, owner_id) VALUES (?, ?, ?, ?, ?)',
    );
    const insertNote = db.prepare(
      'INSERT INTO notes (lead_id, author_id, body) VALUES (?, ?, ?)',
    );

    for (let i = 1; i <= 50; i++) {
      const res = insertLead.run(`Lead ${i}`, `lead${i}@example.com`, 'Hello', 'sales', 1);
      insertNote.run(Number(res.lastInsertRowid), 1, `Note ${i}`);
    }

    let queryCount = 0;
    const origPrepare = db.prepare.bind(db);
    db.prepare = (sql) => {
      queryCount += 1;
      return origPrepare(sql);
    };

    const res = await request('/api/leads', { userId: 1 });
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 50);
    assert.equal(res.body[0].owner_name, 'User 1');
    assert.equal(res.body[0].notes_count, 1);
    assert.ok(queryCount <= 3, `Expected <= 3 queries, but executed ${queryCount}`);
  } finally {
    await close();
  }
});
