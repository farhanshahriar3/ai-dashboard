BEGIN;

DROP POLICY locations_update_authorized ON public.locations;
CREATE POLICY locations_update_authorized
    ON public.locations
    FOR UPDATE TO authenticated
    USING (
        astro_private.lock_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
        OR (
            astro_private.lock_company_role(
                company_id,
                ARRAY['manager']::public.company_role[]
            )
            AND astro_private.lock_explicit_location_access(company_id, id)
        )
    )
    WITH CHECK (
        astro_private.lock_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
        OR (
            astro_private.lock_company_role(
                company_id,
                ARRAY['manager']::public.company_role[]
            )
            AND astro_private.lock_explicit_location_access(company_id, id)
        )
    );

DROP POLICY projects_update_authorized ON public.projects;
CREATE POLICY projects_update_authorized
    ON public.projects
    FOR UPDATE TO authenticated
    USING (
        astro_private.lock_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
        OR (
            astro_private.lock_company_role(
                company_id,
                ARRAY['manager']::public.company_role[]
            )
            AND astro_private.lock_project_access(company_id, id)
        )
    )
    WITH CHECK (
        astro_private.lock_company_role(
            company_id,
            ARRAY['owner', 'admin']::public.company_role[]
        )
        OR (
            astro_private.lock_company_role(
                company_id,
                ARRAY['manager']::public.company_role[]
            )
            AND astro_private.lock_project_access(company_id, id)
        )
    );

COMMIT;
