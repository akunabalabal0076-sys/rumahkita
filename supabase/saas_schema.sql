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
  using (owner_user_id = (select auth.uid()) or public.is_family_member(id));

drop policy if exists "Families: authenticated user can create own family" on public.families;
create policy "Families: authenticated user can create own family"
  on public.families for insert
  to authenticated
  with check (owner_user_id = (select auth.uid()));

drop policy if exists "Families: member can update own family" on public.families;
create policy "Families: member can update own family"
  on public.families for update
  to authenticated
  using (owner_user_id = (select auth.uid()) or public.is_family_member(id))
  with check (owner_user_id = (select auth.uid()) or public.is_family_member(id));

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
-- ADMIN PANEL SAAS (Kelola Keluarga, Voucher Pro, Pengguna & Admin)
-- =====================================================================
create table if not exists public.admin_users (
  email text primary key check (email = lower(trim(email)) and position('@' in email) > 1),
  note text not null default '',
  created_at timestamptz not null default now()
);

revoke all on table public.admin_users from anon, authenticated;
alter table public.admin_users enable row level security;

create or replace function public.is_saas_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from auth.users u
    join public.admin_users a on lower(a.email) = lower(u.email)
    where u.id = auth.uid()
      and coalesce(u.is_anonymous, false) = false
      and u.email is not null
  );
$$;

revoke execute on function public.is_saas_admin() from public, anon;
grant execute on function public.is_saas_admin() to authenticated;

create or replace function public.admin_get_overview()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stats jsonb;
  v_families jsonb;
  v_vouchers jsonb;
  v_users jsonb;
  v_admins jsonb;
begin
  if not public.is_saas_admin() then
    raise exception 'Akses ditolak: khusus Admin RumahKita.';
  end if;

  select jsonb_build_object(
    'total_families', (select count(*) from public.families),
    'active_pro', (select count(*) from public.families where plan = 'pro' and plan_expires_at >= now()),
    'active_trial', (select count(*) from public.families where plan = 'trial' and plan_expires_at >= now()),
    'expired_families', (select count(*) from public.families where plan = 'expired' or plan_expires_at < now()),
    'total_vouchers', (select count(*) from public.voucher_codes),
    'available_vouchers', (select count(*) from public.voucher_codes where redeemed_by_family_id is null),
    'redeemed_vouchers', (select count(*) from public.voucher_codes where redeemed_by_family_id is not null),
    'total_users', (select count(*) from auth.users),
    'email_users', (select count(*) from auth.users where coalesce(is_anonymous, false) = false),
    'anonymous_users', (select count(*) from auth.users where coalesce(is_anonymous, false) = true),
    'total_device_links', (select count(*) from public.family_device_links)
  ) into v_stats;

  select coalesce(jsonb_agg(row_to_json(t) order by t.created_at desc), '[]'::jsonb)
  into v_families
  from (
    select
      f.id,
      f.name,
      f.owner_user_id,
      coalesce(u.email, '') as owner_email,
      f.invite_code,
      f.plan,
      f.plan_expires_at,
      f.updated_at,
      f.created_at,
      (select count(*) from public.family_device_links l where l.family_id = f.id) as device_count,
      case
        when jsonb_typeof(f.data -> 'members') = 'array' then jsonb_array_length(f.data -> 'members')
        else 0
      end as member_count
    from public.families f
    left join auth.users u on u.id = f.owner_user_id
  ) t;

  select coalesce(jsonb_agg(row_to_json(v) order by v.created_at desc), '[]'::jsonb)
  into v_vouchers
  from (
    select
      vc.code,
      vc.plan,
      vc.duration_days,
      vc.note,
      vc.redeemed_by_family_id,
      coalesce(f.name, '') as redeemed_family_name,
      vc.redeemed_at,
      vc.created_at
    from public.voucher_codes vc
    left join public.families f on f.id = vc.redeemed_by_family_id
  ) v;

  select coalesce(jsonb_agg(row_to_json(usr) order by usr.created_at desc), '[]'::jsonb)
  into v_users
  from (
    select
      u.id,
      coalesce(u.email, '') as email,
      coalesce(u.is_anonymous, false) as is_anonymous,
      u.created_at,
      u.last_sign_in_at,
      (
        select count(distinct fam_id)
        from (
          select f.id as fam_id from public.families f where f.owner_user_id = u.id
          union
          select l.family_id as fam_id from public.family_device_links l where l.user_id = u.id
        ) rel
      ) as family_count
    from auth.users u
    order by u.created_at desc
    limit 200
  ) usr;

  select coalesce(jsonb_agg(row_to_json(adm) order by adm.created_at asc), '[]'::jsonb)
  into v_admins
  from (
    select email, note, created_at
    from public.admin_users
  ) adm;

  return jsonb_build_object(
    'stats', v_stats,
    'families', v_families,
    'vouchers', v_vouchers,
    'users', v_users,
    'admins', v_admins,
    'generated_at', now()
  );
