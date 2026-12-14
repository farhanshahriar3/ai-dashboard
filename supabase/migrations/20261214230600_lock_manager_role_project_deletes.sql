BEGIN;

DROP POLICY projects_delete_authorized ON public.projects;
CREATE POLICY projects_delete_authorized
    ON public.projects
    FOR DELETE TO authenticated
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
    );

COMMIT;
