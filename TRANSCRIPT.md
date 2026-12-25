# AI usage notes: Lead Desk incidents

This is a summary, not the chat transcript. Quotes under "What I said" are copied as I typed them.

1. Late-night leads missing from the summary
- What I said: "the rootcause problem is the timezone mismatch which is there on the aws server and the timezone in whih the lead is created"
- AI's part: Found that start in digest.js had no +05:30, and wrote the test. My message above came after that explanation.
- Fix: Added +05:30 to start.

2. "Leads today" drops to zero
- What I said: "If we create the instance of leads today inside the database, it will definitely help"
- AI's part: Identified the in-memory counter as the cause and wrote the test.
- Fix: The count is now queried from the leads table for the current IST day.

3. Slow leads list
- What I said: I suggested a "Show More Options" button to load leads in small batches.
- AI's part: Found the N+1 query (1 + 2 per lead) and wrote the test.
- Fix: One SQL query. Pagination was not implemented.

4. Manager sees Accounts leads
- What I said: "each and every section has its own team criteria, so we can put that particular thing."
- AI's part: First pointed out that manager was grouped with admin in access.js, and wrote the test.
- Fix: Managers are filtered by leads.team.

5. Notes empty after migration
- What I said: "I am not able to understand and that is the only reason because of which the empty data is showing up"
- AI's part: Explained migrations, diagnosed the faulty WHERE content IS NOT NULL in 003, and wrote the test.
- Fix: New migration 004_backfill_notes_content.sql.

6. Duplicate leads and emails
- What I said: "i think so the error is arising due to mail in app.js at /api/leads endpoint"
- AI's part: Confirmed the area, found that submission_id was never checked and the email was sent before the insert, and wrote the test.
- Fix: Unique index (005), duplicate check, and insert before sending the email.
