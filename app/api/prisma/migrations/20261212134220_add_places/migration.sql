-- CreateEnum
CREATE TYPE "PlaceVisibility" AS ENUM ('PUBLIC', 'PRIVATE');

-- CreateTable
CREATE TABLE "Place" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "neighborhood" TEXT NOT NULL DEFAULT '',
    "notes" TEXT NOT NULL DEFAULT '',
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "visibility" "PlaceVisibility" NOT NULL DEFAULT 'PUBLIC',
    "categoryId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Place_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Place_authorId_idx" ON "Place"("authorId");

-- CreateIndex
CREATE INDEX "Place_categoryId_idx" ON "Place"("categoryId");

-- CreateIndex
CREATE INDEX "Place_visibility_createdAt_idx" ON "Place"("visibility", "createdAt");

-- CreateIndex
CREATE INDEX "Place_lat_lng_idx" ON "Place"("lat", "lng");

-- AddForeignKey
ALTER TABLE "Place" ADD CONSTRAINT "Place_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Place" ADD CONSTRAINT "Place_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- AddCheckConstraints
ALTER TABLE "Place" ADD CONSTRAINT "Place_lat_check" CHECK ("lat" >= -90 AND "lat" <= 90);
ALTER TABLE "Place" ADD CONSTRAINT "Place_lng_check" CHECK ("lng" >= -180 AND "lng" <= 180);

-- EnableTrigramSearchIndex
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX "Place_name_trgm_idx" ON "Place" USING GIN ("name" gin_trgm_ops);
CREATE INDEX "Place_neighborhood_trgm_idx" ON "Place" USING GIN ("neighborhood" gin_trgm_ops);
CREATE INDEX "Place_notes_trgm_idx" ON "Place" USING GIN ("notes" gin_trgm_ops);
