CREATE TYPE "ReadingDocumentType" AS ENUM ('QUICK', 'ARTICLE', 'BOOK');
CREATE TYPE "ReadingSource" AS ENUM ('ADMIN', 'USER');

CREATE TABLE "ReadingDocument" (
  "id" TEXT NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT,
  "type" "ReadingDocumentType" NOT NULL DEFAULT 'QUICK',
  "languageCode" VARCHAR(12),
  "category" VARCHAR(80),
  "level" VARCHAR(12),
  "source" "ReadingSource" NOT NULL DEFAULT 'USER',
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "ownerId" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ReadingDocument_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReadingDocument_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ReadingDocument_ownerId_updatedAt_idx" ON "ReadingDocument"("ownerId", "updatedAt");
CREATE INDEX "ReadingDocument_source_isPublished_idx" ON "ReadingDocument"("source", "isPublished");

CREATE TABLE "ReadingChapter" (
  "id" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "ReadingChapter_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReadingChapter_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "ReadingDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ReadingChapter_documentId_position_key" ON "ReadingChapter"("documentId", "position");

CREATE TABLE "ReadingSection" (
  "id" TEXT NOT NULL,
  "chapterId" TEXT NOT NULL,
  "title" VARCHAR(200),
  "content" TEXT NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "ReadingSection_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReadingSection_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "ReadingChapter"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ReadingSection_chapterId_position_key" ON "ReadingSection"("chapterId", "position");

CREATE TABLE "MarkerCategory" (
  "id" TEXT NOT NULL,
  "userId" INTEGER NOT NULL,
  "name" VARCHAR(80) NOT NULL,
  "color" VARCHAR(7) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MarkerCategory_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MarkerCategory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarkerCategory_userId_name_key" ON "MarkerCategory"("userId", "name");
CREATE INDEX "MarkerCategory_userId_idx" ON "MarkerCategory"("userId");

CREATE TABLE "ReadingAnnotation" (
  "id" TEXT NOT NULL,
  "userId" INTEGER NOT NULL,
  "documentId" TEXT NOT NULL,
  "sectionId" TEXT NOT NULL,
  "markerId" TEXT,
  "selectedText" TEXT NOT NULL,
  "startOffset" INTEGER NOT NULL,
  "endOffset" INTEGER NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ReadingAnnotation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReadingAnnotation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ReadingAnnotation_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "ReadingDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ReadingAnnotation_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "ReadingSection"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ReadingAnnotation_markerId_fkey" FOREIGN KEY ("markerId") REFERENCES "MarkerCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "ReadingAnnotation_userId_documentId_sectionId_idx" ON "ReadingAnnotation"("userId", "documentId", "sectionId");

CREATE TABLE "ReadingProgress" (
  "id" TEXT NOT NULL,
  "userId" INTEGER NOT NULL,
  "documentId" TEXT NOT NULL,
  "sectionId" TEXT,
  "offset" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ReadingProgress_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ReadingProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ReadingProgress_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "ReadingDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ReadingProgress_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "ReadingSection"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ReadingProgress_userId_documentId_key" ON "ReadingProgress"("userId", "documentId");
