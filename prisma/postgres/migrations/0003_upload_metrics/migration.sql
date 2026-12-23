-- CreateTable
CREATE TABLE "UploadMetric" (
    "id" TEXT NOT NULL,
    "statementId" TEXT NOT NULL,
    "isDemo" BOOLEAN NOT NULL,
    "totalLines" INTEGER NOT NULL,
    "autoDone" INTEGER NOT NULL,
    "taggedByUser" INTEGER NOT NULL,
    "stillInReview" INTEGER NOT NULL,
    "inboxOpenedAt" TIMESTAMP(3),
    "inboxClearedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UploadMetric_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UploadMetric_statementId_key" ON "UploadMetric"("statementId");

-- CreateIndex
CREATE INDEX "UploadMetric_isDemo_createdAt_idx" ON "UploadMetric"("isDemo", "createdAt");
