-- AlterTable
ALTER TABLE "InstagramProfile" ADD COLUMN     "category" TEXT,
ADD COLUMN     "verified" BOOLEAN NOT NULL DEFAULT false;
