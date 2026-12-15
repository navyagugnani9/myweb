# AcadHire internal portal setup

The portal is available at `/internal`. The public website remains unchanged.

## Before connecting production

1. Create a database backup/export in Supabase.
2. Apply `supabase/migrations/20261216120000_recruitment_portal.sql` in the Supabase SQL editor. This has been applied to the `myweb` project (`ynrkhtwupjfdwjetgioh`).
3. Confirm the private `candidate-documents` storage bucket exists. The migration creates it as a private bucket.
4. Add these server-only Vercel variables:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `TEAM_ACCESS_PASSWORD` temporarily, until Google Workspace login is enabled
   - `ALLOW_LEGACY_TEAM_PASSWORD=true` only during the transition; remove it after OAuth is verified
5. Keep the service-role key out of every `VITE_` variable and out of GitHub.

After a Director or recruiter signs in with Google for the first time, add the approved user to
`public.profiles` using the UUID shown in Supabase Authentication > Users:

```sql
insert into public.profiles (id, email, full_name, role)
values ('USER-UUID-HERE', 'person@acadhire.co.in', 'Person Name', 'recruiter')
on conflict (id) do update
set email = excluded.email, full_name = excluded.full_name, role = excluded.role, is_active = true;
```

Use `director` for the Director account. Do not add unknown Google accounts.

## First test

1. Open `/internal` in a preview deployment.
2. Sign in with the temporary team password.
3. Submit one test candidate registration with a non-sensitive PDF.
4. Confirm the enquiry, candidate, and CV document appear in Supabase.
5. Confirm the CV is private and cannot be downloaded without an authenticated server route.
6. Delete the test records after verification.

## Migration order

Import in this order:

1. Clients and client contacts
2. Candidates
3. CV files and document metadata
4. Vacancies
5. Applications and submissions
6. Interviews, agreements, invoices, and activity notes

Keep the original Sheets unchanged. Import into staging or through a review process first, then mark each row as accepted, duplicate, or needing manual review.

## Required production hardening

- Replace the shared password with Supabase Google OAuth and individual profiles.
- Remove `ALLOW_LEGACY_TEAM_PASSWORD` after the first approved accounts can sign in.
- Add approved Director/recruiter profiles before enabling record access.
- Add signed CV download URLs rather than exposing storage paths.
- Add rate limiting to public form and login endpoints.
- Rotate any secret that has ever been committed to GitHub.
