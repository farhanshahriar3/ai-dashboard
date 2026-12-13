BEGIN;

CREATE TYPE public.location_type AS ENUM (
    'head_office',
    'regional_office',
    'retail_store',
    'warehouse',
    'other'
);

REVOKE ALL ON TYPE public.location_type FROM PUBLIC, anon;
GRANT USAGE ON TYPE public.location_type TO authenticated;

CREATE TABLE public.locations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    parent_location_id uuid,
    name text NOT NULL CHECK (length(btrim(name)) > 0),
    location_type public.location_type NOT NULL,
    address text,
    city text,
    country text,
    timezone text,
    contact_name text,
    contact_email text,
    contact_phone text,
    is_active boolean NOT NULL DEFAULT true,
    created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT locations_company_id_id_key UNIQUE (company_id, id),
    CONSTRAINT locations_parent_not_self CHECK (
        parent_location_id IS NULL OR parent_location_id <> id
    ),
    CONSTRAINT locations_parent_same_company_fk
        FOREIGN KEY (company_id, parent_location_id)
        REFERENCES public.locations (company_id, id)
        ON DELETE SET NULL (parent_location_id)
);

CREATE INDEX locations_company_parent_idx
    ON public.locations (company_id, parent_location_id);
CREATE INDEX locations_company_active_idx
    ON public.locations (company_id, is_active);
CREATE INDEX locations_created_by_idx
    ON public.locations (created_by)
    WHERE created_by IS NOT NULL;

CREATE TABLE public.location_members (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL
        REFERENCES public.companies (id) ON DELETE RESTRICT,
    location_id uuid NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT location_members_company_location_user_key
        UNIQUE (company_id, location_id, user_id),
    CONSTRAINT location_members_location_same_company_fk
        FOREIGN KEY (company_id, location_id)
        REFERENCES public.locations (company_id, id)
        ON DELETE CASCADE,
    CONSTRAINT location_members_company_user_fk
        FOREIGN KEY (company_id, user_id)
        REFERENCES public.company_members (company_id, user_id)
        ON DELETE CASCADE
);

CREATE INDEX location_members_company_user_location_idx
    ON public.location_members (company_id, user_id, location_id);

