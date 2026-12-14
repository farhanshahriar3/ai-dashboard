BEGIN;

-- Read-safe explicit-location authorization. This function is called from
-- SELECT and ordinary write RLS policies, so it must never acquire row locks.
CREATE OR REPLACE FUNCTION astro_private.has_explicit_location_access(
    p_company_id uuid,
    p_location_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
    SELECT auth.uid() IS NOT NULL
       AND EXISTS (
            SELECT 1
            FROM public.company_members AS cm
            JOIN public.location_members AS lm
              ON lm.company_id = cm.company_id
             AND lm.user_id = cm.user_id
            JOIN public.locations AS l
              ON l.company_id = lm.company_id
             AND l.id = lm.location_id
            WHERE cm.company_id = p_company_id
              AND lm.location_id = p_location_id
              AND cm.user_id = auth.uid()
              AND cm.status = 'active'::public.company_member_status
              AND l.is_active
       );
$function$;

ALTER FUNCTION astro_private.has_explicit_location_access(uuid, uuid)
    OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.has_explicit_location_access(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.has_explicit_location_access(uuid, uuid)
    TO authenticated;

-- Read-safe project authorization. It is intentionally suitable for SELECT
-- policies and has no row-locking clauses.
CREATE OR REPLACE FUNCTION astro_private.has_project_access(
    p_company_id uuid,
    p_project_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
    SELECT auth.uid() IS NOT NULL
       AND EXISTS (
            SELECT 1
            FROM public.company_members AS cm
            JOIN public.projects AS p
              ON p.company_id = cm.company_id
            JOIN public.project_members AS pm
              ON pm.company_id = p.company_id
             AND pm.project_id = p.id
             AND pm.user_id = cm.user_id
            WHERE cm.company_id = p_company_id
              AND p.id = p_project_id
              AND cm.user_id = auth.uid()
              AND cm.status = 'active'::public.company_member_status
              AND cm.role IN (
                    'manager'::public.company_role,
                    'employee'::public.company_role
              )
              AND (
                    p.location_id IS NULL
                    OR astro_private.has_explicit_location_access(
                        p_company_id,
                        p.location_id
                    )
              )
       );
$function$;

ALTER FUNCTION astro_private.has_project_access(uuid, uuid)
    OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.has_project_access(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.has_project_access(uuid, uuid)
    TO authenticated;

-- Write-time explicit-location authorization for the caller.
-- Lock order: actor company_members -> location_members -> location.
CREATE FUNCTION astro_private.lock_explicit_location_access(
    p_company_id uuid,
    p_location_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_has_location_membership boolean;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;

    PERFORM 1
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = auth.uid()
      AND cm.status = 'active'::public.company_member_status
    FOR SHARE;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    SELECT true
    INTO v_has_location_membership
    FROM public.location_members AS lm
    JOIN public.locations AS l
      ON l.company_id = lm.company_id
     AND l.id = lm.location_id
    WHERE lm.company_id = p_company_id
      AND lm.location_id = p_location_id
      AND lm.user_id = auth.uid()
      AND l.is_active
    FOR SHARE OF lm, l;

    RETURN COALESCE(v_has_location_membership, false);
END;
$function$;

ALTER FUNCTION astro_private.lock_explicit_location_access(uuid, uuid)
    OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.lock_explicit_location_access(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.lock_explicit_location_access(uuid, uuid)
    TO authenticated;

-- Write-time project authorization for the caller.
-- Lock order: actor company_members -> project -> project_members ->
-- location_members -> location.
CREATE FUNCTION astro_private.lock_project_access(
    p_company_id uuid,
    p_project_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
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
        RETURN true;
    END IF;

    PERFORM 1
    FROM public.location_members AS lm
    JOIN public.locations AS l
      ON l.company_id = lm.company_id
     AND l.id = lm.location_id
    WHERE lm.company_id = p_company_id
      AND lm.location_id = v_location_id
      AND lm.user_id = auth.uid()
      AND l.is_active
    FOR SHARE OF lm, l;

    RETURN FOUND;
END;
$function$;

ALTER FUNCTION astro_private.lock_project_access(uuid, uuid)
    OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.lock_project_access(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.lock_project_access(uuid, uuid)
    TO authenticated;

-- The project-member helper is write-only. Use the new project lock for
-- manager authorization; owners/admins retain their existing behavior.
CREATE OR REPLACE FUNCTION astro_private.can_manage_project_member(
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
       OR NOT astro_private.lock_project_access(p_company_id, p_project_id) THEN
        RETURN false;
    END IF;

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

-- Manager project creation is a write-capable RPC path. It uses the dedicated
-- location lock instead of read-only authorization.
CREATE OR REPLACE FUNCTION public.create_project_with_membership(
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
           OR NOT astro_private.lock_explicit_location_access(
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

DROP POLICY locations_update_authorized ON public.locations;
CREATE POLICY locations_update_authorized
    ON public.locations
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
            AND astro_private.lock_explicit_location_access(company_id, id)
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
            AND astro_private.lock_explicit_location_access(company_id, id)
        )
    );

DROP POLICY projects_update_authorized ON public.projects;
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
            AND astro_private.lock_project_access(company_id, id)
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
            AND astro_private.lock_project_access(company_id, id)
        )
    );

DROP POLICY projects_delete_authorized ON public.projects;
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
            AND astro_private.lock_project_access(company_id, id)
        )
    );

COMMIT;
