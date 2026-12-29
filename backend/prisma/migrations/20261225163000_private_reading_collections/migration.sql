CREATE TABLE "ReadingCollection" (
  "id" TEXT NOT NULL,
  "userId" INTEGER NOT NULL,
  "name" VARCHAR(80) NOT NULL,
  "description" VARCHAR(240),
  "color" VARCHAR(7) NOT NULL DEFAULT '#1F6F5C',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ReadingCollection_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReadingCollection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ReadingCollection_userId_name_key" ON "ReadingCollection"("userId", "name");
CREATE INDEX "ReadingCollection_userId_updatedAt_idx" ON "ReadingCollection"("userId", "updatedAt");
ALTER TABLE "ReadingAnnotation" ADD COLUMN "collectionId" TEXT;
ALTER TABLE "ReadingAnnotation" ADD CONSTRAINT "ReadingAnnotation_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "ReadingCollection"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "ReadingAnnotation_userId_collectionId_idx" ON "ReadingAnnotation"("userId", "collectionId");
