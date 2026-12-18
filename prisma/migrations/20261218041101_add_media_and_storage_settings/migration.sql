-- CreateTable
CREATE TABLE "StorageSetting" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "provider" TEXT NOT NULL DEFAULT 'LOCAL',
    "localDir" TEXT NOT NULL DEFAULT 'public/uploads/inbox',
    "s3Bucket" TEXT,
    "s3Region" TEXT,
    "s3Endpoint" TEXT,
    "s3AccessKey" TEXT,
    "s3SecretKey" TEXT,
    "s3SecretKeyMasked" TEXT,
    "s3PublicUrl" TEXT,
    "maxFileSizeMb" INTEGER NOT NULL DEFAULT 25,
    "updatedAt" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Message" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "conversationId" TEXT NOT NULL,
    "direction" TEXT NOT NULL DEFAULT 'INBOUND',
    "body" TEXT NOT NULL DEFAULT '',
    "mediaUrl" TEXT,
    "mediaType" TEXT,
    "fileName" TEXT,
    "fileSize" INTEGER,
    "senderName" TEXT NOT NULL,
    "senderId" TEXT,
    "isInternalNote" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Message" ("body", "conversationId", "createdAt", "direction", "id", "isInternalNote", "senderId", "senderName") SELECT "body", "conversationId", "createdAt", "direction", "id", "isInternalNote", "senderId", "senderName" FROM "Message";
DROP TABLE "Message";
ALTER TABLE "new_Message" RENAME TO "Message";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
