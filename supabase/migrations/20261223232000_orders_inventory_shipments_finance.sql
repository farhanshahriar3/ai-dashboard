BEGIN;

-- Phase 4: Customers, Orders, Inventory, Shipments (Courier/COD), Payments & Expenses.
-- Supports both online-only (location_id IS NULL) and multi-branch/warehouse operations.

CREATE TYPE public.order_status AS ENUM (
    'pending',
    'confirmed',
    'packed',
    'shipped',
    'delivered',
    'cancelled',
    'returned'
);

CREATE TYPE public.payment_status AS ENUM (
    'unpaid',
    'partial',
    'paid',
    'refunded'
);

CREATE TYPE public.payment_method AS ENUM (
    'cod',
    'cash',
    'card',
    'bank_transfer',
    'mobile_wallet',
    'other'
);

CREATE TYPE public.shipment_status AS ENUM (
    'pending',
    'picked_up',
    'in_transit',
    'delivered',
    'returned',
    'failed'
);

CREATE TYPE public.inventory_movement_type AS ENUM (
    'initial',
    'purchase',
    'sale',
    'reservation',
    'release',
    'adjustment',
    'transfer_in',
    'transfer_out',
    'return_restock'
);

REVOKE ALL ON TYPE
    public.order_status,
    public.payment_status,
    public.payment_method,
    public.shipment_status,
    public.inventory_movement_type
FROM PUBLIC, anon;

GRANT USAGE ON TYPE
    public.order_status,
    public.payment_status,
    public.payment_method,
    public.shipment_status,
    public.inventory_movement_type
TO authenticated;

