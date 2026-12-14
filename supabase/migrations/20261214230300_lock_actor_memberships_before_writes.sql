BEGIN;

CREATE FUNCTION astro_private.lock_company_role(
    p_company_id uuid,
    p_roles public.company_role[]
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_role public.company_role;
BEGIN
    IF auth.uid() IS NULL OR p_company_id IS NULL OR p_roles IS NULL THEN
        RETURN false;
    END IF;

    SELECT cm.role
    INTO v_role
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = auth.uid()
      AND cm.status = 'active'::public.company_member_status
    FOR SHARE;

    RETURN FOUND AND v_role = ANY (p_roles);
END;
$function$;

ALTER FUNCTION astro_private.lock_company_role(uuid, public.company_role[])
    OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.lock_company_role(uuid, public.company_role[])
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.lock_company_role(uuid, public.company_role[])
    TO authenticated;

CREATE OR REPLACE FUNCTION astro_private.validate_location_member_active()
RETURNS trigger
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_user_id uuid;
    v_status public.company_member_status;
BEGIN
    IF auth.uid() IS NOT NULL THEN
        FOR v_user_id IN
            SELECT cm.user_id
            FROM public.company_members AS cm
            WHERE cm.company_id = NEW.company_id
              AND cm.user_id IN (auth.uid(), NEW.user_id)
            ORDER BY cm.user_id
        LOOP
            PERFORM 1
            FROM public.company_members AS cm
            WHERE cm.company_id = NEW.company_id
              AND cm.user_id = v_user_id
            FOR SHARE;
        END LOOP;
    END IF;

    SELECT cm.status
    INTO v_status
    FROM public.company_members AS cm
    WHERE cm.company_id = NEW.company_id
      AND cm.user_id = NEW.user_id
    FOR SHARE;

    IF NOT FOUND
       OR v_status <> 'active'::public.company_member_status THEN
        RAISE EXCEPTION 'Location access requires an active company membership'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.validate_location_member_active() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.validate_location_member_active()
    FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION astro_private.validate_project_member_active()
RETURNS trigger
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_user_id uuid;
    v_status public.company_member_status;
BEGIN
    IF auth.uid() IS NOT NULL THEN
        FOR v_user_id IN
            SELECT cm.user_id
            FROM public.company_members AS cm
            WHERE cm.company_id = NEW.company_id
              AND cm.user_id IN (auth.uid(), NEW.user_id)
            ORDER BY cm.user_id
        LOOP
            PERFORM 1
            FROM public.company_members AS cm
            WHERE cm.company_id = NEW.company_id
              AND cm.user_id = v_user_id
            FOR SHARE;
        END LOOP;
    END IF;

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

DROP POLICY companies_update_owner ON public.companies;
CREATE POLICY companies_update_owner
    ON public.companies
    FOR UPDATE TO authenticated
    USING (
        astro_private.lock_company_role(
            id,
            ARRAY['owner']::public.company_role[]
        )
    )
    WITH CHECK (
        astro_private.lock_company_role(
            id,
            ARRAY['owner']::public.company_role[]
        )
    );

DROP POLICY locations_insert_owner_admin ON public.locations;
CREATE POLICY locations_insert_owner_admin
    ON public.locations
    FOR INSERT TO authenticated
    WITH CHECK (
        astro_private.lock_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
    );

DROP POLICY locations_update_authorized ON public.locations;
CREATE POLICY locations_update_authorized
    ON public.locations
    FOR UPDATE TO authenticated
    USING (
        astro_private.lock_company_role(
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
        astro_private.lock_company_role(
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

DROP POLICY locations_delete_owner_admin ON public.locations;
CREATE POLICY locations_delete_owner_admin
    ON public.locations
    FOR DELETE TO authenticated
    USING (
        astro_private.lock_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
    );

DROP POLICY location_members_insert_owner_admin ON public.location_members;
CREATE POLICY location_members_insert_owner_admin
    ON public.location_members
    FOR INSERT TO authenticated
    WITH CHECK (
        astro_private.lock_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
    );

DROP POLICY location_members_delete_owner_admin ON public.location_members;
CREATE POLICY location_members_delete_owner_admin
    ON public.location_members
    FOR DELETE TO authenticated
    USING (
        astro_private.lock_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
    );

DROP POLICY projects_update_authorized ON public.projects;
CREATE POLICY projects_update_authorized
    ON public.projects
    FOR UPDATE TO authenticated
    USING (
        astro_private.lock_company_role(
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
        astro_private.lock_company_role(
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
        astro_private.lock_company_role(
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

    IF auth.uid() IS NOT NULL
       AND NOT astro_private.lock_company_role(
            NEW.company_id,
            ARRAY['owner', 'admin']::public.company_role[]
       ) THEN
        RAISE EXCEPTION 'Active owner or admin membership is required'
            USING ERRCODE = '42501';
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

COMMIT;
