-- Tasks and calendar events.
--
-- Both belong to a company and may point at one project or one location, never
-- both: a project already has its own location. With neither, the record is
-- company-wide, so online-only companies never need a location.
--
-- Who may do what (enforced here, not in the browser):
--   owner, admin   everything in the company
--   accountant     read everything, change only the status of own tasks
--   manager        projects they belong to and locations they are assigned
--   employee       the same scope, and only with the Projects module permission;
--                  without it they see their own tasks and may change the status

CREATE TABLE public.tasks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
    project_id uuid,
    location_id uuid,
    title text NOT NULL,
    description text,
    status text NOT NULL DEFAULT 'todo',
    priority text NOT NULL DEFAULT 'medium',
    assignee_id uuid,
    due_date date,
    completed_at timestamptz,
    created_by uuid DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT tasks_title_check CHECK (length(btrim(title)) BETWEEN 1 AND 200),
    CONSTRAINT tasks_description_check CHECK (length(description) <= 5000),
    CONSTRAINT tasks_status_check CHECK (status IN ('todo', 'in_progress', 'done')),
    CONSTRAINT tasks_priority_check CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    CONSTRAINT tasks_one_scope CHECK (project_id IS NULL OR location_id IS NULL),
    CONSTRAINT tasks_completed_at_matches_status CHECK ((status = 'done') = (completed_at IS NOT NULL)),
    -- The pair includes company_id, so a reference to another company cannot exist.
    CONSTRAINT tasks_project_same_company_fk
        FOREIGN KEY (company_id, project_id) REFERENCES public.projects(company_id, id) ON DELETE CASCADE,
    CONSTRAINT tasks_location_same_company_fk
        FOREIGN KEY (company_id, location_id) REFERENCES public.locations(company_id, id) ON DELETE RESTRICT,
    CONSTRAINT tasks_assignee_same_company_fk
        FOREIGN KEY (company_id, assignee_id) REFERENCES public.company_members(company_id, user_id)
        ON DELETE SET NULL (assignee_id)
);

CREATE INDEX tasks_company_status_due_idx ON public.tasks (company_id, status, due_date);
CREATE INDEX tasks_company_project_idx ON public.tasks (company_id, project_id) WHERE project_id IS NOT NULL;
CREATE INDEX tasks_company_location_idx ON public.tasks (company_id, location_id) WHERE location_id IS NOT NULL;
CREATE INDEX tasks_company_assignee_idx ON public.tasks (company_id, assignee_id) WHERE assignee_id IS NOT NULL;
CREATE INDEX tasks_created_by_idx ON public.tasks (created_by) WHERE created_by IS NOT NULL;

CREATE TABLE public.calendar_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
    project_id uuid,
    location_id uuid,
    title text NOT NULL,
    description text,
    event_type text NOT NULL DEFAULT 'general',
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    meeting_url text,
    created_by uuid DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT calendar_events_title_check CHECK (length(btrim(title)) BETWEEN 1 AND 200),
    CONSTRAINT calendar_events_description_check CHECK (length(description) <= 5000),
    CONSTRAINT calendar_events_type_check
        CHECK (event_type IN ('meeting', 'deadline', 'review', 'milestone', 'general')),
    CONSTRAINT calendar_events_time_order CHECK (ends_at >= starts_at),
    -- Only https links, because the app opens them.
    CONSTRAINT calendar_events_meeting_url_check
        CHECK (meeting_url ~ '^https://[^[:space:]]+$' AND length(meeting_url) <= 2000),
    CONSTRAINT calendar_events_one_scope CHECK (project_id IS NULL OR location_id IS NULL),
    CONSTRAINT calendar_events_project_same_company_fk
        FOREIGN KEY (company_id, project_id) REFERENCES public.projects(company_id, id) ON DELETE CASCADE,
    CONSTRAINT calendar_events_location_same_company_fk
        FOREIGN KEY (company_id, location_id) REFERENCES public.locations(company_id, id) ON DELETE RESTRICT
);

CREATE INDEX calendar_events_company_starts_idx ON public.calendar_events (company_id, starts_at);
CREATE INDEX calendar_events_company_project_idx
    ON public.calendar_events (company_id, project_id) WHERE project_id IS NOT NULL;
CREATE INDEX calendar_events_company_location_idx
    ON public.calendar_events (company_id, location_id) WHERE location_id IS NOT NULL;
CREATE INDEX calendar_events_created_by_idx
    ON public.calendar_events (created_by) WHERE created_by IS NOT NULL;

