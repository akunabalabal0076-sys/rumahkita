import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icon } from '../components/Icons';
import { Modal } from '../components/Modal';
import {
  changeMyAdminPassword,
  createAdminVouchers,
  deleteAdminFamily,
  deleteAdminVoucher,
  fetchAdminOverview,
  manageSaasAdmins,
  resetUserPassword,
  rotateAdminFamilyInvite,
  updateAdminFamilyPlan,
} from '../core/adminClient';
import { getSaasEnvConfig } from '../core/saasClient';
import { useFamily } from '../core/store';

function formatDateTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function formatDateShort(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function getFamilyStatus(fam) {
  const expiresAt = fam?.plan_expires_at ? new Date(fam.plan_expires_at) : null;
  const now = new Date();
  const daysLeft = expiresAt ? Math.ceil((expiresAt - now) / (1000 * 60 * 60 * 24)) : 0;
  const isExpired = fam?.plan === 'expired' || (expiresAt ? expiresAt < now : true);

  if (isExpired) {
    return { key: 'expired', label: 'Expired', badge: 'badge-danger', daysLeft: 0 };
  }
  if (fam?.plan === 'pro') {
    return { key: 'pro', label: `Pro • ${Math.max(1, daysLeft)} hr`, badge: 'badge-success', daysLeft };
  }
  return { key: 'trial', label: `Trial • ${Math.max(1, daysLeft)} hr`, badge: 'badge-amber', daysLeft };
}

function buildVoucherWhatsAppMessage(voucher) {
  const durLabel =
    voucher.duration_days === 365
      ? '1 Tahun (365 hari)'
      : voucher.duration_days === 30
      ? '1 Bulan (30 hari)'
      : `${voucher.duration_days} hari`;
  return [
    'Terima kasih telah berlangganan *RumahKita Keluarga Pro*!',
    '',
    `Kode Voucher Anda: *${voucher.code}*`,
    `Paket: *${(voucher.plan || 'pro').toUpperCase()} — ${durLabel}*`,
    '',
    'Cara aktivasi di aplikasi RumahKita:',
    '1. Masuk sebagai Orang Tua',
    '2. Buka *Kelola & Tambah Modul* → tab *Paket & Undangan*',
    '3. Masukkan kode voucher di atas lalu klik *Aktifkan*',
  ].join('\n');
}

function generateTempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const digits = '23456789';
  const buf = new Uint32Array(8);
  window.crypto?.getRandomValues(buf);
  const part1 = Array.from(buf.slice(0, 4), (n) => digits[n % digits.length]).join('');
  const part2 = Array.from(buf.slice(4, 8), (n) => chars[n % chars.length]).join('');
  return `RK-${part1}-${part2}`;
}

