-- TELE HEALTH production-oriented Supabase schema.
-- Run this in Supabase SQL Editor after creating a project. Never expose a service-role key.
create extension if not exists pgcrypto;

do $$ begin create type public.app_role as enum ('patient','provider','admin'); exception when duplicate_object then null; end $$;
do $$ begin create type public.appointment_status as enum ('pending','confirmed','declined','done'); exception when duplicate_object then null; end $$;
do $$ begin create type public.application_status as enum ('pending','approved','declined'); exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  role public.app_role not null default 'patient',
  created_at timestamptz not null default now()
);
create table if not exists public.facilities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  governorate text not null,
  area text not null,
  facility_type text not null,
  latitude double precision check(latitude between -90 and 90),
  longitude double precision check(longitude between -180 and 180),
  location_verified boolean not null default false,
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.doctors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  facility_id uuid not null references public.facilities(id) on delete restrict,
  full_name text not null,
  specialty text not null,
  governorate text not null,
  area text not null,
  bio text not null default '',
  experience_years integer not null default 0 check (experience_years >= 0),
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  service_type text not null check (service_type in ('clinic','telehealth')),
  active boolean not null default true,
  unique (doctor_id, service_type)
);
create table if not exists public.doctor_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  doctor_name text not null,
  specialty text not null,
  facility_name text not null,
  governorate text not null,
  area text not null,
  contact_phone text not null,
  license_reference text not null,
  bio text not null default '',
  experience_years integer not null default 0 check(experience_years >= 0),
  latitude double precision not null check(latitude between 12 and 19),
  longitude double precision not null check(longitude between 42 and 54),
  status public.application_status not null default 'pending',
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id)
);
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references auth.users(id) on delete cascade,
  doctor_id uuid not null references public.doctors(id) on delete restrict,
  patient_name text not null,
  contact_phone text not null,
  contact_email text,
  service_type text not null check(service_type in ('clinic','telehealth')),
  preferred_date date not null,
  note text not null default '',
  status public.appointment_status not null default 'pending',
  created_at timestamptz not null default now()
);
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctors(id) on delete cascade,
  patient_id uuid references auth.users(id) on delete cascade,
  reviewer_name text not null default 'مراجع',
  appointment_id uuid unique references public.appointments(id) on delete set null,
  rating smallint not null check(rating between 1 and 5),
  comment text not null check(char_length(comment) between 3 and 1200),
  published boolean not null default false,
  created_at timestamptz not null default now()
);

-- Upgrade projects that already ran an earlier TELE HEALTH starter schema.
alter table public.facilities add column if not exists latitude double precision;
alter table public.facilities add column if not exists longitude double precision;
alter table public.facilities add column if not exists location_verified boolean not null default false;
alter table public.appointments add column if not exists patient_name text not null default '';
alter table public.appointments add column if not exists contact_phone text not null default '';
alter table public.appointments add column if not exists contact_email text;
update public.appointments set patient_name='Demo patient' where patient_name='';

create index if not exists doctors_search_idx on public.doctors (governorate,specialty) where published=true;
create index if not exists appointments_patient_idx on public.appointments (patient_id,created_at desc);
create index if not exists appointments_doctor_idx on public.appointments (doctor_id,status,preferred_date);
create index if not exists applications_review_idx on public.doctor_applications (status,submitted_at desc);
create index if not exists reviews_doctor_idx on public.reviews (doctor_id,created_at desc) where published=true;
create or replace view public.doctor_ratings with (security_invoker=true) as
  select d.id as doctor_id, coalesce(round(avg(r.rating)::numeric,1),0) as average_rating, count(r.id)::integer as review_count
  from public.doctors d left join public.reviews r on r.doctor_id=d.id and r.published=true
  group by d.id;
create or replace view public.clinic_map_locations with (security_invoker=true) as
  select id,name,governorate,area,facility_type,latitude,longitude
  from public.facilities where published=true and location_verified=true and latitude is not null and longitude is not null;

create or replace function public.has_role(required_role public.app_role)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role=required_role);
$$;
create or replace function public.prevent_profile_role_escalation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role and not public.has_role('admin') then
    raise exception 'Only an admin can change a profile role';
  end if;
  return new;
end;
$$;
drop trigger if exists profile_role_guard on public.profiles;
create trigger profile_role_guard before update on public.profiles for each row execute function public.prevent_profile_role_escalation();
create or replace function public.handle_new_user_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id,full_name,phone,role)
  values(new.id,coalesce(new.raw_user_meta_data->>'full_name',split_part(new.email,'@',1)),new.raw_user_meta_data->>'phone','patient')
  on conflict(id) do nothing;
  return new;
end;
$$;
drop trigger if exists auth_user_profile on auth.users;
create trigger auth_user_profile after insert on auth.users for each row execute function public.handle_new_user_profile();

