-- Integrity rules Prisma's schema language cannot express (CHECK constraints and triggers).
-- Prisma Migrate does not introspect these, so they never show up as schema drift.
-- Every rule here is ALSO validated in the API layer for friendly errors; this is the safety net.

-- ── Normalisation: emails are stored lower-cased and trimmed ─────────────────────────────────
ALTER TABLE "User"
  ADD CONSTRAINT "User_email_normalized_chk" CHECK ("email" = lower(btrim("email")) AND "email" ~ '^[^@[:space:]]+@[^@[:space:]]+$'),
  ADD CONSTRAINT "User_name_not_blank_chk" CHECK (length(btrim("name")) > 0);

ALTER TABLE "GroupInvitation"
  ADD CONSTRAINT "GroupInvitation_email_normalized_chk" CHECK ("email" = lower(btrim("email"))),
  ADD CONSTRAINT "GroupInvitation_expiry_chk" CHECK ("expiresAt" > "createdAt"),
  -- respondedAt is set exactly when the invitation leaves PENDING
  ADD CONSTRAINT "GroupInvitation_responded_chk" CHECK (("status" = 'PENDING') = ("respondedAt" IS NULL));

-- ── Sessions / tokens ────────────────────────────────────────────────────────────────────────
ALTER TABLE "Session"
  ADD CONSTRAINT "Session_expiry_chk" CHECK ("expiresAt" > "createdAt");
ALTER TABLE "PasswordResetToken"
  ADD CONSTRAINT "PasswordResetToken_expiry_chk" CHECK ("expiresAt" > "createdAt");

-- ── Workspaces, projects, tags ───────────────────────────────────────────────────────────────
ALTER TABLE "Group"
  ADD CONSTRAINT "Group_name_not_blank_chk" CHECK (length(btrim("name")) > 0);
ALTER TABLE "Project"
  ADD CONSTRAINT "Project_name_not_blank_chk" CHECK (length(btrim("name")) > 0);
ALTER TABLE "Tag"
  ADD CONSTRAINT "Tag_name_not_blank_chk" CHECK (length(btrim("name")) > 0),
  ADD CONSTRAINT "Tag_slug_normalized_chk" CHECK ("slug" = lower(btrim("slug")) AND length("slug") > 0);

-- ── Tasks ────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE "Task"
  ADD CONSTRAINT "Task_title_not_blank_chk" CHECK (length(btrim("title")) > 0),
  -- a time of day only makes sense together with a date
  ADD CONSTRAINT "Task_dueTime_requires_dueDate_chk" CHECK ("dueTime" IS NULL OR "dueDate" IS NOT NULL),
  -- completedAt is set exactly when the task is DONE
  ADD CONSTRAINT "Task_completedAt_matches_status_chk" CHECK (("status" = 'DONE') = ("completedAt" IS NOT NULL));

ALTER TABLE "Subtask"
  ADD CONSTRAINT "Subtask_title_not_blank_chk" CHECK (length(btrim("title")) > 0),
  ADD CONSTRAINT "Subtask_completedAt_matches_done_chk" CHECK ("done" = ("completedAt" IS NOT NULL));

-- ── Personal workspace rules (trigger) ───────────────────────────────────────────────────────
-- A personal workspace has exactly its owner as member, and takes no invitations.
CREATE FUNCTION wysp_guard_personal_workspace_member() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "Group" g
    WHERE g."id" = NEW."groupId" AND g."personalOwnerId" IS NOT NULL
      AND (g."personalOwnerId" <> NEW."userId" OR NEW."role" <> 'ADMIN')
  ) THEN
    RAISE EXCEPTION 'A personal workspace can only contain its owner as ADMIN (group %)', NEW."groupId"
      USING ERRCODE = 'check_violation', CONSTRAINT = 'GroupMember_personal_workspace_trg';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER "GroupMember_personal_workspace_trg"
  BEFORE INSERT OR UPDATE ON "GroupMember"
  FOR EACH ROW EXECUTE FUNCTION wysp_guard_personal_workspace_member();

CREATE FUNCTION wysp_guard_personal_workspace_invitation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Group" g WHERE g."id" = NEW."groupId" AND g."personalOwnerId" IS NOT NULL) THEN
    RAISE EXCEPTION 'Personal workspaces cannot have invitations (group %)', NEW."groupId"
      USING ERRCODE = 'check_violation', CONSTRAINT = 'GroupInvitation_personal_workspace_trg';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER "GroupInvitation_personal_workspace_trg"
  BEFORE INSERT ON "GroupInvitation"
  FOR EACH ROW EXECUTE FUNCTION wysp_guard_personal_workspace_invitation();

-- ── Last-admin protection (trigger) ──────────────────────────────────────────────────────────
-- A group that still has other members must keep at least one ADMIN. Allows whole-group deletion
-- (cascade): once the parent row is gone, the EXISTS check below is false.
CREATE FUNCTION wysp_guard_last_admin() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  other_admins integer;
  other_members integer;
BEGIN
  IF OLD."role" <> 'ADMIN' THEN RETURN COALESCE(NEW, OLD); END IF;
  IF TG_OP = 'UPDATE' AND NEW."role" = 'ADMIN' AND NEW."groupId" = OLD."groupId" AND NEW."userId" = OLD."userId" THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "Group" WHERE "id" = OLD."groupId") THEN RETURN COALESCE(NEW, OLD); END IF;

  SELECT count(*) FILTER (WHERE "role" = 'ADMIN'), count(*)
    INTO other_admins, other_members
    FROM "GroupMember"
   WHERE "groupId" = OLD."groupId" AND "userId" <> OLD."userId";

  -- UPDATE demotes the row but keeps the user as a member → any admin-less result is invalid.
  IF other_admins = 0 AND (TG_OP = 'UPDATE' OR other_members > 0) THEN
    RAISE EXCEPTION 'Group % must keep at least one ADMIN', OLD."groupId"
      USING ERRCODE = 'check_violation', CONSTRAINT = 'GroupMember_last_admin_trg';
  END IF;
  RETURN COALESCE(NEW, OLD);
END $$;

CREATE TRIGGER "GroupMember_last_admin_trg"
  BEFORE UPDATE OF "role", "groupId", "userId" OR DELETE ON "GroupMember"
  FOR EACH ROW EXECUTE FUNCTION wysp_guard_last_admin();
