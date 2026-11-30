-- AlterTable
ALTER TABLE "PowderProduction" ADD COLUMN     "packagingId" TEXT;

-- AddForeignKey
ALTER TABLE "PowderProduction" ADD CONSTRAINT "PowderProduction_packagingId_fkey" FOREIGN KEY ("packagingId") REFERENCES "PackagingStock"("id") ON DELETE SET NULL ON UPDATE CASCADE;
