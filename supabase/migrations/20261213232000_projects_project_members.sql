BEGIN;

CREATE TABLE public.projects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    location_id uuid,
    name text NOT NULL CHECK (length(btrim(name)) > 0),
    description text,
    status text NOT NULL CHECK (length(btrim(status)) > 0),
    priority text NOT NULL CHECK (length(btrim(priority)) > 0),
    budget_amount numeric
        CHECK (budget_amount IS NULL OR budget_amount >= 0),
    budget_currency text
        CHECK (budget_currency IS NULL OR budget_currency ~ '^[A-Z]{3}$'),
    progress integer NOT NULL DEFAULT 0
        CHECK (progress BETWEEN 0 AND 100),
    start_date date,
    due_date date,
    created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT projects_company_id_id_key UNIQUE (company_id, id),
    CONSTRAINT projects_location_same_company_fk
        FOREIGN KEY (company_id, location_id)
        REFERENCES public.locations (company_id, id)
        ON DELETE SET NULL (location_id),
    CONSTRAINT projects_budget_currency_required
        CHECK (budget_amount IS NULL OR budget_currency IS NOT NULL),
    CONSTRAINT projects_due_date_after_start
        CHECK (start_date IS NULL OR due_date IS NULL OR due_date >= start_date)
);

CREATE INDEX projects_company_location_idx
    ON public.projects (company_id, location_id);
CREATE INDEX projects_company_status_idx
    ON public.projects (company_id, status);
CREATE INDEX projects_company_due_date_idx
    ON public.projects (company_id, due_date)
    WHERE due_date IS NOT NULL;
CREATE INDEX projects_created_by_idx
    ON public.projects (created_by)
    WHERE created_by IS NOT NULL;

CREATE TABLE public.project_members (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    project_id uuid NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT project_members_company_project_user_key
        UNIQUE (company_id, project_id, user_id),
    CONSTRAINT project_members_project_same_company_fk
        FOREIGN KEY (company_id, project_id)
        REFERENCES public.projects (company_id, id)
        ON DELETE CASCADE,
    CONSTRAINT project_members_company_user_fk
        FOREIGN KEY (company_id, user_id)
        REFERENCES public.company_members (company_id, user_id)
        ON DELETE CASCADE
);

CREATE INDEX project_members_company_user_project_idx
    ON public.project_members (company_id, user_id, project_id);

