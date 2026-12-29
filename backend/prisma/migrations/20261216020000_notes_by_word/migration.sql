DROP INDEX "User_notes_user_id_term_key";
CREATE UNIQUE INDEX "User_notes_user_id_word_id_key" ON "User_notes"("user_id", "word_id");

-- Word list'larda oldindan turgan so'zlar ham My words'ga tushadi
INSERT INTO "User_notes" ("user_id", "word_id", "term")
SELECT DISTINCT c."user_id", w."id", w."value"
FROM "Word_list_items" i
JOIN "Word_lists" l ON l."id" = i."word_list_id"
JOIN "Word_list_categories" c ON c."id" = l."category_id"
JOIN "Words" w ON w."id" = i."word_id"
ON CONFLICT DO NOTHING;
