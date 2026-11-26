-- NEXTBUSINESS — schéma initial multi-entreprises
-- À exécuter dans Supabase > SQL Editor.
-- Les politiques RLS isolent les données par entreprise.

create extension if not exists pgcrypto;

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  business_type text,
  currency text not null default 'CDF' check (currency in ('CDF','USD')),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.company_members (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','admin','cashier','stock_manager')),
  created_at timestamptz not null default now(),
  unique(company_id,user_id)
);

create index if not exists company_members_user_idx on public.company_members(user_id);
create index if not exists company_members_company_idx on public.company_members(company_id);

alter table public.companies enable row level security;
alter table public.company_members enable row level security;

-- Une personne ne peut lire que les entreprises dont elle est membre.
create policy "members can read their companies"
on public.companies for select to authenticated
using (exists (
  select 1 from public.company_members m
  where m.company_id = companies.id and m.user_id = auth.uid()
));

-- Un utilisateur connecté peut créer une entreprise dont il est le créateur.
create policy "authenticated users can create companies"
on public.companies for insert to authenticated
with check (created_by = auth.uid());

-- Un membre peut voir les membres de ses propres entreprises.
create policy "members can read company memberships"
on public.company_members for select to authenticated
using (exists (
  select 1 from public.company_members own
  where own.company_id = company_members.company_id and own.user_id = auth.uid()
));

-- À la création, l'utilisateur peut s'ajouter lui-même comme propriétaire
-- uniquement à une entreprise qu'il a créée.
create policy "creator can become owner"
on public.company_members for insert to authenticated
with check (
  user_id = auth.uid()
  and role = 'owner'
  and exists (
    select 1 from public.companies c
    where c.id = company_members.company_id
      and c.created_by = auth.uid()
  )
);

-- Modifications des informations d'entreprise : propriétaires et admins.
create policy "owners and admins can update company"
on public.companies for update to authenticated
using (exists (
  select 1 from public.company_members m
  where m.company_id = companies.id
    and m.user_id = auth.uid()
    and m.role in ('owner','admin')
))
with check (exists (
  select 1 from public.company_members m
  where m.company_id = companies.id
    and m.user_id = auth.uid()
    and m.role in ('owner','admin')
));

-- Note sécurité : ne jamais placer la clé service_role dans le navigateur.
