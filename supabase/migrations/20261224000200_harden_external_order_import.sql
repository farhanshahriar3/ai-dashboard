BEGIN;

-- Purpose: make external order imports safe to retry and possible to audit.
--  1. One bad row cancelled the whole import, including its own run record.
--  2. Two identical imports at once deadlocked (both held a shared lock on the
--     connection, then both tried to update it).
--  3. Duplicates were matched by company and external ID only, so two sources
--     using the same ID collided.
--  4. A missing status was stored as delivered and paid.
--  5. Location-scoped users could import company-wide orders, and paused or
--     disconnected connections could still import and were switched back on.
--  6. The person resolving a sync conflict could be forged.
-- Backward compatible: one nullable column; the RPC signature and existing
-- result fields are unchanged ('errors' is added).
-- RLS: unchanged. The new column is covered by the existing orders policies.
-- Tests: run-integrity-tests.js "Imports", run-commerce-concurrency-tests.js.

-- RESTRICT keeps the source of imported orders known. A connection that has
-- imported orders is disconnected, not deleted.
ALTER TABLE public.orders
    ADD COLUMN external_connection_id uuid,
    ADD CONSTRAINT orders_external_connection_same_company_fk
        FOREIGN KEY (company_id, external_connection_id)
        REFERENCES public.integration_connections (company_id, id) ON DELETE RESTRICT;

DROP INDEX public.orders_company_external_id_key;

CREATE UNIQUE INDEX orders_connection_external_id_key
    ON public.orders (company_id, external_connection_id, external_id)
    WHERE external_connection_id IS NOT NULL;

-- Orders imported before this migration have no recorded source.
CREATE UNIQUE INDEX orders_unsourced_external_id_key
    ON public.orders (company_id, external_id)
    WHERE external_id IS NOT NULL AND external_connection_id IS NULL;

