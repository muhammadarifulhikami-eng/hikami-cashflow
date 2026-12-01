-- ============================================================================
-- HIKAMI CASHFLOW — SUPABASE SCHEMA + ROW LEVEL SECURITY (RLS)
-- Jalankan seluruh script ini di Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Tabel Workspaces (Ruang Kas Bersama / Pribadi)
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Kas Hikami Cashflow',
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 2. Tabel Anggota Workspace (Hak Akses & Undangan Email)
create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  email text not null,
  name text not null default 'Anggota',
  access text not null default 'Catat & Lihat' check (access in ('Penuh', 'Catat & Lihat', 'Hanya Lihat')),
  status text not null default 'pending' check (status in ('active', 'pending')),
  created_at timestamptz not null default now(),
  unique (workspace_id, email)
);

-- 3. Tabel Data Keuangan Workspace (Sync JSONB tanpa PIN lokal)
create table if not exists public.workspace_states (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  state_json jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

-- Aktifkan RLS ketat pada semua tabel
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_states enable row level security;

-- Berikan izin akses dasar ke role authenticated (tetap dijaga ketat oleh RLS)
grant usage on schema public to authenticated;
grant select, insert, update on public.workspaces to authenticated;
grant select, insert, update, delete on public.workspace_members to authenticated;
grant select, insert, update on public.workspace_states to authenticated;

-- Helper: cek apakah user aktif di workspace
create or replace function public.is_workspace_member(ws_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws_id
      and m.user_id = auth.uid()
      and m.status = 'active'
  ) or exists (
    select 1 from public.workspaces w
    where w.id = ws_id
      and w.owner_id = auth.uid()
  );
$$;

-- Helper: cek apakah user punya izin tulis ('Penuh' atau 'Catat & Lihat')
create or replace function public.can_write_workspace(ws_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.workspaces w
    where w.id = ws_id and w.owner_id = auth.uid()
  ) or exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and m.access in ('Penuh', 'Catat & Lihat')
  );
$$;

-- Helper: cek apakah user admin / owner
create or replace function public.is_workspace_admin(ws_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.workspaces w
    where w.id = ws_id and w.owner_id = auth.uid()
  ) or exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and m.access = 'Penuh'
  );
$$;

-- RPC aman: klaim undangan pending berdasarkan email JWT yang sedang login,
-- atau buat workspace pribadi baru jika belum punya workspace sama sekali.
create or replace function public.ensure_my_workspace(default_name text default 'Kas Bersama')
returns uuid
language plpgsql
security definer
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_ws_id uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  -- 1. Klaim undangan pending yang cocok dengan email user yang login
  update public.workspace_members
  set user_id = v_uid,
      status = 'active'
  where lower(email) = v_email
    and status = 'pending';

  -- 2. Cari workspace aktif milik user (prioritaskan workspace undangan / bersama terlebih dahulu)
  select m.workspace_id into v_ws_id
  from public.workspace_members m
  join public.workspaces w on w.id = m.workspace_id
  where m.user_id = v_uid and m.status = 'active'
  order by (w.owner_id = v_uid) asc, m.created_at desc
  limit 1;

  if v_ws_id is not null then
    return v_ws_id;
  end if;

  select w.id into v_ws_id
  from public.workspaces w
  where w.owner_id = v_uid
  limit 1;

  if v_ws_id is null then
    insert into public.workspaces (name, owner_id)
    values (coalesce(nullif(trim(default_name), ''), 'Kas Bersama'), v_uid)
    returning id into v_ws_id;

    insert into public.workspace_members (workspace_id, user_id, email, name, access, status)
    values (v_ws_id, v_uid, v_email, split_part(v_email, '@', 1), 'Penuh', 'active')
    on conflict (workspace_id, email) do update
      set user_id = v_uid, status = 'active', access = 'Penuh';

    insert into public.workspace_states (workspace_id, state_json, updated_by)
    values (v_ws_id, '{}'::jsonb, v_uid)
    on conflict (workspace_id) do nothing;
  end if;

  return v_ws_id;
