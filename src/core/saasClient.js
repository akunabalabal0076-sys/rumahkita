import { createClient } from '@supabase/supabase-js';
import { getClientId, getEnvSupabaseDefaults } from './cloudSync';

const ACTIVE_FAMILY_KEY = 'rumahkita.saasFamilyId.v1';

let saasClient = null;
let saasSig = '';

export function getSaasEnvConfig() {
  const env = getEnvSupabaseDefaults();
  return {
    url: env.url,
    anonKey: env.anonKey,
    adminWhatsApp: (import.meta.env.VITE_ADMIN_WHATSAPP || '').replace(/[^0-9]/g, ''),
    enabled: Boolean(env.url && env.anonKey),
  };
}

export function getSaasClient() {
  const { url, anonKey } = getSaasEnvConfig();
  if (!url || !anonKey) return null;
  const sig = `${url}::${anonKey}`;
  if (saasClient && saasSig === sig) return saasClient;
  saasClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  saasSig = sig;
  return saasClient;
}

export function getSavedFamilyId() {
  try {
    return window.localStorage.getItem(ACTIVE_FAMILY_KEY) || '';
  } catch {
    return '';
  }
}

export function saveActiveFamilyId(familyId) {
  try {
    if (!familyId) window.localStorage.removeItem(ACTIVE_FAMILY_KEY);
    else window.localStorage.setItem(ACTIVE_FAMILY_KEY, familyId);
  } catch {
    // ignore
  }
}

export function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'RK-';
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function parseSaasInviteFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = (params.get('invite') || '').trim().toUpperCase();
    return code || null;
  } catch {
    return null;
  }
}

export function clearSaasInviteParam() {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('invite')) {
      url.searchParams.delete('invite');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // ignore
  }
}

export function buildSaasInviteUrl(inviteCode) {
  if (!inviteCode) return '';
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?invite=${encodeURIComponent(inviteCode)}`;
}

export async function getAuthSession() {
  const client = getSaasClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data?.session || null;
}

export async function createFamilyForCurrentUser({ userId, familyName, initialData }) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');

  const cleanName = (familyName || 'Keluarga Kita').trim();
  const inviteCode = generateInviteCode();
  const payload = { ...initialData, familyName: cleanName };
  delete payload.activeMemberId;

  const { data: fam, error: famErr } = await client
    .from('families')
    .insert({
      owner_user_id: userId,
      name: cleanName,
      invite_code: inviteCode,
      data: payload,
      updated_by: getClientId(),
    })
    .select('id, owner_user_id, name, invite_code, plan, plan_expires_at, data, updated_at')
    .single();

  if (famErr) {
    throw new Error(
      famErr.message.includes('relation') || famErr.message.includes('does not exist')
        ? 'Tabel SaaS belum dibuat di Supabase. Jalankan supabase/saas_schema.sql di SQL Editor dulu.'
        : famErr.message
    );
  }

  await client.from('family_device_links').insert({
    family_id: fam.id,
    user_id: userId,
    role: 'owner',
  });

  saveActiveFamilyId(fam.id);
  return fam;
}

export async function signUpFamilyOwner({ email, password, familyName, initialData }) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');

  const cleanEmail = email.trim();
  let session = null;

  const { data: signUpData, error: signUpErr } = await client.auth.signUp({
    email: cleanEmail,
    password,
  });

  if (signUpErr) {
    const msg = (signUpErr.message || '').toLowerCase();
    const alreadyExists = msg.includes('already registered') || msg.includes('already exists');
    if (!alreadyExists) {
      throw new Error(signUpErr.message);
    }

    // Recover accounts whose auth user was created previously without a family row
    const { data: signInData, error: signInErr } = await client.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (signInErr || !signInData?.session) {
      throw new Error(
        'Email ini sudah terdaftar. Silakan masuk di tab "Masuk Akun" dengan password yang benar.'
      );
    }
    session = signInData.session;
    const existingFamily = await fetchMyFamily();
    if (existingFamily) {
      return { session, family: existingFamily };
    }
  } else {
    session = signUpData.session;
    if (!session) {
      const { data: signInData, error: signInErr } = await client.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (signInErr || !signInData.session) {
        throw new Error(
          'Akun berhasil dibuat, tapi konfirmasi email masih aktif di Supabase. Cek email kamu atau matikan "Confirm email" di Supabase Auth Settings.'
        );
      }
      session = signInData.session;
    }
  }

  const fam = await createFamilyForCurrentUser({
    userId: session.user.id,
    familyName,
    initialData,
  });
  return { session, family: fam };
}

export async function signInFamilyEmail({ email, password }) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');

  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw new Error(error.message);

  const family = await fetchMyFamily();
  return { session: data.session, family };
}

export async function joinFamilyWithInviteCode(inviteCode) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');

  let session = await getAuthSession();
  if (!session) {
    const { data: anonData, error: anonErr } = await client.auth.signInAnonymously();
    if (anonErr || !anonData?.session) {
      throw new Error(
        'Aktifkan "Allow anonymous sign-ins" di Supabase (Authentication → Providers → Anonymous), atau masuk menggunakan Email & Password keluarga.'
      );
    }
    session = anonData.session;
  }

  const { data, error } = await client.rpc('join_family_by_invite', {
    p_invite_code: inviteCode.trim().toUpperCase(),
  });
  if (error) throw new Error(error.message);

  saveActiveFamilyId(data.id);
  return { session, family: data };
}

export async function fetchMyFamily() {
  const client = getSaasClient();
  if (!client) return null;

  const savedId = getSavedFamilyId();
  if (savedId) {
    const { data } = await client
      .from('families')
      .select('id, owner_user_id, name, invite_code, plan, plan_expires_at, data, updated_at')
      .eq('id', savedId)
      .maybeSingle();
    if (data) return data;
  }

  const { data: list, error } = await client
    .from('families')
    .select('id, owner_user_id, name, invite_code, plan, plan_expires_at, data, updated_at')
    .order('created_at', { ascending: false })
    .limit(1);

  if (error) throw new Error(error.message);
  const fam = list?.[0] || null;
  if (fam) saveActiveFamilyId(fam.id);
  return fam;
}

export async function saveSaasFamilyData(familyId, payloadData, clientId = getClientId()) {
  const client = getSaasClient();
  if (!client || !familyId) return false;

  const { error } = await client
    .from('families')
    .update({
      name: payloadData.familyName || 'Keluarga Kita',
      data: payloadData,
      updated_at: new Date().toISOString(),
      updated_by: clientId,
    })
    .eq('id', familyId);

  if (error) throw new Error(error.message);
  return true;
}

export function subscribeSaasFamily(familyId, onRemoteUpdate, clientId = getClientId()) {
  const client = getSaasClient();
  if (!client || !familyId) return () => {};

  const channel = client
    .channel(`saas-family-${familyId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'families',
        filter: `id=eq.${familyId}`,
      },
      (payload) => {
        const row = payload.new;
        if (!row) return;
        if (row.updated_by && row.updated_by === clientId) return;
        onRemoteUpdate(row);
      }
    )
    .subscribe();

  return () => {
    client.removeChannel(channel);
  };
}