-- Security: needs integrations write permission and company-wide scope.
-- Locks: membership -> permission -> connection. The connection lock makes
-- imports from one source run one after another, so duplicates are skipped.
-- Failure: each row has its own savepoint. Bad rows are counted and explained
-- in the run record; permission and connection errors still abort the call.
CREATE OR REPLACE FUNCTION public.import_external_orders(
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
    v_connection_status public.integration_status;
    v_currency text;
    v_run_id uuid;
    v_received integer := 0;
    v_imported integer := 0;
    v_skipped integer := 0;
    v_failed integer := 0;
    v_errors text[] := ARRAY[]::text[];
    v_error_summary text;
    v_constraint text;
    v_row record;
    v_external_id text;
    v_order_number text;
    v_total numeric;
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

    -- Imported orders carry no location, so they need company-wide scope.
    IF NOT astro_private.lock_operational_scope(p_company_id, NULL) THEN
        RAISE EXCEPTION 'Importing orders requires company-wide access'
            USING ERRCODE = '42501';
    END IF;

    SELECT ic.sales_channel_id, ic.status
    INTO v_channel_id, v_connection_status
    FROM public.integration_connections AS ic
    WHERE ic.company_id = p_company_id
      AND ic.id = p_connection_id
    FOR NO KEY UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Integration connection not found in company'
            USING ERRCODE = '23503';
    END IF;

    IF v_connection_status IN (
        'paused'::public.integration_status,
        'disconnected'::public.integration_status
    ) THEN
        RAISE EXCEPTION 'This integration is %; reactivate it before importing', v_connection_status
            USING ERRCODE = '23514';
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
        SELECT r.elem, r.position
        FROM jsonb_array_elements(p_rows) WITH ORDINALITY AS r(elem, position)
        ORDER BY r.position
    LOOP
        BEGIN
            v_external_id := NULLIF(btrim(v_row.elem->>'external_id'), '');
            v_order_number := NULLIF(btrim(v_row.elem->>'order_number'), '');

            IF v_external_id IS NULL OR v_order_number IS NULL THEN
                RAISE EXCEPTION 'external_id and order_number are required'
                    USING ERRCODE = '22023';
            END IF;

            -- Already imported from this source, or before sources were recorded.
            PERFORM 1
            FROM public.orders AS o
            WHERE o.company_id = p_company_id
              AND o.external_id = v_external_id
              AND (o.external_connection_id = p_connection_id
                   OR o.external_connection_id IS NULL);

            IF FOUND THEN
                v_skipped := v_skipped + 1;
                CONTINUE;
            END IF;

            v_total := NULLIF(btrim(v_row.elem->>'total_amount'), '')::numeric;
            IF v_total IS NULL OR v_total < 0
               OR v_total IN ('NaN'::numeric, 'Infinity'::numeric) THEN
                RAISE EXCEPTION 'total_amount must be zero or more'
                    USING ERRCODE = '22023';
            END IF;

            -- Never overwrite an order that already uses this number.
            SELECT o.id, o.data_origin
            INTO v_existing_id, v_existing_origin
            FROM public.orders AS o
            WHERE o.company_id = p_company_id
              AND o.order_number = v_order_number;

            IF FOUND THEN
                INSERT INTO public.sync_conflicts (
                    company_id, connection_id, entity_type, internal_record_id,
                    external_id, conflict_reason, external_payload
                )
                VALUES (
                    p_company_id, p_connection_id, 'order', v_existing_id,
                    v_external_id,
                    'Order number collides with existing ' || v_existing_origin::text || ' record',
                    v_row.elem
                );
                v_skipped := v_skipped + 1;
                CONTINUE;
            END IF;

            INSERT INTO public.orders (
                company_id, sales_channel_id, order_number, status, payment_status,
                payment_method, subtotal, total_amount, currency, data_origin,
                external_connection_id, external_id, sync_status, last_synced_at, created_by
            )
            VALUES (
                p_company_id,
                v_channel_id,
                v_order_number,
                COALESCE(NULLIF(btrim(v_row.elem->>'status'), ''), 'pending')::public.order_status,
                COALESCE(NULLIF(btrim(v_row.elem->>'payment_status'), ''), 'unpaid')::public.payment_status,
                COALESCE(NULLIF(btrim(v_row.elem->>'payment_method'), ''), 'other')::public.payment_method,
                v_total,
                v_total,
                COALESCE(NULLIF(btrim(v_row.elem->>'currency'), ''), v_currency, 'USD'),
                'imported'::public.data_origin,
                p_connection_id,
                v_external_id,
                'synced'::public.sync_status,
                pg_catalog.now(),
                v_user_id
            );

            v_imported := v_imported + 1;
        EXCEPTION
            -- Only bad data is absorbed. Deadlocks, timeouts and permission
            -- errors still abort the import so it can be retried whole.
            WHEN data_exception OR check_violation OR not_null_violation OR unique_violation THEN
                v_failed := v_failed + 1;
                IF cardinality(v_errors) < 20 THEN
                    GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
                    v_errors := v_errors || format(
                        'Row %s: %s',
                        v_row.position,
                        CASE
                            WHEN SQLSTATE = '23505' THEN 'the order was created at the same time by someone else; import again'
                            WHEN COALESCE(v_constraint, '') <> '' THEN 'value rejected by ' || v_constraint
                            ELSE left(SQLERRM, 200)
                        END
                    );
                END IF;
        END;
    END LOOP;

    v_error_summary := NULLIF(array_to_string(v_errors, E'\n'), '');

    UPDATE public.integration_sync_runs
    SET status = CASE
            WHEN v_failed > 0 AND v_imported = 0 AND v_skipped = 0 THEN 'failed'::public.sync_run_status
            WHEN v_failed > 0 THEN 'partial'::public.sync_run_status
            ELSE 'succeeded'::public.sync_run_status
        END,
        records_imported = v_imported,
        records_skipped = v_skipped,
        records_failed = v_failed,
        error_summary = v_error_summary,
        finished_at = pg_catalog.now()
    WHERE id = v_run_id;

    UPDATE public.integration_connections
    SET last_sync_at = pg_catalog.now(),
        status = 'active'::public.integration_status,
        consecutive_failures = CASE WHEN v_failed > 0 THEN consecutive_failures + 1 ELSE 0 END,
        last_error = v_error_summary
    WHERE company_id = p_company_id
      AND id = p_connection_id;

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
        'failed', v_failed,
        'errors', to_jsonb(v_errors)
    );
END;
$function$;

-- Record who really resolved a conflict, whatever the request claims.
CREATE FUNCTION astro_private.stamp_sync_conflict_resolution()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN NEW;
    END IF;

    IF NEW.resolved AND NOT OLD.resolved THEN
        NEW.resolved_by := auth.uid();
        NEW.resolved_at := pg_catalog.now();
    ELSIF NOT NEW.resolved THEN
        NEW.resolved_by := NULL;
        NEW.resolved_at := NULL;
    ELSE
        NEW.resolved_by := OLD.resolved_by;
        NEW.resolved_at := OLD.resolved_at;
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.stamp_sync_conflict_resolution() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.stamp_sync_conflict_resolution()
    FROM PUBLIC, anon, authenticated;

CREATE TRIGGER sync_conflicts_stamp_resolution
    BEFORE UPDATE ON public.sync_conflicts
    FOR EACH ROW EXECUTE FUNCTION astro_private.stamp_sync_conflict_resolution();

COMMIT;
