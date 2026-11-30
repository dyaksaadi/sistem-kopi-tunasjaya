-- AlterTable
ALTER TABLE "ReferencePrice" ADD COLUMN     "priceOriginal" DECIMAL(14,4) NOT NULL DEFAULT 0,
ADD COLUMN     "unitOriginal" TEXT NOT NULL DEFAULT 'RP_KG';