-- Read-safe operational scope helper: owner/admin/accountant or company_wide member,
-- or location_scoped member with explicit access to the record's location_id.
CREATE FUNCTION astro_private.has_operational_scope(
    p_company_id uuid,
    p_location_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
    SELECT astro_private.has_company_role(
        p_company_id,
        ARRAY['owner', 'admin', 'accountant']::public.company_role[]
    )
    OR astro_private.has_company_wide_access(p_company_id)
    OR (
        p_location_id IS NOT NULL
        AND astro_private.has_explicit_location_access(p_company_id, p_location_id)
    );
$function$;

ALTER FUNCTION astro_private.has_operational_scope(uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.has_operational_scope(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.has_operational_scope(uuid, uuid)
    TO authenticated;

-- Write-time operational scope helper (VOLATILE, acquires FOR SHARE locks).
CREATE FUNCTION astro_private.lock_operational_scope(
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
    v_role public.company_role;
    v_scope public.member_access_scope;
BEGIN
    IF auth.uid() IS NULL OR p_company_id IS NULL THEN
        RETURN false;
    END IF;

    SELECT cm.role, cm.access_scope
    INTO v_role, v_scope
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = auth.uid()
      AND cm.status = 'active'::public.company_member_status
    FOR SHARE;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    IF v_role IN (
        'owner'::public.company_role,
        'admin'::public.company_role,
        'accountant'::public.company_role
    ) OR v_scope = 'company_wide'::public.member_access_scope THEN
        RETURN true;
    END IF;

    IF p_location_id IS NULL THEN
        RETURN false;
    END IF;

    RETURN astro_private.lock_explicit_location_access(p_company_id, p_location_id);
END;
$function$;

ALTER FUNCTION astro_private.lock_operational_scope(uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.lock_operational_scope(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.lock_operational_scope(uuid, uuid)
    TO authenticated;

-- 1. Customers
CREATE TABLE public.customers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    full_name text NOT NULL CHECK (length(btrim(full_name)) > 0),
    phone text,
    email text,
    address text,
    city text,
    notes text,
    data_origin public.data_origin NOT NULL DEFAULT 'native',
    external_id text,
    sync_status public.sync_status NOT NULL DEFAULT 'none',
    last_synced_at timestamptz,
    created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT customers_company_id_id_key UNIQUE (company_id, id)
);

CREATE INDEX customers_company_created_idx
    ON public.customers (company_id, created_at DESC);

CREATE TRIGGER customers_set_updated_at
    BEFORE UPDATE ON public.customers
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

CREATE TRIGGER customers_guard_native
    BEFORE UPDATE OR DELETE ON public.customers
    FOR EACH ROW EXECUTE FUNCTION astro_private.guard_native_record_mutation();

-- 2. Orders (location_id & sales_channel_id are both optional)
CREATE TABLE public.orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    location_id uuid,
    sales_channel_id uuid,
    customer_id uuid,
    order_number text NOT NULL CHECK (length(btrim(order_number)) > 0),
    status public.order_status NOT NULL DEFAULT 'pending',
    payment_status public.payment_status NOT NULL DEFAULT 'unpaid',
    payment_method public.payment_method NOT NULL DEFAULT 'cod',
    subtotal numeric NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
    discount_amount numeric NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
    delivery_charge numeric NOT NULL DEFAULT 0 CHECK (delivery_charge >= 0),
    total_amount numeric NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    currency text NOT NULL DEFAULT 'USD' CHECK (currency ~ '^[A-Z]{3}$'),
    notes text,
    ordered_at timestamptz NOT NULL DEFAULT now(),
    data_origin public.data_origin NOT NULL DEFAULT 'native',
    external_id text,
    sync_status public.sync_status NOT NULL DEFAULT 'none',
    last_synced_at timestamptz,
    created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT orders_company_id_id_key UNIQUE (company_id, id),
    CONSTRAINT orders_company_order_number_key UNIQUE (company_id, order_number),
    CONSTRAINT orders_location_same_company_fk
        FOREIGN KEY (company_id, location_id)
        REFERENCES public.locations (company_id, id)
        ON DELETE SET NULL (location_id),
    CONSTRAINT orders_channel_same_company_fk
        FOREIGN KEY (company_id, sales_channel_id)
        REFERENCES public.sales_channels (company_id, id)
        ON DELETE SET NULL (sales_channel_id),
    CONSTRAINT orders_customer_same_company_fk
        FOREIGN KEY (company_id, customer_id)
        REFERENCES public.customers (company_id, id)
        ON DELETE SET NULL (customer_id)
);

CREATE INDEX orders_company_ordered_at_idx
    ON public.orders (company_id, ordered_at DESC);
CREATE INDEX orders_company_status_idx
    ON public.orders (company_id, status);

CREATE TRIGGER orders_set_updated_at
    BEFORE UPDATE ON public.orders
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

CREATE TRIGGER orders_guard_native
    BEFORE UPDATE OR DELETE ON public.orders
    FOR EACH ROW EXECUTE FUNCTION astro_private.guard_native_record_mutation();

-- 3. Order Items
CREATE TABLE public.order_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    order_id uuid NOT NULL,
    variant_id uuid,
    item_title text NOT NULL CHECK (length(btrim(item_title)) > 0),
    sku text,
    quantity integer NOT NULL CHECK (quantity > 0),
    unit_price numeric NOT NULL CHECK (unit_price >= 0),
    unit_cost numeric NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
    line_total numeric NOT NULL CHECK (line_total >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT order_items_order_same_company_fk
        FOREIGN KEY (company_id, order_id)
        REFERENCES public.orders (company_id, id)
        ON DELETE CASCADE,
    CONSTRAINT order_items_variant_same_company_fk
        FOREIGN KEY (company_id, variant_id)
        REFERENCES public.product_variants (company_id, id)
        ON DELETE SET NULL (variant_id)
);

CREATE INDEX order_items_company_order_idx
    ON public.order_items (company_id, order_id);

-- 4. Inventory Balances (location_id NULL = virtual/central pool)
CREATE TABLE public.inventory_balances (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    variant_id uuid NOT NULL,
    location_id uuid,
    on_hand integer NOT NULL DEFAULT 0 CHECK (on_hand >= 0),
    reserved integer NOT NULL DEFAULT 0 CHECK (reserved >= 0),
    low_stock_threshold integer NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT inventory_balances_variant_same_company_fk
        FOREIGN KEY (company_id, variant_id)
        REFERENCES public.product_variants (company_id, id)
        ON DELETE CASCADE,
    CONSTRAINT inventory_balances_location_same_company_fk
        FOREIGN KEY (company_id, location_id)
        REFERENCES public.locations (company_id, id)
        ON DELETE CASCADE
);

CREATE UNIQUE INDEX inventory_balances_virtual_key
    ON public.inventory_balances (company_id, variant_id)
    WHERE location_id IS NULL;

CREATE UNIQUE INDEX inventory_balances_location_key
    ON public.inventory_balances (company_id, variant_id, location_id)
    WHERE location_id IS NOT NULL;

CREATE TRIGGER inventory_balances_set_updated_at
    BEFORE UPDATE ON public.inventory_balances
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

-- 5. Inventory Movements (immutable ledger)
CREATE TABLE public.inventory_movements (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    variant_id uuid NOT NULL,
    location_id uuid,
    movement_type public.inventory_movement_type NOT NULL,
    quantity_delta integer NOT NULL,
    reference_type text,
    reference_id uuid,
    notes text,
    created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT inventory_movements_variant_same_company_fk
        FOREIGN KEY (company_id, variant_id)
        REFERENCES public.product_variants (company_id, id)
        ON DELETE CASCADE,
    CONSTRAINT inventory_movements_location_same_company_fk
        FOREIGN KEY (company_id, location_id)
        REFERENCES public.locations (company_id, id)
        ON DELETE SET NULL (location_id)
);

CREATE INDEX inventory_movements_company_variant_idx
    ON public.inventory_movements (company_id, variant_id, created_at DESC);

-- 6. Shipments (Courier & COD tracking)
CREATE TABLE public.shipments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    order_id uuid NOT NULL,
    courier_name text NOT NULL CHECK (length(btrim(courier_name)) > 0),
    tracking_number text,
    status public.shipment_status NOT NULL DEFAULT 'pending',
    cod_amount numeric NOT NULL DEFAULT 0 CHECK (cod_amount >= 0),
    delivery_fee numeric NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
    shipped_at timestamptz,
    delivered_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT shipments_order_same_company_fk
        FOREIGN KEY (company_id, order_id)
        REFERENCES public.orders (company_id, id)
        ON DELETE CASCADE
);

CREATE INDEX shipments_company_order_idx
    ON public.shipments (company_id, order_id);

CREATE TRIGGER shipments_set_updated_at
    BEFORE UPDATE ON public.shipments
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

-- 7. Payments
CREATE TABLE public.payments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    order_id uuid NOT NULL,
    amount numeric NOT NULL CHECK (amount >= 0),
    currency text NOT NULL DEFAULT 'USD' CHECK (currency ~ '^[A-Z]{3}$'),
    payment_method public.payment_method NOT NULL,
    reference text,
    paid_at timestamptz NOT NULL DEFAULT now(),
    data_origin public.data_origin NOT NULL DEFAULT 'native',
    external_id text,
    sync_status public.sync_status NOT NULL DEFAULT 'none',
    last_synced_at timestamptz,
    created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT payments_order_same_company_fk
        FOREIGN KEY (company_id, order_id)
        REFERENCES public.orders (company_id, id)
        ON DELETE CASCADE
);

CREATE INDEX payments_company_order_idx
    ON public.payments (company_id, order_id);

-- 8. Expenses (Ad spend, packaging, rent, courier fees, etc.)
CREATE TABLE public.expenses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    location_id uuid,
    sales_channel_id uuid,
    category text NOT NULL CHECK (length(btrim(category)) > 0),
    description text,
    amount numeric NOT NULL CHECK (amount >= 0),
    currency text NOT NULL DEFAULT 'USD' CHECK (currency ~ '^[A-Z]{3}$'),
    incurred_on date NOT NULL DEFAULT CURRENT_DATE,
    data_origin public.data_origin NOT NULL DEFAULT 'native',
    external_id text,
    sync_status public.sync_status NOT NULL DEFAULT 'none',
    last_synced_at timestamptz,
    created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT expenses_location_same_company_fk
        FOREIGN KEY (company_id, location_id)
        REFERENCES public.locations (company_id, id)
        ON DELETE SET NULL (location_id),
    CONSTRAINT expenses_channel_same_company_fk
        FOREIGN KEY (company_id, sales_channel_id)
        REFERENCES public.sales_channels (company_id, id)
        ON DELETE SET NULL (sales_channel_id)
);

CREATE INDEX expenses_company_incurred_idx
    ON public.expenses (company_id, incurred_on DESC);

CREATE TRIGGER expenses_set_updated_at
    BEFORE UPDATE ON public.expenses
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

CREATE TRIGGER expenses_guard_native
    BEFORE UPDATE OR DELETE ON public.expenses
    FOR EACH ROW EXECUTE FUNCTION astro_private.guard_native_record_mutation();

-- Atomic Stock Adjustment RPC
CREATE FUNCTION public.adjust_inventory_stock(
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

    IF p_location_id IS NULL THEN
        INSERT INTO public.inventory_balances (company_id, variant_id, location_id, on_hand)
        VALUES (p_company_id, p_variant_id, NULL, 0)
        ON CONFLICT (company_id, variant_id) WHERE location_id IS NULL DO NOTHING;

        SELECT id, on_hand
        INTO v_balance_id, v_on_hand
        FROM public.inventory_balances
        WHERE company_id = p_company_id
          AND variant_id = p_variant_id
          AND location_id IS NULL
        FOR UPDATE;
    ELSE
        INSERT INTO public.inventory_balances (company_id, variant_id, location_id, on_hand)
        VALUES (p_company_id, p_variant_id, p_location_id, 0)
        ON CONFLICT (company_id, variant_id, location_id) WHERE location_id IS NOT NULL DO NOTHING;

        SELECT id, on_hand
        INTO v_balance_id, v_on_hand
        FROM public.inventory_balances
        WHERE company_id = p_company_id
          AND variant_id = p_variant_id
          AND location_id = p_location_id
        FOR UPDATE;
    END IF;

    IF v_on_hand + p_delta < 0 THEN
        RAISE EXCEPTION 'Insufficient stock on hand'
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

ALTER FUNCTION public.adjust_inventory_stock(
    uuid, uuid, uuid, integer, public.inventory_movement_type, text
) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.adjust_inventory_stock(
    uuid, uuid, uuid, integer, public.inventory_movement_type, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_inventory_stock(
    uuid, uuid, uuid, integer, public.inventory_movement_type, text
) TO authenticated;

-- Atomic Order Creation & Deterministic Stock Reservation RPC
CREATE FUNCTION public.create_order_with_items(
    p_company_id uuid,
    p_customer_id uuid DEFAULT NULL,
    p_sales_channel_id uuid DEFAULT NULL,
    p_location_id uuid DEFAULT NULL,
    p_payment_method public.payment_method DEFAULT 'cod',
    p_discount_amount numeric DEFAULT 0,
    p_delivery_charge numeric DEFAULT 0,
    p_notes text DEFAULT NULL,
    p_items jsonb DEFAULT '[]'::jsonb,
    p_reserve_stock boolean DEFAULT true
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_currency text;
    v_order_id uuid;
    v_order_number text;
    v_subtotal numeric := 0;
    v_total numeric := 0;
    v_item record;
    v_variant record;
    v_balance record;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication is required'
            USING ERRCODE = '42501';
    END IF;

    IF NOT astro_private.lock_module_access(
        p_company_id,
        'orders'::public.app_module,
        'write'
    ) THEN
        RAISE EXCEPTION 'Orders write permission is required'
            USING ERRCODE = '42501';
    END IF;

    IF NOT astro_private.lock_operational_scope(p_company_id, p_location_id) THEN
        RAISE EXCEPTION 'Access to this location scope is denied'
            USING ERRCODE = '42501';
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'At least one order item is required'
            USING ERRCODE = '22023';
    END IF;

    SELECT c.default_currency
    INTO v_currency
    FROM public.companies AS c
    WHERE c.id = p_company_id;

    v_order_number := 'ORD-' || to_char(pg_catalog.now(), 'YYYYMMDD-HH24MISS') || '-' || substr(gen_random_uuid()::text, 1, 6);

    INSERT INTO public.orders (
        company_id, location_id, sales_channel_id, customer_id,
        order_number, status, payment_status, payment_method,
        subtotal, discount_amount, delivery_charge, total_amount,
        currency, notes, created_by
    )
    VALUES (
        p_company_id, p_location_id, p_sales_channel_id, p_customer_id,
        v_order_number, 'confirmed'::public.order_status,
        'unpaid'::public.payment_status, p_payment_method,
        0, COALESCE(p_discount_amount, 0), COALESCE(p_delivery_charge, 0), 0,
        COALESCE(v_currency, 'USD'), p_notes, v_user_id
    )
    RETURNING id INTO v_order_id;

    -- Process items in deterministic variant_id order to prevent inventory deadlocks.
    FOR v_item IN
        SELECT
            (elem->>'variant_id')::uuid AS variant_id,
            COALESCE((elem->>'quantity')::integer, 1) AS quantity,
            (elem->>'unit_price')::numeric AS override_price,
            elem->>'item_title' AS override_title
        FROM jsonb_array_elements(p_items) AS elem
        ORDER BY (elem->>'variant_id')::uuid NULLS LAST
    LOOP
        IF v_item.quantity <= 0 THEN
            RAISE EXCEPTION 'Order item quantity must be positive'
                USING ERRCODE = '22023';
        END IF;

        IF v_item.variant_id IS NOT NULL THEN
            SELECT pv.id, pv.title, pv.sku, pv.selling_price, pv.cost_price
            INTO v_variant
            FROM public.product_variants AS pv
            WHERE pv.company_id = p_company_id
              AND pv.id = v_item.variant_id;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'Product variant not found in company'
                    USING ERRCODE = '23503';
            END IF;

            IF p_reserve_stock THEN
                IF p_location_id IS NULL THEN
                    SELECT id, on_hand, reserved
                    INTO v_balance
                    FROM public.inventory_balances
                    WHERE company_id = p_company_id
                      AND variant_id = v_item.variant_id
                      AND location_id IS NULL
                    FOR UPDATE;
                ELSE
                    SELECT id, on_hand, reserved
                    INTO v_balance
                    FROM public.inventory_balances
                    WHERE company_id = p_company_id
                      AND variant_id = v_item.variant_id
                      AND location_id = p_location_id
                    FOR UPDATE;
                END IF;

                IF FOUND THEN
                    IF (v_balance.on_hand - v_balance.reserved) < v_item.quantity THEN
                        RAISE EXCEPTION 'Insufficient available stock for SKU %', v_variant.sku
                            USING ERRCODE = '23514';
                    END IF;

                    UPDATE public.inventory_balances
                    SET reserved = reserved + v_item.quantity
                    WHERE id = v_balance.id;

                    INSERT INTO public.inventory_movements (
                        company_id, variant_id, location_id, movement_type,
                        quantity_delta, reference_type, reference_id, created_by
                    )
                    VALUES (
                        p_company_id, v_item.variant_id, p_location_id,
                        'reservation'::public.inventory_movement_type,
                        -v_item.quantity, 'order', v_order_id, v_user_id
                    );
                END IF;
            END IF;

            INSERT INTO public.order_items (
                company_id, order_id, variant_id, item_title, sku,
                quantity, unit_price, unit_cost, line_total
            )
            VALUES (
                p_company_id,
                v_order_id,
                v_variant.id,
                COALESCE(v_item.override_title, v_variant.title),
                v_variant.sku,
                v_item.quantity,
                COALESCE(v_item.override_price, v_variant.selling_price),
                v_variant.cost_price,
                v_item.quantity * COALESCE(v_item.override_price, v_variant.selling_price)
            );

            v_subtotal := v_subtotal + (v_item.quantity * COALESCE(v_item.override_price, v_variant.selling_price));
        ELSE
            INSERT INTO public.order_items (
                company_id, order_id, variant_id, item_title, sku,
                quantity, unit_price, unit_cost, line_total
            )
            VALUES (
                p_company_id,
                v_order_id,
                NULL,
                COALESCE(v_item.override_title, 'Custom Item'),
                NULL,
                v_item.quantity,
                COALESCE(v_item.override_price, 0),
                0,
                v_item.quantity * COALESCE(v_item.override_price, 0)
            );

            v_subtotal := v_subtotal + (v_item.quantity * COALESCE(v_item.override_price, 0));
        END IF;
    END LOOP;

    v_total := GREATEST(0, v_subtotal - COALESCE(p_discount_amount, 0) + COALESCE(p_delivery_charge, 0));

    UPDATE public.orders
    SET subtotal = v_subtotal,
        total_amount = v_total
    WHERE id = v_order_id;

    RETURN v_order_id;
END;
$function$;

ALTER FUNCTION public.create_order_with_items(
    uuid, uuid, uuid, uuid, public.payment_method, numeric, numeric, text, jsonb, boolean
) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.create_order_with_items(
    uuid, uuid, uuid, uuid, public.payment_method, numeric, numeric, text, jsonb, boolean
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_order_with_items(
    uuid, uuid, uuid, uuid, public.payment_method, numeric, numeric, text, jsonb, boolean
) TO authenticated;

-- Enable RLS on all Phase 4 tables
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

-- Customers RLS
CREATE POLICY customers_select_authorized ON public.customers FOR SELECT TO authenticated
    USING (astro_private.has_module_access(company_id, 'customers'::public.app_module, 'read')
        OR astro_private.has_module_access(company_id, 'orders'::public.app_module, 'read'));
CREATE POLICY customers_insert_authorized ON public.customers FOR INSERT TO authenticated
    WITH CHECK (astro_private.lock_module_access(company_id, 'customers'::public.app_module, 'write')
        OR astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'write'));
CREATE POLICY customers_update_authorized ON public.customers FOR UPDATE TO authenticated
    USING (astro_private.lock_module_access(company_id, 'customers'::public.app_module, 'write'))
    WITH CHECK (astro_private.lock_module_access(company_id, 'customers'::public.app_module, 'write'));
CREATE POLICY customers_delete_authorized ON public.customers FOR DELETE TO authenticated
    USING (astro_private.lock_module_access(company_id, 'customers'::public.app_module, 'delete'));

-- Orders RLS
CREATE POLICY orders_select_authorized ON public.orders FOR SELECT TO authenticated
    USING ((astro_private.has_module_access(company_id, 'orders'::public.app_module, 'read')
            OR astro_private.has_module_access(company_id, 'finance'::public.app_module, 'read'))
        AND astro_private.has_operational_scope(company_id, location_id));
CREATE POLICY orders_insert_authorized ON public.orders FOR INSERT TO authenticated
    WITH CHECK (astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'write')
        AND astro_private.lock_operational_scope(company_id, location_id));
CREATE POLICY orders_update_authorized ON public.orders FOR UPDATE TO authenticated
    USING (astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'write')
        AND astro_private.lock_operational_scope(company_id, location_id))
    WITH CHECK (astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'write')
        AND astro_private.lock_operational_scope(company_id, location_id));
CREATE POLICY orders_delete_authorized ON public.orders FOR DELETE TO authenticated
    USING (astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'delete')
        AND astro_private.lock_operational_scope(company_id, location_id));

