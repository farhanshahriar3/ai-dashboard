BEGIN;

-- Phase 3: Sales Channels, Categories, Products, and Product Variants.
-- Introduces unified data-origin provenance and module-scoped RLS.

CREATE TYPE public.sales_channel_type AS ENUM (
    'facebook_page',
    'instagram',
    'whatsapp',
    'website',
    'marketplace',
    'pos',
    'manual',
    'other'
);

CREATE TYPE public.data_origin AS ENUM (
    'native',
    'imported',
    'synced'
);

CREATE TYPE public.sync_status AS ENUM (
    'none',
    'synced',
    'pending_push',
    'conflict',
    'error'
);

REVOKE ALL ON TYPE public.sales_channel_type FROM PUBLIC, anon;
REVOKE ALL ON TYPE public.data_origin FROM PUBLIC, anon;
REVOKE ALL ON TYPE public.sync_status FROM PUBLIC, anon;
GRANT USAGE ON TYPE public.sales_channel_type TO authenticated;
GRANT USAGE ON TYPE public.data_origin TO authenticated;
GRANT USAGE ON TYPE public.sync_status TO authenticated;

-- Protect identity and prevent authenticated users from mutating imported records.
CREATE FUNCTION astro_private.guard_native_record_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.company_id IS DISTINCT FROM OLD.company_id
           OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
            RAISE EXCEPTION 'Record identity cannot be changed'
                USING ERRCODE = '42501';
        END IF;

        IF auth.uid() IS NOT NULL THEN
            IF OLD.data_origin = 'imported'::public.data_origin THEN
                RAISE EXCEPTION 'Imported external records cannot be modified directly'
                    USING ERRCODE = '42501';
            END IF;
            IF NEW.data_origin IS DISTINCT FROM OLD.data_origin THEN
                RAISE EXCEPTION 'Record data_origin cannot be changed'
                    USING ERRCODE = '42501';
            END IF;
        END IF;

        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        IF auth.uid() IS NOT NULL
           AND OLD.data_origin = 'imported'::public.data_origin THEN
            RAISE EXCEPTION 'Imported external records cannot be deleted directly'
                USING ERRCODE = '42501';
        END IF;

        RETURN OLD;
    END IF;

    RETURN NULL;
END;
$function$;

ALTER FUNCTION astro_private.guard_native_record_mutation() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.guard_native_record_mutation()
    FROM PUBLIC, anon, authenticated;

-- 1. Sales Channels (Facebook Page, Instagram, Website, POS, etc. — never a location)
CREATE TABLE public.sales_channels (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    default_location_id uuid,
    name text NOT NULL CHECK (length(btrim(name)) > 0),
    channel_type public.sales_channel_type NOT NULL,
    external_handle text,
    is_active boolean NOT NULL DEFAULT true,
    data_origin public.data_origin NOT NULL DEFAULT 'native',
    external_id text,
    sync_status public.sync_status NOT NULL DEFAULT 'none',
    last_synced_at timestamptz,
    created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT sales_channels_company_id_id_key UNIQUE (company_id, id),
    CONSTRAINT sales_channels_location_same_company_fk
        FOREIGN KEY (company_id, default_location_id)
        REFERENCES public.locations (company_id, id)
        ON DELETE SET NULL (default_location_id)
);

CREATE INDEX sales_channels_company_active_idx
    ON public.sales_channels (company_id, is_active);

CREATE TRIGGER sales_channels_set_updated_at
    BEFORE UPDATE ON public.sales_channels
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

CREATE TRIGGER sales_channels_guard_native
    BEFORE UPDATE OR DELETE ON public.sales_channels
    FOR EACH ROW EXECUTE FUNCTION astro_private.guard_native_record_mutation();

-- 2. Categories
CREATE TABLE public.categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    parent_category_id uuid,
    name text NOT NULL CHECK (length(btrim(name)) > 0),
    slug text NOT NULL CHECK (slug = lower(slug) AND slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
    is_active boolean NOT NULL DEFAULT true,
    data_origin public.data_origin NOT NULL DEFAULT 'native',
    external_id text,
    sync_status public.sync_status NOT NULL DEFAULT 'none',
    last_synced_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT categories_company_id_id_key UNIQUE (company_id, id),
    CONSTRAINT categories_company_slug_key UNIQUE (company_id, slug),
    CONSTRAINT categories_parent_not_self CHECK (
        parent_category_id IS NULL OR parent_category_id <> id
    ),
    CONSTRAINT categories_parent_same_company_fk
        FOREIGN KEY (company_id, parent_category_id)
        REFERENCES public.categories (company_id, id)
        ON DELETE SET NULL (parent_category_id)
);

CREATE INDEX categories_company_active_idx
    ON public.categories (company_id, is_active);

