CREATE TABLE "Post" (
  "id" TEXT PRIMARY KEY,
  "content" VARCHAR(2000) NOT NULL,
  "mediaUrl" TEXT,
  "mediaType" TEXT CHECK ("mediaType" IS NULL OR "mediaType" IN ('image', 'video')),
  "status" TEXT NOT NULL DEFAULT 'published' CHECK ("status" IN ('published', 'draft')),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (("mediaUrl" IS NULL) = ("mediaType" IS NULL))
);

CREATE INDEX "Post_status_createdAt_id_idx" ON "Post"("status", "createdAt" DESC, "id" DESC);