-- This helper intentionally bypasses RLS only to inspect the caller's own
-- explicit grant. It never grants access inherited from a parent location.
CREATE FUNCTION astro_private.has_explicit_location_access(
    p_company_id uuid,
    p_location_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_has_access boolean;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;

    -- Hold authorization rows until the caller's transaction ends.
    -- Concurrent membership suspension, grant removal, or deactivation
    -- therefore serializes with location-scoped reads and updates.
    SELECT true
    INTO v_has_access
    FROM public.company_members AS cm
    JOIN public.location_members AS lm
      ON lm.company_id = cm.company_id
     AND lm.user_id = cm.user_id
    JOIN public.locations AS l
      ON l.company_id = lm.company_id
     AND l.id = lm.location_id
    WHERE cm.company_id = p_company_id
      AND lm.location_id = p_location_id
      AND cm.user_id = auth.uid()
      AND cm.status = 'active'::public.company_member_status
      AND l.is_active
    FOR SHARE OF cm, lm, l;

    RETURN COALESCE(v_has_access, false);
END;
$function$;

ALTER FUNCTION astro_private.has_explicit_location_access(uuid, uuid)
    OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.has_explicit_location_access(uuid, uuid)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION astro_private.has_explicit_location_access(uuid, uuid)
    TO authenticated;

-- A company-row update lock serializes inserts and parent changes within one
-- tenant. Under PostgreSQL's normal READ COMMITTED isolation, the recursive
-- validation query then sees any preceding committed hierarchy change.
CREATE FUNCTION astro_private.guard_location_hierarchy()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_cycle_found boolean;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.company_id IS DISTINCT FROM OLD.company_id
           OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
            RAISE EXCEPTION 'Location identity and company cannot be changed'
                USING ERRCODE = '42501';
        END IF;

        IF NEW.parent_location_id IS NOT DISTINCT FROM OLD.parent_location_id THEN
            RETURN NEW;
        END IF;
    ELSE
        -- Never accept a caller-supplied creator identity.
        NEW.created_by := auth.uid();
    END IF;

    PERFORM 1
    FROM public.companies AS c
    WHERE c.id = NEW.company_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Location company does not exist'
            USING ERRCODE = '23503';
    END IF;

    IF NEW.parent_location_id IS NULL THEN
        RETURN NEW;
    END IF;

    IF NEW.parent_location_id = NEW.id THEN
        RAISE EXCEPTION 'A location cannot be its own parent'
            USING ERRCODE = '23514';
    END IF;

    PERFORM 1
    FROM public.locations AS parent
    WHERE parent.company_id = NEW.company_id
      AND parent.id = NEW.parent_location_id
    FOR KEY SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Parent location must exist in the same company'
            USING ERRCODE = '23503';
    END IF;

    WITH RECURSIVE ancestor_chain (
        location_id,
        parent_location_id,
        visited,
        has_cycle
    ) AS (
        SELECT parent.id,
               parent.parent_location_id,
               ARRAY[parent.id]::uuid[],
               false
        FROM public.locations AS parent
        WHERE parent.company_id = NEW.company_id
          AND parent.id = NEW.parent_location_id

        UNION ALL

        SELECT ancestor.id,
               ancestor.parent_location_id,
               chain.visited || ancestor.id,
               ancestor.id = ANY (chain.visited)
        FROM ancestor_chain AS chain
        JOIN public.locations AS ancestor
          ON ancestor.company_id = NEW.company_id
         AND ancestor.id = chain.parent_location_id
        WHERE chain.parent_location_id IS NOT NULL
          AND NOT chain.has_cycle
    )
    SELECT pg_catalog.bool_or(
        chain.location_id = NEW.id OR chain.has_cycle
    )
    INTO v_cycle_found
    FROM ancestor_chain AS chain;

    IF COALESCE(v_cycle_found, false) THEN
        RAISE EXCEPTION 'Location parent change would create a cycle'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.guard_location_hierarchy() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.guard_location_hierarchy()
    FROM PUBLIC, anon, authenticated;

CREATE TRIGGER locations_guard_hierarchy
    BEFORE INSERT OR UPDATE OF company_id, parent_location_id
    ON public.locations
    FOR EACH ROW EXECUTE FUNCTION astro_private.guard_location_hierarchy();

CREATE TRIGGER locations_set_updated_at
    BEFORE UPDATE ON public.locations
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

CREATE FUNCTION astro_private.validate_location_member_active()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
DECLARE
    v_status public.company_member_status;
BEGIN
    -- FOR SHARE conflicts with a concurrent status update. A grant either
    -- validates before suspension or waits and observes the non-active status.
    SELECT cm.status
    INTO v_status
    FROM public.company_members AS cm
    WHERE cm.company_id = NEW.company_id
      AND cm.user_id = NEW.user_id
    FOR SHARE;

    IF NOT FOUND
       OR v_status <> 'active'::public.company_member_status THEN
        RAISE EXCEPTION 'Location access requires an active company membership'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.validate_location_member_active() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.validate_location_member_active()
    FROM PUBLIC, anon, authenticated;

CREATE TRIGGER location_members_require_active_company_member
    BEFORE INSERT ON public.location_members
    FOR EACH ROW EXECUTE FUNCTION astro_private.validate_location_member_active();

CREATE FUNCTION astro_private.restrict_manager_location_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $function$
BEGIN
    IF astro_private.has_company_role(
        OLD.company_id,
        ARRAY['manager']::public.company_role[]
    ) AND (
        NEW.id IS DISTINCT FROM OLD.id
        OR NEW.company_id IS DISTINCT FROM OLD.company_id
        OR NEW.parent_location_id IS DISTINCT FROM OLD.parent_location_id
        OR NEW.location_type IS DISTINCT FROM OLD.location_type
        OR NEW.is_active IS DISTINCT FROM OLD.is_active
        OR NEW.created_by IS DISTINCT FROM OLD.created_by
        OR NEW.created_at IS DISTINCT FROM OLD.created_at
    ) THEN
        RAISE EXCEPTION 'Managers may only update assigned location details'
            USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END;
$function$;

ALTER FUNCTION astro_private.restrict_manager_location_update() OWNER TO postgres;
REVOKE ALL ON FUNCTION astro_private.restrict_manager_location_update()
    FROM PUBLIC, anon, authenticated;

-- PostgreSQL column grants are shared by all authenticated users. This
-- trigger narrows the shared UPDATE grant for managers, including direct API
-- updates, while owners and admins retain the full editable-column set.
CREATE TRIGGER locations_a_restrict_manager_fields
    BEFORE UPDATE ON public.locations
    FOR EACH ROW EXECUTE FUNCTION astro_private.restrict_manager_location_update();

ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.location_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY locations_select_authorized_members
    ON public.locations
    FOR SELECT TO authenticated
    USING (
        astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin', 'accountant']::public.company_role[]
        )
        OR astro_private.has_explicit_location_access(company_id, id)
    );