alter table public.profiles enable row level security;
alter table public.facilities enable row level security;
alter table public.doctors enable row level security;
alter table public.services enable row level security;
alter table public.doctor_applications enable row level security;
alter table public.appointments enable row level security;
alter table public.reviews enable row level security;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles for select to authenticated using(id=(select auth.uid()) or (select public.has_role('admin')));
drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile" on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles" on public.profiles for all to authenticated using((select public.has_role('admin'))) with check((select public.has_role('admin')));

drop policy if exists "Public reads published facilities" on public.facilities;
create policy "Public reads published facilities" on public.facilities for select to anon,authenticated using(published=true);
drop policy if exists "Providers read own facilities" on public.facilities;
create policy "Providers read own facilities" on public.facilities for select to authenticated using(exists(select 1 from public.doctors d where d.facility_id=facilities.id and d.user_id=(select auth.uid())));
drop policy if exists "Admins manage facilities" on public.facilities;
create policy "Admins manage facilities" on public.facilities for all to authenticated using((select public.has_role('admin'))) with check((select public.has_role('admin')));
drop policy if exists "Public reads published doctors" on public.doctors;
create policy "Public reads published doctors" on public.doctors for select to anon,authenticated using(published=true);
drop policy if exists "Providers read own doctor profiles" on public.doctors;
create policy "Providers read own doctor profiles" on public.doctors for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists "Doctors update own profile" on public.doctors;
create policy "Doctors update own profile" on public.doctors for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists "Admins manage doctors" on public.doctors;
create policy "Admins manage doctors" on public.doctors for all to authenticated using((select public.has_role('admin'))) with check((select public.has_role('admin')));
drop policy if exists "Public reads services for published doctors" on public.services;
create policy "Public reads services for published doctors" on public.services for select to anon,authenticated using(active and exists(select 1 from public.doctors d where d.id=doctor_id and d.published));
drop policy if exists "Admins manage services" on public.services;
create policy "Admins manage services" on public.services for all to authenticated using((select public.has_role('admin'))) with check((select public.has_role('admin')));

drop policy if exists "Providers read own applications" on public.doctor_applications;
create policy "Providers read own applications" on public.doctor_applications for select to authenticated using(user_id=(select auth.uid()) or (select public.has_role('admin')));
drop policy if exists "Signed in providers submit applications" on public.doctor_applications;
create policy "Signed in providers submit applications" on public.doctor_applications for insert to authenticated with check(user_id=(select auth.uid()) and status='pending');
drop policy if exists "Admins review applications" on public.doctor_applications;
create policy "Admins review applications" on public.doctor_applications for update to authenticated using((select public.has_role('admin'))) with check((select public.has_role('admin')));

drop policy if exists "Patients read own appointments" on public.appointments;
create policy "Patients read own appointments" on public.appointments for select to authenticated using(patient_id=(select auth.uid()));
drop policy if exists "Patients create own pending appointments" on public.appointments;
create policy "Patients create own pending appointments" on public.appointments for insert to authenticated with check(patient_id=(select auth.uid()) and status='pending');
drop policy if exists "Providers read practice appointments" on public.appointments;
create policy "Providers read practice appointments" on public.appointments for select to authenticated using(exists(select 1 from public.doctors d where d.id=doctor_id and d.user_id=(select auth.uid())));
drop policy if exists "Providers update practice appointments" on public.appointments;
create policy "Providers update practice appointments" on public.appointments for update to authenticated using(exists(select 1 from public.doctors d where d.id=doctor_id and d.user_id=(select auth.uid()))) with check(exists(select 1 from public.doctors d where d.id=doctor_id and d.user_id=(select auth.uid())));
-- Appointment requests are handled by the patient and assigned provider, not the admin dashboard.
drop policy if exists "Admins manage appointments" on public.appointments;

drop policy if exists "Public reads published reviews" on public.reviews;
create policy "Public reads published reviews" on public.reviews for select to anon,authenticated using(published);
drop policy if exists "Patients read own reviews" on public.reviews;
create policy "Patients read own reviews" on public.reviews for select to authenticated using(patient_id=(select auth.uid()));
drop policy if exists "Patients add reviews for completed visits" on public.reviews;
create policy "Patients add reviews for completed visits" on public.reviews for insert to authenticated with check(patient_id=(select auth.uid()) and published=true and exists(select 1 from public.appointments a where a.id=appointment_id and a.patient_id=(select auth.uid()) and a.doctor_id=reviews.doctor_id and a.status='done'));
drop policy if exists "Admins moderate reviews" on public.reviews;
create policy "Admins moderate reviews" on public.reviews for all to authenticated using((select public.has_role('admin'))) with check((select public.has_role('admin')));

-- Run separately after creating the first admin auth user. Never expose service credentials in the browser.
-- insert into public.profiles(id,full_name,role) values ('AUTH-USER-UUID','Platform Admin','admin');
