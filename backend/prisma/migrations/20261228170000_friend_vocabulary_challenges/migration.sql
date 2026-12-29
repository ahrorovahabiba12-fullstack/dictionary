CREATE TABLE "FriendVocabularyChallenge" (
  "id" TEXT NOT NULL,
  "challenger_id" INTEGER NOT NULL,
  "opponent_id" INTEGER NOT NULL,
  "title" VARCHAR(128) NOT NULL,
  "questions" JSONB NOT NULL,
  "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
  "challenger_score" INTEGER,
  "opponent_score" INTEGER,
  "challenger_time_ms" INTEGER,
  "opponent_time_ms" INTEGER,
  "challenger_finished_at" TIMESTAMP(3),
  "opponent_finished_at" TIMESTAMP(3),
  "expires_at" TIMESTAMP(3) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FriendVocabularyChallenge_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "FriendVocabularyChallenge_challenger_id_created_at_idx" ON "FriendVocabularyChallenge"("challenger_id", "created_at");
CREATE INDEX "FriendVocabularyChallenge_opponent_id_status_created_at_idx" ON "FriendVocabularyChallenge"("opponent_id", "status", "created_at");
ALTER TABLE "FriendVocabularyChallenge" ADD CONSTRAINT "FriendVocabularyChallenge_challenger_id_fkey" FOREIGN KEY ("challenger_id") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FriendVocabularyChallenge" ADD CONSTRAINT "FriendVocabularyChallenge_opponent_id_fkey" FOREIGN KEY ("opponent_id") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
