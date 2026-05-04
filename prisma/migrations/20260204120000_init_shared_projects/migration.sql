-- CreateTable
CREATE TABLE "shared_projects" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "source_key" TEXT,
    "payload" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shared_projects_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "shared_projects_slug_key" ON "shared_projects"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "shared_projects_source_key_key" ON "shared_projects"("source_key");
