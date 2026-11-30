-- AlterTable
ALTER TABLE "CalibrationHistory" ADD COLUMN     "applied" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "dataPoints" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "runner" TEXT;