-- Order Items RLS (scoped by parent order)
CREATE POLICY order_items_select_authorized ON public.order_items FOR SELECT TO authenticated
    USING (astro_private.has_module_access(company_id, 'orders'::public.app_module, 'read')
        OR astro_private.has_module_access(company_id, 'finance'::public.app_module, 'read'));
CREATE POLICY order_items_insert_authorized ON public.order_items FOR INSERT TO authenticated
    WITH CHECK (astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'write'));
CREATE POLICY order_items_delete_authorized ON public.order_items FOR DELETE TO authenticated
    USING (astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'delete'));

-- Inventory Balances & Movements RLS
CREATE POLICY inventory_balances_select_authorized ON public.inventory_balances FOR SELECT TO authenticated
    USING ((astro_private.has_module_access(company_id, 'inventory'::public.app_module, 'read')
            OR astro_private.has_module_access(company_id, 'orders'::public.app_module, 'read'))
        AND astro_private.has_operational_scope(company_id, location_id));
CREATE POLICY inventory_movements_select_authorized ON public.inventory_movements FOR SELECT TO authenticated
    USING (astro_private.has_module_access(company_id, 'inventory'::public.app_module, 'read')
        AND astro_private.has_operational_scope(company_id, location_id));

-- Shipments RLS
CREATE POLICY shipments_select_authorized ON public.shipments FOR SELECT TO authenticated
    USING (astro_private.has_module_access(company_id, 'orders'::public.app_module, 'read'));
