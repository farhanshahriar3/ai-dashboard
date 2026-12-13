BEGIN;

-- Keep authorization helpers outside PostgREST's default public API schema.
CREATE SCHEMA astro_private AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA astro_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA astro_private TO authenticated;

-- SECURITY DEFINER functions below rely on these objects not being replaceable
-- by untrusted API roles.
REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;

CREATE TYPE public.company_role AS ENUM (
    'owner',
    'admin',
    'manager',
    'accountant',
    'employee'
);

CREATE TYPE public.company_member_status AS ENUM (
    'pending',
    'active',
    'suspended'
);

REVOKE ALL ON TYPE public.company_role FROM PUBLIC, anon;
REVOKE ALL ON TYPE public.company_member_status FROM PUBLIC, anon;
GRANT USAGE ON TYPE public.company_role TO authenticated;
GRANT USAGE ON TYPE public.company_member_status TO authenticated;

CREATE TABLE public.profiles (
    id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    full_name text,
    avatar_url text,
    phone text,
    job_title text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.companies (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL CHECK (length(btrim(name)) > 0),
    slug text NOT NULL UNIQUE
        CHECK (slug = lower(slug) AND slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
    industry text,
    business_size text,
    country text,
    default_currency text NOT NULL DEFAULT 'USD',
    timezone text NOT NULL DEFAULT 'UTC',
    settings jsonb NOT NULL DEFAULT '{}'::jsonb
        CHECK (jsonb_typeof(settings) = 'object'),
    created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.company_members (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    user_id uuid NOT NULL
        REFERENCES public.profiles (id) ON DELETE RESTRICT,
    role public.company_role NOT NULL,
    status public.company_member_status NOT NULL DEFAULT 'pending',
    joined_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, user_id)
);

CREATE INDEX company_members_user_status_company_idx
    ON public.company_members (user_id, status, company_id);
CREATE INDEX company_members_company_status_role_idx
    ON public.company_members (company_id, status, role);
CREATE INDEX companies_created_by_idx
    ON public.companies (created_by)
    WHERE created_by IS NOT NULL;

CREATE FUNCTION astro_private.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
    NEW.updated_at := pg_catalog.now();
    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.set_updated_at() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.set_updated_at() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER profiles_set_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

CREATE TRIGGER companies_set_updated_at
    BEFORE UPDATE ON public.companies
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

CREATE TRIGGER company_members_set_updated_at
    BEFORE UPDATE ON public.company_members
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

CREATE FUNCTION astro_private.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
    -- Create only the identity row; profile fields are intentionally not read
    -- from user-controlled auth metadata during signup.
    INSERT INTO public.profiles (id)
    VALUES (NEW.id)
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.handle_new_auth_user() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.handle_new_auth_user()
    FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created_create_profile
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION astro_private.handle_new_auth_user();

CREATE FUNCTION astro_private.is_active_company_member(p_company_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
    SELECT auth.uid() IS NOT NULL
       AND EXISTS (
            SELECT 1
            FROM public.company_members AS cm
            WHERE cm.company_id = p_company_id
              AND cm.user_id = auth.uid()
              AND cm.status = 'active'::public.company_member_status
       );
$function$;

ALTER FUNCTION astro_private.is_active_company_member(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.is_active_company_member(uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.is_active_company_member(uuid)
    TO authenticated;

CREATE FUNCTION astro_private.has_company_role(
    p_company_id uuid,
    p_roles public.company_role[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
    SELECT auth.uid() IS NOT NULL
       AND EXISTS (
            SELECT 1
            FROM public.company_members AS cm
            WHERE cm.company_id = p_company_id
              AND cm.user_id = auth.uid()
              AND cm.status = 'active'::public.company_member_status
              AND cm.role = ANY (p_roles)
       );
$function$;

ALTER FUNCTION astro_private.has_company_role(uuid, public.company_role[])
    OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.has_company_role(uuid, public.company_role[])
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.has_company_role(uuid, public.company_role[])
    TO authenticated;

-- Serialize ownership changes on the parent company row. The count excludes
-- the row being changed, so concurrent removals cannot both pass the check.
CREATE FUNCTION astro_private.protect_last_active_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_remaining_owners integer;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.company_id IS DISTINCT FROM OLD.company_id
           OR NEW.user_id IS DISTINCT FROM OLD.user_id
           OR NEW.id IS DISTINCT FROM OLD.id THEN
            RAISE EXCEPTION 'Company membership identity cannot be changed'
                USING ERRCODE = '42501';
        END IF;

        IF OLD.role <> 'owner'::public.company_role
           OR OLD.status <> 'active'::public.company_member_status
           OR (NEW.role = 'owner'::public.company_role
               AND NEW.status = 'active'::public.company_member_status) THEN
            RETURN NEW;
        END IF;
    ELSIF TG_OP = 'DELETE' THEN
        IF OLD.role <> 'owner'::public.company_role
           OR OLD.status <> 'active'::public.company_member_status THEN
            RETURN OLD;
        END IF;
    ELSE
        RAISE EXCEPTION 'Unsupported membership operation'
            USING ERRCODE = '0A000';
    END IF;

    PERFORM 1
    FROM public.companies AS c
    WHERE c.id = OLD.company_id
    FOR UPDATE;

    SELECT pg_catalog.count(*)::integer
    INTO v_remaining_owners
    FROM public.company_members AS cm
    WHERE cm.company_id = OLD.company_id
      AND cm.user_id <> OLD.user_id
      AND cm.role = 'owner'::public.company_role
      AND cm.status = 'active'::public.company_member_status;

    IF v_remaining_owners = 0 THEN
        RAISE EXCEPTION 'A company must retain at least one active owner'
            USING ERRCODE = '23514';
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.protect_last_active_owner() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.protect_last_active_owner()
    FROM PUBLIC, anon, authenticated;

CREATE TRIGGER company_members_protect_last_owner
    BEFORE UPDATE OR DELETE ON public.company_members
    FOR EACH ROW EXECUTE FUNCTION astro_private.protect_last_active_owner();

CREATE FUNCTION public.create_company_with_owner(
    p_name text,
    p_slug text,
    p_industry text DEFAULT NULL,
    p_business_size text DEFAULT NULL,
    p_country text DEFAULT NULL,
    p_default_currency text DEFAULT 'USD',
    p_timezone text DEFAULT 'UTC',
    p_settings jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_company_id uuid;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication is required to create a company'
            USING ERRCODE = '42501';
    END IF;

    -- Auth signup normally creates this row through the auth trigger. This
    -- narrow upsert also handles accounts created before that trigger existed.
    INSERT INTO public.profiles (id)
    VALUES (v_user_id)
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.companies (
        name,
        slug,
        industry,
        business_size,
        country,
        default_currency,
        timezone,
        settings,
        created_by
    )
    VALUES (
        p_name,
        p_slug,
        p_industry,
        p_business_size,
        p_country,
        p_default_currency,
        p_timezone,
        p_settings,
        v_user_id
    )
    RETURNING id INTO v_company_id;

    INSERT INTO public.company_members (
        company_id,
        user_id,
        role,
        status,
        joined_at
    )
    VALUES (
        v_company_id,
        v_user_id,
        'owner'::public.company_role,
        'active'::public.company_member_status,
        pg_catalog.now()
    );

    RETURN v_company_id;
END;
$function$;

ALTER FUNCTION public.create_company_with_owner(
    text, text, text, text, text, text, text, jsonb
) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.create_company_with_owner(
    text, text, text, text, text, text, text, jsonb
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_company_with_owner(
    text, text, text, text, text, text, text, jsonb
) TO authenticated;

CREATE FUNCTION public.transfer_company_ownership(
    p_company_id uuid,
    p_new_owner_user_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_current_user_id uuid := auth.uid();
    v_current_role public.company_role;
BEGIN
    IF v_current_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication is required to transfer ownership'
            USING ERRCODE = '42501';
    END IF;

    IF p_new_owner_user_id IS NULL
       OR p_new_owner_user_id = v_current_user_id THEN
        RAISE EXCEPTION 'The new owner must be another company member'
            USING ERRCODE = '22023';
    END IF;

    -- This is the common serialization lock for all ownership mutations.
    PERFORM 1
    FROM public.companies AS c
    WHERE c.id = p_company_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Company not found'
            USING ERRCODE = '22023';
    END IF;

    SELECT cm.role
    INTO v_current_role
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = v_current_user_id
      AND cm.status = 'active'::public.company_member_status
    FOR UPDATE;

    IF NOT FOUND OR v_current_role <> 'owner'::public.company_role THEN
        RAISE EXCEPTION 'Only an active company owner can transfer ownership'
            USING ERRCODE = '42501';
    END IF;

    PERFORM 1
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = p_new_owner_user_id
      AND cm.status = 'active'::public.company_member_status
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'The new owner must be an active member of this company'
            USING ERRCODE = '22023';
    END IF;

    UPDATE public.company_members AS cm
    SET role = 'owner'::public.company_role
    WHERE cm.company_id = p_company_id
      AND cm.user_id = p_new_owner_user_id;

    UPDATE public.company_members AS cm
    SET role = 'admin'::public.company_role
    WHERE cm.company_id = p_company_id
      AND cm.user_id = v_current_user_id;
END;
$function$;

ALTER FUNCTION public.transfer_company_ownership(uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.transfer_company_ownership(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.transfer_company_ownership(uuid, uuid)
    TO authenticated;

CREATE FUNCTION public.get_company_settings(p_company_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_settings jsonb;
BEGIN
    IF auth.uid() IS NULL
       OR NOT astro_private.has_company_role(
            p_company_id,
            ARRAY['owner']::public.company_role[]
       ) THEN
        RAISE EXCEPTION 'Active company owner access is required'
            USING ERRCODE = '42501';
    END IF;

    SELECT c.settings
    INTO v_settings
    FROM public.companies AS c
    WHERE c.id = p_company_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Company not found'
            USING ERRCODE = '22023';
    END IF;

    RETURN v_settings;
END;
$function$;

ALTER FUNCTION public.get_company_settings(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_company_settings(uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_company_settings(uuid)
    TO authenticated;

CREATE FUNCTION public.get_company_directory(p_company_id uuid)
RETURNS TABLE (
    user_id uuid,
    full_name text,
    avatar_url text,
    job_title text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
    IF auth.uid() IS NULL
       OR NOT astro_private.is_active_company_member(p_company_id) THEN
        RAISE EXCEPTION 'Active company membership is required'
            USING ERRCODE = '42501';
    END IF;

    RETURN QUERY
    SELECT p.id, p.full_name, p.avatar_url, p.job_title
    FROM public.company_members AS cm
    JOIN public.profiles AS p ON p.id = cm.user_id
    WHERE cm.company_id = p_company_id
      AND cm.status = 'active'::public.company_member_status
    ORDER BY p.full_name NULLS LAST, p.id;
END;
$function$;

ALTER FUNCTION public.get_company_directory(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_company_directory(uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_company_directory(uuid)
    TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_select_own
    ON public.profiles
    FOR SELECT TO authenticated
    USING (id = auth.uid());

CREATE POLICY profiles_update_own
    ON public.profiles
    FOR UPDATE TO authenticated
    USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

CREATE POLICY companies_select_active_members
    ON public.companies
    FOR SELECT TO authenticated
    USING (astro_private.is_active_company_member(id));

CREATE POLICY companies_update_owner
    ON public.companies
    FOR UPDATE TO authenticated
    USING (
        astro_private.has_company_role(
            id,
            ARRAY['owner']::public.company_role[]
        )
    )
    WITH CHECK (
        astro_private.has_company_role(
            id,
            ARRAY['owner']::public.company_role[]
        )
    );

CREATE POLICY company_members_select_self_or_admin
    ON public.company_members
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid()
        OR astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
    );

REVOKE ALL ON TABLE public.profiles, public.companies, public.company_members
    FROM PUBLIC, anon, authenticated;

GRANT SELECT (
    id, full_name, avatar_url, phone, job_title, created_at, updated_at
) ON TABLE public.profiles TO authenticated;
GRANT UPDATE (full_name, avatar_url, phone, job_title)
    ON TABLE public.profiles TO authenticated;

GRANT SELECT (
    id, name, slug, industry, business_size, country,
    default_currency, timezone, created_at, updated_at
) ON TABLE public.companies TO authenticated;
GRANT UPDATE (
    name, slug, industry, business_size, country,
    default_currency, timezone, settings
) ON TABLE public.companies TO authenticated;

GRANT SELECT ON TABLE public.company_members TO authenticated;

COMMIT;