CREATE POLICY locations_insert_owner_admin
    ON public.locations
    FOR INSERT TO authenticated
    WITH CHECK (
        astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
    );

CREATE POLICY locations_update_authorized
    ON public.locations
    FOR UPDATE TO authenticated
    USING (
        astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
        OR (
            astro_private.has_company_role(
                company_id,
                ARRAY['manager']::public.company_role[]
            )
            AND astro_private.has_explicit_location_access(company_id, id)
        )
    )
    WITH CHECK (
        astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
        OR (
            astro_private.has_company_role(
                company_id,
                ARRAY['manager']::public.company_role[]
            )
            AND astro_private.has_explicit_location_access(company_id, id)
        )
    );

CREATE POLICY locations_delete_owner_admin
    ON public.locations
    FOR DELETE TO authenticated
    USING (
        astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
    );

CREATE POLICY location_members_select_authorized
    ON public.location_members
    FOR SELECT TO authenticated
    USING (
        (
            user_id = auth.uid()
            AND astro_private.has_explicit_location_access(
                company_id,
                location_id
            )
        )
        OR astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
        OR (
            astro_private.has_company_role(
                company_id,
                ARRAY['manager']::public.company_role[]
            )
            AND astro_private.has_explicit_location_access(
                company_id,
                location_id
            )
        )
    );

CREATE POLICY location_members_insert_owner_admin
    ON public.location_members
    FOR INSERT TO authenticated
    WITH CHECK (
        astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
    );

CREATE POLICY location_members_delete_owner_admin
    ON public.location_members
    FOR DELETE TO authenticated
    USING (
        astro_private.has_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
    );

REVOKE ALL ON TABLE public.locations, public.location_members
    FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.locations TO authenticated;
GRANT INSERT (
    company_id,
    parent_location_id,
    name,
    location_type,
    address,
    city,
    country,
    timezone,
    contact_name,
    contact_email,
    contact_phone,
    is_active
) ON TABLE public.locations TO authenticated;
GRANT UPDATE (
    parent_location_id,
    name,
    location_type,
    address,
    city,
    country,
    timezone,
    contact_name,
    contact_email,
    contact_phone,
    is_active
) ON TABLE public.locations TO authenticated;
GRANT DELETE ON TABLE public.locations TO authenticated;

GRANT SELECT ON TABLE public.location_members TO authenticated;
GRANT INSERT (company_id, location_id, user_id)
    ON TABLE public.location_members TO authenticated;
GRANT DELETE ON TABLE public.location_members TO authenticated;

COMMIT;
