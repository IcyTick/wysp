-- AlterTable: deleting a task is reversible ("restore them with Undo in the confirmation toast").
ALTER TABLE "Task" ADD COLUMN "deletedAt" TIMESTAMPTZ(3);

-- CreateIndex
CREATE INDEX "Task_deletedAt_idx" ON "Task"("deletedAt");
