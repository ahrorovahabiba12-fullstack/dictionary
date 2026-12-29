-- CreateTable
CREATE TABLE "RecentWordSearch" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "word_id" INTEGER NOT NULL,
    "is_reverse" BOOLEAN NOT NULL DEFAULT false,
    "searched_term" VARCHAR(128),
    "searched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecentWordSearch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RecentWordSearch_user_id_searched_at_idx" ON "RecentWordSearch"("user_id", "searched_at");

-- CreateIndex
CREATE UNIQUE INDEX "RecentWordSearch_user_id_word_id_is_reverse_key" ON "RecentWordSearch"("user_id", "word_id", "is_reverse");

-- AddForeignKey
ALTER TABLE "RecentWordSearch" ADD CONSTRAINT "RecentWordSearch_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecentWordSearch" ADD CONSTRAINT "RecentWordSearch_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "Words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "UserDailyActivity_user_id_date_key_activity_key_reference_id_ke" RENAME TO "UserDailyActivity_user_id_date_key_activity_key_reference_i_key";
