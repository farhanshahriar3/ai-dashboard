BEGIN;

-- Purpose: keep orders, stock and their history consistent.
--  1. Reservations were never released or deducted after an order was created.
--  2. Stock could be adjusted below the quantity already reserved.
--  3. Editing a discount or delivery charge left the old total in place.
--  4. Deleting orders, products or locations erased payments and stock history.
-- Backward compatible for reads. New rejections use 23514 (rule broken) or
-- 23503 (history exists). RLS policies are unchanged.
-- Tests: run-integrity-tests.js "Stock" and "History", and
-- run-commerce-concurrency-tests.js.

ALTER TABLE public.inventory_balances
    ADD CONSTRAINT inventory_balances_reserved_within_on_hand CHECK (reserved <= on_hand);

-- Stock and money history must outlive attempts to delete its parents.
-- Products and locations with history are deactivated instead.
ALTER TABLE public.inventory_balances
    DROP CONSTRAINT inventory_balances_variant_same_company_fk,
    DROP CONSTRAINT inventory_balances_location_same_company_fk,
    ADD CONSTRAINT inventory_balances_variant_same_company_fk
        FOREIGN KEY (company_id, variant_id)
        REFERENCES public.product_variants (company_id, id) ON DELETE RESTRICT,
    ADD CONSTRAINT inventory_balances_location_same_company_fk
        FOREIGN KEY (company_id, location_id)
        REFERENCES public.locations (company_id, id) ON DELETE RESTRICT;

ALTER TABLE public.inventory_movements
    DROP CONSTRAINT inventory_movements_variant_same_company_fk,
    DROP CONSTRAINT inventory_movements_location_same_company_fk,
    ADD CONSTRAINT inventory_movements_variant_same_company_fk
        FOREIGN KEY (company_id, variant_id)
        REFERENCES public.product_variants (company_id, id) ON DELETE RESTRICT,
    ADD CONSTRAINT inventory_movements_location_same_company_fk
        FOREIGN KEY (company_id, location_id)
        REFERENCES public.locations (company_id, id) ON DELETE RESTRICT;

ALTER TABLE public.shipments
    DROP CONSTRAINT shipments_order_same_company_fk,
    ADD CONSTRAINT shipments_order_same_company_fk
        FOREIGN KEY (company_id, order_id)
        REFERENCES public.orders (company_id, id) ON DELETE RESTRICT;

ALTER TABLE public.payments
    DROP CONSTRAINT payments_order_same_company_fk,
    ADD CONSTRAINT payments_order_same_company_fk
        FOREIGN KEY (company_id, order_id)
        REFERENCES public.orders (company_id, id) ON DELETE RESTRICT;

CREATE INDEX inventory_movements_company_order_reference_idx
    ON public.inventory_movements (company_id, reference_id)
    WHERE reference_type = 'order';

-- Settle whatever the order still has reserved, exactly once.
-- The movement ledger is the source of truth: reservation is negative, release
-- is positive, so a settled order sums to zero and a repeat call does nothing.
-- The caller's UPDATE or DELETE already holds the order row lock. Balances are
-- then locked in variant order, the same order used when creating an order.
CREATE FUNCTION astro_private.settle_order_reservations(
    p_company_id uuid,
    p_order_id uuid,
    p_goods_left boolean
)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_held record;
BEGIN
    FOR v_held IN
        SELECT im.variant_id, im.location_id, (-sum(im.quantity_delta))::integer AS quantity
        FROM public.inventory_movements AS im
        WHERE im.company_id = p_company_id
          AND im.reference_type = 'order'
          AND im.reference_id = p_order_id
          AND im.movement_type IN (
                'reservation'::public.inventory_movement_type,
                'release'::public.inventory_movement_type
          )
        GROUP BY im.variant_id, im.location_id
        HAVING sum(im.quantity_delta) < 0
        ORDER BY im.variant_id, im.location_id
    LOOP
        UPDATE public.inventory_balances AS b
        SET reserved = b.reserved - v_held.quantity,
            on_hand = b.on_hand - CASE WHEN p_goods_left THEN v_held.quantity ELSE 0 END
        WHERE b.company_id = p_company_id
          AND b.variant_id = v_held.variant_id
          AND b.location_id IS NOT DISTINCT FROM v_held.location_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Stock balance for this order reservation is missing'
                USING ERRCODE = '23514';
        END IF;

        INSERT INTO public.inventory_movements (
            company_id, variant_id, location_id, movement_type,
            quantity_delta, reference_type, reference_id, created_by
        )
        VALUES (
            p_company_id, v_held.variant_id, v_held.location_id,
            'release'::public.inventory_movement_type,
            v_held.quantity, 'order', p_order_id, auth.uid()
        );

        IF p_goods_left THEN
            INSERT INTO public.inventory_movements (
                company_id, variant_id, location_id, movement_type,
                quantity_delta, reference_type, reference_id, created_by
            )
            VALUES (
                p_company_id, v_held.variant_id, v_held.location_id,
                'sale'::public.inventory_movement_type,
                -v_held.quantity, 'order', p_order_id, auth.uid()
            );
        END IF;
    END LOOP;
