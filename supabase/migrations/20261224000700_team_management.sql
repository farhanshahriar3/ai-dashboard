-- Team management: invitations, and changing, suspending and removing members.
--
-- Every change goes through one of the functions below. company_members still
-- cannot be written directly by anyone who is signed in.
--
-- Rules, checked here and not only on screen:
--   * only active owners and admins manage people, never themselves;
--   * admins cannot manage owners or other admins, or create admins;
--   * nobody becomes an owner except through transfer_company_ownership.
--
-- Lock order, as in earlier migrations: memberships by user id, then
-- locations, then the invitation.

CREATE TABLE public.company_invitations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id uuid NOT NULL REFERENCES public.companies (id) ON DELETE RESTRICT,
    email text NOT NULL,
    role public.company_role NOT NULL,
    access_scope public.member_access_scope NOT NULL,
    location_ids uuid[] NOT NULL DEFAULT '{}',
    permissions jsonb NOT NULL DEFAULT '[]'::jsonb,
    status text NOT NULL DEFAULT 'pending',
    invited_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    accepted_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
    expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT company_invitations_email_check CHECK (
        email = lower(btrim(email)) AND length(email) <= 254 AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    ),
    CONSTRAINT company_invitations_role_check CHECK (role <> 'owner'),
    CONSTRAINT company_invitations_status_check CHECK (status IN ('pending', 'accepted', 'declined', 'revoked')),
    CONSTRAINT company_invitations_permissions_check CHECK (jsonb_typeof(permissions) = 'array')
);

-- One open invitation for each person and company, also under simultaneous requests.
CREATE UNIQUE INDEX company_invitations_one_pending
    ON public.company_invitations (company_id, email) WHERE status = 'pending';
CREATE INDEX company_invitations_company_created_idx ON public.company_invitations (company_id, created_at DESC);
CREATE INDEX company_invitations_pending_email_idx ON public.company_invitations (email) WHERE status = 'pending';
CREATE INDEX company_invitations_invited_by_idx ON public.company_invitations (invited_by);
CREATE INDEX company_invitations_accepted_by_idx ON public.company_invitations (accepted_by);

CREATE TRIGGER company_invitations_set_updated_at BEFORE UPDATE ON public.company_invitations
    FOR EACH ROW EXECUTE FUNCTION astro_private.set_updated_at();

ALTER TABLE public.company_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.company_invitations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.company_invitations TO authenticated;

CREATE POLICY company_invitations_select_owner_admin ON public.company_invitations
    FOR SELECT TO authenticated
    USING (astro_private.has_company_role(company_id, ARRAY['owner', 'admin']::public.company_role[]));

-- The email of the signed-in person, only once they have proved it is theirs.
-- Read from the account itself, because a token can hold an older address.
CREATE FUNCTION astro_private.confirmed_email() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
    SELECT lower(btrim(u.email))
    FROM auth.users AS u
    WHERE u.id = auth.uid() AND u.email_confirmed_at IS NOT NULL;
$$;

-- May the signed-in person manage someone with this role? Locks their own
-- membership, so they cannot lose the role while the change is being made.
CREATE FUNCTION astro_private.require_team_manager(p_company_id uuid, p_role public.company_role)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
BEGIN
    IF NOT astro_private.lock_company_role(p_company_id, ARRAY['owner', 'admin']::public.company_role[]) THEN
        RAISE EXCEPTION 'Only an owner or admin can manage the team' USING ERRCODE = '42501';
    END IF;
    IF p_role IS NULL THEN
        RAISE EXCEPTION 'Choose a role' USING ERRCODE = '22023';
    END IF;
    IF p_role = 'owner'::public.company_role THEN
        RAISE EXCEPTION 'Ownership can only be transferred' USING ERRCODE = '42501';
    END IF;
    IF p_role = 'admin'::public.company_role
       AND NOT astro_private.lock_company_role(p_company_id, ARRAY['owner']::public.company_role[]) THEN
        RAISE EXCEPTION 'Only an owner can manage admins' USING ERRCODE = '42501';
    END IF;
END;
$$;

-- Locks the signed-in person and the member they want to change, in user id
-- order, checks the rules above and returns the member's current status.
CREATE FUNCTION astro_private.lock_managed_member(p_company_id uuid, p_user_id uuid)
RETURNS public.company_member_status
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
DECLARE
    v_user_id uuid;
    v_role public.company_role;
    v_status public.company_member_status;
