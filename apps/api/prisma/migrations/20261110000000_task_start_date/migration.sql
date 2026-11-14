-- AlterTable: add startDate and startTime to Task
ALTER TABLE "Task" ADD COLUMN "startDate" DATE;
ALTER TABLE "Task" ADD COLUMN "startTime" TIME(0);

-- Constraints
ALTER TABLE "Task"
  ADD CONSTRAINT "Task_startTime_requires_startDate_chk" CHECK ("startTime" IS NULL OR "startDate" IS NOT NULL),
  ADD CONSTRAINT "Task_startDate_before_dueDate_chk" CHECK ("startDate" IS NULL OR "dueDate" IS NULL OR "startDate" <= "dueDate");

-- Indexes
CREATE INDEX "Task_groupId_status_startDate_idx" ON "Task"("groupId", "status", "startDate");
