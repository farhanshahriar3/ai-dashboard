BEGIN;

-- Phase 1: Universal company-wide operational access & extensible module permissions.
-- Preserves existing role, location, and project authorization models and lock ordering.

CREATE TYPE public.member_access_scope AS ENUM (
    'company_wide',
    'location_scoped'
);

CREATE TYPE public.app_module AS ENUM (
    'sales',
    'orders',
    'inventory',
    'customers',
    'finance',
    'employees',
    'analytics',
    'integrations',
    'projects'
);

REVOKE ALL ON TYPE public.member_access_scope FROM PUBLIC, anon;
REVOKE ALL ON TYPE public.app_module FROM PUBLIC, anon;
GRANT USAGE ON TYPE public.member_access_scope TO authenticated;
GRANT USAGE ON TYPE public.app_module TO authenticated;

-- Additive company_members.access_scope column.
ALTER TABLE public.company_members
    ADD COLUMN access_scope public.member_access_scope;

UPDATE public.company_members
SET access_scope = CASE
    WHEN role IN (
        'owner'::public.company_role,
        'admin'::public.company_role,
        'accountant'::public.company_role
    ) THEN 'company_wide'::public.member_access_scope
    ELSE 'location_scoped'::public.member_access_scope
END;

ALTER TABLE public.company_members
    ALTER COLUMN access_scope SET NOT NULL,
    ALTER COLUMN access_scope SET DEFAULT 'location_scoped'::public.member_access_scope;

ALTER TABLE public.company_members
    ADD CONSTRAINT company_members_role_access_scope_check CHECK (
        role NOT IN (
            'owner'::public.company_role,
            'admin'::public.company_role,
            'accountant'::public.company_role
        )
        OR access_scope = 'company_wide'::public.member_access_scope
    );

CREATE INDEX company_members_company_user_scope_idx
    ON public.company_members (company_id, user_id, access_scope);

-- Ensure owner/admin/accountant memberships always normalize to company_wide
-- even when callers omit access_scope.
CREATE FUNCTION astro_private.normalize_company_member_access_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
    IF NEW.role IN (
        'owner'::public.company_role,
        'admin'::public.company_role,
        'accountant'::public.company_role
    ) THEN
        NEW.access_scope := 'company_wide'::public.member_access_scope;
    ELSIF NEW.access_scope IS NULL THEN
        NEW.access_scope := 'location_scoped'::public.member_access_scope;
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.normalize_company_member_access_scope() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.normalize_company_member_access_scope()
    FROM PUBLIC, anon, authenticated;

CREATE TRIGGER company_members_a_normalize_access_scope
    BEFORE INSERT OR UPDATE OF role, access_scope ON public.company_members
    FOR EACH ROW EXECUTE FUNCTION astro_private.normalize_company_member_access_scope();

-- Update create_company_with_owner to explicitly set access_scope = company_wide.
CREATE OR REPLACE FUNCTION public.create_company_with_owner(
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
        access_scope,
        joined_at
    )
    VALUES (
        v_company_id,
        v_user_id,
        'owner'::public.company_role,
        'active'::public.company_member_status,
        'company_wide'::public.member_access_scope,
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

-- Extensible module-level permissions per company member.
CREATE TABLE public.company_member_permissions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    user_id uuid NOT NULL,
    module public.app_module NOT NULL,
    can_read boolean NOT NULL DEFAULT false,
    can_write boolean NOT NULL DEFAULT false,
    can_delete boolean NOT NULL DEFAULT false,
    can_approve boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT company_member_permissions_company_user_module_key
        UNIQUE (company_id, user_id, module),
    CONSTRAINT company_member_permissions_company_user_fk
        FOREIGN KEY (company_id, user_id)
        REFERENCES public.company_members (company_id, user_id)
        ON DELETE CASCADE,
    CONSTRAINT company_member_permissions_read_implied CHECK (
        (NOT can_write AND NOT can_delete AND NOT can_approve) OR can_read
    )
);

CREATE INDEX company_member_permissions_company_user_module_idx
    ON public.company_member_permissions (company_id, user_id, module);

CREATE TRIGGER company_member_permissions_set_updated_at
    BEFORE UPDATE ON public.company_member_permissions
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

