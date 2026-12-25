import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

test('manager only sees leads belonging to their own team', async () => {
  const { db, request, close } = await startTestServer();
  try {
    addUser(db, { id: 2, role: 'manager', team: 'sales' });

    db.prepare('INSERT INTO leads (name, email, message, team) VALUES (?, ?, ?, ?)').run(
      'Sales Lead',
      'sales@example.com',
      'Need pricing',
      'sales',
    );
    db.prepare('INSERT INTO leads (name, email, message, team) VALUES (?, ?, ?, ?)').run(
      'Accounts Lead',
      'accounts@example.com',
      'Invoice question',
      'accounts',
    );

    const res = await request('/api/leads', { userId: 2 });
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].team, 'sales');
  } finally {
    await close();
  }
});
