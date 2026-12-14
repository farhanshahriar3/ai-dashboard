BEGIN;

-- Internal grant check used by write helpers. Lock order is locations before
-- location_members so location deletion's FK cascades cannot invert it.
CREATE FUNCTION astro_private.lock_location_grant_for_user(
    p_company_id uuid,
    p_location_id uuid,
    p_user_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_is_active boolean;
    v_has_grant boolean;
BEGIN
    IF p_company_id IS NULL
       OR p_location_id IS NULL
       OR p_user_id IS NULL THEN
        RETURN false;
    END IF;

    SELECT l.is_active
    INTO v_is_active
    FROM public.locations AS l
    WHERE l.company_id = p_company_id
      AND l.id = p_location_id
    FOR SHARE;

    IF NOT FOUND OR NOT v_is_active THEN
        RETURN false;
    END IF;

    PERFORM 1
    FROM public.location_members AS lm
    WHERE lm.company_id = p_company_id
      AND lm.location_id = p_location_id
      AND lm.user_id = p_user_id
    FOR SHARE;

    RETURN FOUND;
END;
$function$;

ALTER FUNCTION astro_private.lock_location_grant_for_user(uuid, uuid, uuid)
    OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.lock_location_grant_for_user(uuid, uuid, uuid)
    FROM PUBLIC, anon, authenticated;

-- Actor membership -> location -> explicit grant. The helper is VOLATILE
-- because it acquires locks and is only called by write-capable paths.
CREATE OR REPLACE FUNCTION astro_private.lock_explicit_location_access(
    p_company_id uuid,
    p_location_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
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

    RETURN astro_private.lock_location_grant_for_user(
        p_company_id,
        p_location_id,
        auth.uid()
    );
END;
$function$;

ALTER FUNCTION astro_private.lock_explicit_location_access(uuid, uuid)
    OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.lock_explicit_location_access(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.lock_explicit_location_access(uuid, uuid)
    TO authenticated;

-- Lock order: actor company_members -> location -> location_members ->
-- project -> project_members. The initial project read is unlocked; the
-- locked project row is checked against that scope before authorization passes.
CREATE OR REPLACE FUNCTION astro_private.lock_project_access(
    p_company_id uuid,
    p_project_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_role public.company_role;
    v_initial_location_id uuid;
    v_locked_location_id uuid;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;

    SELECT cm.role
    INTO v_role
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = auth.uid()
      AND cm.status = 'active'::public.company_member_status
    FOR SHARE;

    IF NOT FOUND
       OR v_role NOT IN (
            'manager'::public.company_role,
            'employee'::public.company_role
       ) THEN
        RETURN false;
    END IF;

    SELECT p.location_id
    INTO v_initial_location_id
    FROM public.projects AS p
    WHERE p.company_id = p_company_id
      AND p.id = p_project_id;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    IF v_initial_location_id IS NOT NULL
       AND NOT astro_private.lock_location_grant_for_user(
            p_company_id,
            v_initial_location_id,
            auth.uid()
       ) THEN
        RETURN false;
    END IF;

    SELECT p.location_id
    INTO v_locked_location_id
    FROM public.projects AS p
    WHERE p.company_id = p_company_id
      AND p.id = p_project_id
    FOR SHARE;

    IF NOT FOUND
       OR v_locked_location_id IS DISTINCT FROM v_initial_location_id THEN
        RETURN false;
    END IF;

    PERFORM 1
    FROM public.project_members AS pm
    WHERE pm.company_id = p_company_id
      AND pm.project_id = p_project_id
      AND pm.user_id = auth.uid()
    FOR SHARE;

    RETURN FOUND;
END;
$function$;

ALTER FUNCTION astro_private.lock_project_access(uuid, uuid)
    OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.lock_project_access(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.lock_project_access(uuid, uuid)
    TO authenticated;

-- Lock both company-membership rows in UUID order before any project or
-- location authorization row. This matches suspension's company_members ->
-- location_members/project_members cleanup order and prevents the assignment
-- inversion where a manager held a project while waiting on the target member.
CREATE OR REPLACE FUNCTION astro_private.can_manage_project_member(
    p_company_id uuid,
    p_project_id uuid,
    p_target_user_id uuid,
    p_operation text
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_user_id uuid;
    v_actor_role public.company_role;
    v_actor_status public.company_member_status;
    v_target_role public.company_role;
    v_target_status public.company_member_status;
    v_project_location_id uuid;
BEGIN
    IF auth.uid() IS NULL
       OR p_target_user_id IS NULL
       OR p_operation IS NULL
       OR p_operation NOT IN ('insert', 'delete') THEN
        RETURN false;
    END IF;

    FOR v_user_id IN
        SELECT cm.user_id
        FROM public.company_members AS cm
        WHERE cm.company_id = p_company_id
          AND cm.user_id IN (auth.uid(), p_target_user_id)
        ORDER BY cm.user_id
    LOOP
        PERFORM 1
        FROM public.company_members AS cm
        WHERE cm.company_id = p_company_id
          AND cm.user_id = v_user_id
        FOR SHARE;
    END LOOP;

    SELECT cm.role, cm.status
    INTO v_actor_role, v_actor_status
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = auth.uid();

    IF NOT FOUND
       OR v_actor_status <> 'active'::public.company_member_status THEN
        RETURN false;
    END IF;

    SELECT cm.role, cm.status
    INTO v_target_role, v_target_status
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = p_target_user_id;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    IF v_actor_role IN (
        'owner'::public.company_role,
        'admin'::public.company_role
    ) THEN
        IF p_operation = 'insert' THEN
            RETURN v_target_status = 'active'::public.company_member_status;
        END IF;
        RETURN true;
    END IF;

    IF v_actor_role <> 'manager'::public.company_role THEN
        RETURN false;
    END IF;

    IF p_operation = 'insert'
       AND p_target_user_id = auth.uid() THEN
        RETURN false;
    END IF;

    IF p_operation = 'insert'
       AND (
            v_target_role <> 'employee'::public.company_role
            OR v_target_status <> 'active'::public.company_member_status
       ) THEN
        RETURN false;
    END IF;

    IF p_operation = 'delete'
       AND p_target_user_id <> auth.uid()
       AND v_target_role <> 'employee'::public.company_role THEN
        RETURN false;
    END IF;

    SELECT p.location_id
    INTO v_project_location_id
    FROM public.projects AS p
    WHERE p.company_id = p_company_id
      AND p.id = p_project_id;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    IF p_operation = 'insert'
       AND v_project_location_id IS NOT NULL THEN
        IF auth.uid() < p_target_user_id THEN
            IF NOT astro_private.lock_location_grant_for_user(
                p_company_id,
                v_project_location_id,
                auth.uid()
            ) OR NOT astro_private.lock_location_grant_for_user(
                p_company_id,
                v_project_location_id,
                p_target_user_id
            ) THEN
                RETURN false;
            END IF;
        ELSE
            IF NOT astro_private.lock_location_grant_for_user(
                p_company_id,
                v_project_location_id,
                p_target_user_id
            ) OR NOT astro_private.lock_location_grant_for_user(
                p_company_id,
                v_project_location_id,
                auth.uid()
            ) THEN
                RETURN false;
            END IF;
        END IF;
    END IF;

    IF NOT astro_private.lock_project_access(p_company_id, p_project_id) THEN
        RETURN false;
    END IF;

    IF p_operation = 'insert' THEN
        RETURN true;
    END IF;

    IF p_target_user_id = auth.uid() THEN
        RETURN v_actor_role = 'manager'::public.company_role
           AND v_actor_status = 'active'::public.company_member_status;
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

-- Manager project creation uses company membership -> location ->
-- location_members before inserting the new project and creator membership.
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

-- Transfer locks company membership rows first in stable UUID order. The
-- last-owner trigger also locks membership before company; this removes the
-- former company -> membership / membership -> company inversion.
CREATE OR REPLACE FUNCTION public.transfer_company_ownership(
    p_company_id uuid,
    p_new_owner_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_current_user_id uuid := auth.uid();
    v_locked_user_id uuid;
    v_current_role public.company_role;
    v_current_status public.company_member_status;
    v_new_role public.company_role;
    v_new_status public.company_member_status;
BEGIN
    IF v_current_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication is required to transfer ownership'
            USING ERRCODE = '42501';
    END IF;

    IF p_new_owner_user_id IS NULL
       OR p_new_owner_user_id = v_current_user_id THEN
        RAISE EXCEPTION 'The new owner must be another company member'
            USING ERRCODE = '22023';
    END IF;

    FOR v_locked_user_id IN
        SELECT cm.user_id
        FROM public.company_members AS cm
        WHERE cm.company_id = p_company_id
          AND cm.user_id IN (v_current_user_id, p_new_owner_user_id)
        ORDER BY cm.user_id
    LOOP
        PERFORM 1
        FROM public.company_members AS cm
        WHERE cm.company_id = p_company_id
          AND cm.user_id = v_locked_user_id
        FOR UPDATE;
    END LOOP;

    SELECT cm.role, cm.status
    INTO v_current_role, v_current_status
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = v_current_user_id;

    IF NOT FOUND
       OR v_current_status <> 'active'::public.company_member_status
       OR v_current_role <> 'owner'::public.company_role THEN
        RAISE EXCEPTION 'Only an active company owner can transfer ownership'
            USING ERRCODE = '42501';
    END IF;

    SELECT cm.role, cm.status
    INTO v_new_role, v_new_status
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = p_new_owner_user_id;

    IF NOT FOUND
       OR v_new_status <> 'active'::public.company_member_status THEN
        RAISE EXCEPTION 'The new owner must be an active member of this company'
            USING ERRCODE = '22023';
    END IF;

    PERFORM 1
    FROM public.companies AS c
    WHERE c.id = p_company_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Company not found'
            USING ERRCODE = '22023';
    END IF;

    UPDATE public.company_members AS cm
    SET role = 'owner'::public.company_role
    WHERE cm.company_id = p_company_id
      AND cm.user_id = p_new_owner_user_id;

    UPDATE public.company_members AS cm
    SET role = 'admin'::public.company_role
    WHERE cm.company_id = p_company_id
      AND cm.user_id = v_current_user_id;
END;
$function$;

ALTER FUNCTION public.transfer_company_ownership(uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.transfer_company_ownership(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_company_ownership(uuid, uuid)
    TO authenticated;

-- The company-row lock serializes hierarchy validation. A conflicting parent
-- row lock is NOWAIT: a concurrent hierarchy update that holds its own row
-- cannot wait in a cycle while another transaction holds the company lock.
CREATE OR REPLACE FUNCTION astro_private.guard_location_hierarchy()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_cycle_found boolean;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.company_id IS DISTINCT FROM OLD.company_id
           OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
            RAISE EXCEPTION 'Location identity and company cannot be changed'
                USING ERRCODE = '42501';
        END IF;

        IF NEW.parent_location_id IS NOT DISTINCT FROM OLD.parent_location_id THEN
            RETURN NEW;
        END IF;
    ELSE
        NEW.created_by := auth.uid();
    END IF;

    PERFORM 1
    FROM public.companies AS c
    WHERE c.id = NEW.company_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Location company does not exist'
            USING ERRCODE = '23503';
    END IF;

    IF NEW.parent_location_id IS NULL THEN
        RETURN NEW;
    END IF;

    IF NEW.parent_location_id = NEW.id THEN
        RAISE EXCEPTION 'A location cannot be its own parent'
            USING ERRCODE = '23514';
    END IF;

    BEGIN
        PERFORM 1
        FROM public.locations AS parent
        WHERE parent.company_id = NEW.company_id
          AND parent.id = NEW.parent_location_id
        FOR KEY SHARE NOWAIT;
    EXCEPTION
        WHEN lock_not_available THEN
            RAISE EXCEPTION 'Concurrent location hierarchy change; retry the operation'
                USING ERRCODE = '55P03';
    END;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Parent location must exist in the same company'
            USING ERRCODE = '23503';
    END IF;

    WITH RECURSIVE ancestor_chain (
        location_id,
        parent_location_id,
        visited,
        has_cycle
    ) AS (
        SELECT parent.id,
               parent.parent_location_id,
               ARRAY[parent.id]::uuid[],
               false
        FROM public.locations AS parent
        WHERE parent.company_id = NEW.company_id
          AND parent.id = NEW.parent_location_id

        UNION ALL

        SELECT ancestor.id,
               ancestor.parent_location_id,
               chain.visited || ancestor.id,
               ancestor.id = ANY (chain.visited)
        FROM ancestor_chain AS chain
        JOIN public.locations AS ancestor
          ON ancestor.company_id = NEW.company_id
         AND ancestor.id = chain.parent_location_id
        WHERE chain.parent_location_id IS NOT NULL
          AND NOT chain.has_cycle
    )
    SELECT pg_catalog.bool_or(
        chain.location_id = NEW.id OR chain.has_cycle
    )
    INTO v_cycle_found
    FROM ancestor_chain AS chain;

    IF COALESCE(v_cycle_found, false) THEN
        RAISE EXCEPTION 'Location parent change would create a cycle'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.guard_location_hierarchy() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.guard_location_hierarchy()
    FROM PUBLIC, anon, authenticated;

-- Project UPDATE holds its project tuple before FK checks. If a location
-- delete already holds the location and is waiting to SET NULL on this
-- project, NOWAIT aborts the UPDATE rather than creating a project/location
-- lock cycle. Unchanged and NULL location values need no extra lock.
CREATE FUNCTION astro_private.guard_project_location_reference()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
    IF NEW.location_id IS NOT DISTINCT FROM OLD.location_id
       OR NEW.location_id IS NULL THEN
        RETURN NEW;
    END IF;

    BEGIN
        PERFORM 1
        FROM public.locations AS l
        WHERE l.company_id = NEW.company_id
          AND l.id = NEW.location_id
        FOR KEY SHARE NOWAIT;
    EXCEPTION
        WHEN lock_not_available THEN
            RAISE EXCEPTION 'Concurrent location change; retry the project update'
                USING ERRCODE = '55P03';
    END;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.guard_project_location_reference() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.guard_project_location_reference()
    FROM PUBLIC, anon, authenticated;

CREATE TRIGGER projects_b_guard_location_reference
    BEFORE UPDATE OF location_id ON public.projects
    FOR EACH ROW EXECUTE FUNCTION astro_private.guard_project_location_reference();

COMMIT;