-- Read check for events. Takes no locks.
CREATE FUNCTION astro_private.can_read_calendar_event(
    p_company_id uuid, p_project_id uuid, p_location_id uuid
) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
    SELECT astro_private.has_company_role(
        p_company_id, ARRAY['owner', 'admin', 'accountant']::public.company_role[]
    )
    OR CASE
        WHEN p_project_id IS NOT NULL THEN astro_private.has_project_access(p_company_id, p_project_id)
        WHEN p_location_id IS NOT NULL THEN astro_private.has_operational_scope(p_company_id, p_location_id)
        ELSE astro_private.is_active_company_member(p_company_id)
    END;
$$;

-- Read check for tasks. Takes no locks. Losing access to the project or the
-- location hides the task, even from its assignee.
CREATE FUNCTION astro_private.can_read_task(
    p_company_id uuid, p_project_id uuid, p_location_id uuid, p_assignee_id uuid, p_created_by uuid
) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
    SELECT astro_private.has_company_role(
        p_company_id, ARRAY['owner', 'admin', 'accountant']::public.company_role[]
    )
    OR CASE
        WHEN p_project_id IS NOT NULL THEN astro_private.has_project_access(p_company_id, p_project_id)
        ELSE (
            auth.uid() IN (p_assignee_id, p_created_by)
            AND astro_private.is_active_company_member(p_company_id)
            AND (p_location_id IS NULL OR astro_private.has_operational_scope(p_company_id, p_location_id))
        ) OR (
            (
                astro_private.has_company_role(p_company_id, ARRAY['manager']::public.company_role[])
                OR astro_private.has_module_access(p_company_id, 'projects'::public.app_module, 'read')
            )
            AND astro_private.has_operational_scope(p_company_id, p_location_id)
        )
    END;
$$;

