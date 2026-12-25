import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

test('POST /api/leads deduplicates repeated submissions with the same submission_id', async () => {
  const { db, request, close } = await startTestServer();
  try {
    const payload = {
      name: 'Mobile User',
      email: 'mobile@example.com',
      message: 'Please call me',
      submission_id: 'sub-12345',
    };

    const [res1, res2] = await Promise.all([
      request('/api/leads', { method: 'POST', body: payload }),
      request('/api/leads', { method: 'POST', body: payload }),
    ]);

    assert.ok(res1.status === 200 || res1.status === 201);
    assert.ok(res2.status === 200 || res2.status === 201);

    const leads = db.prepare('SELECT id FROM leads WHERE submission_id = ?').all('sub-12345');
    assert.equal(leads.length, 1);

    const emails = db.prepare('SELECT id FROM outbox').all();
    assert.equal(emails.length, 1);
  } finally {
    await close();
  }
});
