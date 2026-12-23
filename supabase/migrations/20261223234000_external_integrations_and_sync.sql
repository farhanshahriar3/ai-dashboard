BEGIN;

-- Phase 6: External Integrations Registry, Sync Tracking, Idempotency & Conflict Resolution.

CREATE TYPE public.integration_category AS ENUM (
    'sales_channel',
    'pos',
    'erp',
    'accounting',
    'ecommerce',
    'courier',
    'hrm',
    'csv'
);

CREATE TYPE public.integration_sync_mode AS ENUM (
    'read_only',
    'bidirectional',
    'event_driven',
    'scheduled'
);

CREATE TYPE public.integration_status AS ENUM (
    'pending_auth',
    'active',
    'paused',
    'error',
    'disconnected'
);

CREATE TYPE public.sync_run_status AS ENUM (
    'running',
    'succeeded',
    'partial',
    'failed'
);

REVOKE ALL ON TYPE
    public.integration_category,
    public.integration_sync_mode,
    public.integration_status,
    public.sync_run_status
FROM PUBLIC, anon;

GRANT USAGE ON TYPE
    public.integration_category,
    public.integration_sync_mode,
    public.integration_status,
    public.sync_run_status
TO authenticated;

-- 1. Integration Connections Registry (vault_secret_id never granted to authenticated)
CREATE TABLE public.integration_connections (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    sales_channel_id uuid,
    provider_key text NOT NULL CHECK (length(btrim(provider_key)) > 0),
    display_name text NOT NULL CHECK (length(btrim(display_name)) > 0),
    category public.integration_category NOT NULL,
    sync_mode public.integration_sync_mode NOT NULL DEFAULT 'read_only',
    status public.integration_status NOT NULL DEFAULT 'pending_auth',
    capabilities jsonb NOT NULL DEFAULT '{}'::jsonb
        CHECK (jsonb_typeof(capabilities) = 'object'),
    vault_secret_id uuid,
    last_sync_at timestamptz,
    consecutive_failures integer NOT NULL DEFAULT 0 CHECK (consecutive_failures >= 0),
    last_error text,
    created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT integration_connections_company_id_id_key UNIQUE (company_id, id),
    CONSTRAINT integration_connections_channel_same_company_fk
        FOREIGN KEY (company_id, sales_channel_id)
        REFERENCES public.sales_channels (company_id, id)
        ON DELETE SET NULL (sales_channel_id)
);

CREATE INDEX integration_connections_company_status_idx
    ON public.integration_connections (company_id, status);

CREATE TRIGGER integration_connections_set_updated_at
    BEFORE UPDATE ON public.integration_connections
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

-- 2. Sync Runs
CREATE TABLE public.integration_sync_runs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    connection_id uuid NOT NULL,
    status public.sync_run_status NOT NULL DEFAULT 'running',
    records_received integer NOT NULL DEFAULT 0,
    records_imported integer NOT NULL DEFAULT 0,
    records_skipped integer NOT NULL DEFAULT 0,
    records_failed integer NOT NULL DEFAULT 0,
    error_summary text,
    started_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz,
    CONSTRAINT integration_sync_runs_connection_same_company_fk
        FOREIGN KEY (company_id, connection_id)
        REFERENCES public.integration_connections (company_id, id)
        ON DELETE CASCADE
);

CREATE INDEX integration_sync_runs_company_started_idx
    ON public.integration_sync_runs (company_id, started_at DESC);

-- 3. Webhook Event Idempotency Store
CREATE TABLE public.integration_webhook_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    connection_id uuid NOT NULL,
    external_event_id text NOT NULL,
    event_type text NOT NULL,
    payload jsonb NOT NULL DEFAULT '{}'::jsonb,
    processed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT integration_webhook_events_dedup_key
        UNIQUE (company_id, connection_id, external_event_id),
    CONSTRAINT integration_webhook_events_connection_same_company_fk
        FOREIGN KEY (company_id, connection_id)
        REFERENCES public.integration_connections (company_id, id)
        ON DELETE CASCADE
);

-- 4. Sync Conflicts (prevents silent overwrite of native records)
CREATE TABLE public.sync_conflicts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    connection_id uuid NOT NULL,
    entity_type text NOT NULL,
    internal_record_id uuid,
    external_id text NOT NULL,
    conflict_reason text NOT NULL,
    external_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
    resolved boolean NOT NULL DEFAULT false,
    resolved_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    resolved_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT sync_conflicts_connection_same_company_fk
        FOREIGN KEY (company_id, connection_id)
        REFERENCES public.integration_connections (company_id, id)
        ON DELETE CASCADE
);

CREATE INDEX sync_conflicts_company_resolved_idx
    ON public.sync_conflicts (company_id, resolved, created_at DESC);

-- 5. Integration Audit Logs
CREATE TABLE public.integration_audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    connection_id uuid,
    actor_user_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    action text NOT NULL,
    detail jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT integration_audit_logs_connection_same_company_fk
        FOREIGN KEY (company_id, connection_id)
        REFERENCES public.integration_connections (company_id, id)
        ON DELETE SET NULL (connection_id)
);