CREATE POLICY shipments_insert_authorized ON public.shipments FOR INSERT TO authenticated
    WITH CHECK (astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'write'));
CREATE POLICY shipments_update_authorized ON public.shipments FOR UPDATE TO authenticated
    USING (astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'write'))
    WITH CHECK (astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'write'));

-- Payments RLS
CREATE POLICY payments_select_authorized ON public.payments FOR SELECT TO authenticated
    USING (astro_private.has_module_access(company_id, 'finance'::public.app_module, 'read')
        OR astro_private.has_module_access(company_id, 'orders'::public.app_module, 'read'));
CREATE POLICY payments_insert_authorized ON public.payments FOR INSERT TO authenticated
    WITH CHECK (astro_private.lock_module_access(company_id, 'finance'::public.app_module, 'write')
        OR astro_private.lock_module_access(company_id, 'orders'::public.app_module, 'write'));

-- Expenses RLS
CREATE POLICY expenses_select_authorized ON public.expenses FOR SELECT TO authenticated
    USING ((astro_private.has_module_access(company_id, 'finance'::public.app_module, 'read')
            OR astro_private.has_company_role(company_id, ARRAY['accountant']::public.company_role[]))
        AND astro_private.has_operational_scope(company_id, location_id));
CREATE POLICY expenses_insert_authorized ON public.expenses FOR INSERT TO authenticated
    WITH CHECK ((astro_private.lock_module_access(company_id, 'finance'::public.app_module, 'write')
            OR astro_private.lock_company_role(company_id, ARRAY['accountant']::public.company_role[]))
        AND astro_private.lock_operational_scope(company_id, location_id));
