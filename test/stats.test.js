import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb, migrate } from '../server/db.js';
import { createApp } from '../server/app.js';
import { createMailer } from '../server/lib/mailer.js';

test('GET /api/stats returns leadsToday from the database across app instances', async () => {
  const db = openDb(':memory:');
  migrate(db);
  const now = new Date('2026-12-25T10:00:00+05:30');
  const clock = () => now;

  const app1 = createApp({ db, mailer: createMailer(db, { delayMs: 1 }), clock });
  const app2 = createApp({ db, mailer: createMailer(db, { delayMs: 1 }), clock });

  const s1 = await new Promise((resolve) => { const s = app1.listen(0, () => resolve(s)); });
  const s2 = await new Promise((resolve) => { const s = app2.listen(0, () => resolve(s)); });

  try {
    const base1 = `http://127.0.0.1:${s1.address().port}`;
    const base2 = `http://127.0.0.1:${s2.address().port}`;

    const createRes = await fetch(`${base1}/api/leads`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Lead',
        email: 'lead@example.com',
        message: 'Hello',
      }),
    });
    assert.equal(createRes.status, 201);

    const statsRes = await fetch(`${base2}/api/stats`);
    assert.equal(statsRes.status, 200);
    const body = await statsRes.json();
    assert.equal(body.leadsToday, 1);
  } finally {
    await new Promise((r) => s1.close(r));
    await new Promise((r) => s2.close(r));
  }
});
