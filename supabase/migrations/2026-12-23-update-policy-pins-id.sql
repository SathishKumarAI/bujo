-- AUTH-2 · the update policy pins `id` as well as `owner`.
--
-- Run once, in the Supabase SQL Editor. `supabase/schema.sql` already has
-- this shape, so a fresh project does not need this file.
--
-- Before: `with check (owner = auth.uid())`. The insert policy checks
-- `id = auth.uid()`, the update policy did not, so a signed-in user could run
-- `update journals set id = '<other uuid>'` on their own row. If that other
-- account had no row yet, its first sign-in then failed on the primary key
-- and its journal could not sync. No data was read.
--
-- After: the new row must keep `id = auth.uid()` too. A user's own normal
-- update (the app writes `data` and `updated_at` where `id = auth.uid()`)
-- passes both checks, so nothing the app does changes.
--
-- Safe to run twice: the policy is dropped and made again in one transaction.

begin;

drop policy if exists journals_update_own on public.journals;
create policy journals_update_own on public.journals
  for update using (owner = auth.uid()) with check (owner = auth.uid() and id = auth.uid());

commit;

-- How to verify, in the SQL Editor as a signed-in test user:
--   update journals set id = gen_random_uuid() where id = auth.uid();
-- expected: new row violates row-level security policy for table "journals"