CREATE POLICY expenses_update_authorized ON public.expenses FOR UPDATE TO authenticated
    USING ((astro_private.lock_module_access(company_id, 'finance'::public.app_module, 'write')
            OR astro_private.lock_company_role(company_id, ARRAY['accountant']::public.company_role[]))
        AND astro_private.lock_operational_scope(company_id, location_id))
    WITH CHECK ((astro_private.lock_module_access(company_id, 'finance'::public.app_module, 'write')
            OR astro_private.lock_company_role(company_id, ARRAY['accountant']::public.company_role[]))
        AND astro_private.lock_operational_scope(company_id, location_id));
CREATE POLICY expenses_delete_authorized ON public.expenses FOR DELETE TO authenticated
    USING (astro_private.lock_module_access(company_id, 'finance'::public.app_module, 'delete')
        AND astro_private.lock_operational_scope(company_id, location_id));

-- Least-privilege table grants
REVOKE ALL ON TABLE
    public.customers,
    public.orders,
    public.order_items,
    public.inventory_balances,
    public.inventory_movements,
    public.shipments,
    public.payments,
    public.expenses
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.customers TO authenticated;
GRANT INSERT (company_id, full_name, phone, email, address, city, notes) ON TABLE public.customers TO authenticated;
GRANT UPDATE (full_name, phone, email, address, city, notes) ON TABLE public.customers TO authenticated;
GRANT DELETE ON TABLE public.customers TO authenticated;

