ALTER TABLE "Users"
  ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "last_login" TIMESTAMP(3),
  ADD COLUMN "deleted_at" TIMESTAMP(3);
CREATE INDEX "Users_is_active_idx" ON "Users"("is_active");
CREATE INDEX "Users_deleted_at_idx" ON "Users"("deleted_at");
