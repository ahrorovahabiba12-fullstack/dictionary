-- CreateTable
CREATE TABLE "Word_forms" (
    "id" SERIAL NOT NULL,
    "word_id" INTEGER NOT NULL,
    "value" VARCHAR(128) NOT NULL,
    "form_type" VARCHAR(32) NOT NULL,
    "notes" TEXT,

    CONSTRAINT "Word_forms_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Word_forms_word_id_value_key" ON "Word_forms"("word_id", "value");

-- AddForeignKey
ALTER TABLE "Word_forms" ADD CONSTRAINT "Word_forms_word_id_fkey" FOREIGN KEY ("word_id") REFERENCES "Words"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