BEGIN
    IF auth.uid() IS NULL OR p_user_id IS NULL THEN
        RAISE EXCEPTION 'Only an owner or admin can manage the team' USING ERRCODE = '42501';
    END IF;
    -- Before locking anything, so strangers cannot hold locks on a company.
    IF NOT astro_private.has_company_role(p_company_id, ARRAY['owner', 'admin']::public.company_role[]) THEN
        RAISE EXCEPTION 'Only an owner or admin can manage the team' USING ERRCODE = '42501';
    END IF;
    IF p_user_id = auth.uid() THEN
        RAISE EXCEPTION 'You cannot change your own access' USING ERRCODE = '42501';
    END IF;

    FOR v_user_id IN
        SELECT u FROM unnest(ARRAY[auth.uid(), p_user_id]) AS u ORDER BY u
    LOOP
        IF v_user_id = p_user_id THEN
            SELECT cm.role, cm.status INTO v_role, v_status
            FROM public.company_members AS cm
            WHERE cm.company_id = p_company_id AND cm.user_id = v_user_id
            FOR UPDATE;
        ELSE
            PERFORM 1
            FROM public.company_members AS cm
            WHERE cm.company_id = p_company_id AND cm.user_id = v_user_id
            FOR SHARE;
        END IF;
    END LOOP;

    IF v_role IS NULL THEN
        RAISE EXCEPTION 'This person is not in the team' USING ERRCODE = '22023';
    END IF;
    PERFORM astro_private.require_team_manager(p_company_id, v_role);
    RETURN v_status;
END;
$$;

-- Checks the access somebody asks to give, and returns the permissions in one
-- clean form: known modules only, and any right includes reading.
CREATE FUNCTION astro_private.clean_member_access(
    p_company_id uuid, p_user_id uuid, p_location_ids uuid[], p_permissions jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
DECLARE
    v_location_id uuid;
    v_permissions jsonb;
BEGIN
    IF jsonb_typeof(COALESCE(p_permissions, '[]'::jsonb)) <> 'array' THEN
        RAISE EXCEPTION 'Permissions must be a list' USING ERRCODE = '22023';
    END IF;

    FOR v_location_id IN SELECT DISTINCT l FROM unnest(p_location_ids) AS l ORDER BY l LOOP
        PERFORM 1
        FROM public.locations AS l
        WHERE l.company_id = p_company_id
          AND l.id = v_location_id
          -- A closed location can stay with someone who already has it.
          AND (l.is_active OR EXISTS (
              SELECT 1 FROM public.location_members AS lm
              WHERE lm.company_id = p_company_id AND lm.location_id = l.id AND lm.user_id = p_user_id
          ))
        FOR SHARE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Choose active locations of this company' USING ERRCODE = '23514';
        END IF;
    END LOOP;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'module', g.module, 'can_read', true, 'can_write', g.w, 'can_delete', g.d, 'can_approve', g.a
    ) ORDER BY g.module), '[]'::jsonb)
    INTO v_permissions
    FROM (
        SELECT x.module,
               bool_or(COALESCE(x.can_read, false)) AS r,
               bool_or(COALESCE(x.can_write, false)) AS w,
               bool_or(COALESCE(x.can_delete, false)) AS d,
               bool_or(COALESCE(x.can_approve, false)) AS a
        FROM jsonb_to_recordset(COALESCE(p_permissions, '[]'::jsonb)) AS x(
            module public.app_module, can_read boolean, can_write boolean, can_delete boolean, can_approve boolean
        )
        WHERE x.module IS NOT NULL
        GROUP BY x.module
    ) AS g
    WHERE g.r OR g.w OR g.d OR g.a;
    RETURN v_permissions;
END;
$$;

