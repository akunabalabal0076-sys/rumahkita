-- =====================================================================
-- RumahKita — Skema Multi-Keluarga Aman (Multi-Tenant SaaS + Voucher)
-- =====================================================================
-- Cara setup di Supabase:
-- 1. Buka dashboard Supabase -> SQL Editor -> New query
-- 2. Tempel seluruh script ini lalu klik "Run"
-- 3. (Opsional tapi disarankan) Di Authentication -> Providers -> Email:
--    matikan "Confirm email" agar keluarga baru bisa langsung masuk setelah daftar.
-- 4. (Disarankan untuk HP Anak/Ibu 1-klik link undangan)
--    Di Authentication -> Providers -> Anonymous Sign-Ins -> aktifkan "Allow anonymous sign-ins".
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. Tabel Ruang Keluarga (setiap keluarga punya 1 baris terisolasi)
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Keluarga Kita',
  invite_code text unique not null,
  plan text not null default 'trial' check (plan in ('trial', 'pro', 'expired')),
  plan_expires_at timestamptz not null default (now() + interval '14 days'),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text default '',
  created_at timestamptz not null default now()
);

-- 2. Tabel Perangkat/User yang Diizinkan Mengakses Suatu Keluarga
create table if not exists public.family_device_links (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  unique (family_id, user_id)
);

-- 3. Tabel Voucher Aktivasi Pro (dikelola Admin lewat SQL Editor / WhatsApp)
create table if not exists public.voucher_codes (
  code text primary key,
  plan text not null default 'pro',
  duration_days integer not null default 365,
  note text default '',
  redeemed_by_family_id uuid references public.families(id) on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Indeks foreign key untuk performa query & RLS
create index if not exists idx_families_owner_user_id
  on public.families (owner_user_id);
create index if not exists idx_family_device_links_user_id
  on public.family_device_links (user_id);
create index if not exists idx_voucher_codes_redeemed_by_family_id
  on public.voucher_codes (redeemed_by_family_id);

-- Hak akses dasar untuk authenticated users (RLS tetap menyaring baris!)
grant usage on schema public to authenticated;
grant select, insert, update on table public.families to authenticated;
grant select, insert, delete on table public.family_device_links to authenticated;
-- voucher_codes TIDAK diberikan SELECT ke publik/user agar tidak bisa diintip!
revoke all on table public.voucher_codes from anon, authenticated;

-- Aktifkan Row Level Security (RLS) ketat di semua tabel
alter table public.families enable row level security;
alter table public.family_device_links enable row level security;
alter table public.voucher_codes enable row level security;

-- Helper function untuk cek keanggotaan keluarga (hindari rekursi RLS)
create or replace function public.is_family_member(p_family_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.families f
    where f.id = p_family_id
      and f.owner_user_id = auth.uid()
  )
  or exists (
    select 1
    from public.family_device_links l
    where l.family_id = p_family_id
      and l.user_id = auth.uid()
  );
$$;

revoke execute on function public.is_family_member(uuid) from public, anon;
grant execute on function public.is_family_member(uuid) to authenticated;

-- RLS Policies untuk public.families
drop policy if exists "Families: member can read own family" on public.families;
create policy "Families: member can read own family"
  on public.families for select
  to authenticated
  using (public.is_family_member(id));

drop policy if exists "Families: authenticated user can create own family" on public.families;
create policy "Families: authenticated user can create own family"
  on public.families for insert
  to authenticated
  with check (owner_user_id = (select auth.uid()));

drop policy if exists "Families: member can update own family" on public.families;
create policy "Families: member can update own family"
  on public.families for update
  to authenticated
  using (public.is_family_member(id))
  with check (public.is_family_member(id));

-- RLS Policies untuk public.family_device_links
drop policy if exists "Links: user reads own links" on public.family_device_links;
create policy "Links: user reads own links"
  on public.family_device_links for select
  to authenticated
  using (user_id = (select auth.uid()) or public.is_family_member(family_id));

drop policy if exists "Links: owner adds self link" on public.family_device_links;
create policy "Links: owner adds self link"
  on public.family_device_links for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.families f
      where f.id = family_id and f.owner_user_id = (select auth.uid())
    )
  );