function buildPasswordResetWhatsAppMessage({ email, newPassword, familyName }) {
  const loginUrl = `${window.location.origin}${window.location.pathname}`;
  return [
    'Halo, password akun *RumahKita* Anda sudah direset oleh Admin.',
    familyName ? `Keluarga: *${familyName}*` : '',
    '',
    `Email: *${email}*`,
    `Password Baru: *${newPassword}*`,
    '',
    `Silakan masuk di: ${loginUrl}`,
    'Pilih tab *Masuk Akun*, lalu masukkan email dan password baru di atas.',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

function toDateInputValue(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  } catch {
    return '';
  }
}

const DURATION_PRESETS = [
  { label: '14 Hari', days: 14, plan: 'trial', prefix: 'RK-TRIAL' },
  { label: '1 Bulan (30 hr)', days: 30, plan: 'pro', prefix: 'RK-PRO-BLN' },
  { label: '3 Bulan (90 hr)', days: 90, plan: 'pro', prefix: 'RK-PRO-3BLN' },
  { label: '1 Tahun (365 hr)', days: 365, plan: 'pro', prefix: 'RK-PRO-THN' },
];

export function AdminModule() {
  const {
    saasEnabled,
    saasSession,
    saasFamily,
    isSaasAdmin,
    adminWhatsApp,
    loginSaasAdmin,
    logoutSaasAccount,
    exitAdminMode,
    notify,
  } = useFamily();

  const envConfig = useMemo(() => getSaasEnvConfig(), []);
  const currentEmail = saasSession?.user?.email || '';

  // Admin login state
  const [loginEmail, setLoginEmail] = useState(currentEmail);
  const [loginPassword, setLoginPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Overview data
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState('vouchers'); // 'vouchers' | 'families' | 'users' | 'admins'

  // Voucher generator state
  const [vPlan, setVPlan] = useState('pro');
  const [vDays, setVDays] = useState(365);
  const [vCount, setVCount] = useState(1);
  const [vPrefix, setVPrefix] = useState('RK-PRO-THN');
  const [vCustomCode, setVCustomCode] = useState('');
  const [vNote, setVNote] = useState('');
  const [vBusy, setVBusy] = useState(false);
  const [lastCreatedVouchers, setLastCreatedVouchers] = useState([]);
  const [voucherFilter, setVoucherFilter] = useState('all'); // 'all' | 'available' | 'redeemed'
  const [voucherSearch, setVoucherSearch] = useState('');

  // Families filter & modal state
  const [familyFilter, setFamilyFilter] = useState('all'); // 'all' | 'pro' | 'trial' | 'expired'
  const [familySearch, setFamilySearch] = useState('');
  const [editFamily, setEditFamily] = useState(null);
  const [editPlan, setEditPlan] = useState('pro');
  const [editExpiryDate, setEditExpiryDate] = useState('');
  const [familyActionBusy, setFamilyActionBusy] = useState(false);
  const [confirmDeleteFam, setConfirmDeleteFam] = useState(null);

  // Users filter
  const [userFilter, setUserFilter] = useState('all'); // 'all' | 'email' | 'anon'
  const [userSearch, setUserSearch] = useState('');

  // Password reset modal state (for any email user)
  const [resetTarget, setResetTarget] = useState(null); // { userId, email, familyName }
  const [resetPassword, setResetPassword] = useState('');
  const [resetShowPassword, setResetShowPassword] = useState(true);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetResult, setResetResult] = useState(null);

  // Admin self password change state
  const [myNewPassword, setMyNewPassword] = useState('');
  const [myConfirmPassword, setMyConfirmPassword] = useState('');
  const [myPassBusy, setMyPassBusy] = useState(false);
  const [myPassError, setMyPassError] = useState('');

  // Admin management state
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminNote, setNewAdminNote] = useState('');
  const [adminActionBusy, setAdminActionBusy] = useState(false);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setLoadError('');
    try {
      const data = await fetchAdminOverview();
      setOverview(data);
    } catch (err) {
      setLoadError(err.message || 'Gagal memuat data admin.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Admin Panel — RumahKita';
  }, []);

  useEffect(() => {
    if (!saasEnabled || !isSaasAdmin) return;
    let cancelled = false;
    fetchAdminOverview()
      .then((data) => {
        if (!cancelled) {
          setOverview(data);
          setLoadError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err.message || 'Gagal memuat data admin.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [saasEnabled, isSaasAdmin]);

  async function handleAdminLogin(e) {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError('');
    const res = await loginSaasAdmin({ email: loginEmail, password: loginPassword });
    setLoginBusy(false);
    if (!res.ok) {
      setLoginError(res.error || 'Gagal masuk Admin Panel.');
    } else {
      setLoginPassword('');
    }
  }

  function handleCopy(text, label) {
    navigator.clipboard?.writeText(text);
    notify(label || 'Disalin ke clipboard');
  }

  async function handleCreateVouchers(e) {
    e.preventDefault();
    setVBusy(true);
    try {
      const created = await createAdminVouchers({
        plan: vPlan,
        durationDays: vDays,
        count: vCustomCode.trim() ? 1 : vCount,
        prefix: vPrefix,
        note: vNote,
        customCode: vCustomCode,
      });
      setLastCreatedVouchers(created);
      setVCustomCode('');
      setVNote('');
      notify(`${created.length} kode voucher berhasil dibuat!`);
      await loadData(true);
    } catch (err) {
      notify(err.message || 'Gagal membuat voucher');
    } finally {
      setVBusy(false);
    }
  }

  async function handleDeleteVoucher(code) {
    if (!window.confirm(`Hapus voucher ${code}?`)) return;
    try {
      await deleteAdminVoucher(code);
      notify(`Voucher ${code} dihapus`);
      setLastCreatedVouchers((prev) => prev.filter((item) => item.code !== code));
      await loadData(true);
    } catch (err) {
      notify(err.message || 'Gagal menghapus voucher');
    }
  }

  function openPlanModal(fam) {
    setEditFamily(fam);
    setEditPlan(fam.plan || 'pro');
    setEditExpiryDate(toDateInputValue(fam.plan_expires_at));
  }

  async function handleQuickExtend(fam, plan, days) {
    setFamilyActionBusy(true);
    try {
      await updateAdminFamilyPlan({
        familyId: fam.id,
        plan,
        extendDays: days,
      });
      notify(
        days
          ? `Paket "${fam.name}" diubah ke ${plan.toUpperCase()} (+${days} hari)`
          : `Paket "${fam.name}" dinonaktifkan (expired)`
      );
      setEditFamily(null);
      await loadData(true);
    } catch (err) {
      notify(err.message || 'Gagal memperbarui paket keluarga');
    } finally {
      setFamilyActionBusy(false);
    }
  }

  async function handleSaveCustomPlan(e) {
    e.preventDefault();
    if (!editFamily) return;
    setFamilyActionBusy(true);
    try {
      const isoExpiry = editExpiryDate ? new Date(`${editExpiryDate}T23:59:59`).toISOString() : null;
      await updateAdminFamilyPlan({
        familyId: editFamily.id,
        plan: editPlan,
        expiresAt: isoExpiry,
      });
      notify(`Paket "${editFamily.name}" berhasil diperbarui`);
      setEditFamily(null);
      await loadData(true);
    } catch (err) {
      notify(err.message || 'Gagal menyimpan perubahan paket');
    } finally {
      setFamilyActionBusy(false);
    }
  }

  async function handleRotateFamilyInvite(fam) {
    if (!window.confirm(`Putar kode undangan untuk "${fam.name}"? Link undangan lama tidak akan berlaku.`)) return;
    try {
      const newCode = await rotateAdminFamilyInvite(fam.id);
      notify(`Kode baru "${fam.name}": ${newCode}`);
      await loadData(true);
    } catch (err) {
      notify(err.message || 'Gagal memutar kode undangan');
    }
  }

  async function handleConfirmDeleteFamily() {
    if (!confirmDeleteFam) return;
    setFamilyActionBusy(true);
    try {
      await deleteAdminFamily(confirmDeleteFam.id);
      notify(`Ruang keluarga "${confirmDeleteFam.name}" dihapus`);
      setConfirmDeleteFam(null);
      await loadData(true);
    } catch (err) {
      notify(err.message || 'Gagal menghapus ruang keluarga');
    } finally {
      setFamilyActionBusy(false);
    }
  }

  async function handleAddAdmin(e) {
    e.preventDefault();
    if (!newAdminEmail.trim()) return;
    setAdminActionBusy(true);
    try {
      await manageSaasAdmins({ action: 'add', email: newAdminEmail, note: newAdminNote });
      setNewAdminEmail('');
      setNewAdminNote('');
      notify('Admin baru berhasil ditambahkan');
      await loadData(true);
    } catch (err) {
      notify(err.message || 'Gagal menambah admin');
    } finally {
      setAdminActionBusy(false);
    }
  }

  async function handleRemoveAdmin(email) {
    if (!window.confirm(`Hapus akses admin untuk ${email}?`)) return;
    setAdminActionBusy(true);
    try {
      await manageSaasAdmins({ action: 'remove', email });
      notify(`Akses admin ${email} dicabut`);
      await loadData(true);
    } catch (err) {
      notify(err.message || 'Gagal menghapus admin');
    } finally {
      setAdminActionBusy(false);
    }
  }

  function openResetPasswordModal({ userId, email, familyName = '' }) {
    setResetTarget({ userId, email, familyName });
    setResetPassword(generateTempPassword());
    setResetShowPassword(true);
    setResetError('');
    setResetResult(null);
  }

  function closeResetPasswordModal() {
    setResetTarget(null);
    setResetPassword('');
    setResetError('');
    setResetResult(null);
  }

  async function handleResetUserPassword(e) {
    e.preventDefault();
    if (!resetTarget?.userId) return;
    if (resetPassword.length < 6) {
      setResetError('Password baru minimal 6 karakter.');
      return;
    }
    setResetBusy(true);
    setResetError('');
    try {
      await resetUserPassword({
        userId: resetTarget.userId,
        newPassword: resetPassword,
      });
      setResetResult({
        email: resetTarget.email,
        newPassword: resetPassword,
        familyName: resetTarget.familyName,
      });
      notify(`Password untuk ${resetTarget.email} berhasil direset!`);
    } catch (err) {
      setResetError(err.message || 'Gagal mereset password pengguna.');
    } finally {
      setResetBusy(false);
    }
  }

  async function handleChangeMyAdminPassword(e) {
    e.preventDefault();
    setMyPassError('');
    if (myNewPassword.length < 6) {
      setMyPassError('Password baru minimal 6 karakter.');
      return;
    }
    if (myNewPassword !== myConfirmPassword) {
      setMyPassError('Konfirmasi password tidak cocok.');
      return;
    }
    setMyPassBusy(true);
    try {
      await changeMyAdminPassword(myNewPassword);
      setMyNewPassword('');
      setMyConfirmPassword('');
      notify('Password akun Admin Anda berhasil diperbarui!');
    } catch (err) {
      setMyPassError(err.message || 'Gagal memperbarui password.');
    } finally {
      setMyPassBusy(false);
    }
  }

  // Derived filtered lists
  const stats = overview?.stats || {};
  const families = useMemo(() => overview?.families || [], [overview]);
  const vouchers = useMemo(() => overview?.vouchers || [], [overview]);
  const users = useMemo(() => overview?.users || [], [overview]);
  const admins = useMemo(() => overview?.admins || [], [overview]);

  const filteredVouchers = useMemo(() => {
    const q = voucherSearch.trim().toLowerCase();
    return vouchers.filter((v) => {
      const redeemed = Boolean(v.redeemed_by_family_id);
      if (voucherFilter === 'available' && redeemed) return false;
      if (voucherFilter === 'redeemed' && !redeemed) return false;
      if (!q) return true;
      return (
        (v.code || '').toLowerCase().includes(q) ||
        (v.note || '').toLowerCase().includes(q) ||
        (v.redeemed_family_name || '').toLowerCase().includes(q)
      );
    });
  }, [vouchers, voucherFilter, voucherSearch]);

  const filteredFamilies = useMemo(() => {
    const q = familySearch.trim().toLowerCase();
    return families.filter((f) => {
      const st = getFamilyStatus(f);
      if (familyFilter !== 'all' && st.key !== familyFilter) return false;
      if (!q) return true;
      return (
        (f.name || '').toLowerCase().includes(q) ||
        (f.owner_email || '').toLowerCase().includes(q) ||
        (f.invite_code || '').toLowerCase().includes(q)
      );
    });
  }, [families, familyFilter, familySearch]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === 'email' && u.is_anonymous) return false;
      if (userFilter === 'anon' && !u.is_anonymous) return false;
      if (!q) return true;
      return (u.email || '').toLowerCase().includes(q) || (u.id || '').toLowerCase().includes(q);
    });
  }, [users, userFilter, userSearch]);

  // Guard 1: Supabase env not configured
  if (!saasEnabled) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="auth-brand">
            <div className="brand-mark" style={{ width: 44, height: 44, borderRadius: 13 }}>
              <img src="./icons/icon.svg" alt="RumahKita" width={44} height={44} />
            </div>
            <div>
              <h1 className="auth-title">Admin Panel RumahKita</h1>
              <p className="auth-sub">Mode Cloud SaaS belum aktif</p>
            </div>
          </div>
          <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
            Isi environment variables <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di Vercel
            atau <code>.env.local</code> terlebih dahulu untuk mengaktifkan Admin Panel.
          </p>
          <button type="button" className="btn btn-secondary" onClick={exitAdminMode}>
            Kembali ke Aplikasi
          </button>
        </div>
      </div>
    );
  }

  // Guard 2: Not signed in as Admin
  if (!isSaasAdmin) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="auth-brand">
            <div className="brand-mark" style={{ width: 46, height: 46, borderRadius: 14 }}>
              <img src="./icons/icon.svg" alt="RumahKita" width={46} height={46} />
            </div>
            <div>
              <h1 className="auth-title">Admin Panel</h1>
              <p className="auth-sub">Kelola Pelanggan, Voucher Pro & Sistem</p>
            </div>
          </div>

          {saasSession && (
            <div className="reminder-strip">
              <Icon name="shield" size={16} />
              <span>
                Saat ini masuk sebagai <strong>{currentEmail || 'Perangkat Anonim'}</strong> (bukan akun Admin). Masuk
                dengan email Admin di bawah ini.
              </span>
            </div>
          )}

          {loginError && (
            <div className="reminder-strip">
              <Icon name="bell" size={16} />
              <span>{loginError}</span>
            </div>
          )}

          <form className="form-stack" onSubmit={handleAdminLogin}>
            <div className="field">
              <label htmlFor="admin-login-email">Email Admin</label>
              <input
                id="admin-login-email"
                type="email"
                className="input"
                placeholder="admin@email.com"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="admin-login-pass">Password</label>
              <input
                id="admin-login-pass"
                type="password"
                className="input"
                placeholder="Masukkan password akun Supabase Anda"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ height: 44 }} disabled={loginBusy}>
              <Icon name="shield" size={16} />
              {loginBusy ? 'Memverifikasi akses admin...' : 'Masuk Admin Panel'}
            </button>
          </form>

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={exitAdminMode}>
              Kembali ke Aplikasi
            </button>
            {saasSession && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={logoutSaasAccount}>
                <Icon name="logout" size={14} />
                Keluar Akun
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const adminUrl = `${window.location.origin}${window.location.pathname}#admin`;

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg-canvas)' }}>
      {/* Top Admin Header */}
      <header className="topbar" style={{ position: 'sticky', top: 0, zIndex: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="brand-mark" style={{ width: 34, height: 34, borderRadius: 10 }}>
            <img src="./icons/icon.svg" alt="RumahKita" width={34} height={34} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="brand-name" style={{ fontSize: 15.5 }}>
                Admin RumahKita
              </span>
              <span className="badge badge-brand">
                <Icon name="shield" size={12} />
                Super Admin
              </span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>{currentEmail}</div>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => loadData()}
            disabled={loading}
          >
            <Icon name="refresh" size={14} />
            {loading ? 'Memuat...' : 'Segarkan'}
          </button>
          <button type="button" className="btn btn-soft btn-sm" onClick={exitAdminMode}>
            <Icon name="home" size={14} />
            {saasFamily ? 'Ke Aplikasi' : 'Halaman Masuk'}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={logoutSaasAccount}>
            <Icon name="logout" size={14} />
            Keluar
          </button>
        </div>
      </header>

      <main className="page-container">
        <div className="page-head">
          <div>
            <h1 className="page-title">Pusat Kendali RumahKita</h1>
            <p className="page-desc">
              Buat kode voucher Pro, pantau seluruh keluarga terdaftar, perpanjang paket pelanggan, dan kelola akses
              admin dari satu tempat.
            </p>
          </div>
          {overview?.generated_at && (
            <span className="badge badge-neutral">Diperbarui: {formatDateTime(overview.generated_at)}</span>
          )}
        </div>

        {loadError && (
          <div className="reminder-strip">
            <Icon name="bell" size={16} />
            <span>{loadError}</span>
          </div>
        )}

        {/* KPI Summary Cards */}
        <section className="grid-4" aria-label="Ringkasan statistik">
          <div className="stat-card">
            <span className="stat-label">Total Keluarga</span>
            <span className="stat-value num">{stats.total_families ?? 0}</span>
            <span className="stat-hint">
              {stats.active_trial ?? 0} Trial • {stats.expired_families ?? 0} Expired
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Paket Pro Aktif</span>
            <span className="stat-value num" style={{ color: 'var(--brand)' }}>
              {stats.active_pro ?? 0}
            </span>
            <span className="stat-hint">Keluarga berlangganan aktif</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Voucher Tersedia</span>
            <span className="stat-value num">{stats.available_vouchers ?? 0}</span>
            <span className="stat-hint">
              {stats.redeemed_vouchers ?? 0} terpakai dari {stats.total_vouchers ?? 0} total
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Pengguna & Perangkat</span>
            <span className="stat-value num">{stats.total_users ?? 0}</span>
            <span className="stat-hint">
              {stats.email_users ?? 0} email • {stats.anonymous_users ?? 0} perangkat undangan
            </span>
          </div>
        </section>

        {/* Admin Navigation Tabs */}
        <div className="tabs" role="tablist" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`tab-btn ${tab === 'vouchers' ? 'is-active' : ''}`}
            onClick={() => setTab('vouchers')}
          >
            Voucher Pro ({vouchers.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'families' ? 'is-active' : ''}`}
            onClick={() => setTab('families')}
          >
            Keluarga ({families.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'users' ? 'is-active' : ''}`}
            onClick={() => setTab('users')}
          >
            Pengguna ({users.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'admins' ? 'is-active' : ''}`}
            onClick={() => setTab('admins')}
          >
            Admin & Sistem ({admins.length})
          </button>
        </div>

        {/* ==================== TAB 1: VOUCHERS ==================== */}
        {tab === 'vouchers' && (
          <div className="form-stack" style={{ gap: 18 }}>
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Buat Kode Voucher Baru</h2>
                  <p className="card-subtitle">
                    Pilih preset durasi lalu klik buat — kode siap dikirim ke pembeli lewat WhatsApp.
                  </p>
                </div>
              </div>

              <div className="chip-row" style={{ marginBottom: 14 }}>
                {DURATION_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className={`chip ${Number(vDays) === p.days && vPlan === p.plan ? 'is-active' : ''}`}
                    onClick={() => {
                      setVDays(p.days);
                      setVPlan(p.plan);
                      setVPrefix(p.prefix);
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <form className="form-stack" onSubmit={handleCreateVouchers}>
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="adm-v-plan">Paket</label>
                    <select
                      id="adm-v-plan"
                      className="select"
                      value={vPlan}
                      onChange={(e) => setVPlan(e.target.value)}
                    >
                      <option value="pro">Keluarga Pro (pro)</option>
                      <option value="trial">Perpanjang Trial (trial)</option>
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="adm-v-days">Durasi (hari)</label>
                    <input
                      id="adm-v-days"
                      type="number"
                      min={1}
                      max={3650}
                      className="input num"
                      value={vDays}
                      onChange={(e) => setVDays(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="adm-v-count">Jumlah Kode (1–50)</label>
                    <input
                      id="adm-v-count"
                      type="number"
                      min={1}
                      max={50}
                      className="input num"
                      value={vCustomCode.trim() ? 1 : vCount}
                      onChange={(e) => setVCount(e.target.value)}
                      disabled={Boolean(vCustomCode.trim())}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="adm-v-prefix">Prefix Otomatis</label>
                    <input
                      id="adm-v-prefix"
                      className="input num"
                      style={{ textTransform: 'uppercase' }}
                      placeholder="RK-PRO-THN"
                      value={vPrefix}
                      onChange={(e) => setVPrefix(e.target.value.toUpperCase())}
                      disabled={Boolean(vCustomCode.trim())}
                    />
                  </div>
                </div>

                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="adm-v-custom">Kode Kustom (opsional — kosongkan untuk otomatis)</label>
                    <input
                      id="adm-v-custom"
                      className="input num"
                      style={{ textTransform: 'uppercase' }}
                      placeholder="Contoh: RK-PRO-BUDI2026"
                      value={vCustomCode}
                      onChange={(e) => setVCustomCode(e.target.value.toUpperCase())}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="adm-v-note">Catatan Pembeli / Batch</label>
                    <input
                      id="adm-v-note"
                      className="input"
                      placeholder="Contoh: Pembeli WA - Keluarga Budi"
                      value={vNote}
                      onChange={(e) => setVNote(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <button type="submit" className="btn btn-primary" disabled={vBusy}>
                    <Icon name="sparkles" size={16} />
                    {vBusy ? 'Membuat voucher...' : 'Generate Kode Voucher'}
                  </button>
                </div>
              </form>

              {lastCreatedVouchers.length > 0 && (
                <div
                  style={{
                    marginTop: 16,
                    padding: 14,
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--brand-tint)',
                    border: '1px solid var(--border-mid)',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 8 }}>
                    Voucher Baru Siap Dikirim ({lastCreatedVouchers.length})
                  </div>
                  <div className="item-list">
                    {lastCreatedVouchers.map((item) => (
                      <div
                        key={item.code}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          flexWrap: 'wrap',
                          background: 'var(--bg-surface)',
                          padding: '10px 12px',
                          borderRadius: 'var(--radius-sm)',
                        }}
                      >
                        <div>
                          <div className="num" style={{ fontWeight: 800, fontSize: 15, letterSpacing: '0.04em' }}>
                            {item.code}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                            {item.plan.toUpperCase()} • {item.duration_days} hari
                            {item.note ? ` • ${item.note}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleCopy(item.code, `Kode ${item.code} disalin`)}
                          >
                            <Icon name="copy" size={14} />
                            Salin Kode
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() =>
                              handleCopy(buildVoucherWhatsAppMessage(item), 'Pesan WA siap kirim disalin!')
                            }
                          >
                            <Icon name="copy" size={14} />
                            Salin Pesan WA
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Voucher List */}
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Daftar Voucher ({filteredVouchers.length})</h2>
                  <p className="card-subtitle">Pantau voucher yang masih tersedia maupun yang sudah diklaim keluarga.</p>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  marginBottom: 14,
                }}
              >
                <div className="chip-row">
                  {[
                    { id: 'all', label: 'Semua' },
                    { id: 'available', label: 'Tersedia' },
                    { id: 'redeemed', label: 'Sudah Dipakai' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`chip ${voucherFilter === f.id ? 'is-active' : ''}`}
                      onClick={() => setVoucherFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <input
                  className="input"
                  style={{ maxWidth: 260 }}
                  placeholder="Cari kode / catatan / keluarga..."
                  value={voucherSearch}
                  onChange={(e) => setVoucherSearch(e.target.value)}
                />
              </div>

              {filteredVouchers.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-title">Belum ada voucher di filter ini</div>
                  <p className="empty-state-desc">Buat voucher pertama Anda lewat form di atas.</p>
                </div>
              ) : (
                <div className="item-list">
                  {filteredVouchers.map((v) => {
                    const isUsed = Boolean(v.redeemed_by_family_id);
                    return (
                      <div key={v.code} className="list-row">
                        <div className="row-main">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span className="row-title num" style={{ letterSpacing: '0.03em' }}>
                              {v.code}
                            </span>
                            <span className={`badge ${isUsed ? 'badge-neutral' : 'badge-success'}`}>
                              {isUsed ? 'Sudah Dipakai' : 'Tersedia'}
                            </span>
                            <span className="badge badge-brand">
                              {(v.plan || 'pro').toUpperCase()} • {v.duration_days} hr
                            </span>
                          </div>
                          <div className="row-meta">
                            {v.note && <span>Catatan: {v.note}</span>}
                            <span>Dibuat: {formatDateShort(v.created_at)}</span>
                            {isUsed && (
                              <span>
                                Diklaim oleh <strong>{v.redeemed_family_name || v.redeemed_by_family_id}</strong> (
                                {formatDateTime(v.redeemed_at)})
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="row-end" style={{ flexDirection: 'row', alignItems: 'center' }}>
                          {!isUsed && (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleCopy(v.code, `Kode ${v.code} disalin`)}
                                title="Salin kode"
                              >
                                <Icon name="copy" size={14} />
                                Kode
                              </button>
                              <button
                                type="button"
                                className="btn btn-soft btn-sm"
                                onClick={() =>
                                  handleCopy(buildVoucherWhatsAppMessage(v), 'Pesan WA voucher disalin')
                                }
                                title="Salin pesan WhatsApp"
                              >
                                Pesan WA
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger-soft btn-icon"
                                onClick={() => handleDeleteVoucher(v.code)}
                                title="Hapus voucher"
                                aria-label={`Hapus voucher ${v.code}`}
                              >
                                <Icon name="trash" size={15} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ==================== TAB 2: FAMILIES ==================== */}
        {tab === 'families' && (
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Daftar Keluarga Terdaftar ({filteredFamilies.length})</h2>
                <p className="card-subtitle">
                  Perpanjang paket manual, putar kode undangan, atau bersihkan ruang keluarga uji coba.
                </p>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                marginBottom: 14,
              }}
            >
              <div className="chip-row">
                {[
                  { id: 'all', label: 'Semua' },
                  { id: 'pro', label: 'Pro Aktif' },
                  { id: 'trial', label: 'Trial' },
                  { id: 'expired', label: 'Expired' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`chip ${familyFilter === f.id ? 'is-active' : ''}`}
                    onClick={() => setFamilyFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <input
                className="input"
                style={{ maxWidth: 280 }}
                placeholder="Cari nama keluarga / email / kode..."
                value={familySearch}
                onChange={(e) => setFamilySearch(e.target.value)}
              />
            </div>

            {filteredFamilies.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-title">Belum ada ruang keluarga</div>
                <p className="empty-state-desc">
                  Saat pelanggan baru mendaftar di RumahKita, ruang keluarga mereka akan otomatis muncul di sini.
                </p>
              </div>
            ) : (
              <div className="item-list">
                {filteredFamilies.map((fam) => {
                  const st = getFamilyStatus(fam);
                  return (
                    <div key={fam.id} className="list-row">
                      <div className="row-main">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span className="row-title">{fam.name}</span>
                          <span className={`badge ${st.badge}`}>{st.label}</span>
                          <span className="badge badge-neutral num">{fam.invite_code}</span>
                        </div>
                        <div className="row-meta">
                          <span>Pemilik: {fam.owner_email || fam.owner_user_id?.slice(0, 8)}</span>
                          <span>Aktif s/d: {formatDateShort(fam.plan_expires_at)}</span>
                          <span>{fam.device_count} perangkat</span>
                          <span>{fam.member_count} profil</span>
                          <span>Sync terakhir: {formatDateTime(fam.updated_at)}</span>
                        </div>
                      </div>
                      <div className="row-end" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => openPlanModal(fam)}
                        >
                          <Icon name="sparkles" size={14} />
                          Atur Paket
                        </button>
                        {fam.owner_user_id && fam.owner_email && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() =>
                              openResetPasswordModal({
                                userId: fam.owner_user_id,
                                email: fam.owner_email,
                                familyName: fam.name,
                              })
                            }
                            title="Reset password pemilik keluarga"
                          >
                            <Icon name="lock" size={14} />
                            Reset PW
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleCopy(fam.invite_code, `Kode undangan ${fam.invite_code} disalin`)}
                          title="Salin kode undangan"
                        >
                          <Icon name="copy" size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleRotateFamilyInvite(fam)}
                          title="Putar / ganti kode undangan"
                        >
                          <Icon name="refresh" size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-soft btn-icon"
                          onClick={() => setConfirmDeleteFam(fam)}
                          title="Hapus ruang keluarga"
                          aria-label={`Hapus keluarga ${fam.name}`}
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ==================== TAB 3: USERS ==================== */}
        {tab === 'users' && (
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Akun Pengguna Terdaftar ({filteredUsers.length})</h2>
                <p className="card-subtitle">
                  Menampilkan hingga 200 akun terbaru di Supabase Auth. Klik <strong>Reset Password</strong> untuk membantu pelanggan yang lupa password.
                </p>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                marginBottom: 14,
              }}
            >
              <div className="chip-row">
                {[
                  { id: 'all', label: 'Semua' },
                  { id: 'email', label: 'Akun Email' },
                  { id: 'anon', label: 'Perangkat Anonim' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`chip ${userFilter === f.id ? 'is-active' : ''}`}
                    onClick={() => setUserFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <input
                className="input"
                style={{ maxWidth: 260 }}
                placeholder="Cari email atau ID..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>

            {filteredUsers.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-title">Tidak ada pengguna ditemukan</div>
              </div>
            ) : (
              <div className="item-list">
                {filteredUsers.map((u) => (
                  <div key={u.id} className="list-row">
                    <div className="row-main">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="row-title">
                          {u.is_anonymous ? `Perangkat Anonim (${u.id.slice(0, 8)})` : u.email || u.id}
                        </span>
                        <span className={`badge ${u.is_anonymous ? 'badge-neutral' : 'badge-brand'}`}>
                          {u.is_anonymous ? 'Undangan 1-Klik' : 'Email'}
                        </span>
                        <span className="badge badge-teal">{u.family_count} keluarga</span>
                      </div>
                      <div className="row-meta">
                        <span>Daftar: {formatDateTime(u.created_at)}</span>
                        <span>Login terakhir: {formatDateTime(u.last_sign_in_at)}</span>
                      </div>
                    </div>
                    {!u.is_anonymous && u.email && (
                      <div className="row-end" style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            openResetPasswordModal({
                              userId: u.id,
                              email: u.email,
                            })
                          }
                        >
                          <Icon name="lock" size={14} />
                          Reset Password
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ==================== TAB 4: ADMINS & SYSTEM ==================== */}
        {tab === 'admins' && (
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Daftar Email Admin</h2>
                  <p className="card-subtitle">
                    Hanya email di bawah ini yang dapat membuka Admin Panel dan mengeksekusi RPC Admin.
                  </p>
                </div>
              </div>

              <div className="item-list" style={{ marginBottom: 16 }}>
                {admins.map((adm) => {
                  const isSelf = adm.email.toLowerCase() === currentEmail.toLowerCase();
                  return (
                    <div key={adm.email} className="list-row">
                      <div className="row-main">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span className="row-title">{adm.email}</span>
                          {isSelf && <span className="badge badge-brand">Anda</span>}
                        </div>
                        <div className="row-meta">
                          {adm.note && <span>{adm.note}</span>}
                          <span>Ditambahkan: {formatDateShort(adm.created_at)}</span>
                        </div>
                      </div>
                      {!isSelf && admins.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-danger-soft btn-icon"
                          disabled={adminActionBusy}
                          onClick={() => handleRemoveAdmin(adm.email)}
                          title="Cabut akses admin"
                          aria-label={`Cabut akses admin ${adm.email}`}
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <form className="form-stack" onSubmit={handleAddAdmin}>
                <div className="field">
                  <label htmlFor="adm-new-email">Tambah Email Admin Baru</label>
                  <input
                    id="adm-new-email"
                    type="email"
                    className="input"
                    placeholder="rekan@email.com"
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="adm-new-note">Catatan (opsional)</label>
                  <input
                    id="adm-new-note"
                    className="input"
                    placeholder="Contoh: Admin CS WhatsApp"
                    value={newAdminNote}
                    onChange={(e) => setNewAdminNote(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-sm" disabled={adminActionBusy}>
                  <Icon name="plus" size={15} />
                  {adminActionBusy ? 'Menyimpan...' : 'Tambah Admin'}
                </button>
              </form>
            </section>

            <div className="form-stack" style={{ gap: 16 }}>
              <section className="card">
                <div className="card-header">
                  <div>
                    <h2 className="card-title">Ganti Password Admin Saya</h2>
                    <p className="card-subtitle">
                      Perbarui password untuk akun <strong>{currentEmail}</strong> yang sedang Anda gunakan.
                    </p>
                  </div>
                </div>

                <form className="form-stack" onSubmit={handleChangeMyAdminPassword}>
                  {myPassError && (
                    <div className="reminder-strip">
                      <Icon name="bell" size={16} />
                      <span>{myPassError}</span>
                    </div>
                  )}
                  <div className="field">
                    <label htmlFor="adm-my-new-pass">Password Baru</label>
                    <input
                      id="adm-my-new-pass"
                      type="password"
                      minLength={6}
                      className="input"
                      placeholder="Minimal 6 karakter"
                      value={myNewPassword}
                      onChange={(e) => setMyNewPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="adm-my-confirm-pass">Ulangi Password Baru</label>
                    <input
                      id="adm-my-confirm-pass"
                      type="password"
                      minLength={6}
                      className="input"
                      placeholder="Ketik ulang password baru"
                      value={myConfirmPassword}
                      onChange={(e) => setMyConfirmPassword(e.target.value)}
                      required
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={myPassBusy}>
                    <Icon name="lock" size={15} />
                    {myPassBusy ? 'Menyimpan...' : 'Simpan Password Admin'}
                  </button>
                </form>
              </section>

              <section className="card">
                <div className="card-header">
                  <div>
                    <h2 className="card-title">Status Sistem & Integrasi</h2>
                    <p className="card-subtitle">Konfigurasi cloud aktif pada build aplikasi ini.</p>
                  </div>
                </div>

                <div className="item-list">
                  <div className="list-row">
                    <div className="row-main">
                      <div className="row-title">URL Admin Panel</div>
                      <div className="row-meta" style={{ wordBreak: 'break-all' }}>
                        {adminUrl}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleCopy(adminUrl, 'URL Admin Panel disalin')}
                    >
                      <Icon name="copy" size={14} />
                      Salin
                    </button>
                  </div>

                  <div className="list-row">
                    <div className="row-main">
                      <div className="row-title">Supabase Project URL</div>
                      <div className="row-meta" style={{ wordBreak: 'break-all' }}>
                        {envConfig.url || 'Belum dikonfigurasi'}
                      </div>
                    </div>
                    <span className="badge badge-success">Terhubung</span>
                  </div>

                  <div className="list-row">
                    <div className="row-main">
                      <div className="row-title">WhatsApp Admin (VITE_ADMIN_WHATSAPP)</div>
                      <div className="row-meta">
                        {adminWhatsApp ? (
                          <span className="num">+{adminWhatsApp}</span>
                        ) : (
                          'Belum diset — atur di Vercel Environment Variables agar tombol pesan voucher WA muncul.'
                        )}
                      </div>
                    </div>
                    <span className={`badge ${adminWhatsApp ? 'badge-success' : 'badge-amber'}`}>
                      {adminWhatsApp ? 'Aktif' : 'Belum Diset'}
                    </span>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}
      </main>

      {/* Modal: Kelola Paket Keluarga */}
      <Modal
        open={Boolean(editFamily)}
        title={editFamily ? `Atur Paket — ${editFamily.name}` : 'Atur Paket'}
        onClose={() => setEditFamily(null)}
      >
        {editFamily && (
          <div className="form-stack" style={{ gap: 16 }}>
            <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
              Pemilik: <strong>{editFamily.owner_email || '—'}</strong> • Aktif saat ini s/d{' '}
              <strong>{formatDateShort(editFamily.plan_expires_at)}</strong>
            </div>

            <div>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 8 }}>Aksi Cepat Perpanjang</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={familyActionBusy}
                  onClick={() => handleQuickExtend(editFamily, 'trial', 14)}
                >
                  +14 Hari Trial
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={familyActionBusy}
                  onClick={() => handleQuickExtend(editFamily, 'pro', 30)}
                >
                  +30 Hari Pro
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={familyActionBusy}
                  onClick={() => handleQuickExtend(editFamily, 'pro', 90)}
                >
                  +90 Hari Pro
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={familyActionBusy}
                  onClick={() => handleQuickExtend(editFamily, 'pro', 365)}
                >
                  +1 Tahun Pro
                </button>
                <button
                  type="button"
                  className="btn btn-danger-soft btn-sm"
                  disabled={familyActionBusy}
                  onClick={() => handleQuickExtend(editFamily, 'expired', null)}
                >
                  Nonaktifkan (Expired)
                </button>
              </div>
            </div>

            <hr style={{ border: 0, borderTop: '1px solid var(--border-soft)' }} />

            <form className="form-stack" onSubmit={handleSaveCustomPlan}>
              <div style={{ fontSize: 12.5, fontWeight: 700 }}>Atau Atur Manual</div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="adm-edit-plan">Status Paket</label>
                  <select
                    id="adm-edit-plan"
                    className="select"
                    value={editPlan}
                    onChange={(e) => setEditPlan(e.target.value)}
                  >
                    <option value="pro">Pro</option>
                    <option value="trial">Trial</option>
                    <option value="expired">Expired</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="adm-edit-date">Aktif Sampai Tanggal</label>
                  <input
                    id="adm-edit-date"
                    type="date"
                    className="input num"
                    value={editExpiryDate}
                    onChange={(e) => setEditExpiryDate(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditFamily(null)}>
                  Batal
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={familyActionBusy}>
                  {familyActionBusy ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* Modal: Konfirmasi Hapus Keluarga */}
      <Modal
        open={Boolean(confirmDeleteFam)}
        title="Hapus Ruang Keluarga?"
        onClose={() => setConfirmDeleteFam(null)}
      >
        {confirmDeleteFam && (
          <div className="form-stack" style={{ gap: 14 }}>
            <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
              Anda akan menghapus ruang keluarga <strong>{confirmDeleteFam.name}</strong> (
              {confirmDeleteFam.owner_email || confirmDeleteFam.invite_code}) beserta seluruh data dan tautan
              perangkatnya. Tindakan ini tidak bisa dibatalkan.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmDeleteFam(null)}>
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger-soft btn-sm"
                disabled={familyActionBusy}
                onClick={handleConfirmDeleteFamily}
              >
                {familyActionBusy ? 'Menghapus...' : 'Ya, Hapus Permanen'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal: Reset Password Pengguna */}
      <Modal
        open={Boolean(resetTarget)}
        title="Reset Password Pengguna"
        onClose={closeResetPasswordModal}
      >
        {resetTarget && (
          <div className="form-stack" style={{ gap: 14 }}>
            <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
              Target akun: <strong>{resetTarget.email}</strong>
              {resetTarget.familyName ? ` (${resetTarget.familyName})` : ''}
            </div>

            {resetResult ? (
              <div
                style={{
                  padding: 14,
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--brand-tint)',
                  border: '1px solid var(--border-mid)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--brand)' }}>
                  Password berhasil diperbarui!
                </div>
                <div style={{ fontSize: 13, color: 'var(--ink-primary)' }}>
                  <div>
                    Email: <strong>{resetResult.email}</strong>
                  </div>
                  <div>
                    Password Baru:{' '}
                    <strong className="num" style={{ letterSpacing: '0.04em' }}>
                      {resetResult.newPassword}
                    </strong>
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleCopy(resetResult.newPassword, 'Password baru disalin')}
                  >
                    <Icon name="copy" size={14} />
                    Salin Password
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      handleCopy(
                        buildPasswordResetWhatsAppMessage(resetResult),
                        'Pesan WA info password baru disalin!'
                      )
                    }
                  >
                    <Icon name="copy" size={14} />
                    Salin Pesan WA
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={closeResetPasswordModal}
                  >
                    Selesai
                  </button>
                </div>
              </div>
            ) : (
              <form className="form-stack" onSubmit={handleResetUserPassword}>
                {resetError && (
                  <div className="reminder-strip">
                    <Icon name="bell" size={16} />
                    <span>{resetError}</span>
                  </div>
                )}

                <div className="field">
                  <label htmlFor="adm-reset-pw">Password Baru (minimal 6 karakter)</label>
                  <input
                    id="adm-reset-pw"
                    type={resetShowPassword ? 'text' : 'password'}
                    minLength={6}
                    maxLength={128}
                    className="input num"
                    style={{ fontWeight: 700, letterSpacing: '0.03em' }}
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    required
                  />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setResetPassword(generateTempPassword())}
                  >
                    <Icon name="refresh" size={14} />
                    Buat Acak
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setResetShowPassword((v) => !v)}
                  >
                    {resetShowPassword ? 'Sembunyikan' : 'Tampilkan'}
                  </button>
                </div>

                <p style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  Password baru langsung aktif seketika — setelah disimpan, Anda bisa langsung menyalin pesan WhatsApp
                  untuk dikirim ke pelanggan.
                </p>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={closeResetPasswordModal}
                  >
                    Batal
                  </button>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={resetBusy}>
                    <Icon name="lock" size={14} />
                    {resetBusy ? 'Menyimpan...' : 'Simpan Password Baru'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