export async function rotateFamilyInviteCode(familyId) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');
  const { data, error } = await client.rpc('rotate_invite_code', { p_family_id: familyId });
  if (error) throw new Error(error.message);
  return data;
}

export async function redeemFamilyVoucher(familyId, voucherCode) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');
  const { data, error } = await client.rpc('redeem_voucher', {
    p_family_id: familyId,
    p_code: voucherCode.trim().toUpperCase(),
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function signOutSaasAccount() {
  const client = getSaasClient();
  saveActiveFamilyId('');
  if (client) {
    await client.auth.signOut();
  }
}

export function computePlanStatus(familyMeta) {
  if (!familyMeta) {
    return { plan: 'local', label: 'Mode Lokal', isActive: true, daysLeft: null, expiresAt: null };
  }
  const expiresAt = familyMeta.plan_expires_at ? new Date(familyMeta.plan_expires_at) : null;
  const now = new Date();
  const daysLeft = expiresAt ? Math.ceil((expiresAt - now) / (1000 * 60 * 60 * 24)) : null;
  const isExpired = expiresAt ? expiresAt < now : false;

  if (isExpired) {
    return {
      plan: 'expired',
      label: 'Masa Aktif Habis',
      isActive: false,
      daysLeft: 0,
      expiresAt: familyMeta.plan_expires_at,
    };
  }
  if (familyMeta.plan === 'pro') {
    return {
      plan: 'pro',
      label: 'Keluarga Pro',
      isActive: true,
      daysLeft,
      expiresAt: familyMeta.plan_expires_at,
    };
  }
  return {
    plan: 'trial',
    label: `Trial Gratis (${Math.max(1, daysLeft || 1)} hari)`,
    isActive: true,
    daysLeft: Math.max(1, daysLeft || 1),
    expiresAt: familyMeta.plan_expires_at,
  };
}