GRANT SELECT ON TABLE public.orders TO authenticated;
GRANT UPDATE (status, payment_status, discount_amount, delivery_charge, notes) ON TABLE public.orders TO authenticated;
GRANT DELETE ON TABLE public.orders TO authenticated;

GRANT SELECT ON TABLE public.order_items TO authenticated;
GRANT SELECT ON TABLE public.inventory_balances TO authenticated;
GRANT SELECT ON TABLE public.inventory_movements TO authenticated;

GRANT SELECT ON TABLE public.shipments TO authenticated;
GRANT INSERT (company_id, order_id, courier_name, tracking_number, status, cod_amount, delivery_fee, shipped_at, delivered_at)
    ON TABLE public.shipments TO authenticated;
GRANT UPDATE (courier_name, tracking_number, status, cod_amount, delivery_fee, shipped_at, delivered_at)
    ON TABLE public.shipments TO authenticated;

GRANT SELECT ON TABLE public.payments TO authenticated;
GRANT INSERT (company_id, order_id, amount, currency, payment_method, reference, paid_at)
    ON TABLE public.payments TO authenticated;

GRANT SELECT ON TABLE public.expenses TO authenticated;
GRANT INSERT (company_id, location_id, sales_channel_id, category, description, amount, currency, incurred_on)
    ON TABLE public.expenses TO authenticated;
GRANT UPDATE (location_id, sales_channel_id, category, description, amount, currency, incurred_on)
    ON TABLE public.expenses TO authenticated;
GRANT DELETE ON TABLE public.expenses TO authenticated;

COMMIT;
