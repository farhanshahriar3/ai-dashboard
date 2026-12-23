BEGIN;

-- Phase 5: Unified Business Intelligence & Reporting.
-- Aggregates both native ASTRO data and imported external data via
-- tenant-isolated, permission-checked BI RPCs and private materialized views.

-- Private materialized view for fast daily company/channel rollups (not exposed
-- directly to PostgREST; queried only through authorized BI RPCs).
CREATE MATERIALIZED VIEW astro_private.mv_daily_company_sales AS
SELECT
    o.company_id,
    date_trunc('day', o.ordered_at)::date AS metric_date,
    o.sales_channel_id,
    o.location_id,
    count(*) FILTER (WHERE o.status <> 'cancelled'::public.order_status) AS order_count,
    COALESCE(sum(o.total_amount) FILTER (WHERE o.status <> 'cancelled'::public.order_status), 0) AS gross_revenue,
    count(*) FILTER (WHERE o.status = 'delivered'::public.order_status) AS delivered_count,
    count(*) FILTER (WHERE o.status = 'returned'::public.order_status) AS returned_count
FROM public.orders AS o
GROUP BY o.company_id, date_trunc('day', o.ordered_at)::date, o.sales_channel_id, o.location_id;

CREATE INDEX mv_daily_company_sales_company_date_idx
    ON astro_private.mv_daily_company_sales (company_id, metric_date DESC);