-- Lock actor and target company_members in UUID order, then validate target is active.
CREATE FUNCTION astro_private.validate_company_member_permission_active()
RETURNS trigger
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_user_id uuid;
    v_status public.company_member_status;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.company_id IS DISTINCT FROM OLD.company_id
           OR NEW.user_id IS DISTINCT FROM OLD.user_id
           OR NEW.module IS DISTINCT FROM OLD.module
           OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
            RAISE EXCEPTION 'Permission identity cannot be changed'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    IF auth.uid() IS NOT NULL THEN
        FOR v_user_id IN
            SELECT cm.user_id
            FROM public.company_members AS cm
            WHERE cm.company_id = NEW.company_id
              AND cm.user_id IN (auth.uid(), NEW.user_id)
            ORDER BY cm.user_id
        LOOP
            PERFORM 1
            FROM public.company_members AS cm
            WHERE cm.company_id = NEW.company_id
              AND cm.user_id = v_user_id
            FOR SHARE;
        END LOOP;
    END IF;

    SELECT cm.status
    INTO v_status
    FROM public.company_members AS cm
    WHERE cm.company_id = NEW.company_id
      AND cm.user_id = NEW.user_id
    FOR SHARE;

    IF NOT FOUND
       OR v_status <> 'active'::public.company_member_status THEN
        RAISE EXCEPTION 'Module permissions require an active company membership'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.validate_company_member_permission_active() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.validate_company_member_permission_active()
    FROM PUBLIC, anon, authenticated;

CREATE TRIGGER company_member_permissions_require_active_company_member
    BEFORE INSERT OR UPDATE ON public.company_member_permissions
    FOR EACH ROW EXECUTE FUNCTION astro_private.validate_company_member_permission_active();

-- Read-safe company-wide access helper (no row locks).
CREATE FUNCTION astro_private.has_company_wide_access(p_company_id uuid)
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
              AND cm.access_scope = 'company_wide'::public.member_access_scope
       );
$function$;

