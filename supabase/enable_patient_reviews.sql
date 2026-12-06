-- Run this in the Supabase SQL Editor to enable verified patient reviews.
-- Patients may read their own reviews and publish one review per completed visit.
drop policy if exists "Patients read own reviews" on public.reviews;
create policy "Patients read own reviews" on public.reviews
  for select to authenticated
  using (patient_id = (select auth.uid()));

drop policy if exists "Patients add reviews for completed visits" on public.reviews;
create policy "Patients add reviews for completed visits" on public.reviews
  for insert to authenticated
  with check (
    patient_id = (select auth.uid())
    and published = true
    and exists (
      select 1 from public.appointments a
      where a.id = appointment_id
        and a.patient_id = (select auth.uid())
        and a.doctor_id = reviews.doctor_id
        and a.status = 'done'
    )
  );