CREATE TRIGGER categories_set_updated_at
    BEFORE UPDATE ON public.categories
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

CREATE TRIGGER categories_guard_native
    BEFORE UPDATE OR DELETE ON public.categories
    FOR EACH ROW EXECUTE FUNCTION astro_private.guard_native_record_mutation();

-- 3. Products
CREATE TABLE public.products (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    category_id uuid,
    name text NOT NULL CHECK (length(btrim(name)) > 0),
    sku_prefix text,
    description text,
    has_variants boolean NOT NULL DEFAULT false,
    is_active boolean NOT NULL DEFAULT true,
    data_origin public.data_origin NOT NULL DEFAULT 'native',
    external_id text,
    sync_status public.sync_status NOT NULL DEFAULT 'none',
    last_synced_at timestamptz,
    created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT products_company_id_id_key UNIQUE (company_id, id),
    CONSTRAINT products_category_same_company_fk
        FOREIGN KEY (company_id, category_id)
        REFERENCES public.categories (company_id, id)
        ON DELETE SET NULL (category_id)
);

CREATE INDEX products_company_active_idx
    ON public.products (company_id, is_active);
CREATE INDEX products_company_category_idx
    ON public.products (company_id, category_id)
    WHERE category_id IS NOT NULL;

CREATE TRIGGER products_set_updated_at
    BEFORE UPDATE ON public.products
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

CREATE TRIGGER products_guard_native
    BEFORE UPDATE OR DELETE ON public.products
    FOR EACH ROW EXECUTE FUNCTION astro_private.guard_native_record_mutation();

-- 4. Product Variants (sizes, colors, SKUs, cost & selling prices)
CREATE TABLE public.product_variants (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    product_id uuid NOT NULL,
    sku text NOT NULL CHECK (length(btrim(sku)) > 0),
    title text NOT NULL CHECK (length(btrim(title)) > 0),
    attributes jsonb NOT NULL DEFAULT '{}'::jsonb
        CHECK (jsonb_typeof(attributes) = 'object'),
    cost_price numeric NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
    selling_price numeric NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
    currency text NOT NULL DEFAULT 'USD' CHECK (currency ~ '^[A-Z]{3}$'),
    is_active boolean NOT NULL DEFAULT true,
    data_origin public.data_origin NOT NULL DEFAULT 'native',
    external_id text,
    sync_status public.sync_status NOT NULL DEFAULT 'none',
    last_synced_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT product_variants_company_id_id_key UNIQUE (company_id, id),
    CONSTRAINT product_variants_company_sku_key UNIQUE (company_id, sku),
    CONSTRAINT product_variants_product_same_company_fk
        FOREIGN KEY (company_id, product_id)
        REFERENCES public.products (company_id, id)
        ON DELETE CASCADE
);

CREATE INDEX product_variants_company_product_idx
    ON public.product_variants (company_id, product_id);

CREATE TRIGGER product_variants_set_updated_at
    BEFORE UPDATE ON public.product_variants
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

CREATE TRIGGER product_variants_guard_native
    BEFORE UPDATE OR DELETE ON public.product_variants
    FOR EACH ROW EXECUTE FUNCTION astro_private.guard_native_record_mutation();

-- RLS Policies
ALTER TABLE public.sales_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

-- Sales Channels RLS
CREATE POLICY sales_channels_select_authorized
    ON public.sales_channels FOR SELECT TO authenticated
    USING (
        astro_private.has_module_access(company_id, 'sales'::public.app_module, 'read')
        OR astro_private.has_module_access(company_id, 'orders'::public.app_module, 'read')
    );

CREATE POLICY sales_channels_insert_authorized
    ON public.sales_channels FOR INSERT TO authenticated
    WITH CHECK (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'write')
    );

CREATE POLICY sales_channels_update_authorized
    ON public.sales_channels FOR UPDATE TO authenticated
    USING (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'write')
    )
    WITH CHECK (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'write')
    );

CREATE POLICY sales_channels_delete_authorized
    ON public.sales_channels FOR DELETE TO authenticated
    USING (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'delete')
    );

-- Categories RLS
CREATE POLICY categories_select_authorized
    ON public.categories FOR SELECT TO authenticated
    USING (
        astro_private.has_module_access(company_id, 'sales'::public.app_module, 'read')
        OR astro_private.has_module_access(company_id, 'inventory'::public.app_module, 'read')
        OR astro_private.has_module_access(company_id, 'orders'::public.app_module, 'read')
    );

CREATE POLICY categories_insert_authorized
    ON public.categories FOR INSERT TO authenticated
    WITH CHECK (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'write')
        OR astro_private.lock_module_access(company_id, 'inventory'::public.app_module, 'write')
    );