-- Replaces the locations and permissions of an active member. Owners and
-- admins need neither, and accountants and company-wide members need no locations.
CREATE FUNCTION astro_private.replace_member_grants(
    p_company_id uuid, p_user_id uuid, p_location_ids uuid[], p_permissions jsonb
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
DECLARE
    v_role public.company_role;
    v_scope public.member_access_scope;
    v_locations uuid[] := COALESCE(p_location_ids, '{}');
    v_permissions jsonb := p_permissions;
BEGIN
    SELECT cm.role, cm.access_scope INTO v_role, v_scope
    FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id AND cm.user_id = p_user_id;

    IF v_scope = 'company_wide'::public.member_access_scope THEN
        v_locations := '{}';
    END IF;
    IF v_role IN ('owner'::public.company_role, 'admin'::public.company_role) THEN
        v_permissions := '[]'::jsonb;
    END IF;

    DELETE FROM public.location_members AS lm
    WHERE lm.company_id = p_company_id AND lm.user_id = p_user_id AND lm.location_id <> ALL (v_locations);
    INSERT INTO public.location_members (company_id, location_id, user_id)
    SELECT DISTINCT p_company_id, l, p_user_id FROM unnest(v_locations) AS l
    ON CONFLICT DO NOTHING;

    DELETE FROM public.company_member_permissions AS cmp
    WHERE cmp.company_id = p_company_id AND cmp.user_id = p_user_id;
    INSERT INTO public.company_member_permissions (
        company_id, user_id, module, can_read, can_write, can_delete, can_approve
    )
    SELECT p_company_id, p_user_id, x.module, x.can_read, x.can_write, x.can_delete, x.can_approve
    FROM jsonb_to_recordset(v_permissions) AS x(
        module public.app_module, can_read boolean, can_write boolean, can_delete boolean, can_approve boolean
    );
END;
$$;

-- Everyone in the team with their email, role and access. Owners and admins only.
CREATE FUNCTION public.get_company_team(p_company_id uuid)
RETURNS TABLE (
    user_id uuid, full_name text, email text, job_title text, role public.company_role,
    status public.company_member_status, access_scope public.member_access_scope,
    joined_at timestamptz, location_ids uuid[], permissions jsonb
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
BEGIN
    IF NOT astro_private.has_company_role(p_company_id, ARRAY['owner', 'admin']::public.company_role[]) THEN
        RAISE EXCEPTION 'Only an owner or admin can manage the team' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY
    SELECT cm.user_id, p.full_name, u.email::text, p.job_title, cm.role, cm.status, cm.access_scope, cm.joined_at,
        ARRAY(
            SELECT lm.location_id FROM public.location_members AS lm
            WHERE lm.company_id = cm.company_id AND lm.user_id = cm.user_id
        ),
        COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'module', x.module, 'can_read', x.can_read, 'can_write', x.can_write,
                'can_delete', x.can_delete, 'can_approve', x.can_approve
            ) ORDER BY x.module)
            FROM public.company_member_permissions AS x
            WHERE x.company_id = cm.company_id AND x.user_id = cm.user_id
        ), '[]'::jsonb)
    FROM public.company_members AS cm
    JOIN public.profiles AS p ON p.id = cm.user_id
    LEFT JOIN auth.users AS u ON u.id = cm.user_id
    WHERE cm.company_id = p_company_id
    ORDER BY cm.role, p.full_name NULLS LAST, cm.user_id;
END;
$$;