end;
$$;

revoke execute on function public.admin_get_overview() from public, anon;
grant execute on function public.admin_get_overview() to authenticated;

create or replace function public.admin_create_vouchers(
  p_plan text default 'pro',
  p_duration_days integer default 365,
  p_count integer default 1,
  p_prefix text default 'RK-PRO',
  p_note text default '',
  p_custom_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text;
  v_prefix text;
  v_note text;
  v_code text;
  v_created jsonb := '[]'::jsonb;
  v_i integer;
  v_tries integer;
begin
  if not public.is_saas_admin() then
    raise exception 'Akses ditolak: khusus Admin RumahKita.';
  end if;

  v_plan := lower(trim(coalesce(p_plan, 'pro')));
  if v_plan not in ('pro', 'trial') then
    raise exception 'Plan voucher harus "pro" atau "trial".';
  end if;

  if p_duration_days is null or p_duration_days < 1 or p_duration_days > 3650 then
    raise exception 'Durasi voucher harus antara 1 sampai 3650 hari.';
  end if;

  if p_count is null or p_count < 1 or p_count > 50 then
    raise exception 'Jumlah voucher sekali buat maksimal 50 kode.';
  end if;

  v_note := trim(coalesce(p_note, ''));
  v_prefix := upper(regexp_replace(trim(coalesce(p_prefix, 'RK-PRO')), '[^A-Z0-9-]', '', 'g'));
  if v_prefix = '' then
    v_prefix := 'RK-PRO';
  end if;

  if p_custom_code is not null and trim(p_custom_code) <> '' then
    v_code := upper(regexp_replace(trim(p_custom_code), '\s+', '-', 'g'));
    if length(v_code) < 4 then
      raise exception 'Kode voucher kustom minimal 4 karakter.';
    end if;

    insert into public.voucher_codes (code, plan, duration_days, note)
    values (v_code, v_plan, p_duration_days, v_note);

    v_created := v_created || jsonb_build_array(
      jsonb_build_object('code', v_code, 'plan', v_plan, 'duration_days', p_duration_days, 'note', v_note)
    );
    return v_created;
  end if;

  for v_i in 1..p_count loop
    v_tries := 0;
    loop
      v_tries := v_tries + 1;
      v_code := v_prefix || '-' || upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 6));
      begin
        insert into public.voucher_codes (code, plan, duration_days, note)
        values (v_code, v_plan, p_duration_days, v_note);

        v_created := v_created || jsonb_build_array(
          jsonb_build_object('code', v_code, 'plan', v_plan, 'duration_days', p_duration_days, 'note', v_note)
        );
        exit;
      exception when unique_violation then
        if v_tries >= 10 then
          raise exception 'Gagal menghasilkan kode voucher unik. Coba ulangi.';
        end if;
      end;
    end loop;
  end loop;

  return v_created;
end;
$$;

revoke execute on function public.admin_create_vouchers(text, integer, integer, text, text, text) from public, anon;
grant execute on function public.admin_create_vouchers(text, integer, integer, text, text, text) to authenticated;

