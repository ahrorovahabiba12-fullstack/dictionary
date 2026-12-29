CREATE TABLE "User_notes" (
    "id" SERIAL PRIMARY KEY,
    "user_id" INTEGER NOT NULL REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "word_id" INTEGER REFERENCES "Words"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    "term" VARCHAR(128) NOT NULL,
    "translation" VARCHAR(512),
    "note" TEXT,
    "example" TEXT,
    "is_hard" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "User_notes_user_id_term_key" ON "User_notes"("user_id", "term");