END;
$function$;

-- Allowed moves for users:
--   pending, confirmed, packed : any of each other, shipped, delivered, cancelled
--   shipped                    : delivered, returned
--   delivered                  : returned
--   cancelled, returned        : final
-- Server-side sync (no signed-in user) may set any status.
CREATE FUNCTION astro_private.guard_order_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
    IF auth.uid() IS NOT NULL
       AND NEW.status IS DISTINCT FROM OLD.status
       AND NOT (CASE OLD.status
            WHEN 'shipped'::public.order_status THEN
                NEW.status IN ('delivered'::public.order_status, 'returned'::public.order_status)
            WHEN 'delivered'::public.order_status THEN
                NEW.status = 'returned'::public.order_status
            WHEN 'cancelled'::public.order_status THEN false
            WHEN 'returned'::public.order_status THEN false
            ELSE NEW.status <> 'returned'::public.order_status
       END) THEN
        RAISE EXCEPTION 'An order cannot change from % to %', OLD.status, NEW.status
            USING ERRCODE = '23514';
    END IF;

    IF NEW.data_origin = 'native'::public.data_origin
       AND (NEW.subtotal, NEW.discount_amount, NEW.delivery_charge)
           IS DISTINCT FROM (OLD.subtotal, OLD.discount_amount, OLD.delivery_charge) THEN
        NEW.total_amount := GREATEST(0, NEW.subtotal - NEW.discount_amount + NEW.delivery_charge);
    END IF;

    RETURN NEW;
END;
$function$;

-- Shipping or delivery removes goods from stock. Cancelling frees them.
-- A return does not restock: someone must first inspect the goods, and Phase 6
-- adds that decision. Restocking today is an explicit 'return_restock' entry.
CREATE FUNCTION astro_private.settle_stock_on_order_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
    IF NEW.status IN ('shipped'::public.order_status, 'delivered'::public.order_status) THEN
        PERFORM astro_private.settle_order_reservations(NEW.company_id, NEW.id, true);
    ELSIF NEW.status IN ('cancelled'::public.order_status, 'returned'::public.order_status) THEN
        PERFORM astro_private.settle_order_reservations(NEW.company_id, NEW.id, false);
    END IF;

    RETURN NULL;
END;
$function$;

CREATE FUNCTION astro_private.guard_order_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
    IF auth.uid() IS NOT NULL
       AND OLD.status IN (
            'shipped'::public.order_status,
            'delivered'::public.order_status,
            'returned'::public.order_status
       ) THEN
        RAISE EXCEPTION 'An order that has left stock cannot be deleted'
            USING ERRCODE = '23514';
    END IF;

    PERFORM astro_private.settle_order_reservations(OLD.company_id, OLD.id, false);

    RETURN OLD;
END;
$function$;

ALTER FUNCTION astro_private.settle_order_reservations(uuid, uuid, boolean) OWNER TO postgres;
ALTER FUNCTION astro_private.guard_order_update() OWNER TO postgres;
ALTER FUNCTION astro_private.settle_stock_on_order_status() OWNER TO postgres;
ALTER FUNCTION astro_private.guard_order_delete() OWNER TO postgres;
REVOKE ALL ON FUNCTION
    astro_private.settle_order_reservations(uuid, uuid, boolean),
    astro_private.guard_order_update(),
    astro_private.settle_stock_on_order_status(),
    astro_private.guard_order_delete()
