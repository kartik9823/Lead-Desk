-- Backfill notes.content from notes.body for rows missed by 003_notes_content.sql.
UPDATE notes SET content = body WHERE content IS NULL AND body IS NOT NULL;