ALTER FUNCTION astro_private.has_company_wide_access(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.has_company_wide_access(uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.has_company_wide_access(uuid)
    TO authenticated;

-- Write-time company-wide access helper (VOLATILE, acquires FOR SHARE on company_members).
CREATE FUNCTION astro_private.lock_company_wide_access(p_company_id uuid)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
    IF auth.uid() IS NULL OR p_company_id IS NULL THEN
        RETURN false;
    END IF;

    PERFORM 1
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = auth.uid()
      AND cm.status = 'active'::public.company_member_status
      AND cm.access_scope = 'company_wide'::public.member_access_scope
    FOR SHARE;

    RETURN FOUND;
END;
$function$;

ALTER FUNCTION astro_private.lock_company_wide_access(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.lock_company_wide_access(uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.lock_company_wide_access(uuid)
    TO authenticated;

-- Read-safe module permission helper (no row locks).
CREATE FUNCTION astro_private.has_module_access(
    p_company_id uuid,
    p_module public.app_module,
    p_action text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
    SELECT auth.uid() IS NOT NULL
       AND p_action IN ('read', 'write', 'delete', 'approve')
       AND EXISTS (
            SELECT 1
            FROM public.company_members AS cm
            LEFT JOIN public.company_member_permissions AS cmp
              ON cmp.company_id = cm.company_id
             AND cmp.user_id = cm.user_id
             AND cmp.module = p_module
            WHERE cm.company_id = p_company_id
              AND cm.user_id = auth.uid()
              AND cm.status = 'active'::public.company_member_status
              AND (
                    cm.role IN (
                        'owner'::public.company_role,
                        'admin'::public.company_role
                    )
                    OR (p_action = 'read' AND COALESCE(cmp.can_read, false))
                    OR (p_action = 'write' AND COALESCE(cmp.can_write, false))
                    OR (p_action = 'delete' AND COALESCE(cmp.can_delete, false))
                    OR (p_action = 'approve' AND COALESCE(cmp.can_approve, false))
              )
       );
$function$;

ALTER FUNCTION astro_private.has_module_access(uuid, public.app_module, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.has_module_access(uuid, public.app_module, text)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.has_module_access(uuid, public.app_module, text)
    TO authenticated;

-- Write-time module permission helper (VOLATILE).
-- Lock order: company_members -> company_member_permissions.
CREATE FUNCTION astro_private.lock_module_access(
    p_company_id uuid,
    p_module public.app_module,
    p_action text
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_role public.company_role;
    v_can_read boolean;
    v_can_write boolean;
    v_can_delete boolean;
    v_can_approve boolean;
BEGIN
    IF auth.uid() IS NULL
       OR p_company_id IS NULL
       OR p_module IS NULL
       OR p_action IS NULL
       OR p_action NOT IN ('read', 'write', 'delete', 'approve') THEN
        RETURN false;
    END IF;

    SELECT cm.role
    INTO v_role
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
        'admin'::public.company_role
    ) THEN
        RETURN true;
    END IF;

    SELECT cmp.can_read, cmp.can_write, cmp.can_delete, cmp.can_approve
    INTO v_can_read, v_can_write, v_can_delete, v_can_approve
    FROM public.company_member_permissions AS cmp
    WHERE cmp.company_id = p_company_id
      AND cmp.user_id = auth.uid()
      AND cmp.module = p_module
    FOR SHARE;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    RETURN (p_action = 'read' AND v_can_read)
        OR (p_action = 'write' AND v_can_write)
        OR (p_action = 'delete' AND v_can_delete)
        OR (p_action = 'approve' AND v_can_approve);
END;
$function$;

ALTER FUNCTION astro_private.lock_module_access(uuid, public.app_module, text) OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.lock_module_access(uuid, public.app_module, text)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.lock_module_access(uuid, public.app_module, text)
    TO authenticated;

-- Write-time helper for managing company_member_permissions.
-- Lock order: actor & target company_members in UUID order.
-- Prevents self-escalation and prevents admins from modifying owner/admin permissions.
CREATE FUNCTION astro_private.can_manage_company_member_permission(
    p_company_id uuid,
    p_target_user_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_user_id uuid;
    v_actor_role public.company_role;
    v_actor_status public.company_member_status;
    v_target_role public.company_role;
BEGIN
    IF auth.uid() IS NULL
       OR p_company_id IS NULL
       OR p_target_user_id IS NULL
       OR p_target_user_id = auth.uid() THEN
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
       OR v_actor_status <> 'active'::public.company_member_status
       OR v_actor_role NOT IN (
            'owner'::public.company_role,
            'admin'::public.company_role
       ) THEN
        RETURN false;
    END IF;

    SELECT cm.role
    INTO v_target_role
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = p_target_user_id;

    IF NOT FOUND THEN
        RETURN false;
    END IF;

    IF v_actor_role = 'admin'::public.company_role
       AND v_target_role IN (
            'owner'::public.company_role,
            'admin'::public.company_role
       ) THEN
        RETURN false;
    END IF;

    RETURN true;
END;
$function$;

ALTER FUNCTION astro_private.can_manage_company_member_permission(uuid, uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.can_manage_company_member_permission(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.can_manage_company_member_permission(uuid, uuid)
    TO authenticated;

-- Allow company-wide managers to create unlocated projects (and located projects
-- at active company locations), while location-scoped managers remain restricted
-- to explicitly assigned locations.
CREATE OR REPLACE FUNCTION public.create_project_with_membership(
    p_company_id uuid,
    p_name text,
    p_status text,
    p_priority text,
    p_description text DEFAULT NULL,
    p_location_id uuid DEFAULT NULL,
    p_budget_amount numeric DEFAULT NULL,
    p_budget_currency text DEFAULT NULL,
    p_progress integer DEFAULT 0,
    p_start_date date DEFAULT NULL,
    p_due_date date DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_role public.company_role;
    v_access_scope public.member_access_scope;
    v_location_active boolean;
    v_project_id uuid;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication is required to create a project'
            USING ERRCODE = '42501';
    END IF;

    SELECT cm.role, cm.access_scope
    INTO v_role, v_access_scope
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id
      AND cm.user_id = v_user_id
      AND cm.status = 'active'::public.company_member_status
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Active company membership is required'
            USING ERRCODE = '42501';
    END IF;

    IF v_role IN (
        'owner'::public.company_role,
        'admin'::public.company_role
    ) THEN
        NULL;
    ELSIF v_role = 'manager'::public.company_role THEN
        IF v_access_scope = 'company_wide'::public.member_access_scope THEN
            IF p_location_id IS NOT NULL THEN
                SELECT l.is_active
                INTO v_location_active
                FROM public.locations AS l
                WHERE l.company_id = p_company_id
                  AND l.id = p_location_id
                FOR SHARE;

                IF NOT FOUND OR NOT v_location_active THEN
                    RAISE EXCEPTION 'Location must be active in this company'
                        USING ERRCODE = '42501';
                END IF;
            END IF;
        ELSE
            IF p_location_id IS NULL
               OR NOT astro_private.lock_explicit_location_access(
                    p_company_id,
                    p_location_id
               ) THEN
                RAISE EXCEPTION 'Managers may create projects only at assigned locations'
                    USING ERRCODE = '42501';
            END IF;
        END IF;
    ELSE
        RAISE EXCEPTION 'This company role cannot create projects'
            USING ERRCODE = '42501';
    END IF;

    INSERT INTO public.projects (
        company_id,
        location_id,
        name,
        description,
        status,
        priority,
        budget_amount,
        budget_currency,
        progress,
        start_date,
        due_date,
        created_by
    )
    VALUES (
        p_company_id,
        p_location_id,
        p_name,
        p_description,
        p_status,
        p_priority,
        p_budget_amount,
        p_budget_currency,
        p_progress,
        p_start_date,
        p_due_date,
        v_user_id
    )
    RETURNING id INTO v_project_id;

    INSERT INTO public.project_members (company_id, project_id, user_id)
    VALUES (p_company_id, v_project_id, v_user_id);

    RETURN v_project_id;
END;
$function$;

ALTER FUNCTION public.create_project_with_membership(
    uuid, text, text, text, text, uuid, numeric, text, integer, date, date
) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.create_project_with_membership(
    uuid, text, text, text, text, uuid, numeric, text, integer, date, date
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_project_with_membership(
    uuid, text, text, text, text, uuid, numeric, text, integer, date, date
) TO authenticated;

-- Update locations SELECT policy to allow company-wide members to read company locations.
DROP POLICY locations_select_authorized_members ON public.locations;
CREATE POLICY locations_select_authorized_members
    ON public.locations
    FOR SELECT TO authenticated
    USING (
        astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin', 'accountant']::public.company_role[]
        )
        OR astro_private.has_company_wide_access(company_id)
        OR astro_private.has_explicit_location_access(company_id, id)
    );

-- RLS & Grants for company_member_permissions.
ALTER TABLE public.company_member_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY company_member_permissions_select_authorized
    ON public.company_member_permissions
    FOR SELECT TO authenticated
    USING (
        (
            user_id = auth.uid()
            AND astro_private.is_active_company_member(company_id)
        )
        OR astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
    );

CREATE POLICY company_member_permissions_insert_authorized
    ON public.company_member_permissions
    FOR INSERT TO authenticated
    WITH CHECK (
        astro_private.can_manage_company_member_permission(
            company_id,
            user_id
        )
    );

CREATE POLICY company_member_permissions_update_authorized
    ON public.company_member_permissions
    FOR UPDATE TO authenticated
    USING (
        astro_private.can_manage_company_member_permission(
            company_id,
            user_id
        )
    )
    WITH CHECK (
        astro_private.can_manage_company_member_permission(
            company_id,
            user_id
        )
    );

CREATE POLICY company_member_permissions_delete_authorized
    ON public.company_member_permissions
    FOR DELETE TO authenticated
    USING (
        astro_private.can_manage_company_member_permission(
            company_id,
            user_id
        )
    );

REVOKE ALL ON TABLE public.company_member_permissions
    FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.company_member_permissions TO authenticated;
GRANT INSERT (
    company_id,
    user_id,
    module,
    can_read,
    can_write,
    can_delete,
    can_approve
) ON TABLE public.company_member_permissions TO authenticated;
GRANT UPDATE (
    can_read,
    can_write,
    can_delete,
    can_approve
) ON TABLE public.company_member_permissions TO authenticated;
GRANT DELETE ON TABLE public.company_member_permissions TO authenticated;

COMMIT;
