-- CreateTable
CREATE TABLE "PlaceShare" (
    "id" TEXT NOT NULL,
    "placeId" TEXT NOT NULL,
    "sharedById" TEXT NOT NULL,
    "sharedWithId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlaceShare_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlaceShare_sharedWithId_createdAt_idx" ON "PlaceShare"("sharedWithId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PlaceShare_placeId_sharedWithId_key" ON "PlaceShare"("placeId", "sharedWithId");

-- AddForeignKey
ALTER TABLE "PlaceShare" ADD CONSTRAINT "PlaceShare_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlaceShare" ADD CONSTRAINT "PlaceShare_sharedById_fkey" FOREIGN KEY ("sharedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlaceShare" ADD CONSTRAINT "PlaceShare_sharedWithId_fkey" FOREIGN KEY ("sharedWithId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
