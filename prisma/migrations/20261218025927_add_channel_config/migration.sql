-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SocialAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "platform" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "profileUrl" TEXT,
    "category" TEXT NOT NULL DEFAULT 'Brand Official',
    "connectionMode" TEXT NOT NULL DEFAULT 'MANUAL_CSV',
    "externalAccountId" TEXT,
    "syncInterval" TEXT NOT NULL DEFAULT 'DAILY',
    "accessTokenMasked" TEXT,
    "scopes" TEXT,
    "isConnected" BOOLEAN NOT NULL DEFAULT true,
    "lastSyncedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_SocialAccount" ("createdAt", "displayName", "handle", "id", "isConnected", "lastSyncedAt", "platform", "profileUrl", "updatedAt") SELECT "createdAt", "displayName", "handle", "id", "isConnected", "lastSyncedAt", "platform", "profileUrl", "updatedAt" FROM "SocialAccount";
DROP TABLE "SocialAccount";
ALTER TABLE "new_SocialAccount" RENAME TO "SocialAccount";
CREATE UNIQUE INDEX "SocialAccount_platform_handle_key" ON "SocialAccount"("platform", "handle");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