FROM PUBLIC, anon, authenticated;

-- Named to run after orders_guard_native, which protects imported orders.
CREATE TRIGGER orders_guard_status_and_total
    BEFORE UPDATE ON public.orders
    FOR EACH ROW EXECUTE FUNCTION astro_private.guard_order_update();

CREATE TRIGGER orders_settle_stock_on_status
    AFTER UPDATE OF status ON public.orders
    FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION astro_private.settle_stock_on_order_status();

CREATE TRIGGER orders_guard_order_delete
    BEFORE DELETE ON public.orders
    FOR EACH ROW EXECUTE FUNCTION astro_private.guard_order_delete();

-- Same signature and permission checks. New: no zero changes, no hand-written
-- reservation, release or sale entries, and never below the reserved quantity.
CREATE OR REPLACE FUNCTION public.adjust_inventory_stock(
    p_company_id uuid,
    p_variant_id uuid,
    p_location_id uuid DEFAULT NULL,
    p_delta integer DEFAULT 0,
    p_movement_type public.inventory_movement_type DEFAULT 'adjustment',
    p_notes text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_balance_id uuid;
    v_on_hand integer;
    v_reserved integer;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication is required'
            USING ERRCODE = '42501';
    END IF;

    IF NOT astro_private.lock_module_access(
        p_company_id,
        'inventory'::public.app_module,
        'write'
    ) THEN
        RAISE EXCEPTION 'Inventory write permission is required'
            USING ERRCODE = '42501';
    END IF;

    IF NOT astro_private.lock_operational_scope(p_company_id, p_location_id) THEN
        RAISE EXCEPTION 'Access to this location scope is denied'
            USING ERRCODE = '42501';
    END IF;

    IF p_delta IS NULL OR p_delta = 0 THEN
        RAISE EXCEPTION 'Stock change must not be zero'
            USING ERRCODE = '22023';
    END IF;

    IF p_movement_type IS NULL OR p_movement_type IN (
        'reservation'::public.inventory_movement_type,
        'release'::public.inventory_movement_type,
        'sale'::public.inventory_movement_type
    ) THEN
        RAISE EXCEPTION 'This movement type is recorded only by orders'
            USING ERRCODE = '22023';
    END IF;

    IF p_location_id IS NULL THEN
        INSERT INTO public.inventory_balances (company_id, variant_id, location_id, on_hand)
        VALUES (p_company_id, p_variant_id, NULL, 0)
        ON CONFLICT (company_id, variant_id) WHERE location_id IS NULL DO NOTHING;
    ELSE
        INSERT INTO public.inventory_balances (company_id, variant_id, location_id, on_hand)
        VALUES (p_company_id, p_variant_id, p_location_id, 0)
        ON CONFLICT (company_id, variant_id, location_id) WHERE location_id IS NOT NULL DO NOTHING;
    END IF;

    SELECT b.id, b.on_hand, b.reserved
    INTO v_balance_id, v_on_hand, v_reserved
    FROM public.inventory_balances AS b
    WHERE b.company_id = p_company_id
      AND b.variant_id = p_variant_id
      AND b.location_id IS NOT DISTINCT FROM p_location_id
    FOR UPDATE;

    IF v_on_hand + p_delta < 0 THEN
        RAISE EXCEPTION 'Insufficient stock on hand'
            USING ERRCODE = '23514';
    END IF;

    IF v_on_hand + p_delta < v_reserved THEN
        RAISE EXCEPTION 'Stock cannot drop below the % units reserved for open orders', v_reserved
            USING ERRCODE = '23514';
    END IF;

    UPDATE public.inventory_balances
    SET on_hand = on_hand + p_delta
    WHERE id = v_balance_id;

    INSERT INTO public.inventory_movements (
        company_id, variant_id, location_id, movement_type,
        quantity_delta, reference_type, reference_id, notes, created_by
    )
    VALUES (
        p_company_id, p_variant_id, p_location_id, p_movement_type,
        p_delta, 'balance', v_balance_id, p_notes, v_user_id
    );

    RETURN v_balance_id;
END;
$function$;

COMMIT;
