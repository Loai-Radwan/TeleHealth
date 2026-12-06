-- Run in the Supabase SQL Editor to stop platform admins from reading/managing appointments.
-- Patients keep access to their own requests; assigned doctors keep practice access.
drop policy if exists "Admins manage appointments" on public.appointments;

drop policy if exists "Providers read own doctor profiles" on public.doctors;
create policy "Providers read own doctor profiles" on public.doctors
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Providers read own facilities" on public.facilities;
create policy "Providers read own facilities" on public.facilities
  for select to authenticated
  using (exists (
    select 1 from public.doctors d
    where d.facility_id = facilities.id and d.user_id = (select auth.uid())
  ));

drop policy if exists "Patients read own appointments" on public.appointments;
create policy "Patients read own appointments" on public.appointments
  for select to authenticated
  using (patient_id = (select auth.uid()));

drop policy if exists "Providers read practice appointments" on public.appointments;
create policy "Providers read practice appointments" on public.appointments
  for select to authenticated
  using (exists (
    select 1 from public.doctors d
    where d.id = doctor_id and d.user_id = (select auth.uid())
  ));

drop policy if exists "Providers update practice appointments" on public.appointments;
create policy "Providers update practice appointments" on public.appointments
  for update to authenticated
  using (exists (
    select 1 from public.doctors d
    where d.id = doctor_id and d.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.doctors d
    where d.id = doctor_id and d.user_id = (select auth.uid())
  ));

-- For an already-approved doctor, assign the provider role through the signed-in
-- admin page at /admin/users. The profile-role trigger intentionally blocks SQL
-- role changes so ordinary database scripts cannot bypass role management.
