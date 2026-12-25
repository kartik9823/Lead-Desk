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
