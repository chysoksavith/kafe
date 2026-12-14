-- AlterTable
ALTER TABLE "Place" ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateIndex
CREATE INDEX "Place_tags_idx" ON "Place" USING GIN ("tags");