-- Write check shared by tasks and events. Locks the caller's membership,
-- permission and scope rows until the transaction ends, so a suspension or a
-- revoked permission cannot slip in between the check and the write.
CREATE FUNCTION astro_private.lock_work_item_manage(
    p_company_id uuid, p_project_id uuid, p_location_id uuid, p_action text
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
DECLARE
    v_role public.company_role;
BEGIN
    IF auth.uid() IS NULL OR p_action IS NULL OR p_action NOT IN ('write', 'delete') THEN
        RETURN false;
    END IF;

    SELECT cm.role INTO v_role
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = auth.uid()
      AND cm.status = 'active'::public.company_member_status
    FOR SHARE;

    IF NOT FOUND OR v_role = 'accountant'::public.company_role THEN
        RETURN false;
    END IF;
    IF v_role IN ('owner'::public.company_role, 'admin'::public.company_role) THEN
        RETURN true;
    END IF;
    IF v_role = 'employee'::public.company_role
       AND NOT astro_private.lock_module_access(p_company_id, 'projects'::public.app_module, p_action) THEN
        RETURN false;
    END IF;
    IF p_project_id IS NOT NULL THEN
        RETURN astro_private.lock_project_access(p_company_id, p_project_id);
    END IF;
    RETURN astro_private.lock_operational_scope(p_company_id, p_location_id);
END;
$$;

-- True while the caller is the assignee and can still reach the task.
CREATE FUNCTION astro_private.lock_assigned_task(
    p_company_id uuid, p_project_id uuid, p_location_id uuid, p_assignee_id uuid
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
DECLARE
    v_role public.company_role;
BEGIN
    IF auth.uid() IS NULL OR p_assignee_id IS DISTINCT FROM auth.uid() THEN
        RETURN false;
    END IF;

    SELECT cm.role INTO v_role
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = auth.uid()
      AND cm.status = 'active'::public.company_member_status
    FOR SHARE;

    IF NOT FOUND THEN
        RETURN false;
    END IF;
    IF v_role = 'accountant'::public.company_role THEN
        RETURN true;
    END IF;
    IF p_project_id IS NOT NULL THEN
        RETURN astro_private.lock_project_access(p_company_id, p_project_id);
    END IF;
    RETURN p_location_id IS NULL OR astro_private.lock_operational_scope(p_company_id, p_location_id);
END;
$$;

-- True when a member may be given work in this project or location.
CREATE FUNCTION astro_private.lock_task_assignee(
    p_company_id uuid, p_project_id uuid, p_location_id uuid, p_assignee_id uuid
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
DECLARE
    v_role public.company_role;
    v_location_id uuid := p_location_id;
BEGIN
    SELECT cm.role INTO v_role
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = p_assignee_id
      AND cm.status = 'active'::public.company_member_status
    FOR SHARE;

    IF NOT FOUND THEN
        RETURN false;
    END IF;
    IF v_role NOT IN ('manager'::public.company_role, 'employee'::public.company_role) THEN
        RETURN true;
    END IF;

    IF p_project_id IS NOT NULL THEN
        PERFORM 1
        FROM public.project_members AS pm
        WHERE pm.company_id = p_company_id
          AND pm.project_id = p_project_id
          AND pm.user_id = p_assignee_id
        FOR SHARE;
        IF NOT FOUND THEN
            RETURN false;
        END IF;
        SELECT p.location_id INTO v_location_id
        FROM public.projects AS p
        WHERE p.company_id = p_company_id AND p.id = p_project_id;
    END IF;

    RETURN v_location_id IS NULL
        OR astro_private.lock_location_scope_for_user(p_company_id, v_location_id, p_assignee_id);
END;
$$;

-- Checks permission first and with one message, so a caller cannot use the
-- later errors to learn who works at another company.
CREATE FUNCTION astro_private.guard_task_write() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
DECLARE
    v_scope_changed boolean := true;
BEGIN
    IF NEW.status = 'done' THEN
        IF TG_OP = 'INSERT' OR OLD.status <> 'done' THEN
            NEW.completed_at := now();
        END IF;
    ELSE
        NEW.completed_at := NULL;
    END IF;

    -- A foreign key clearing a removed assignee also fires this trigger.
    IF pg_trigger_depth() > 1 THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        v_scope_changed := (NEW.project_id, NEW.location_id, NEW.assignee_id)
            IS DISTINCT FROM (OLD.project_id, OLD.location_id, OLD.assignee_id);
    END IF;

    -- Always in the same order, so two writers cannot block each other.
    IF v_scope_changed THEN
        PERFORM 1
        FROM public.company_members AS cm
        WHERE cm.company_id = NEW.company_id
          AND cm.user_id IN (auth.uid(), NEW.assignee_id)
        ORDER BY cm.user_id
        FOR SHARE;
    END IF;

    IF auth.uid() IS NOT NULL THEN
        IF TG_OP = 'UPDATE' AND NOT astro_private.lock_work_item_manage(
            OLD.company_id, OLD.project_id, OLD.location_id, 'write'
        ) THEN
            IF v_scope_changed
               OR (NEW.title, NEW.description, NEW.priority, NEW.due_date)
                  IS DISTINCT FROM (OLD.title, OLD.description, OLD.priority, OLD.due_date) THEN
                RAISE EXCEPTION 'You can only change the status of this task'
                    USING ERRCODE = '42501';
            END IF;
            RETURN NEW;
        END IF;

        IF v_scope_changed AND NOT astro_private.lock_work_item_manage(
            NEW.company_id, NEW.project_id, NEW.location_id, 'write'
        ) THEN
            RAISE EXCEPTION 'You cannot manage tasks here'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    IF NEW.location_id IS NOT NULL
       AND (TG_OP = 'INSERT' OR NEW.location_id IS DISTINCT FROM OLD.location_id) THEN
        PERFORM 1
        FROM public.locations AS l
        WHERE l.company_id = NEW.company_id AND l.id = NEW.location_id AND l.is_active
        FOR SHARE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Choose an active location of this company'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    IF v_scope_changed AND NEW.assignee_id IS NOT NULL AND NOT astro_private.lock_task_assignee(
        NEW.company_id, NEW.project_id, NEW.location_id, NEW.assignee_id
    ) THEN
        RAISE EXCEPTION 'The assignee must be an active member with access to this project or location'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

CREATE FUNCTION astro_private.guard_calendar_event_write() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
BEGIN
    IF auth.uid() IS NOT NULL AND NOT astro_private.lock_work_item_manage(
        NEW.company_id, NEW.project_id, NEW.location_id, 'write'
    ) THEN
        RAISE EXCEPTION 'You cannot manage events here'
            USING ERRCODE = '42501';
    END IF;

    IF NEW.location_id IS NOT NULL
       AND (TG_OP = 'INSERT' OR NEW.location_id IS DISTINCT FROM OLD.location_id) THEN
        PERFORM 1
        FROM public.locations AS l
        WHERE l.company_id = NEW.company_id AND l.id = NEW.location_id AND l.is_active
        FOR SHARE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Choose an active location of this company'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER tasks_a_guard_write BEFORE INSERT OR UPDATE ON public.tasks
    FOR EACH ROW EXECUTE FUNCTION astro_private.guard_task_write();
CREATE TRIGGER tasks_set_updated_at BEFORE UPDATE ON public.tasks
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();
-- created_by may be cleared when a profile is deleted, so only the columns a
-- user can write are guarded.
CREATE TRIGGER calendar_events_a_guard_write
    BEFORE INSERT OR UPDATE OF project_id, location_id, title, description, event_type, starts_at, ends_at, meeting_url
    ON public.calendar_events
    FOR EACH ROW EXECUTE FUNCTION astro_private.guard_calendar_event_write();
CREATE TRIGGER calendar_events_set_updated_at BEFORE UPDATE ON public.calendar_events
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY tasks_select_authorized ON public.tasks FOR SELECT TO authenticated
    USING (astro_private.can_read_task(company_id, project_id, location_id, assignee_id, created_by));
CREATE POLICY tasks_insert_authorized ON public.tasks FOR INSERT TO authenticated
    WITH CHECK (astro_private.lock_work_item_manage(company_id, project_id, location_id, 'write'));
CREATE POLICY tasks_update_authorized ON public.tasks FOR UPDATE TO authenticated
    USING (
        astro_private.lock_work_item_manage(company_id, project_id, location_id, 'write')
        OR astro_private.lock_assigned_task(company_id, project_id, location_id, assignee_id)
    )
    WITH CHECK (
        astro_private.lock_work_item_manage(company_id, project_id, location_id, 'write')
        OR astro_private.lock_assigned_task(company_id, project_id, location_id, assignee_id)
    );
CREATE POLICY tasks_delete_authorized ON public.tasks FOR DELETE TO authenticated
    USING (astro_private.lock_work_item_manage(company_id, project_id, location_id, 'delete'));

CREATE POLICY calendar_events_select_authorized ON public.calendar_events FOR SELECT TO authenticated
    USING (astro_private.can_read_calendar_event(company_id, project_id, location_id));
CREATE POLICY calendar_events_insert_authorized ON public.calendar_events FOR INSERT TO authenticated
    WITH CHECK (astro_private.lock_work_item_manage(company_id, project_id, location_id, 'write'));
CREATE POLICY calendar_events_update_authorized ON public.calendar_events FOR UPDATE TO authenticated
    USING (astro_private.lock_work_item_manage(company_id, project_id, location_id, 'write'))
    WITH CHECK (astro_private.lock_work_item_manage(company_id, project_id, location_id, 'write'));
CREATE POLICY calendar_events_delete_authorized ON public.calendar_events FOR DELETE TO authenticated
    USING (astro_private.lock_work_item_manage(company_id, project_id, location_id, 'delete'));

-- company_id, created_by and completed_at are never writable by the browser.
REVOKE ALL ON public.tasks, public.calendar_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.tasks, public.calendar_events TO authenticated;
GRANT INSERT (company_id, project_id, location_id, title, description, status, priority, assignee_id, due_date)
    ON public.tasks TO authenticated;
GRANT UPDATE (project_id, location_id, title, description, status, priority, assignee_id, due_date)
    ON public.tasks TO authenticated;
GRANT INSERT (company_id, project_id, location_id, title, description, event_type, starts_at, ends_at, meeting_url)
    ON public.calendar_events TO authenticated;
GRANT UPDATE (project_id, location_id, title, description, event_type, starts_at, ends_at, meeting_url)
    ON public.calendar_events TO authenticated;

REVOKE ALL ON FUNCTION
    astro_private.can_read_calendar_event(uuid, uuid, uuid),
    astro_private.can_read_task(uuid, uuid, uuid, uuid, uuid),
    astro_private.lock_work_item_manage(uuid, uuid, uuid, text),
    astro_private.lock_assigned_task(uuid, uuid, uuid, uuid),
    astro_private.lock_task_assignee(uuid, uuid, uuid, uuid),
    astro_private.guard_task_write(),
    astro_private.guard_calendar_event_write()
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
    astro_private.can_read_calendar_event(uuid, uuid, uuid),
    astro_private.can_read_task(uuid, uuid, uuid, uuid, uuid),
    astro_private.lock_work_item_manage(uuid, uuid, uuid, text),
    astro_private.lock_assigned_task(uuid, uuid, uuid, uuid)
TO authenticated;