-- This helper intentionally bypasses RLS to avoid policy recursion while
-- checking project membership and the separate location grant. Membership
-- alone never grants access to a project's location.
CREATE FUNCTION astro_private.has_project_access(
    p_company_id uuid,
    p_project_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_role public.company_role;
    v_location_id uuid;
    v_is_project_member boolean;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;

    SELECT cm.role, p.location_id
    INTO v_role, v_location_id
    FROM public.company_members AS cm
    JOIN public.projects AS p
      ON p.company_id = cm.company_id
    WHERE cm.company_id = p_company_id
      AND p.id = p_project_id
      AND cm.user_id = auth.uid()
      AND cm.status = 'active'::public.company_member_status
    FOR SHARE OF cm, p;

    IF NOT FOUND
       OR v_role NOT IN (
            'manager'::public.company_role,
            'employee'::public.company_role
       ) THEN
        RETURN false;
    END IF;

    SELECT true
    INTO v_is_project_member
    FROM public.project_members AS pm
    WHERE pm.company_id = p_company_id
      AND pm.project_id = p_project_id
      AND pm.user_id = auth.uid()
    FOR SHARE;

    IF NOT COALESCE(v_is_project_member, false) THEN
        RETURN false;
    END IF;

    IF v_location_id IS NULL THEN
        -- An unlocated project is still individually scoped by project
        -- membership; managers do not receive company-wide project access.
        RETURN true;
    END IF;

    RETURN astro_private.has_explicit_location_access(
        p_company_id,
        v_location_id
    );
END;
$function$;

ALTER FUNCTION astro_private.has_project_access(uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.has_project_access(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.has_project_access(uuid, uuid)
    TO authenticated;

CREATE FUNCTION astro_private.can_manage_project_member(
    p_company_id uuid,
    p_project_id uuid,
    p_target_user_id uuid,
    p_operation text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_actor_role public.company_role;
    v_target_role public.company_role;
    v_target_status public.company_member_status;
    v_project_location_id uuid;
    v_has_location_grant boolean;
BEGIN
    IF auth.uid() IS NULL
       OR p_operation IS NULL
       OR p_operation NOT IN ('insert', 'delete') THEN
        RETURN false;
    END IF;

    SELECT cm.role
    INTO v_actor_role
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = auth.uid()
      AND cm.status = 'active'::public.company_member_status
    FOR SHARE;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    IF v_actor_role IN (
        'owner'::public.company_role,
        'admin'::public.company_role
    ) THEN
        RETURN true;
    END IF;

    IF v_actor_role <> 'manager'::public.company_role
       OR NOT astro_private.has_project_access(p_company_id, p_project_id) THEN
        RETURN false;
    END IF;

    -- Managers may add active employees, remove employee memberships, or
    -- remove their own project membership; they cannot add themselves.
    IF p_operation = 'insert'
       AND p_target_user_id = auth.uid() THEN
        RETURN false;
    END IF;

    SELECT cm.role, cm.status
    INTO v_target_role, v_target_status
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = p_target_user_id
    FOR SHARE;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    IF p_operation = 'insert' THEN
        IF v_target_role <> 'employee'::public.company_role
           OR v_target_status <> 'active'::public.company_member_status THEN
            RETURN false;
        END IF;

        SELECT p.location_id
        INTO v_project_location_id
        FROM public.projects AS p
        WHERE p.company_id = p_company_id
          AND p.id = p_project_id
        FOR SHARE;

        IF NOT FOUND THEN
            RETURN false;
        END IF;

        IF v_project_location_id IS NOT NULL THEN
            SELECT true
            INTO v_has_location_grant
            FROM public.location_members AS lm
            JOIN public.locations AS l
              ON l.company_id = lm.company_id
             AND l.id = lm.location_id
            WHERE lm.company_id = p_company_id
              AND lm.location_id = v_project_location_id
              AND lm.user_id = p_target_user_id
              AND l.is_active
            FOR SHARE OF lm, l;

            IF NOT COALESCE(v_has_location_grant, false) THEN
                RETURN false;
            END IF;
        END IF;

        RETURN true;
    END IF;

    IF p_operation = 'delete'
       AND p_target_user_id = auth.uid() THEN
        RETURN v_target_role = 'manager'::public.company_role
           AND v_target_status = 'active'::public.company_member_status;
    END IF;

    RETURN v_target_role = 'employee'::public.company_role;
END;
$function$;

ALTER FUNCTION astro_private.can_manage_project_member(uuid, uuid, uuid, text)
    OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.can_manage_project_member(uuid, uuid, uuid, text)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.can_manage_project_member(uuid, uuid, uuid, text)
    TO authenticated;

CREATE FUNCTION astro_private.validate_project_member_active()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_status public.company_member_status;
BEGIN
    -- Serialize assignment against concurrent membership suspension.
    SELECT cm.status
    INTO v_status
    FROM public.company_members AS cm
    WHERE cm.company_id = NEW.company_id
      AND cm.user_id = NEW.user_id
    FOR SHARE;

    IF NOT FOUND
       OR v_status <> 'active'::public.company_member_status THEN
        RAISE EXCEPTION 'Project assignment requires an active company membership'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.validate_project_member_active() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.validate_project_member_active()
    FROM PUBLIC, anon, authenticated;

CREATE TRIGGER project_members_require_active_company_member
    BEFORE INSERT ON public.project_members
    FOR EACH ROW EXECUTE FUNCTION astro_private.validate_project_member_active();

CREATE FUNCTION astro_private.remove_inactive_project_memberships()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
    IF NEW.status <> 'active'::public.company_member_status THEN
        DELETE FROM public.project_members AS pm
        WHERE pm.company_id = NEW.company_id
          AND pm.user_id = NEW.user_id;
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.remove_inactive_project_memberships()
    OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.remove_inactive_project_memberships()
    FROM PUBLIC, anon, authenticated;

CREATE TRIGGER company_members_remove_inactive_project_memberships
    AFTER UPDATE OF status ON public.company_members
    FOR EACH ROW EXECUTE FUNCTION astro_private.remove_inactive_project_memberships();

CREATE FUNCTION astro_private.restrict_manager_project_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
    IF astro_private.has_company_role(
        OLD.company_id,
        ARRAY['manager']::public.company_role[]
    ) AND (
        NEW.id IS DISTINCT FROM OLD.id
        OR NEW.company_id IS DISTINCT FROM OLD.company_id
        OR NEW.location_id IS DISTINCT FROM OLD.location_id
        OR NEW.created_by IS DISTINCT FROM OLD.created_by
        OR NEW.created_at IS DISTINCT FROM OLD.created_at
    ) THEN
        RAISE EXCEPTION 'Managers cannot change project scope or identity'
            USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.restrict_manager_project_update() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.restrict_manager_project_update()
    FROM PUBLIC, anon, authenticated;

CREATE TRIGGER projects_a_restrict_manager_scope
    BEFORE UPDATE ON public.projects
    FOR EACH ROW EXECUTE FUNCTION astro_private.restrict_manager_project_update();

CREATE TRIGGER projects_set_updated_at
    BEFORE UPDATE ON public.projects
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

CREATE FUNCTION public.create_project_with_membership(
    p_company_id uuid,
    p_name text,
    p_status text,
    p_priority text,
    p_description text DEFAULT NULL,
    p_location_id uuid DEFAULT NULL,
    p_budget_amount numeric DEFAULT NULL,
    p_budget_currency text DEFAULT NULL,
    p_progress integer DEFAULT 0,
    p_start_date date DEFAULT NULL,
    p_due_date date DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_role public.company_role;
    v_project_id uuid;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication is required to create a project'
            USING ERRCODE = '42501';
    END IF;

    -- Hold the caller's membership through both inserts so a concurrent
    -- suspension cannot leave a project with an inactive creator membership.
    SELECT cm.role
    INTO v_role
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = v_user_id
      AND cm.status = 'active'::public.company_member_status
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Active company membership is required'
            USING ERRCODE = '42501';
    END IF;

    IF v_role IN (
        'owner'::public.company_role,
        'admin'::public.company_role
    ) THEN
        NULL;
    ELSIF v_role = 'manager'::public.company_role THEN
        IF p_location_id IS NULL
           OR NOT astro_private.has_explicit_location_access(
                p_company_id,
                p_location_id
           ) THEN
            RAISE EXCEPTION 'Managers may create projects only at assigned locations'
                USING ERRCODE = '42501';
        END IF;
    ELSE
        RAISE EXCEPTION 'This company role cannot create projects'
            USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.projects (
        company_id,
        location_id,
        name,
        description,
        status,
        priority,
        budget_amount,
        budget_currency,
        progress,
        start_date,
        due_date,
        created_by
    )
    VALUES (
        p_company_id,
        p_location_id,
        p_name,
        p_description,
        p_status,
        p_priority,
        p_budget_amount,
        p_budget_currency,
        p_progress,
        p_start_date,
        p_due_date,
        v_user_id
    )
    RETURNING id INTO v_project_id;

    INSERT INTO public.project_members (company_id, project_id, user_id)
    VALUES (p_company_id, v_project_id, v_user_id);

    RETURN v_project_id;
END;
$function$;

ALTER FUNCTION public.create_project_with_membership(
    uuid, text, text, text, text, uuid, numeric, text, integer, date, date
) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.create_project_with_membership(
    uuid, text, text, text, text, uuid, numeric, text, integer, date, date
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_project_with_membership(
    uuid, text, text, text, text, uuid, numeric, text, integer, date, date
) TO authenticated;

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY projects_select_authorized
    ON public.projects
    FOR SELECT TO authenticated
    USING (
        astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin', 'accountant']::public.company_role[]
        )
        OR astro_private.has_project_access(company_id, id)
    );

-- Inserts are intentionally available only through the atomic RPC above.
-- There is no direct authenticated INSERT privilege or INSERT policy.
CREATE POLICY projects_update_authorized
    ON public.projects
    FOR UPDATE TO authenticated
    USING (
        astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
        OR (
            astro_private.has_company_role(
                company_id,
                ARRAY['manager']::public.company_role[]
            )
            AND astro_private.has_project_access(company_id, id)
        )
    )
    WITH CHECK (
        astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
        OR (
            astro_private.has_company_role(
                company_id,
                ARRAY['manager']::public.company_role[]
            )
            AND astro_private.has_project_access(company_id, id)
        )
    );

CREATE POLICY projects_delete_authorized
    ON public.projects
    FOR DELETE TO authenticated
    USING (
        astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
        OR (
            astro_private.has_company_role(
                company_id,
                ARRAY['manager']::public.company_role[]
            )
            AND astro_private.has_project_access(company_id, id)
        )
    );

CREATE POLICY project_members_select_authorized
    ON public.project_members
    FOR SELECT TO authenticated
    USING (
        astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
        OR (
            user_id = auth.uid()
            AND astro_private.has_project_access(company_id, project_id)
        )
        OR (
            astro_private.has_company_role(
                company_id,
                ARRAY['manager']::public.company_role[]
            )
            AND astro_private.has_project_access(company_id, project_id)
        )
    );

CREATE POLICY project_members_insert_authorized
    ON public.project_members
    FOR INSERT TO authenticated
    WITH CHECK (
        astro_private.can_manage_project_member(
            company_id,
            project_id,
            user_id,
            'insert'
        )
    );

CREATE POLICY project_members_delete_authorized
    ON public.project_members
    FOR DELETE TO authenticated
    USING (
        astro_private.can_manage_project_member(
            company_id,
            project_id,
            user_id,
            'delete'
        )
    );

REVOKE ALL ON TABLE public.projects, public.project_members
    FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.projects TO authenticated;
GRANT UPDATE (
    location_id,
    name,
    description,
    status,
    priority,
    budget_amount,
    budget_currency,
    progress,
    start_date,
    due_date
) ON TABLE public.projects TO authenticated;
GRANT DELETE ON TABLE public.projects TO authenticated;

GRANT SELECT ON TABLE public.project_members TO authenticated;
GRANT INSERT (company_id, project_id, user_id)
    ON TABLE public.project_members TO authenticated;
GRANT DELETE ON TABLE public.project_members TO authenticated;

COMMIT;