-- Canonical BI Summary RPC (respects analytics permission & location scope).
CREATE FUNCTION public.get_company_bi_summary(
    p_company_id uuid,
    p_days integer DEFAULT 30
)
RETURNS TABLE (
    total_orders bigint,
    delivered_orders bigint,
    returned_orders bigint,
    gross_revenue numeric,
    total_cogs numeric,
    gross_profit numeric,
    total_expenses numeric,
    net_profit numeric,
    outstanding_cod numeric,
    delivery_success_rate numeric,
    return_rate numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_since timestamptz := pg_catalog.now() - pg_catalog.make_interval(days => GREATEST(1, COALESCE(p_days, 30)));
BEGIN
    IF auth.uid() IS NULL
       OR NOT (
            astro_private.has_module_access(p_company_id, 'analytics'::public.app_module, 'read')
            OR astro_private.has_company_role(p_company_id, ARRAY['accountant']::public.company_role[])
       ) THEN
        RAISE EXCEPTION 'Analytics read permission is required'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    WITH scoped_orders AS (
        SELECT o.*
        FROM public.orders AS o
        WHERE o.company_id = p_company_id
          AND o.ordered_at >= v_since
          AND o.status <> 'cancelled'::public.order_status
          AND astro_private.has_operational_scope(o.company_id, o.location_id)
    ),
    order_agg AS (
        SELECT
            count(*)::bigint AS total_orders,
            count(*) FILTER (WHERE status = 'delivered'::public.order_status)::bigint AS delivered_orders,
            count(*) FILTER (WHERE status = 'returned'::public.order_status)::bigint AS returned_orders,
            COALESCE(sum(total_amount), 0) AS gross_revenue,
            COALESCE(sum(total_amount) FILTER (
                WHERE payment_method = 'cod'::public.payment_method
                  AND payment_status <> 'paid'::public.payment_status
                  AND status <> 'returned'::public.order_status
            ), 0) AS outstanding_cod
        FROM scoped_orders
    ),
    cogs_agg AS (
        SELECT COALESCE(sum(oi.quantity * oi.unit_cost), 0) AS total_cogs
        FROM public.order_items AS oi
        JOIN scoped_orders AS so ON so.id = oi.order_id
    ),
    exp_agg AS (
        SELECT COALESCE(sum(e.amount), 0) AS total_expenses
        FROM public.expenses AS e
        WHERE e.company_id = p_company_id
          AND e.incurred_on >= v_since::date
          AND astro_private.has_operational_scope(e.company_id, e.location_id)
    )
    SELECT
        oa.total_orders,
        oa.delivered_orders,
        oa.returned_orders,
        oa.gross_revenue,
        ca.total_cogs,
        (oa.gross_revenue - ca.total_cogs) AS gross_profit,
        ea.total_expenses,
        (oa.gross_revenue - ca.total_cogs - ea.total_expenses) AS net_profit,
        oa.outstanding_cod,
        CASE
            WHEN (oa.delivered_orders + oa.returned_orders) > 0
                THEN round((oa.delivered_orders::numeric / (oa.delivered_orders + oa.returned_orders)::numeric) * 100, 1)
            ELSE 0
        END AS delivery_success_rate,
        CASE
            WHEN oa.total_orders > 0
                THEN round((oa.returned_orders::numeric / oa.total_orders::numeric) * 100, 1)
            ELSE 0
        END AS return_rate
    FROM order_agg AS oa
    CROSS JOIN cogs_agg AS ca
    CROSS JOIN exp_agg AS ea;
END;
$function$;

ALTER FUNCTION public.get_company_bi_summary(uuid, integer) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_company_bi_summary(uuid, integer)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_company_bi_summary(uuid, integer)
    TO authenticated;

-- Channel Performance BI RPC
CREATE FUNCTION public.get_bi_channel_performance(
    p_company_id uuid,
    p_days integer DEFAULT 30
)
RETURNS TABLE (
    channel_id uuid,
    channel_name text,
    channel_type text,
    order_count bigint,
    revenue numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_since timestamptz := pg_catalog.now() - pg_catalog.make_interval(days => GREATEST(1, COALESCE(p_days, 30)));
BEGIN
    IF auth.uid() IS NULL
       OR NOT (
            astro_private.has_module_access(p_company_id, 'analytics'::public.app_module, 'read')
            OR astro_private.has_company_role(p_company_id, ARRAY['accountant']::public.company_role[])
       ) THEN
        RAISE EXCEPTION 'Analytics read permission is required'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT
        sc.id AS channel_id,
        COALESCE(sc.name, 'Direct / Unattributed') AS channel_name,
        COALESCE(sc.channel_type::text, 'direct') AS channel_type,
        count(o.id)::bigint AS order_count,
        COALESCE(sum(o.total_amount), 0) AS revenue
    FROM public.orders AS o
    LEFT JOIN public.sales_channels AS sc
      ON sc.company_id = o.company_id
     AND sc.id = o.sales_channel_id
    WHERE o.company_id = p_company_id
      AND o.ordered_at >= v_since
      AND o.status <> 'cancelled'::public.order_status
      AND astro_private.has_operational_scope(o.company_id, o.location_id)
    GROUP BY sc.id, sc.name, sc.channel_type
    ORDER BY revenue DESC;
END;
$function$;

ALTER FUNCTION public.get_bi_channel_performance(uuid, integer) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_bi_channel_performance(uuid, integer)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_bi_channel_performance(uuid, integer)
    TO authenticated;

-- Top Product Variants BI RPC
CREATE FUNCTION public.get_bi_product_performance(
    p_company_id uuid,
    p_days integer DEFAULT 30
)
RETURNS TABLE (
    variant_id uuid,
    item_title text,
    sku text,
    units_sold bigint,
    revenue numeric,
    gross_profit numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_since timestamptz := pg_catalog.now() - pg_catalog.make_interval(days => GREATEST(1, COALESCE(p_days, 30)));
BEGIN
    IF auth.uid() IS NULL
       OR NOT (
            astro_private.has_module_access(p_company_id, 'analytics'::public.app_module, 'read')
            OR astro_private.has_company_role(p_company_id, ARRAY['accountant']::public.company_role[])
       ) THEN
        RAISE EXCEPTION 'Analytics read permission is required'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT
        oi.variant_id,
        oi.item_title,
        oi.sku,
        COALESCE(sum(oi.quantity), 0)::bigint AS units_sold,
        COALESCE(sum(oi.line_total), 0) AS revenue,
        COALESCE(sum(oi.line_total - (oi.quantity * oi.unit_cost)), 0) AS gross_profit
    FROM public.order_items AS oi
    JOIN public.orders AS o
      ON o.company_id = oi.company_id
     AND o.id = oi.order_id
    WHERE o.company_id = p_company_id
      AND o.ordered_at >= v_since
      AND o.status <> 'cancelled'::public.order_status
      AND astro_private.has_operational_scope(o.company_id, o.location_id)
    GROUP BY oi.variant_id, oi.item_title, oi.sku
    ORDER BY revenue DESC
    LIMIT 20;
END;
$function$;

ALTER FUNCTION public.get_bi_product_performance(uuid, integer) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_bi_product_performance(uuid, integer)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_bi_product_performance(uuid, integer)
    TO authenticated;

COMMIT;
