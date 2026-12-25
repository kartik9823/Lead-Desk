import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

test('digestWindow uses IST midnight regardless of server timezone (e.g. UTC)', () => {
  const out = execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `import { digestWindow } from './server/lib/digest.js';
       const { ymd, start, end } = digestWindow(new Date('2026-12-25T09:00:00+05:30'));
       console.log(JSON.stringify({ ymd, start: start.toISOString(), end: end.toISOString() }));`,
    ],
    { env: { ...process.env, TZ: 'UTC' }, encoding: 'utf8' },
  );

  const parsed = JSON.parse(out.trim());
  assert.equal(parsed.ymd, '2026-12-24');
  assert.equal(parsed.start, '2026-12-23T18:30:00.000Z');
  assert.equal(parsed.end, '2026-12-24T18:29:59.999Z');
});