-- RPC 1: Gabung ke keluarga dengan Kode Undangan (untuk HP Ibu/Kakak/Adik)
create or replace function public.join_family_by_invite(p_invite_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_family public.families%rowtype;
  v_clean text;
begin
  if auth.uid() is null then
    raise exception 'Harus login terlebih dahulu.';
  end if;

  v_clean := upper(trim(coalesce(p_invite_code, '')));
  select * into v_family
  from public.families
  where upper(invite_code) = v_clean
  limit 1;

  if not found then
    raise exception 'Kode undangan keluarga tidak ditemukan. Cek kembali link dari Ayah/Ibu.';
  end if;

  insert into public.family_device_links (family_id, user_id, role)
  values (v_family.id, auth.uid(), 'member')
  on conflict (family_id, user_id) do nothing;

  return jsonb_build_object(
    'id', v_family.id,
    'name', v_family.name,
    'invite_code', v_family.invite_code,
    'plan', v_family.plan,
    'plan_expires_at', v_family.plan_expires_at,
    'data', v_family.data,
    'updated_at', v_family.updated_at
  );
end;
$$;

revoke execute on function public.join_family_by_invite(text) from public, anon;
grant execute on function public.join_family_by_invite(text) to authenticated;

-- RPC 2: Putar / Ganti Kode Undangan (hanya pemilik keluarga)
create or replace function public.rotate_invite_code(p_family_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_code text;
begin
  if not exists (
    select 1 from public.families
    where id = p_family_id and owner_user_id = auth.uid()
  ) then
    raise exception 'Hanya pemilik akun keluarga yang bisa mengganti kode undangan.';
  end if;

  v_new_code := 'RK-' || upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 8));

  update public.families
  set invite_code = v_new_code,
      updated_at = now()
  where id = p_family_id;

  return v_new_code;
end;
$$;

revoke execute on function public.rotate_invite_code(uuid) from public, anon;
grant execute on function public.rotate_invite_code(uuid) to authenticated;

-- RPC 3: Klaim Kode Voucher Pro (Aktivasi dari WhatsApp Admin)
create or replace function public.redeem_voucher(p_family_id uuid, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_voucher public.voucher_codes%rowtype;
  v_family public.families%rowtype;
  v_base_time timestamptz;
  v_new_expiry timestamptz;
  v_clean text;
begin
  if not public.is_family_member(p_family_id) then
    raise exception 'Tidak memiliki akses ke ruang keluarga ini.';
  end if;

  v_clean := upper(trim(coalesce(p_code, '')));
  select * into v_voucher
  from public.voucher_codes
  where upper(code) = v_clean
  for update;

  if not found then
    raise exception 'Kode voucher tidak valid.';
  end if;

  if v_voucher.redeemed_by_family_id is not null then
    raise exception 'Kode voucher ini sudah pernah digunakan.';
  end if;

  select * into v_family from public.families where id = p_family_id for update;
  v_base_time := greatest(now(), coalesce(v_family.plan_expires_at, now()));
  v_new_expiry := v_base_time + make_interval(days => v_voucher.duration_days);

  update public.voucher_codes
  set redeemed_by_family_id = p_family_id,
      redeemed_at = now()
  where code = v_voucher.code;

  update public.families
  set plan = v_voucher.plan,
      plan_expires_at = v_new_expiry,
      updated_at = now()
  where id = p_family_id;

  return jsonb_build_object(
    'plan', v_voucher.plan,
    'plan_expires_at', v_new_expiry,
    'duration_days', v_voucher.duration_days
  );
end;
$$;

revoke execute on function public.redeem_voucher(uuid, text) from public, anon;
grant execute on function public.redeem_voucher(uuid, text) to authenticated;

-- Aktifkan Realtime di tabel public.families
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'families'
  ) then
    alter publication supabase_realtime add table public.families;
  end if;
end $$;

-- =====================================================================
-- CONTOH MEMBUAT VOUCHER (jalankan terpisah saat ada pembeli di WhatsApp)
-- =====================================================================
-- Paket 1 Bulan (30 hari):
--   insert into public.voucher_codes (code, plan, duration_days, note)
--   values ('RK-PRO-BLN-001', 'pro', 30, 'Pembeli WA - Budi');
--
-- Paket 1 Tahun (365 hari):
--   insert into public.voucher_codes (code, plan, duration_days, note)
--   values ('RK-PRO-THN-001', 'pro', 365, 'Pembeli WA - Sari');
-- =====================================================================
