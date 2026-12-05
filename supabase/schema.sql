-- =====================================================================
-- RumahKita — Skema Database Supabase (Gratis + Realtime Multi-HP)
-- =====================================================================
-- Cara pakai:
-- 1. Buka dashboard proyek Supabase kamu -> menu "SQL Editor" -> "New query"
-- 2. Tempel seluruh isi file ini lalu klik "Run"
-- 3. Ambil "Project URL" & "anon public key" di Project Settings -> API
-- 4. Masukkan di RumahKita -> Kelola & Tambah Modul -> Sinkronisasi Cloud
-- =====================================================================

create table if not exists public.family_rooms (
  room_code text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text default ''
);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.family_rooms to anon, authenticated;

alter table public.family_rooms enable row level security;

drop policy if exists "Allow read family room" on public.family_rooms;
create policy "Allow read family room"
  on public.family_rooms for select
  using (true);

drop policy if exists "Allow insert family room" on public.family_rooms;
create policy "Allow insert family room"
  on public.family_rooms for insert
  with check (true);

drop policy if exists "Allow update family room" on public.family_rooms;
create policy "Allow update family room"
  on public.family_rooms for update
  using (true)
  with check (true);

-- Aktifkan Realtime agar perubahan di HP Ayah/Ibu/Anak langsung muncul di HP lain
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'family_rooms'
  ) then
    alter publication supabase_realtime add table public.family_rooms;
  end if;
end $$;
