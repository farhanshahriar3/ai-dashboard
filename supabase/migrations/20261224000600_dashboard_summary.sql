-- Numbers for the main dashboard, in one request.
--
-- get_dashboard_summary runs as the caller (SECURITY INVOKER), so row-level
-- security decides which rows are counted. A section is null when the caller
-- lacks the module permission, which lets the screen leave the card out
-- instead of showing a misleading zero.

CREATE FUNCTION public.get_company_operating_model(p_company_id uuid) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
BEGIN
    -- companies.settings stays private; members only learn the business type.
    IF NOT astro_private.is_active_company_member(p_company_id) THEN
        RAISE EXCEPTION 'Active company membership is required' USING ERRCODE = '42501';
    END IF;
    RETURN (SELECT c.settings ->> 'operating_model' FROM public.companies AS c WHERE c.id = p_company_id);
END;
$$;

CREATE FUNCTION public.get_dashboard_summary(p_company_id uuid, p_days integer DEFAULT 30) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path TO 'pg_catalog'
AS $$
DECLARE
    v_since timestamptz := now() - make_interval(days => LEAST(GREATEST(COALESCE(p_days, 30), 1), 366));
    v_model text := public.get_company_operating_model(p_company_id);
    v_orders jsonb;
    v_expenses jsonb;
    v_inventory jsonb;
    v_locations jsonb;
    v_integrations jsonb;
BEGIN
    IF astro_private.has_module_access(p_company_id, 'orders'::public.app_module, 'read')
       OR astro_private.has_module_access(p_company_id, 'finance'::public.app_module, 'read') THEN
        -- Same rule as get_company_bi_summary: every order except cancelled ones.
        SELECT jsonb_build_object(
            'ever', EXISTS (SELECT 1 FROM public.orders AS x WHERE x.company_id = p_company_id),
            'count', count(*),
            'delivered', count(*) FILTER (WHERE o.status = 'delivered'::public.order_status),
            'value', COALESCE(sum(o.total_amount), 0),
            'outstanding_cod', COALESCE(sum(o.total_amount) FILTER (
                WHERE o.payment_method = 'cod'::public.payment_method
                  AND o.payment_status <> 'paid'::public.payment_status
                  AND o.status <> 'returned'::public.order_status), 0)
        ) INTO v_orders
        FROM public.orders AS o
        WHERE o.company_id = p_company_id
          AND o.ordered_at >= v_since
          AND o.status <> 'cancelled'::public.order_status;

        SELECT COALESCE(jsonb_agg(jsonb_build_object(
            'id', s.id, 'name', s.name, 'orders', s.orders, 'value', s.value
        ) ORDER BY s.value DESC, s.name), '[]'::jsonb) INTO v_locations
        FROM (
            SELECT l.id, l.name, count(o.id) AS orders, COALESCE(sum(o.total_amount), 0) AS value
            FROM public.locations AS l
            LEFT JOIN public.orders AS o
              ON o.company_id = l.company_id
             AND o.location_id = l.id
             AND o.ordered_at >= v_since
             AND o.status <> 'cancelled'::public.order_status
            WHERE l.company_id = p_company_id AND l.is_active
            GROUP BY l.id, l.name
        ) AS s;
    END IF;

    IF astro_private.has_module_access(p_company_id, 'finance'::public.app_module, 'read')
       OR astro_private.has_company_role(p_company_id, ARRAY['accountant']::public.company_role[]) THEN
        SELECT jsonb_build_object(
            'ever', EXISTS (SELECT 1 FROM public.expenses AS x WHERE x.company_id = p_company_id),
            'total', COALESCE(sum(e.amount), 0)
        ) INTO v_expenses
        FROM public.expenses AS e
        WHERE e.company_id = p_company_id AND e.incurred_on >= v_since::date;
    END IF;

    IF astro_private.has_module_access(p_company_id, 'inventory'::public.app_module, 'read') THEN
        SELECT jsonb_build_object(
            'tracked', count(*),
            'low', count(*) FILTER (WHERE b.on_hand - b.reserved <= b.low_stock_threshold)
        ) INTO v_inventory
        FROM public.inventory_balances AS b
        WHERE b.company_id = p_company_id;
    END IF;

    IF astro_private.has_module_access(p_company_id, 'integrations'::public.app_module, 'read') THEN
        SELECT jsonb_build_object(
            'total', count(*),
            'failing', count(*) FILTER (WHERE c.consecutive_failures > 0 OR c.last_error IS NOT NULL)
        ) INTO v_integrations
        FROM public.integration_connections AS c
        WHERE c.company_id = p_company_id;
    END IF;

    RETURN jsonb_build_object(
        'operating_model', v_model,
        'orders', v_orders,
        'expenses', v_expenses,
        'inventory', v_inventory,
        'locations', v_locations,
        'integrations', v_integrations
    );
END;
$$;

REVOKE ALL ON FUNCTION
    public.get_company_operating_model(uuid),
    public.get_dashboard_summary(uuid, integer)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
    public.get_company_operating_model(uuid),
    public.get_dashboard_summary(uuid, integer)
TO authenticated;