create or replace function public.admin_delete_voucher(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.voucher_codes%rowtype;
begin
  if not public.is_saas_admin() then
    raise exception 'Akses ditolak: khusus Admin RumahKita.';
  end if;

  select * into v_row
  from public.voucher_codes
  where upper(code) = upper(trim(coalesce(p_code, '')));

  if not found then
    raise exception 'Kode voucher tidak ditemukan.';
  end if;

  if v_row.redeemed_by_family_id is not null then
    raise exception 'Voucher yang sudah dipakai tidak dapat dihapus demi riwayat transaksi.';
  end if;

  delete from public.voucher_codes where code = v_row.code;
  return true;
end;
$$;

revoke execute on function public.admin_delete_voucher(text) from public, anon;
grant execute on function public.admin_delete_voucher(text) to authenticated;

create or replace function public.admin_update_family_plan(
  p_family_id uuid,
  p_plan text,
  p_extend_days integer default null,
  p_expires_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_family public.families%rowtype;
  v_plan text;
  v_new_expiry timestamptz;
begin
  if not public.is_saas_admin() then
    raise exception 'Akses ditolak: khusus Admin RumahKita.';
  end if;

  v_plan := lower(trim(coalesce(p_plan, '')));
  if v_plan not in ('trial', 'pro', 'expired') then
    raise exception 'Plan harus trial, pro, atau expired.';
  end if;

  select * into v_family from public.families where id = p_family_id for update;
  if not found then
    raise exception 'Ruang keluarga tidak ditemukan.';
  end if;

  if p_expires_at is not null then
    v_new_expiry := p_expires_at;
  elsif p_extend_days is not null then
    v_new_expiry := greatest(now(), coalesce(v_family.plan_expires_at, now())) + make_interval(days => p_extend_days);
  elsif v_plan = 'expired' then
    v_new_expiry := now() - interval '1 minute';
  else
    v_new_expiry := v_family.plan_expires_at;
  end if;

  update public.families
  set plan = v_plan,
      plan_expires_at = v_new_expiry,
      updated_at = now()
  where id = p_family_id;

  return jsonb_build_object(
    'id', p_family_id,
    'plan', v_plan,
    'plan_expires_at', v_new_expiry
  );
end;
$$;

revoke execute on function public.admin_update_family_plan(uuid, text, integer, timestamptz) from public, anon;
grant execute on function public.admin_update_family_plan(uuid, text, integer, timestamptz) to authenticated;

create or replace function public.admin_rotate_family_invite(p_family_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_code text;
begin
  if not public.is_saas_admin() then
    raise exception 'Akses ditolak: khusus Admin RumahKita.';
  end if;

  if not exists (select 1 from public.families where id = p_family_id) then
    raise exception 'Ruang keluarga tidak ditemukan.';
  end if;

  v_new_code := 'RK-' || upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 8));

  update public.families
  set invite_code = v_new_code,
      updated_at = now()
  where id = p_family_id;

  return v_new_code;
end;
$$;

revoke execute on function public.admin_rotate_family_invite(uuid) from public, anon;
grant execute on function public.admin_rotate_family_invite(uuid) to authenticated;

create or replace function public.admin_delete_family(p_family_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_saas_admin() then
    raise exception 'Akses ditolak: khusus Admin RumahKita.';
  end if;

  delete from public.families where id = p_family_id;
  if not found then
    raise exception 'Ruang keluarga tidak ditemukan.';
  end if;

  return true;
end;
$$;

revoke execute on function public.admin_delete_family(uuid) from public, anon;
grant execute on function public.admin_delete_family(uuid) to authenticated;

create or replace function public.admin_manage_admins(
  p_action text,
  p_email text,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
  v_my_email text;
  v_count integer;
begin
  if not public.is_saas_admin() then
    raise exception 'Akses ditolak: khusus Admin RumahKita.';
  end if;

  v_email := lower(trim(coalesce(p_email, '')));
  if v_email = '' or position('@' in v_email) <= 1 then
    raise exception 'Format email admin tidak valid.';
  end if;

  select lower(email) into v_my_email from auth.users where id = auth.uid();

  if p_action = 'add' then
    insert into public.admin_users (email, note)
    values (v_email, trim(coalesce(p_note, '')))
    on conflict (email) do update set note = excluded.note;
  elsif p_action = 'remove' then
    if v_email = v_my_email then
      raise exception 'Tidak bisa menghapus akun admin yang sedang Anda pakai.';
    end if;
    select count(*) into v_count from public.admin_users;
    if v_count <= 1 then
      raise exception 'Minimal harus tersisa 1 admin aktif.';
    end if;
    delete from public.admin_users where email = v_email;
  else
    raise exception 'Aksi tidak dikenali (gunakan add atau remove).';
  end if;

  return coalesce(
    (select jsonb_agg(row_to_json(a) order by a.created_at asc) from (
      select email, note, created_at from public.admin_users
    ) a),
    '[]'::jsonb
  );
end;
$$;

revoke execute on function public.admin_manage_admins(text, text, text) from public, anon;
grant execute on function public.admin_manage_admins(text, text, text) to authenticated;

-- =====================================================================
-- DAFTARKAN EMAIL ADMIN PERTAMA (jalankan sekali di SQL Editor)
-- =====================================================================
-- insert into public.admin_users (email, note)
-- values ('admin@email-anda.com', 'Owner / Super Admin')
-- on conflict (email) do nothing;
--
-- Setelah itu buka https://domain-anda.vercel.app/#admin dan login!
-- =====================================================================
