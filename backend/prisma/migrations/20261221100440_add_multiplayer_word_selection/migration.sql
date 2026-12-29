-- DropIndex
DROP INDEX "Users_deleted_at_idx";

-- DropIndex
DROP INDEX "Users_is_active_idx";

-- DropIndex
DROP INDEX "Words_normalized_value_prefix_idx";

-- AlterTable
ALTER TABLE "Users" ALTER COLUMN "updated_at" DROP DEFAULT;

-- CreateTable
CREATE TABLE "GameRoom" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "hostId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'WAITING',
    "selectedWords" JSONB,
    "wordCount" INTEGER NOT NULL DEFAULT 10,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GameRoom_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GameRoom_code_key" ON "GameRoom"("code");
