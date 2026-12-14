BEGIN;

-- Row-locking helpers must be volatile. Replacing them also changes
-- PostgreSQL's function volatility metadata without altering their grants or
-- read/write authorization behavior.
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

COMMIT;