-- Unique index on orders(company_id, external_id) when external_id is present for deduplication.
CREATE UNIQUE INDEX orders_company_external_id_key
    ON public.orders (company_id, external_id)
    WHERE external_id IS NOT NULL;

-- Idempotent External / CSV Order Ingestion RPC
CREATE FUNCTION public.import_external_orders(
    p_company_id uuid,
    p_connection_id uuid,
    p_rows jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_channel_id uuid;
    v_currency text;
    v_run_id uuid;
    v_received integer := 0;
    v_imported integer := 0;
    v_skipped integer := 0;
    v_failed integer := 0;
    v_row record;
    v_existing_id uuid;
    v_existing_origin public.data_origin;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication is required'
            USING ERRCODE = '42501';
    END IF;

    IF NOT astro_private.lock_module_access(
        p_company_id,
        'integrations'::public.app_module,
        'write'
    ) THEN
        RAISE EXCEPTION 'Integrations write permission is required'
            USING ERRCODE = '42501';
    END IF;

    SELECT ic.sales_channel_id
    INTO v_channel_id
    FROM public.integration_connections AS ic
    WHERE ic.company_id = p_company_id
      AND ic.id = p_connection_id
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Integration connection not found in company'
            USING ERRCODE = '23503';
    END IF;

    IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
        RAISE EXCEPTION 'p_rows must be a JSON array'
            USING ERRCODE = '22023';
    END IF;

    SELECT c.default_currency
    INTO v_currency
    FROM public.companies AS c
    WHERE c.id = p_company_id;

    v_received := jsonb_array_length(p_rows);

    INSERT INTO public.integration_sync_runs (
        company_id, connection_id, status, records_received
    )
    VALUES (
        p_company_id, p_connection_id, 'running'::public.sync_run_status, v_received
    )
    RETURNING id INTO v_run_id;

    FOR v_row IN
        SELECT
            NULLIF(btrim(elem->>'external_id'), '') AS external_id,
            NULLIF(btrim(elem->>'order_number'), '') AS order_number,
            COALESCE((elem->>'total_amount')::numeric, 0) AS total_amount,
            COALESCE(NULLIF(btrim(elem->>'currency'), ''), v_currency, 'USD') AS currency,
            COALESCE(NULLIF(btrim(elem->>'status'), ''), 'delivered') AS status,
            COALESCE(NULLIF(btrim(elem->>'payment_status'), ''), 'paid') AS payment_status,
            COALESCE(NULLIF(btrim(elem->>'payment_method'), ''), 'other') AS payment_method,
            elem AS raw_payload
        FROM jsonb_array_elements(p_rows) AS elem
    LOOP
        IF v_row.external_id IS NULL OR v_row.order_number IS NULL THEN
            v_failed := v_failed + 1;
            CONTINUE;
        END IF;

        -- 1. Deduplicate by (company_id, external_id)
        SELECT o.id
        INTO v_existing_id
        FROM public.orders AS o
        WHERE o.company_id = p_company_id
          AND o.external_id = v_row.external_id;

        IF FOUND THEN
            v_skipped := v_skipped + 1;
            CONTINUE;
        END IF;

        -- 2. Check for order_number collision with native records (never overwrite native!)
        SELECT o.id, o.data_origin
        INTO v_existing_id, v_existing_origin
        FROM public.orders AS o
        WHERE o.company_id = p_company_id
          AND o.order_number = v_row.order_number;

        IF FOUND THEN
            INSERT INTO public.sync_conflicts (
                company_id, connection_id, entity_type, internal_record_id,
                external_id, conflict_reason, external_payload
            )
            VALUES (
                p_company_id, p_connection_id, 'order', v_existing_id,
                v_row.external_id,
                'Order number collides with existing ' || v_existing_origin::text || ' record',
                v_row.raw_payload
            );
            v_skipped := v_skipped + 1;
            CONTINUE;
        END IF;

        INSERT INTO public.orders (
            company_id, sales_channel_id, order_number, status, payment_status,
            payment_method, subtotal, total_amount, currency,
            data_origin, external_id, sync_status, last_synced_at, created_by
        )
        VALUES (
            p_company_id,
            v_channel_id,
            v_row.order_number,
            v_row.status::public.order_status,
            v_row.payment_status::public.payment_status,
            v_row.payment_method::public.payment_method,
            GREATEST(0, v_row.total_amount),
            GREATEST(0, v_row.total_amount),
            v_row.currency,
            'imported'::public.data_origin,
            v_row.external_id,
            'synced'::public.sync_status,
            pg_catalog.now(),
            v_user_id
        );

        v_imported := v_imported + 1;
    END LOOP;

    UPDATE public.integration_sync_runs
    SET status = CASE
            WHEN v_failed > 0 AND v_imported = 0 THEN 'failed'::public.sync_run_status
            WHEN v_failed > 0 THEN 'partial'::public.sync_run_status
            ELSE 'succeeded'::public.sync_run_status
        END,
        records_imported = v_imported,
        records_skipped = v_skipped,
        records_failed = v_failed,
        finished_at = pg_catalog.now()
    WHERE id = v_run_id;

    UPDATE public.integration_connections
    SET last_sync_at = pg_catalog.now(),
        status = 'active'::public.integration_status
    WHERE id = p_connection_id;

    INSERT INTO public.integration_audit_logs (
        company_id, connection_id, actor_user_id, action, detail
    )
    VALUES (
        p_company_id, p_connection_id, v_user_id, 'import_external_orders',
        jsonb_build_object(
            'run_id', v_run_id,
            'received', v_received,
            'imported', v_imported,
            'skipped', v_skipped,
            'failed', v_failed
        )
    );

    RETURN jsonb_build_object(
        'run_id', v_run_id,
        'received', v_received,
        'imported', v_imported,
        'skipped', v_skipped,
        'failed', v_failed
    );
END;
$function$;

ALTER FUNCTION public.import_external_orders(uuid, uuid, jsonb) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.import_external_orders(uuid, uuid, jsonb)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.import_external_orders(uuid, uuid, jsonb)
    TO authenticated;

-- Enable RLS
ALTER TABLE public.integration_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_sync_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_conflicts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_audit_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY integration_connections_select_authorized ON public.integration_connections
    FOR SELECT TO authenticated
    USING (astro_private.has_module_access(company_id, 'integrations'::public.app_module, 'read'));
CREATE POLICY integration_connections_insert_authorized ON public.integration_connections
    FOR INSERT TO authenticated
    WITH CHECK (astro_private.lock_module_access(company_id, 'integrations'::public.app_module, 'write'));
CREATE POLICY integration_connections_update_authorized ON public.integration_connections
    FOR UPDATE TO authenticated
    USING (astro_private.lock_module_access(company_id, 'integrations'::public.app_module, 'write'))
    WITH CHECK (astro_private.lock_module_access(company_id, 'integrations'::public.app_module, 'write'));
CREATE POLICY integration_connections_delete_authorized ON public.integration_connections
    FOR DELETE TO authenticated
    USING (astro_private.lock_module_access(company_id, 'integrations'::public.app_module, 'delete'));

CREATE POLICY integration_sync_runs_select_authorized ON public.integration_sync_runs
    FOR SELECT TO authenticated
    USING (astro_private.has_module_access(company_id, 'integrations'::public.app_module, 'read'));

CREATE POLICY integration_webhook_events_select_authorized ON public.integration_webhook_events
    FOR SELECT TO authenticated
    USING (astro_private.has_module_access(company_id, 'integrations'::public.app_module, 'read'));

CREATE POLICY sync_conflicts_select_authorized ON public.sync_conflicts
    FOR SELECT TO authenticated
    USING (astro_private.has_module_access(company_id, 'integrations'::public.app_module, 'read'));
CREATE POLICY sync_conflicts_update_authorized ON public.sync_conflicts
    FOR UPDATE TO authenticated
    USING (astro_private.lock_module_access(company_id, 'integrations'::public.app_module, 'write'))
    WITH CHECK (astro_private.lock_module_access(company_id, 'integrations'::public.app_module, 'write'));

CREATE POLICY integration_audit_logs_select_authorized ON public.integration_audit_logs
    FOR SELECT TO authenticated
    USING (astro_private.has_module_access(company_id, 'integrations'::public.app_module, 'read'));

-- Least-privilege table grants (vault_secret_id intentionally excluded!)
REVOKE ALL ON TABLE
    public.integration_connections,
    public.integration_sync_runs,
    public.integration_webhook_events,
    public.sync_conflicts,
    public.integration_audit_logs
FROM PUBLIC, anon, authenticated;

GRANT SELECT (
    id, company_id, sales_channel_id, provider_key, display_name,
    category, sync_mode, status, capabilities, last_sync_at,
    consecutive_failures, last_error, created_by, created_at, updated_at
) ON TABLE public.integration_connections TO authenticated;
GRANT INSERT (
    company_id, sales_channel_id, provider_key, display_name,
    category, sync_mode, status, capabilities
) ON TABLE public.integration_connections TO authenticated;
GRANT UPDATE (
    sales_channel_id, display_name, sync_mode, status, capabilities
) ON TABLE public.integration_connections TO authenticated;
GRANT DELETE ON TABLE public.integration_connections TO authenticated;

GRANT SELECT ON TABLE public.integration_sync_runs TO authenticated;
GRANT SELECT ON TABLE public.integration_webhook_events TO authenticated;
GRANT SELECT ON TABLE public.sync_conflicts TO authenticated;
GRANT UPDATE (resolved, resolved_by, resolved_at) ON TABLE public.sync_conflicts TO authenticated;
GRANT SELECT ON TABLE public.integration_audit_logs TO authenticated;

COMMIT;
