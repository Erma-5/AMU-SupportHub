-- CreateTable
CREATE TABLE "request_classifications" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestId" TEXT NOT NULL,
    "suggestedCategory" TEXT,
    "suggestedPriority" TEXT,
    "confidence" REAL NOT NULL,
    "classifierSource" TEXT NOT NULL,
    "classifierModel" TEXT,
    "rawResponse" TEXT,
    "latencyMs" INTEGER,
    "reviewStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewedBy" TEXT,
    "reviewedAt" DATETIME,
    "correctedCategory" TEXT,
    "correctedPriority" TEXT,
    "correctionReason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "request_classifications_requestId_key" ON "request_classifications"("requestId");

-- CreateIndex
CREATE INDEX "request_classifications_reviewStatus_idx" ON "request_classifications"("reviewStatus");

-- CreateIndex
CREATE INDEX "request_classifications_classifierSource_idx" ON "request_classifications"("classifierSource");
