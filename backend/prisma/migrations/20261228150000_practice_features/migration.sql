-- Practice features: reading questions, spaced repetition, daily missions and challenges.

CREATE TABLE "ReadingQuestion" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "prompt" VARCHAR(500) NOT NULL,
    "options" JSONB NOT NULL,
    "correctIndex" INTEGER NOT NULL,
    "explanation" TEXT,
    "position" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReadingQuestion_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ReadingQuestion_documentId_position_idx" ON "ReadingQuestion"("documentId", "position");
ALTER TABLE "ReadingQuestion" ADD CONSTRAINT "ReadingQuestion_documentId_fkey"
    FOREIGN KEY ("documentId") REFERENCES "ReadingDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "VocabularyReview" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "word_id" INTEGER,
    "annotation_id" TEXT,
    "term" VARCHAR(128) NOT NULL,
    "meaning" TEXT,
    "context" TEXT,
    "source" VARCHAR(24) NOT NULL DEFAULT 'NOTEBOOK',
    "source_title" VARCHAR(200),
    "due_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "interval_days" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ease_factor" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
    "repetitions" INTEGER NOT NULL DEFAULT 0,
    "last_reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "VocabularyReview_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "VocabularyReview_annotation_id_key" ON "VocabularyReview"("annotation_id");
CREATE UNIQUE INDEX "VocabularyReview_user_id_word_id_key" ON "VocabularyReview"("user_id", "word_id");
CREATE INDEX "VocabularyReview_user_id_due_at_idx" ON "VocabularyReview"("user_id", "due_at");
ALTER TABLE "VocabularyReview" ADD CONSTRAINT "VocabularyReview_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VocabularyReview" ADD CONSTRAINT "VocabularyReview_word_id_fkey"
    FOREIGN KEY ("word_id") REFERENCES "Words"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VocabularyReview" ADD CONSTRAINT "VocabularyReview_annotation_id_fkey"
    FOREIGN KEY ("annotation_id") REFERENCES "ReadingAnnotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "UserDailyActivity" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "date_key" VARCHAR(10) NOT NULL,
    "activity_key" VARCHAR(32) NOT NULL,
    "reference_id" VARCHAR(80) NOT NULL DEFAULT '',
    "count" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "UserDailyActivity_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "UserDailyActivity_user_id_date_key_activity_key_reference_id_key"
    ON "UserDailyActivity"("user_id", "date_key", "activity_key", "reference_id");
CREATE INDEX "UserDailyActivity_user_id_date_key_idx" ON "UserDailyActivity"("user_id", "date_key");
ALTER TABLE "UserDailyActivity" ADD CONSTRAINT "UserDailyActivity_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "VocabularyChallengeAttempt" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "challenge_date" VARCHAR(10) NOT NULL,
    "topic_key" VARCHAR(64) NOT NULL DEFAULT 'daily',
    "score" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL DEFAULT 0,
    "time_ms" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VocabularyChallengeAttempt_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "VocabularyChallengeAttempt_user_id_challenge_date_topic_key_key"
    ON "VocabularyChallengeAttempt"("user_id", "challenge_date", "topic_key");
CREATE INDEX "VocabularyChallengeAttempt_challenge_date_topic_key_score_idx"
    ON "VocabularyChallengeAttempt"("challenge_date", "topic_key", "score");
ALTER TABLE "VocabularyChallengeAttempt" ADD CONSTRAINT "VocabularyChallengeAttempt_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "ReadingAnnotation_userId_markerId_createdAt_idx"
    ON "ReadingAnnotation"("userId", "markerId", "createdAt");