CREATE FUNCTION public.invite_company_member(
    p_company_id uuid, p_email text, p_role public.company_role,
    p_access_scope public.member_access_scope DEFAULT 'location_scoped',
    p_location_ids uuid[] DEFAULT '{}', p_permissions jsonb DEFAULT '[]'::jsonb
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
DECLARE
    v_email text := lower(btrim(p_email));
    v_permissions jsonb;
    v_status public.company_member_status;
    v_id uuid;
BEGIN
    PERFORM astro_private.require_team_manager(p_company_id, p_role);
    IF v_email IS NULL OR length(v_email) > 254 OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
        RAISE EXCEPTION 'Enter a valid email address' USING ERRCODE = '22023';
    END IF;
    v_permissions := astro_private.clean_member_access(p_company_id, NULL, p_location_ids, p_permissions);

    -- Tells apart members of this company only, never whether an account exists.
    SELECT cm.status INTO v_status
    FROM public.company_members AS cm
    JOIN auth.users AS u ON u.id = cm.user_id
    WHERE cm.company_id = p_company_id AND lower(btrim(u.email)) = v_email
    LIMIT 1;
    IF v_status = 'active'::public.company_member_status THEN
        RAISE EXCEPTION 'This person is already in the team' USING ERRCODE = '23505';
    ELSIF v_status IS NOT NULL THEN
        RAISE EXCEPTION 'This person is already in the team but not active. Reactivate them instead'
            USING ERRCODE = '23505';
    END IF;

    UPDATE public.company_invitations AS i SET status = 'revoked'
    WHERE i.company_id = p_company_id AND i.email = v_email AND i.status = 'pending' AND i.expires_at <= now();

    INSERT INTO public.company_invitations (
        company_id, email, role, access_scope, location_ids, permissions, invited_by
    )
    VALUES (
        p_company_id, v_email, p_role,
        CASE WHEN p_role IN ('admin'::public.company_role, 'accountant'::public.company_role)
             THEN 'company_wide'::public.member_access_scope
             ELSE COALESCE(p_access_scope, 'location_scoped'::public.member_access_scope) END,
        COALESCE(p_location_ids, '{}'), v_permissions, auth.uid()
    )
    ON CONFLICT (company_id, email) WHERE status = 'pending' DO NOTHING
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
        RAISE EXCEPTION 'This person already has an open invitation' USING ERRCODE = '23505';
    END IF;
    RETURN v_id;
END;
$$;

CREATE FUNCTION public.revoke_company_invitation(p_invitation_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
DECLARE
    v_company_id uuid;
    v_role public.company_role;
BEGIN
    SELECT i.company_id, i.role INTO v_company_id, v_role
    FROM public.company_invitations AS i WHERE i.id = p_invitation_id;
    -- An unknown invitation gives the same answer as one of another company.
    PERFORM astro_private.require_team_manager(v_company_id, v_role);

    UPDATE public.company_invitations AS i SET status = 'revoked'
    WHERE i.id = p_invitation_id AND i.status = 'pending';
    IF NOT FOUND THEN
        RAISE EXCEPTION 'This invitation is no longer open' USING ERRCODE = '22023';
    END IF;
END;
$$;

-- Open invitations for the signed-in person, found by their confirmed email.
CREATE FUNCTION public.get_my_invitations()
RETURNS TABLE (
    id uuid, company_name text, role public.company_role, invited_by_name text, expires_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
    SELECT i.id, c.name, i.role, p.full_name, i.expires_at
    FROM public.company_invitations AS i
    JOIN public.companies AS c ON c.id = i.company_id
    LEFT JOIN public.profiles AS p ON p.id = i.invited_by
    WHERE i.status = 'pending' AND i.expires_at > now() AND i.email = astro_private.confirmed_email()
    ORDER BY i.created_at DESC;
$$;

-- Joins the company with exactly the access in the invitation. An invitation
-- stops working when the person who sent it could no longer send it.
CREATE FUNCTION public.accept_company_invitation(p_invitation_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
DECLARE
    v_email text := astro_private.confirmed_email();
    v_invitation public.company_invitations%ROWTYPE;
    v_inviter_role public.company_role;
    v_locations uuid[];
BEGIN
    SELECT * INTO v_invitation
    FROM public.company_invitations AS i
    WHERE i.id = p_invitation_id AND i.email = v_email;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'This invitation is not for your account' USING ERRCODE = '42501';
    END IF;

    SELECT cm.role INTO v_inviter_role
    FROM public.company_members AS cm
    WHERE cm.company_id = v_invitation.company_id
      AND cm.user_id = v_invitation.invited_by
      AND cm.status = 'active'::public.company_member_status
    FOR SHARE;

    v_locations := ARRAY(
        SELECT l.id FROM public.locations AS l
        WHERE l.company_id = v_invitation.company_id AND l.id = ANY (v_invitation.location_ids) AND l.is_active
        ORDER BY l.id
        FOR SHARE
    );

    -- Read again under a lock: it may have been revoked or used in the meantime.
    SELECT * INTO v_invitation
    FROM public.company_invitations AS i
    WHERE i.id = p_invitation_id
    FOR UPDATE;
    IF v_invitation.status <> 'pending' OR v_invitation.expires_at <= now() THEN
        RAISE EXCEPTION 'This invitation has expired or was withdrawn. Ask for a new one' USING ERRCODE = '22023';
    END IF;
    IF v_inviter_role IS NULL
       OR v_inviter_role NOT IN ('owner'::public.company_role, 'admin'::public.company_role)
       OR (v_invitation.role = 'admin'::public.company_role AND v_inviter_role <> 'owner'::public.company_role) THEN
        RAISE EXCEPTION 'This invitation has expired or was withdrawn. Ask for a new one' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.profiles (id) VALUES (auth.uid()) ON CONFLICT (id) DO NOTHING;
    INSERT INTO public.company_members (company_id, user_id, role, status, access_scope, joined_at)
    VALUES (
        v_invitation.company_id, auth.uid(), v_invitation.role,
        'active'::public.company_member_status, v_invitation.access_scope, now()
    )
    ON CONFLICT (company_id, user_id) DO NOTHING;
    -- An invitation must not lift a suspension or change someone's access.
    IF NOT FOUND THEN
        RAISE EXCEPTION 'You are already in this team. Ask an owner or admin to change your access'
            USING ERRCODE = '23505';
    END IF;

    PERFORM astro_private.replace_member_grants(
        v_invitation.company_id, auth.uid(), v_locations, v_invitation.permissions
    );
    UPDATE public.company_invitations AS i
    SET status = 'accepted', accepted_by = auth.uid()
    WHERE i.id = p_invitation_id;
    RETURN v_invitation.company_id;
END;
$$;

CREATE FUNCTION public.decline_company_invitation(p_invitation_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
BEGIN
    UPDATE public.company_invitations AS i SET status = 'declined'
    WHERE i.id = p_invitation_id AND i.status = 'pending' AND i.email = astro_private.confirmed_email();
    IF NOT FOUND THEN
        RAISE EXCEPTION 'This invitation is no longer open' USING ERRCODE = '22023';
    END IF;
END;
$$;

-- Sets role, scope, locations and permissions together, so nobody is ever left
-- with half of a change.
CREATE FUNCTION public.update_company_member(
    p_company_id uuid, p_user_id uuid, p_role public.company_role,
    p_access_scope public.member_access_scope, p_location_ids uuid[], p_permissions jsonb
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
DECLARE
    v_permissions jsonb;
BEGIN
    IF astro_private.lock_managed_member(p_company_id, p_user_id) <> 'active'::public.company_member_status THEN
        RAISE EXCEPTION 'Reactivate this person before changing their access' USING ERRCODE = '22023';
    END IF;
    PERFORM astro_private.require_team_manager(p_company_id, p_role);
    v_permissions := astro_private.clean_member_access(p_company_id, p_user_id, p_location_ids, p_permissions);

    UPDATE public.company_members AS cm
    SET role = p_role, access_scope = p_access_scope
    WHERE cm.company_id = p_company_id AND cm.user_id = p_user_id;
    PERFORM astro_private.replace_member_grants(p_company_id, p_user_id, p_location_ids, v_permissions);
END;
$$;

-- Suspending ends access at once and removes the person from project teams.
-- Role, locations and permissions stay, and work again after reactivation.
CREATE FUNCTION public.set_company_member_active(p_company_id uuid, p_user_id uuid, p_active boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
DECLARE
    v_status public.company_member_status := astro_private.lock_managed_member(p_company_id, p_user_id);
BEGIN
    IF p_active IS NULL OR v_status = 'pending'::public.company_member_status THEN
        RAISE EXCEPTION 'This membership cannot be changed this way' USING ERRCODE = '22023';
    END IF;
    UPDATE public.company_members AS cm
    SET status = CASE WHEN p_active THEN 'active' ELSE 'suspended' END::public.company_member_status
    WHERE cm.company_id = p_company_id AND cm.user_id = p_user_id;
END;
$$;

-- Their locations, permissions and project memberships go with them. Their
-- tasks stay and become unassigned.
CREATE FUNCTION public.remove_company_member(p_company_id uuid, p_user_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $$
BEGIN
    PERFORM astro_private.lock_managed_member(p_company_id, p_user_id);
    DELETE FROM public.company_members AS cm
    WHERE cm.company_id = p_company_id AND cm.user_id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION
    astro_private.confirmed_email(),
    astro_private.require_team_manager(uuid, public.company_role),
    astro_private.lock_managed_member(uuid, uuid),
    astro_private.clean_member_access(uuid, uuid, uuid[], jsonb),
    astro_private.replace_member_grants(uuid, uuid, uuid[], jsonb)
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION
    public.get_company_team(uuid),
    public.invite_company_member(uuid, text, public.company_role, public.member_access_scope, uuid[], jsonb),
    public.revoke_company_invitation(uuid),
    public.get_my_invitations(),
    public.accept_company_invitation(uuid),
    public.decline_company_invitation(uuid),
    public.update_company_member(uuid, uuid, public.company_role, public.member_access_scope, uuid[], jsonb),
    public.set_company_member_active(uuid, uuid, boolean),
    public.remove_company_member(uuid, uuid)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
    public.get_company_team(uuid),
    public.invite_company_member(uuid, text, public.company_role, public.member_access_scope, uuid[], jsonb),
    public.revoke_company_invitation(uuid),
    public.get_my_invitations(),
    public.accept_company_invitation(uuid),
    public.decline_company_invitation(uuid),
    public.update_company_member(uuid, uuid, public.company_role, public.member_access_scope, uuid[], jsonb),
    public.set_company_member_active(uuid, uuid, boolean),
    public.remove_company_member(uuid, uuid)
TO authenticated;
