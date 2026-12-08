import { getSaasClient } from './saasClient';

export function isAdminUrlActive() {
  try {
    const url = new URL(window.location.href);
    const hash = (url.hash || '').toLowerCase();
    const path = (url.pathname || '').toLowerCase();
    return (
      hash === '#admin' ||
      hash.startsWith('#admin/') ||
      url.searchParams.has('admin') ||
      path === '/admin' ||
      path.endsWith('/admin')
    );
  } catch {
    return false;
  }
}

export function setAdminUrlHash(enabled) {
  try {
    const url = new URL(window.location.href);
    if (enabled) {
      url.hash = '#admin';
    } else {
      if (url.hash.toLowerCase().startsWith('#admin')) url.hash = '';
      if (url.searchParams.has('admin')) url.searchParams.delete('admin');
    }
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  } catch {
    // ignore
  }
}

export async function checkIsSaasAdmin() {
  const client = getSaasClient();
  if (!client) return false;
  const { data, error } = await client.rpc('is_saas_admin');
  if (error) return false;
  return Boolean(data);
}

export async function signInAdminEmail({ email, password }) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');

  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw new Error(error.message);

  const isAdmin = await checkIsSaasAdmin();
  if (!isAdmin) {
    throw new Error('Akun ini tidak terdaftar sebagai Admin RumahKita.');
  }

  return { session: data.session, isAdmin: true };
}

export async function fetchAdminOverview() {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');
  const { data, error } = await client.rpc('admin_get_overview');
  if (error) throw new Error(error.message);
  return data;
}

export async function createAdminVouchers({
  plan = 'pro',
  durationDays = 365,
  count = 1,
  prefix = 'RK-PRO',
  note = '',
  customCode = '',
}) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');
  const { data, error } = await client.rpc('admin_create_vouchers', {
    p_plan: plan,
    p_duration_days: Number(durationDays),
    p_count: Number(count),
    p_prefix: prefix,
    p_note: note,
    p_custom_code: customCode?.trim() ? customCode.trim().toUpperCase() : null,
  });
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function deleteAdminVoucher(code) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await client.rpc('admin_delete_voucher', { p_code: code });
  if (error) throw new Error(error.message);
  return true;
}

export async function updateAdminFamilyPlan({ familyId, plan, extendDays = null, expiresAt = null }) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');
  const { data, error } = await client.rpc('admin_update_family_plan', {
    p_family_id: familyId,
    p_plan: plan,
    p_extend_days: extendDays === null ? null : Number(extendDays),
    p_expires_at: expiresAt || null,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function rotateAdminFamilyInvite(familyId) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');
  const { data, error } = await client.rpc('admin_rotate_family_invite', {
    p_family_id: familyId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteAdminFamily(familyId) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await client.rpc('admin_delete_family', { p_family_id: familyId });
  if (error) throw new Error(error.message);
  return true;
}

export async function manageSaasAdmins({ action, email, note = '' }) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');
  const { data, error } = await client.rpc('admin_manage_admins', {
    p_action: action,
    p_email: email,
    p_note: note,
  });
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

export async function resetUserPassword({ userId, newPassword }) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');

  const { data, error } = await client.functions.invoke('admin-reset-password', {
    body: { userId, newPassword },
  });

  if (error) {
    let msg = error.message || 'Gagal mereset password.';
    try {
      if (error.context && typeof error.context.json === 'function') {
        const body = await error.context.json();
        if (body?.error) msg = body.error;
      }
    } catch {
      // ignore json parse failure
    }
    throw new Error(msg);
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data;
}

export async function changeMyAdminPassword(newPassword) {
  const client = getSaasClient();
  if (!client) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);
  return true;
}
