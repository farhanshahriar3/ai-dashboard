BEGIN;

-- A parent_location_id UPDATE takes FOR NO KEY UPDATE on the location row.
-- FOR KEY SHARE is compatible with that lock, so it cannot make the NOWAIT
-- guard reject the conflicting hierarchy change. FOR SHARE conflicts with
-- FOR NO KEY UPDATE and fails immediately with retryable SQLSTATE 55P03.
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
        FOR SHARE NOWAIT;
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
