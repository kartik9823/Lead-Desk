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
