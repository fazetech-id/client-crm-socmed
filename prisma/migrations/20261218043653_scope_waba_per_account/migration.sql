/*
  Warnings:

  - Added the required column `socialAccountId` to the `WabaBroadcast` table without a default value. This is not possible if the table is not empty.
  - Added the required column `socialAccountId` to the `WabaTemplate` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_WabaBroadcast" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "socialAccountId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "targetSummary" TEXT NOT NULL DEFAULT 'Semua Kontak',
    "totalRecipients" INTEGER NOT NULL DEFAULT 0,
    "sentCount" INTEGER NOT NULL DEFAULT 0,
    "deliveredCount" INTEGER NOT NULL DEFAULT 0,
    "readCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "scheduledAt" DATETIME,
    "sentAt" DATETIME,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WabaBroadcast_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "SocialAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WabaBroadcast_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "WabaTemplate" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WabaBroadcast_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_WabaBroadcast" ("createdAt", "createdById", "deliveredCount", "failedCount", "id", "name", "readCount", "scheduledAt", "sentAt", "sentCount", "status", "targetSummary", "templateId", "totalRecipients") SELECT "createdAt", "createdById", "deliveredCount", "failedCount", "id", "name", "readCount", "scheduledAt", "sentAt", "sentCount", "status", "targetSummary", "templateId", "totalRecipients" FROM "WabaBroadcast";
DROP TABLE "WabaBroadcast";
ALTER TABLE "new_WabaBroadcast" RENAME TO "WabaBroadcast";
CREATE TABLE "new_WabaTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "socialAccountId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'MARKETING',
    "language" TEXT NOT NULL DEFAULT 'id',
    "status" TEXT NOT NULL DEFAULT 'APPROVED',
    "headerText" TEXT,
    "bodyText" TEXT NOT NULL,
    "footerText" TEXT,
    "buttonLabel" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WabaTemplate_socialAccountId_fkey" FOREIGN KEY ("socialAccountId") REFERENCES "SocialAccount" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_WabaTemplate" ("bodyText", "buttonLabel", "category", "createdAt", "footerText", "headerText", "id", "language", "name", "status", "updatedAt") SELECT "bodyText", "buttonLabel", "category", "createdAt", "footerText", "headerText", "id", "language", "name", "status", "updatedAt" FROM "WabaTemplate";
DROP TABLE "WabaTemplate";
ALTER TABLE "new_WabaTemplate" RENAME TO "WabaTemplate";
CREATE UNIQUE INDEX "WabaTemplate_socialAccountId_name_key" ON "WabaTemplate"("socialAccountId", "name");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
