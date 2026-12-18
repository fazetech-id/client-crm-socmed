-- CreateTable
CREATE TABLE "WabaAccountConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "socialAccountId" TEXT NOT NULL,
    "qualityRating" TEXT NOT NULL DEFAULT 'GREEN',
    "messagingTier" TEXT NOT NULL DEFAULT 'TIER_10K',
    "isVerifiedBusiness" BOOLEAN NOT NULL DEFAULT true,
    "about" TEXT,
    "businessCategory" TEXT,
    "website" TEXT,
    "email" TEXT,
    "address" TEXT,
    "businessHours" TEXT,
    "webhookUrl" TEXT,
    "webhookVerifyToken" TEXT,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WabaAccountConfig_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "SocialAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WabaAutoReplyRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "socialAccountId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "triggerType" TEXT NOT NULL DEFAULT 'KEYWORD',
    "keywords" TEXT,
    "replyText" TEXT,
    "templateId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "hitCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WabaAutoReplyRule_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "SocialAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WabaDripSequence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "socialAccountId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "triggerEvent" TEXT NOT NULL DEFAULT 'LEAD_CREATED',
    "delayHours" INTEGER NOT NULL DEFAULT 24,
    "templateId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "enrolledCount" INTEGER NOT NULL DEFAULT 0,
    "sentCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WabaDripSequence_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "SocialAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WabaWebhookLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "socialAccountId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL DEFAULT 'MESSAGE_STATUS',
    "status" TEXT NOT NULL DEFAULT 'DELIVERED',
    "recipientPhone" TEXT,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "payloadSummary" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WabaWebhookLog_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "SocialAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Contact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "company" TEXT,
    "status" TEXT NOT NULL DEFAULT 'LEAD',
    "source" TEXT NOT NULL DEFAULT 'OTHER',
    "notes" TEXT,
    "wabaOptInStatus" TEXT NOT NULL DEFAULT 'OPT_IN',
    "wabaOptInAt" DATETIME,
    "wabaOptOutAt" DATETIME,
    "ownerId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Contact_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Contact" ("company", "createdAt", "email", "id", "name", "notes", "ownerId", "phone", "source", "status", "updatedAt") SELECT "company", "createdAt", "email", "id", "name", "notes", "ownerId", "phone", "source", "status", "updatedAt" FROM "Contact";
DROP TABLE "Contact";
ALTER TABLE "new_Contact" RENAME TO "Contact";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "WabaAccountConfig_socialAccountId_key" ON "WabaAccountConfig"("socialAccountId");