end;
$$;

-- RPC aman: gabung ke workspace pasangan menggunakan ID Kas Bersama (UUID)
create or replace function public.join_workspace_by_id(target_ws_id uuid)
returns uuid
language plpgsql
security definer
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_name text := coalesce(nullif(trim(auth.jwt() -> 'user_metadata' ->> 'full_name'), ''), split_part(v_email, '@', 1));
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  if not exists (select 1 from public.workspaces where id = target_ws_id) then
    raise exception 'ID Kas Bersama tidak ditemukan';
  end if;

  insert into public.workspace_members (workspace_id, user_id, email, name, access, status)
  values (target_ws_id, v_uid, v_email, v_name, 'Catat & Lihat', 'active')
  on conflict (workspace_id, email) do update
    set user_id = v_uid, status = 'active';

  return target_ws_id;
end;
$$;

-- RPC aman: buat workspace baru sekaligus daftarkan pembuatnya sebagai anggota Penuh & inisialisasi state
create or replace function public.create_workspace(ws_name text)
returns uuid
language plpgsql
security definer
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_name text := coalesce(nullif(trim(auth.jwt() -> 'user_metadata' ->> 'full_name'), ''), split_part(v_email, '@', 1), 'Pemilik');
  v_ws_name text := coalesce(nullif(trim(ws_name), ''), 'Workspace Baru');
  v_ws_id uuid;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.workspaces (name, owner_id)
  values (v_ws_name, v_uid)
  returning id into v_ws_id;

  insert into public.workspace_members (workspace_id, user_id, email, name, access, status)
  values (v_ws_id, v_uid, v_email, v_name, 'Penuh', 'active')
  on conflict (workspace_id, email) do update
    set user_id = v_uid, status = 'active', access = 'Penuh';

  insert into public.workspace_states (workspace_id, state_json, updated_by)
  values (v_ws_id, '{}'::jsonb, v_uid)
  on conflict (workspace_id) do nothing;

  return v_ws_id;
end;
$$;

-- RLS Policies: workspaces
drop policy if exists "ws_select" on public.workspaces;
create policy "ws_select" on public.workspaces
  for select using (public.is_workspace_member(id));

drop policy if exists "ws_insert" on public.workspaces;
create policy "ws_insert" on public.workspaces
  for insert with check (owner_id = auth.uid());

drop policy if exists "ws_update" on public.workspaces;
create policy "ws_update" on public.workspaces
  for update using (owner_id = auth.uid());

-- RLS Policies: workspace_members
drop policy if exists "wm_select" on public.workspace_members;
create policy "wm_select" on public.workspace_members
  for select using (
    public.is_workspace_member(workspace_id)
    or lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "wm_insert" on public.workspace_members;
create policy "wm_insert" on public.workspace_members
  for insert with check (public.is_workspace_admin(workspace_id));

drop policy if exists "wm_update" on public.workspace_members;
create policy "wm_update" on public.workspace_members
  for update using (public.is_workspace_admin(workspace_id));

drop policy if exists "wm_delete" on public.workspace_members;
create policy "wm_delete" on public.workspace_members
  for delete using (public.is_workspace_admin(workspace_id));

-- RLS Policies: workspace_states
drop policy if exists "st_select" on public.workspace_states;
create policy "st_select" on public.workspace_states
  for select using (public.is_workspace_member(workspace_id));

drop policy if exists "st_insert" on public.workspace_states;
create policy "st_insert" on public.workspace_states
  for insert with check (public.can_write_workspace(workspace_id));

drop policy if exists "st_update" on public.workspace_states;
create policy "st_update" on public.workspace_states
  for update using (public.can_write_workspace(workspace_id));

-- Aktifkan Realtime agar perubahan langsung muncul di HP pasangan
do $$
begin
  alter publication supabase_realtime add table public.workspace_states;
exception when duplicate_object then
  null;
end $$;
