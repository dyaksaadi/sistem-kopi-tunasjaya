-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "token" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("token")
);

-- CreateTable
CREATE TABLE "Supplier" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerPT" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerPT_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseTransaction" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "supplierId" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "quantityKg" DECIMAL(12,3) NOT NULL,
    "purchasePricePerKg" DECIMAL(14,2) NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchaseTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProcessTransaction" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "fromStage" TEXT NOT NULL,
    "toStage" TEXT NOT NULL,
    "inputKg" DECIMAL(12,3) NOT NULL,
    "outputKg" DECIMAL(12,3) NOT NULL,
    "shrinkageKg" DECIMAL(12,3) NOT NULL,
    "shrinkagePct" DOUBLE PRECISION NOT NULL,
    "costPerKg" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProcessTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalesTransaction" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "customerId" TEXT NOT NULL,
    "quantityKg" DECIMAL(12,3) NOT NULL,
    "sellingPricePerKg" DECIMAL(14,2) NOT NULL,
    "scaleShrinkageKg" DECIMAL(12,3) NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalesTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PowderProduction" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "grade" TEXT NOT NULL,
    "outputKg" DECIMAL(12,3) NOT NULL,
    "greenBeanUsedKg" DECIMAL(12,3) NOT NULL,
    "packagingUsedPcs" DECIMAL(12,3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PowderProduction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PowderSales" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "grade" TEXT NOT NULL,
    "quantityKg" DECIMAL(12,3) NOT NULL,
    "channel" TEXT NOT NULL,
    "customerName" TEXT,
    "sellingPrice" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PowderSales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PackagingStock" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "minLimit" DECIMAL(12,3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PackagingStock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockLimit" (
    "itemKey" TEXT NOT NULL,
    "minLimit" DECIMAL(12,3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StockLimit_pkey" PRIMARY KEY ("itemKey")
);

-- CreateTable
CREATE TABLE "ReferencePrice" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "price" DECIMAL(14,2) NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "isDummy" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReferencePrice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyNote" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "weather" TEXT NOT NULL,
    "note" TEXT NOT NULL,

    CONSTRAINT "DailyNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HarvestTarget" (
    "id" TEXT NOT NULL,
    "seasonName" TEXT NOT NULL,
    "targetKg" DECIMAL(12,3) NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HarvestTarget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CalibrationHistory" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "modelType" TEXT NOT NULL,
    "parameters" TEXT NOT NULL,
    "mape" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "CalibrationHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Setting" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE INDEX "PurchaseTransaction_date_idx" ON "PurchaseTransaction"("date");

-- CreateIndex
CREATE INDEX "PurchaseTransaction_stage_idx" ON "PurchaseTransaction"("stage");

-- CreateIndex
CREATE INDEX "PurchaseTransaction_supplierId_idx" ON "PurchaseTransaction"("supplierId");

-- CreateIndex
CREATE INDEX "ProcessTransaction_date_idx" ON "ProcessTransaction"("date");

-- CreateIndex
CREATE INDEX "ProcessTransaction_toStage_idx" ON "ProcessTransaction"("toStage");

-- CreateIndex
CREATE INDEX "SalesTransaction_date_idx" ON "SalesTransaction"("date");

-- CreateIndex
CREATE INDEX "SalesTransaction_customerId_idx" ON "SalesTransaction"("customerId");

-- CreateIndex
CREATE INDEX "PowderProduction_date_idx" ON "PowderProduction"("date");

-- CreateIndex
CREATE INDEX "PowderProduction_grade_idx" ON "PowderProduction"("grade");

-- CreateIndex
CREATE INDEX "PowderSales_date_idx" ON "PowderSales"("date");

-- CreateIndex
CREATE INDEX "PowderSales_grade_idx" ON "PowderSales"("grade");

-- CreateIndex
CREATE UNIQUE INDEX "PackagingStock_name_key" ON "PackagingStock"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ReferencePrice_date_key" ON "ReferencePrice"("date");

-- CreateIndex
CREATE INDEX "ReferencePrice_date_idx" ON "ReferencePrice"("date");

-- CreateIndex
CREATE UNIQUE INDEX "DailyNote_date_key" ON "DailyNote"("date");

-- CreateIndex
CREATE UNIQUE INDEX "HarvestTarget_seasonName_key" ON "HarvestTarget"("seasonName");

-- CreateIndex
CREATE INDEX "HarvestTarget_startDate_idx" ON "HarvestTarget"("startDate");

-- CreateIndex
CREATE INDEX "CalibrationHistory_date_idx" ON "CalibrationHistory"("date");

-- CreateIndex
CREATE UNIQUE INDEX "Setting_key_key" ON "Setting"("key");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseTransaction" ADD CONSTRAINT "PurchaseTransaction_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesTransaction" ADD CONSTRAINT "SalesTransaction_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CustomerPT"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
