BEGIN;

-- Purpose: close two authorization mismatches found in the Phase 1 audit.
--  1. order_items, shipments and payments ignored the location of their order,
--     so location-scoped staff could read and write other branches' records.
--  2. Company-wide members could create located projects they could not open.
-- Backward compatible: no table or column changes. RLS on order children gets
-- stricter. Company-wide members gain located projects they already belong to;
-- project membership is still required.
-- Tests: run-integrity-tests.js, "Location scope" and "Projects".

-- Read check, no locks: may the caller see this order's location scope?
CREATE FUNCTION astro_private.has_order_scope(p_company_id uuid, p_order_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.orders AS o
        WHERE o.company_id = p_company_id
          AND o.id = p_order_id
          AND astro_private.has_operational_scope(o.company_id, o.location_id)
    );
$function$;

-- Write check. Lock order: company_members -> location -> location_members ->
-- order. The order's location is re-read under lock, so a concurrent change
-- cannot slip between the check and the write.
CREATE FUNCTION astro_private.lock_order_scope(p_company_id uuid, p_order_id uuid)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_initial_location_id uuid;
    v_locked_location_id uuid;
BEGIN
    SELECT o.location_id
    INTO v_initial_location_id
    FROM public.orders AS o
    WHERE o.company_id = p_company_id
      AND o.id = p_order_id;

    IF NOT FOUND
       OR NOT astro_private.lock_operational_scope(p_company_id, v_initial_location_id) THEN
        RETURN false;
    END IF;

    SELECT o.location_id
    INTO v_locked_location_id
    FROM public.orders AS o
    WHERE o.company_id = p_company_id
      AND o.id = p_order_id
    FOR SHARE;

    RETURN FOUND
       AND v_locked_location_id IS NOT DISTINCT FROM v_initial_location_id;
END;
$function$;

ALTER FUNCTION astro_private.has_order_scope(uuid, uuid) OWNER TO postgres;
ALTER FUNCTION astro_private.lock_order_scope(uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.has_order_scope(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION astro_private.lock_order_scope(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.has_order_scope(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION astro_private.lock_order_scope(uuid, uuid) TO authenticated;

-- ALTER POLICY keeps the original module check and adds the order's scope.
ALTER POLICY order_items_select_authorized ON public.order_items
    USING ((astro_private.has_module_access(company_id, 'orders'::public.app_module, 'read')
            OR astro_private.has_module_access(company_id, 'finance'::public.app_module, 'read'))
        AND astro_private.has_order_scope(company_id, order_id));
ALTER POLICY order_items_insert_authorized ON public.order_items
    WITH CHECK (astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'write')
        AND astro_private.lock_order_scope(company_id, order_id));
ALTER POLICY order_items_delete_authorized ON public.order_items
    USING (astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'delete')
        AND astro_private.lock_order_scope(company_id, order_id));

ALTER POLICY shipments_select_authorized ON public.shipments
    USING (astro_private.has_module_access(company_id, 'orders'::public.app_module, 'read')
        AND astro_private.has_order_scope(company_id, order_id));
ALTER POLICY shipments_insert_authorized ON public.shipments
    WITH CHECK (astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'write')
        AND astro_private.lock_order_scope(company_id, order_id));
ALTER POLICY shipments_update_authorized ON public.shipments
    USING (astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'write')
        AND astro_private.lock_order_scope(company_id, order_id))
    WITH CHECK (astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'write')
        AND astro_private.lock_order_scope(company_id, order_id));

ALTER POLICY payments_select_authorized ON public.payments
    USING ((astro_private.has_module_access(company_id, 'finance'::public.app_module, 'read')
            OR astro_private.has_module_access(company_id, 'orders'::public.app_module, 'read'))
        AND astro_private.has_order_scope(company_id, order_id));
ALTER POLICY payments_insert_authorized ON public.payments
    WITH CHECK ((astro_private.lock_module_access(company_id, 'finance'::public.app_module, 'write')
            OR astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'write'))
        AND astro_private.lock_order_scope(company_id, order_id));

-- Internal: a company-wide member reaches any active location; anyone else
-- needs an explicit grant. Callers must already hold the membership row lock,
-- so this keeps the company_members -> location -> location_members order.
CREATE FUNCTION astro_private.lock_location_scope_for_user(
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
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.company_members AS cm
        WHERE cm.company_id = p_company_id
          AND cm.user_id = p_user_id
          AND cm.status = 'active'::public.company_member_status
          AND cm.access_scope = 'company_wide'::public.member_access_scope
    ) THEN
        PERFORM 1
        FROM public.locations AS l
        WHERE l.company_id = p_company_id
          AND l.id = p_location_id
          AND l.is_active
        FOR SHARE;

        RETURN FOUND;
    END IF;

    RETURN astro_private.lock_location_grant_for_user(p_company_id, p_location_id, p_user_id);
END;
$function$;

ALTER FUNCTION astro_private.lock_location_scope_for_user(uuid, uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.lock_location_scope_for_user(uuid, uuid, uuid)
    FROM PUBLIC, anon, authenticated;

-- The next three functions are unchanged except for the location check.
CREATE OR REPLACE FUNCTION astro_private.has_project_access(p_company_id uuid, p_project_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog'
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
                    OR (
                        cm.access_scope = 'company_wide'::public.member_access_scope
                        AND EXISTS (
                            SELECT 1
                            FROM public.locations AS l
                            WHERE l.company_id = p.company_id
                              AND l.id = p.location_id
                              AND l.is_active
                        )
                    )
              )
       );
$function$;

CREATE OR REPLACE FUNCTION astro_private.lock_project_access(p_company_id uuid, p_project_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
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
       AND NOT astro_private.lock_location_scope_for_user(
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

CREATE OR REPLACE FUNCTION astro_private.can_manage_project_member(p_company_id uuid, p_project_id uuid, p_target_user_id uuid, p_operation text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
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
            IF NOT astro_private.lock_location_scope_for_user(
                p_company_id,
                v_project_location_id,
                auth.uid()
            ) OR NOT astro_private.lock_location_scope_for_user(
                p_company_id,
                v_project_location_id,
                p_target_user_id
            ) THEN
                RETURN false;
            END IF;
        ELSE
            IF NOT astro_private.lock_location_scope_for_user(
                p_company_id,
                v_project_location_id,
                p_target_user_id
            ) OR NOT astro_private.lock_location_scope_for_user(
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

COMMIT;
