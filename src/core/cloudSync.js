import { createClient } from '@supabase/supabase-js';

export const CLOUD_CONFIG_KEY = 'rumahkita.cloudConfig.v1';
export const CLIENT_ID_KEY = 'rumahkita.clientId.v1';

export const SUPABASE_SQL_SNIPPET = `create table if not exists public.family_rooms (
  room_code text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text default ''
);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.family_rooms to anon, authenticated;
alter table public.family_rooms enable row level security;
create policy "Allow read family room" on public.family_rooms for select using (true);
create policy "Allow insert family room" on public.family_rooms for insert with check (true);
create policy "Allow update family room" on public.family_rooms for update using (true) with check (true);
alter publication supabase_realtime add table public.family_rooms;`;

let cachedClient = null;
let cachedSignature = '';

export function getClientId() {
  try {
    let id = window.localStorage.getItem(CLIENT_ID_KEY);
    if (!id) {
      id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      window.localStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  } catch {
    return `dev_${Math.random().toString(36).slice(2, 8)}`;
  }
}

export function normalizeRoomCode(code) {
  return String(code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
}

export function getEnvSupabaseDefaults() {
  return {
    url: (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, ''),
    anonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim(),
    roomCode: normalizeRoomCode(import.meta.env.VITE_FAMILY_ROOM_CODE || 'KELUARGA-KITA'),
  };
}

export function loadCloudConfig() {
  try {
    const raw = window.localStorage.getItem(CLOUD_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.url && parsed?.anonKey && parsed?.roomCode) {
        return {
          url: parsed.url.trim().replace(/\/+$/, ''),
          anonKey: parsed.anonKey.trim(),
          roomCode: normalizeRoomCode(parsed.roomCode),
        };
      }
    }
  } catch {
    // ignore storage errors and fall through to env defaults
  }

  const env = getEnvSupabaseDefaults();
  if (env.url && env.anonKey && env.roomCode) {
    return {
      url: env.url,
      anonKey: env.anonKey,
      roomCode: env.roomCode,
      fromEnv: true,
    };
  }
  return null;
}

export function saveCloudConfig(config) {
  try {
    if (!config) {
      window.localStorage.removeItem(CLOUD_CONFIG_KEY);
      return;
    }
    window.localStorage.setItem(
      CLOUD_CONFIG_KEY,
      JSON.stringify({
        url: config.url.trim(),
        anonKey: config.anonKey.trim(),
        roomCode: normalizeRoomCode(config.roomCode),
      })
    );
  } catch {
    // ignore
  }
}

export function clearCloudConfig() {
  saveCloudConfig(null);
  cachedClient = null;
  cachedSignature = '';
}

function getSupabaseClient(url, anonKey) {
  const sig = `${url}::${anonKey}`;
  if (cachedClient && cachedSignature === sig) return cachedClient;
  cachedClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  cachedSignature = sig;
  return cachedClient;
}

export async function fetchFamilyRoom(config) {
  const client = getSupabaseClient(config.url, config.anonKey);
  const { data, error } = await client
    .from('family_rooms')
    .select('room_code, data, updated_at, updated_by')
    .eq('room_code', normalizeRoomCode(config.roomCode))
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Gagal membaca data ruang keluarga dari Supabase.');
  }
  return data;
}

export async function saveFamilyRoom(config, payloadData, clientId = getClientId()) {
  const client = getSupabaseClient(config.url, config.anonKey);
  const roomCode = normalizeRoomCode(config.roomCode);
  const { error } = await client.from('family_rooms').upsert(
    {
      room_code: roomCode,
      data: payloadData,
      updated_at: new Date().toISOString(),
      updated_by: clientId,
    },
    { onConflict: 'room_code' }
  );

  if (error) {
    throw new Error(error.message || 'Gagal menyimpan data ke Supabase.');
  }
  return true;
}

export function subscribeFamilyRoom(config, onRemoteUpdate, clientId = getClientId()) {
  const client = getSupabaseClient(config.url, config.anonKey);
  const roomCode = normalizeRoomCode(config.roomCode);

  const channel = client
    .channel(`family-room-${roomCode}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'family_rooms',
        filter: `room_code=eq.${roomCode}`,
      },
      (payload) => {
        const row = payload.new;
        if (!row || !row.data) return;
        if (row.updated_by && row.updated_by === clientId) return;
        onRemoteUpdate(row.data, row.updated_at);
      }
    )
    .subscribe();

  return () => {
    client.removeChannel(channel);
  };
}

// Encode/decode invite link so Ibu/Kakak/Adik join in 1 tap from WhatsApp
export function buildInviteUrl(config) {
  if (!config?.url || !config?.anonKey || !config?.roomCode) return '';
  const compact = JSON.stringify({
    u: config.url.trim(),
    k: config.anonKey.trim(),
    r: normalizeRoomCode(config.roomCode),
  });
  const encoded = btoa(unescape(encodeURIComponent(compact)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?join=${encoded}`;
}

export function parseInviteFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('join');
    if (!token) return null;
    const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const json = decodeURIComponent(escape(atob(b64 + pad)));
    const parsed = JSON.parse(json);
    if (!parsed?.u || !parsed?.k || !parsed?.r) return null;
    return {
      url: String(parsed.u).trim(),
      anonKey: String(parsed.k).trim(),
      roomCode: normalizeRoomCode(parsed.r),
    };
  } catch {
    return null;
  }
}

export function clearInviteQueryParam() {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('join')) {
      url.searchParams.delete('join');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // ignore
  }
}
