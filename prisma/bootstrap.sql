BEGIN;
SET LOCAL search_path = public;
SELECT pg_advisory_xact_lock(683321177);

-- CreateTable
CREATE TABLE IF NOT EXISTS "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "User"
    ADD COLUMN IF NOT EXISTS "name" TEXT,
    ADD COLUMN IF NOT EXISTS "password" TEXT,
    ADD COLUMN IF NOT EXISTS "image" TEXT,
    ADD COLUMN IF NOT EXISTS "role" TEXT DEFAULT 'user',
    ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE IF NOT EXISTS "InstagramProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "profileUrl" TEXT NOT NULL,
    "displayName" TEXT,
    "profileImageUrl" TEXT,
    "followerCount" INTEGER,
    "followingCount" INTEGER,
    "bio" TEXT,
    "monitoringEnabled" BOOLEAN NOT NULL DEFAULT false,
    "monitorPosts" BOOLEAN NOT NULL DEFAULT true,
    "monitorReels" BOOLEAN NOT NULL DEFAULT true,
    "lastCheckedAt" TIMESTAMP(3),
    "lastSuccessfulCheckAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InstagramProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "InstagramMedia" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "externalMediaId" TEXT NOT NULL,
    "permalink" TEXT NOT NULL,
    "mediaType" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "publishedAt" TIMESTAMP(3),
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InstagramMedia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "MonitoringEvent" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "mediaId" TEXT,
    "eventType" TEXT NOT NULL,
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notificationStatus" TEXT NOT NULL DEFAULT 'pending',
    "notificationSentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MonitoringEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "InstagramProfile_userId_idx" ON "InstagramProfile"("userId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "InstagramProfile_monitoringEnabled_idx" ON "InstagramProfile"("monitoringEnabled");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "InstagramMedia_profileId_idx" ON "InstagramMedia"("profileId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "InstagramMedia_externalMediaId_idx" ON "InstagramMedia"("externalMediaId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "InstagramMedia_profileId_externalMediaId_key" ON "InstagramMedia"("profileId", "externalMediaId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "MonitoringEvent_profileId_idx" ON "MonitoringEvent"("profileId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "MonitoringEvent_mediaId_idx" ON "MonitoringEvent"("mediaId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "MonitoringEvent_detectedAt_idx" ON "MonitoringEvent"("detectedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "MonitoringEvent_notificationStatus_idx" ON "MonitoringEvent"("notificationStatus");

ALTER TABLE "InstagramProfile"
    ADD COLUMN IF NOT EXISTS "monitoringStartedAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "category" TEXT,
    ADD COLUMN IF NOT EXISTS "verified" BOOLEAN NOT NULL DEFAULT false;

DO $$ BEGIN
    ALTER TABLE "InstagramProfile" ADD CONSTRAINT "InstagramProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "InstagramMedia" ADD CONSTRAINT "InstagramMedia_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "InstagramProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "MonitoringEvent" ADD CONSTRAINT "MonitoringEvent_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "InstagramProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    ALTER TABLE "MonitoringEvent" ADD CONSTRAINT "MonitoringEvent_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "InstagramMedia"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "MonitoringEvent"
    ADD COLUMN IF NOT EXISTS "notificationAttemptedAt" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "notificationRecipient" TEXT,
    ADD COLUMN IF NOT EXISTS "detail" TEXT;

COMMIT;
