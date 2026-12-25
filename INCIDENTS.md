# Incidents

## 1. Late-night leads missing from the next morning's summary

- **How it was found:**
  Inspected `server/lib/digest.js` (`digestWindow`) and noticed `start` was constructed without a timezone offset (`new Date(\`${ymd}T00:00:00\`)`), whereas `end` explicitly included `+05:30` (`new Date(\`${ymd}T23:59:59.999+05:30\`)`).

- **What caused it:**
  Without an explicit `+05:30` offset, `new Date(\`${ymd}T00:00:00\`)` is parsed in the server's local timezone. On AWS Lambda (where Node.js runs in `UTC` by default), `start` resolved to `00:00:00.000Z` (`05:30:00 IST`) instead of `18:30:00.000Z` (`00:00:00 IST`), shifting the digest window by 5.5 hours.

- **How it was fixed:**
  Added the explicit `+05:30` offset to `start` in `server/lib/digest.js`:
  `const start = new Date(\`${ymd}T00:00:00+05:30\`);`
  Added a regression test in `test/digest.test.js` that runs `digestWindow` under `TZ=UTC` and verifies `start` and `end` match IST midnight-to-midnight.

## 2. "Leads today" counter drops back to zero on the live site

- **How it was found:**
  Inspected `server/app.js` and found `leadsToday` and `counterDay` stored as in-memory variables inside `createApp()`.

- **What caused it:**
  On a single local process, in-memory state persists across requests. In production on AWS Lambda, multiple instances handle requests concurrently and idle instances are recycled, so any fresh instance starts with `leadsToday = 0`.

- **How it was fixed:**
  Removed the in-memory `leadsToday` and `counterDay` state from `server/app.js`. Updated `GET /api/stats` to query the `leads` table directly for leads created within today's IST window (`00:00:00+05:30` to `23:59:59.999+05:30`). Added a regression test in `test/stats.test.js` that creates a lead on one `createApp` instance and verifies `GET /api/stats` on a second instance returns `1`.

## 3. Leads list takes several seconds to load with a few hundred leads

- **How it was found:**
  Inspected `GET /api/leads` in `server/app.js` and saw a `leads.map(...)` loop executing two `db.prepare(...).get(...)` queries per lead.

- **What caused it:**
  An N+1 query pattern: fetching `N` leads executed `1 + 2N` database queries. With a hosted SQLite service (~10 ms per network round trip), listing a few hundred leads required hundreds of sequential round trips, taking several seconds.

- **How it was fixed:**
  Replaced the per-lead loop with a single SQL query in `server/app.js` that fetches `owner_name` and `notes_count` via subqueries alongside `leads.*`. Added a regression test in `test/leads-nplus1.test.js` that inserts 50 leads with notes and asserts `GET /api/leads` executes at most 3 queries.

## 4. Sales manager can see leads belonging to the Accounts team

- **How it was found:**
  Inspected `server/lib/access.js` (`leadScope`) and saw `manager` was grouped with `admin` (`if (user.role === 'admin' || user.role === 'manager')`).

- **What caused it:**
  Because `manager` returned `where: '1 = 1'`, managers could see leads across all teams instead of only their own team (`leads.team = ?`).

- **How it was fixed:**
  Separated `manager` from `admin` in `server/lib/access.js` so `manager` returns `{ where: 'leads.team = ?', params: [user.team] }`. Added a regression test in `test/access.test.js` verifying a sales manager only sees `sales` leads.

## 5. After the latest database migration, notes on every lead show up empty

- **How it was found:**
  Inspected `server/migrations/003_notes_content.sql` and `GET /api/leads/:id` in `server/app.js`.

- **What caused it:**
  `003_notes_content.sql` added the `content` column and then ran `UPDATE notes SET content = body WHERE content IS NOT NULL;`. Because `content` is `NULL` on all existing rows immediately after `ALTER TABLE`, the `WHERE content IS NOT NULL` condition matched 0 rows, leaving `content` as `NULL` while `GET /api/leads/:id` reads `notes.content AS text`.

- **How it was fixed:**
  Added a new migration `server/migrations/004_backfill_notes_content.sql` (without editing `003_notes_content.sql`, which has already run in production) to run `UPDATE notes SET content = body WHERE content IS NULL AND body IS NOT NULL;`. Added a regression test in `test/notes-migration.test.js`.

## 6. Duplicate thank-you messages and duplicate leads on double-submit

- **How it was found:**
  Inspected `POST /api/leads` in `server/app.js` and saw `submission_id` was stored on `leads` without any uniqueness check, and `await mailer.send(...)` was called before `INSERT INTO leads`.

- **What caused it:**
  When a user on a slow connection taps Send twice, two `POST /api/leads` requests arrive with the same `submission_id`. Because `mailer.send` ran first and `submission_id` was not enforced as unique, both requests sent a thank-you email and inserted a lead.

- **How it was fixed:**
  Added `server/migrations/005_unique_submission_id.sql` to create a partial unique index on `leads(submission_id)` where `submission_id IS NOT NULL`. Updated `POST /api/leads` in `server/app.js` to insert the lead before sending the email and return `200` with the existing lead's `id` if `submission_id` already exists. Added a regression test in `test/idempotency.test.js`.