CREATE POLICY categories_update_authorized
    ON public.categories FOR UPDATE TO authenticated
    USING (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'write')
        OR astro_private.lock_module_access(company_id, 'inventory'::public.app_module, 'write')
    )
    WITH CHECK (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'write')
        OR astro_private.lock_module_access(company_id, 'inventory'::public.app_module, 'write')
    );

CREATE POLICY categories_delete_authorized
    ON public.categories FOR DELETE TO authenticated
    USING (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'delete')
        OR astro_private.lock_module_access(company_id, 'inventory'::public.app_module, 'delete')
    );

-- Products RLS
CREATE POLICY products_select_authorized
    ON public.products FOR SELECT TO authenticated
    USING (
        astro_private.has_module_access(company_id, 'sales'::public.app_module, 'read')
        OR astro_private.has_module_access(company_id, 'inventory'::public.app_module, 'read')
        OR astro_private.has_module_access(company_id, 'orders'::public.app_module, 'read')
    );

CREATE POLICY products_insert_authorized
    ON public.products FOR INSERT TO authenticated
    WITH CHECK (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'write')
        OR astro_private.lock_module_access(company_id, 'inventory'::public.app_module, 'write')
    );

CREATE POLICY products_update_authorized
    ON public.products FOR UPDATE TO authenticated
    USING (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'write')
        OR astro_private.lock_module_access(company_id, 'inventory'::public.app_module, 'write')
    )
    WITH CHECK (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'write')
        OR astro_private.lock_module_access(company_id, 'inventory'::public.app_module, 'write')
    );

CREATE POLICY products_delete_authorized
    ON public.products FOR DELETE TO authenticated
    USING (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'delete')
        OR astro_private.lock_module_access(company_id, 'inventory'::public.app_module, 'delete')
    );

-- Product Variants RLS
CREATE POLICY product_variants_select_authorized
    ON public.product_variants FOR SELECT TO authenticated
    USING (
        astro_private.has_module_access(company_id, 'sales'::public.app_module, 'read')
        OR astro_private.has_module_access(company_id, 'inventory'::public.app_module, 'read')
        OR astro_private.has_module_access(company_id, 'orders'::public.app_module, 'read')
    );

CREATE POLICY product_variants_insert_authorized
    ON public.product_variants FOR INSERT TO authenticated
    WITH CHECK (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'write')
        OR astro_private.lock_module_access(company_id, 'inventory'::public.app_module, 'write')
    );

CREATE POLICY product_variants_update_authorized
    ON public.product_variants FOR UPDATE TO authenticated
    USING (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'write')
        OR astro_private.lock_module_access(company_id, 'inventory'::public.app_module, 'write')
    )
    WITH CHECK (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'write')
        OR astro_private.lock_module_access(company_id, 'inventory'::public.app_module, 'write')
    );

CREATE POLICY product_variants_delete_authorized
    ON public.product_variants FOR DELETE TO authenticated
    USING (
        astro_private.lock_module_access(company_id, 'sales'::public.app_module, 'delete')
        OR astro_private.lock_module_access(company_id, 'inventory'::public.app_module, 'delete')
    );

-- Least-privilege table grants
REVOKE ALL ON TABLE
    public.sales_channels,
    public.categories,
    public.products,
    public.product_variants
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.sales_channels TO authenticated;
GRANT INSERT (company_id, default_location_id, name, channel_type, external_handle, is_active)
    ON TABLE public.sales_channels TO authenticated;
GRANT UPDATE (default_location_id, name, channel_type, external_handle, is_active)
    ON TABLE public.sales_channels TO authenticated;
GRANT DELETE ON TABLE public.sales_channels TO authenticated;

GRANT SELECT ON TABLE public.categories TO authenticated;
GRANT INSERT (company_id, parent_category_id, name, slug, is_active)
    ON TABLE public.categories TO authenticated;
GRANT UPDATE (parent_category_id, name, slug, is_active)
    ON TABLE public.categories TO authenticated;
GRANT DELETE ON TABLE public.categories TO authenticated;

GRANT SELECT ON TABLE public.products TO authenticated;
GRANT INSERT (company_id, category_id, name, sku_prefix, description, has_variants, is_active)
    ON TABLE public.products TO authenticated;
GRANT UPDATE (category_id, name, sku_prefix, description, has_variants, is_active)
    ON TABLE public.products TO authenticated;
GRANT DELETE ON TABLE public.products TO authenticated;

GRANT SELECT ON TABLE public.product_variants TO authenticated;
GRANT INSERT (company_id, product_id, sku, title, attributes, cost_price, selling_price, currency, is_active)
    ON TABLE public.product_variants TO authenticated;
GRANT UPDATE (sku, title, attributes, cost_price, selling_price, currency, is_active)
    ON TABLE public.product_variants TO authenticated;
GRANT DELETE ON TABLE public.product_variants TO authenticated;

COMMIT;
