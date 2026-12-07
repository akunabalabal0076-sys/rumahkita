import { useRef, useState } from 'react';
import { Icon } from '../components/Icons';
import { Modal } from '../components/Modal';
import {
  buildInviteUrl,
  getEnvSupabaseDefaults,
  SUPABASE_SQL_SNIPPET,
} from '../core/cloudSync';
import { formatDate, formatRupiah, todayISO } from '../core/format';
import {
  ACCENT_PALETTE,
  BUILTIN_MODULES,
  CUSTOM_MODULE_TEMPLATES,
  getAccent,
} from '../core/registry';
import { buildSaasInviteUrl } from '../core/saasClient';
import { buildBackupPayload, parseBackupPayload } from '../core/storage';
import { useFamily } from '../core/store';

const AVATARS = ['👨🏻', '👩🏻', '🧒🏻', '👧🏻', '👦🏻', '👴🏻', '👵🏻', '🧑🏻', '👶🏻'];
const CUSTOM_ICONS = [
  { id: 'receipt', label: 'Tagihan' },
  { id: 'heart', label: 'Kesehatan' },
  { id: 'sparkles', label: 'Tabungan' },
  { id: 'book', label: 'Sekolah' },
  { id: 'folder', label: 'Catatan' },
  { id: 'bell', label: 'Pengingat' },
];

export function SettingsModule() {
  const {
    state,
    saasEnabled,
    saasFamily,
    planStatus,
    adminWhatsApp,
    cloudConfig,
    syncStatus,
    syncError,
    lastSyncedAt,
    setActiveRoute,
    toggleModuleEnabled,
    createCustomModule,
    toggleCustomModuleEnabled,
    deleteCustomModule,
    addMember,
    updateMember,
    deleteMember,
    updateFamilySettings,
    rotateInviteCode,
    redeemVoucher,
    logoutSaasAccount,
    connectCloudRoom,
    disconnectCloud,
    syncNow,
    importFullState,
    clearAllDataForFreshStart,
    notify,
  } = useFamily();

  const envDefaults = getEnvSupabaseDefaults();

  const [tab, setTab] = useState('cloud');
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [pinEditMember, setPinEditMember] = useState(null);
  const [pinDraft, setPinDraft] = useState('');
  const fileInputRef = useRef(null);

  // SaaS Voucher state
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherBusy, setVoucherBusy] = useState(false);
  const [voucherError, setVoucherError] = useState('');

  // Cloud sync form (legacy / self-hosted)
  const [cloudUrl, setCloudUrl] = useState(cloudConfig?.url || envDefaults.url || '');
  const [cloudKey, setCloudKey] = useState(cloudConfig?.anonKey || envDefaults.anonKey || '');
  const [roomCode, setRoomCode] = useState(cloudConfig?.roomCode || 'KELUARGA-KITA');
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudFeedback, setCloudFeedback] = useState('');
  const [showSql, setShowSql] = useState(false);

  // Family name form
  const [familyNameDraft, setFamilyNameDraft] = useState(state.familyName);

  // Custom module form
  const [cmName, setCmName] = useState('');
  const [cmDesc, setCmDesc] = useState('');
  const [cmOwner, setCmOwner] = useState('Semua');
  const [cmIcon, setCmIcon] = useState('folder');
  const [cmAccent, setCmAccent] = useState('brand');
  const [cmParentOnly, setCmParentOnly] = useState(false);
  const [cmHasAmount, setCmHasAmount] = useState(true);
  const [cmHasDueDate, setCmHasDueDate] = useState(true);
  const [cmCats, setCmCats] = useState('Umum, Penting, Rutin');

  // New member form
  const [memName, setMemName] = useState('');
  const [memRole, setMemRole] = useState('child');
  const [memAvatar, setMemAvatar] = useState('👦🏻');
  const [memPin, setMemPin] = useState('0000');
  const [memAllowance, setMemAllowance] = useState('75000');

  const toggleableBuiltins = BUILTIN_MODULES.filter((m) => !m.core);
  const inviteLink = cloudConfig ? buildInviteUrl(cloudConfig) : '';
  const saasInviteLink = saasFamily?.invite_code ? buildSaasInviteUrl(saasFamily.invite_code) : '';

  async function handleRedeemVoucher(e) {
    e.preventDefault();
    if (!voucherCode.trim()) return;
    setVoucherBusy(true);
    setVoucherError('');
    const res = await redeemVoucher(voucherCode);
    setVoucherBusy(false);
    if (res.ok) {
      setVoucherCode('');
    } else {
      setVoucherError(res.error || 'Kode voucher tidak valid.');
    }
  }

  function handleCopySaasInvite() {
    if (!saasInviteLink) return;
    navigator.clipboard?.writeText(saasInviteLink);
    notify('Link undangan aman disalin — tinggal kirim ke WhatsApp keluarga!');
  }

  async function handleConnectCloud(e) {
    e.preventDefault();
    setCloudBusy(true);
    setCloudFeedback('');
    const res = await connectCloudRoom({ url: cloudUrl, anonKey: cloudKey, roomCode, action: 'auto' });
    setCloudBusy(false);
    if (!res.ok) {
      setCloudFeedback(res.error || 'Gagal menyambungkan ke Supabase.');
    }
  }

  function handleCopyInvite() {
    if (!inviteLink) return;
    navigator.clipboard?.writeText(inviteLink);
    notify('Link undangan disalin — tinggal kirim lewat WhatsApp!');
  }

  function handleCopySql() {
    navigator.clipboard?.writeText(SUPABASE_SQL_SNIPPET);
    notify('Script SQL Supabase disalin');
  }

  function handleAddFromTemplate(tpl) {
    const exists = (state.customModules || []).some(
      (m) => m.name.toLowerCase() === tpl.name.toLowerCase()
    );
    if (exists) {
      notify(`Modul "${tpl.name}" sudah aktif di menu`);
      return;
    }
    const route = createCustomModule(tpl);
    setActiveRoute(route);
  }

  function handleCreateCustom(e) {
    e.preventDefault();
    if (!cmName.trim()) return;
    const categories = cmCats
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const route = createCustomModule({
      name: cmName,
      description: cmDesc || `Catatan ${cmName} untuk keluarga`,
      ownerHint: cmOwner,
      icon: cmIcon,
      accent: cmAccent,
      parentOnly: cmParentOnly,
      hasAmount: cmHasAmount,
      hasDueDate: cmHasDueDate,
      categories: categories.length > 0 ? categories : ['Umum'],
    });
    setCmName('');
    setCmDesc('');
    setCmParentOnly(false);
    setCustomModalOpen(false);
    setActiveRoute(route);
  }

  function handleAddMember(e) {
    e.preventDefault();
    if (!memName.trim()) return;
    const accent = ACCENT_PALETTE[state.members.length % ACCENT_PALETTE.length];
    addMember({
      name: memName,
      role: memRole,
      avatar: memAvatar,
      color: accent.color,
      tint: accent.tint,
      pin: memPin || (memRole === 'parent' ? '1234' : '0000'),
      weeklyAllowance: memRole === 'child' ? Number(memAllowance) || 0 : 0,
    });
    setMemName('');
    setMemberModalOpen(false);
  }

  function handleSavePin(e) {
    e.preventDefault();
    if (!pinEditMember || !pinDraft.trim()) return;
    updateMember(pinEditMember.id, { pin: pinDraft.trim() });
    setPinEditMember(null);
    setPinDraft('');
  }

  function handleExportBackup() {
    const payload = buildBackupPayload(state);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rumahkita-cadangan-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('File cadangan berhasil diunduh');
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseBackupPayload(String(reader.result || ''));
        if (window.confirm('Pulihkan data dari file ini? Data saat ini akan diganti.')) {
          importFullState(parsed);
        }
      } catch (err) {
        notify(err.message || 'Gagal membaca file cadangan');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Kelola Modul, PIN & Cloud</h1>
          <p className="page-desc">
            Sambungkan sinkronisasi antar HP, undang anggota keluarga, atur PIN, dan tambah fitur baru sesuai kebutuhan.
          </p>
        </div>
        <button
          id="btn-create-custom-module"
          type="button"
          className="btn btn-primary"
          onClick={() => setCustomModalOpen(true)}
        >
          <Icon name="plus" size={16} />
          Buat Modul Baru
        </button>
      </div>

      <div className="tabs" role="tablist" style={{ flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`tab-btn ${tab === 'cloud' ? 'is-active' : ''}`}
          onClick={() => setTab('cloud')}
        >
          {saasEnabled && saasFamily
            ? 'Paket & Undangan ●'
            : `Sinkron Multi-HP ${cloudConfig ? '●' : ''}`}
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'modules' ? 'is-active' : ''}`}
          onClick={() => setTab('modules')}
        >
          Modul & Fitur
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'family' ? 'is-active' : ''}`}
          onClick={() => setTab('family')}
        >
          Anggota & PIN ({state.members.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'backup' ? 'is-active' : ''}`}
          onClick={() => setTab('backup')}
        >
          Cadangan Data
        </button>
      </div>

      {/* TAB: SAAS PLAN, VOUCHER & SECURE INVITE */}
      {tab === 'cloud' && saasEnabled && saasFamily && (
        <>
          <section className="card form-stack">
            <div className="card-header" style={{ marginBottom: 0, flexWrap: 'wrap' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h2 className="card-title">Status Paket Keluarga</h2>
                  <span
                    className={`badge ${
                      planStatus.plan === 'pro'
                        ? 'badge-brand'
                        : planStatus.plan === 'expired'
                        ? 'badge-danger'
                        : 'badge-amber'
                    }`}
                  >
                    <Icon name="shield" size={13} />
                    {planStatus.label}
                  </span>
                </div>
                <p className="card-subtitle">
                  Ruang: <strong>{saasFamily.name}</strong>
                  {planStatus.expiresAt
                    ? ` • Berlaku s/d ${formatDate(planStatus.expiresAt.slice(0, 10))}`
                    : ''}
                  {lastSyncedAt
                    ? ` • Tersinkron ${new Date(lastSyncedAt).toLocaleTimeString('id-ID')}`
                    : ''}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={syncNow}>
                  <Icon name="refresh" size={14} />
                  Sinkronkan
                </button>
                <button
                  type="button"
                  className="btn btn-danger-soft btn-sm"
                  onClick={() => {
                    if (window.confirm('Keluar dari akun keluarga di perangkat ini?')) {
                      logoutSaasAccount();
                    }
                  }}
                >
                  <Icon name="logout" size={14} />
                  Keluar Akun
                </button>
              </div>
            </div>

            {/* Voucher Activation Form */}
            <form
              onSubmit={handleRedeemVoucher}
              style={{
                background: 'var(--bg-canvas)',
                padding: 16,
                borderRadius: 'var(--radius-sm)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>
                Aktivasi / Perpanjang Paket Pro dengan Kode Voucher
              </div>
              <p style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                Sudah mendapatkan kode voucher dari WhatsApp Admin? Masukkan di bawah untuk langsung mengaktifkan atau memperpanjang masa aktif seluruh HP keluarga.
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  id="input-voucher-code"
                  className="input num"
                  style={{ flex: 1, minWidth: 200, textTransform: 'uppercase', fontWeight: 700, background: 'var(--bg-surface)' }}
                  placeholder="Contoh: RK-PRO-THN-001"
                  value={voucherCode}
                  onChange={(e) => {
                    setVoucherCode(e.target.value.toUpperCase());
                    setVoucherError('');
                  }}
                  required
                />
                <button type="submit" className="btn btn-primary" disabled={voucherBusy}>
                  <Icon name="sparkles" size={15} />
                  {voucherBusy ? 'Memeriksa...' : 'Aktifkan Voucher'}
                </button>
              </div>
              {voucherError && (
                <div style={{ fontSize: 13, color: 'var(--danger)', fontWeight: 600 }}>
                  {voucherError}
                </div>
              )}
              {adminWhatsApp && (
                <div>
                  <a
                    href={`https://wa.me/${adminWhatsApp}?text=${encodeURIComponent(
                      `Halo Admin RumahKita, saya ingin beli/perpanjang Voucher Paket Pro untuk "${saasFamily.name}" (ID: ${saasFamily.id.slice(0, 8)}).`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary btn-sm"
                    style={{ textDecoration: 'none' }}
                  >
                    Beli / Perpanjang Voucher via WhatsApp
                  </a>
                </div>
              )}
            </form>
          </section>

          {/* Secure Family Invite Card */}
          <section className="card form-stack">
            <div className="card-header" style={{ marginBottom: 0, flexWrap: 'wrap' }}>
              <div>
                <h2 className="card-title">Undang Ibu, Kakak & Adik (Aman & Privat)</h2>
                <p className="card-subtitle">
                  Data keluargamu terisolasi penuh (Row Level Security). Hanya perangkat yang diundang dengan kode ini yang bisa bergabung.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => {
                  if (
                    window.confirm(
                      'Ganti kode undangan dengan yang baru? Link undangan lama tidak akan bisa dipakai lagi untuk perangkat baru.'
                    )
                  ) {
                    rotateInviteCode();
                  }
                }}
              >
                <Icon name="refresh" size={14} />
                Ganti Kode
              </button>
            </div>

            <div
              style={{
                background: 'var(--brand-tint)',
                padding: 16,
                borderRadius: 'var(--radius-sm)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--brand-ink)' }}>
                  Kode Undangan:
                </span>
                <span
                  className="badge badge-brand num"
                  style={{ fontSize: 14, fontWeight: 800, letterSpacing: '0.06em', padding: '4px 12px', background: '#fff' }}
                >
                  {saasFamily.invite_code}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  className="input"
                  readOnly
                  value={saasInviteLink}
                  style={{ flex: 1, minWidth: 220, background: 'var(--bg-surface)', fontSize: 12.5 }}
                  onFocus={(e) => e.target.select()}
                />
                <button type="button" className="btn btn-primary" onClick={handleCopySaasInvite}>
                  <Icon name="copy" size={15} />
                  Salin Link Undangan
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {/* TAB: LEGACY CLOUD SYNC (only when !saasEnabled) */}
      {tab === 'cloud' && !(saasEnabled && saasFamily) && (
        <>
          {cloudConfig && (
            <section className="card form-stack">
              <div className="card-header" style={{ marginBottom: 0, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h2 className="card-title">Terhubung ke Cloud Supabase</h2>
                    <span className={`badge ${syncStatus === 'error' ? 'badge-danger' : 'badge-success'}`}>
                      {syncStatus === 'error' ? 'Gangguan' : 'Online Realtime'}
                    </span>
                  </div>
                  <p className="card-subtitle">
                    Kode Keluarga: <strong>{cloudConfig.roomCode}</strong>
                    {lastSyncedAt
                      ? ` • Terakhir sinkron ${new Date(lastSyncedAt).toLocaleTimeString('id-ID')}`
                      : ''}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={syncNow}>
                    <Icon name="refresh" size={14} />
                    Sinkronkan
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-sm"
                    onClick={() => {
                      if (window.confirm('Putuskan sinkronisasi cloud di perangkat ini?')) {
                        disconnectCloud();
                      }
                    }}
                  >
                    Putuskan
                  </button>
                </div>
              </div>

              <div
                style={{
                  background: 'var(--brand-tint)',
                  padding: 16,
                  borderRadius: 'var(--radius-sm)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ fontWeight: 750, fontSize: 14.5, color: 'var(--brand-ink)' }}>
                  Undang Ibu, Kakak & Adik (1 Klik Lewat WhatsApp)
                </div>
                <p style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                  Kirim link undangan ini ke grup WhatsApp keluarga. Saat mereka klik link-nya di HP masing-masing,
                  aplikasi langsung terhubung ke ruang <strong>{cloudConfig.roomCode}</strong> — tinggal pilih profil
                  & masukkan PIN masing-masing!
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    className="input"
                    readOnly
                    value={inviteLink}
                    style={{ flex: 1, minWidth: 220, background: 'var(--bg-surface)', fontSize: 12.5 }}
                    onFocus={(e) => e.target.select()}
                  />
                  <button type="button" className="btn btn-primary" onClick={handleCopyInvite}>
                    <Icon name="copy" size={15} />
                    Salin Link Undangan
                  </button>
                </div>
              </div>
            </section>
          )}

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">
                  {cloudConfig ? 'Ubah Konfigurasi Supabase' : 'Aktifkan Sinkronisasi Online Antar HP (Gratis)'}
                </h2>
                <p className="card-subtitle">
                  Pakai proyek Supabase gratis agar catatan Ayah, Ibu, Kakak, dan Adik langsung sinkron real-time antar HP.
                </p>
              </div>
            </div>

            <form className="form-stack" onSubmit={handleConnectCloud}>
              <div className="field">
                <label htmlFor="set-cloud-room">Kode Keluarga</label>
                <input
                  id="set-cloud-room"
                  className="input"
                  placeholder="Contoh: KELUARGA-BUDI-2026"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  required
                />
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="set-cloud-url">Supabase Project URL</label>
                  <input
                    id="set-cloud-url"
                    type="url"
                    className="input"
                    placeholder="https://xxxxxxxx.supabase.co"
                    value={cloudUrl}
                    onChange={(e) => setCloudUrl(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="set-cloud-key">Supabase Anon Public Key</label>
                  <input
                    id="set-cloud-key"
                    className="input"
                    placeholder="eyJhbGciOiJIUzI1NiIs..."
                    value={cloudKey}
                    onChange={(e) => setCloudKey(e.target.value)}
                    required
                  />
                </div>
              </div>

              {(cloudFeedback || syncError) && (
                <div className="reminder-strip">
                  <Icon name="bell" size={16} />
                  <span>{cloudFeedback || syncError}</span>
                </div>
              )}

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-primary" disabled={cloudBusy}>
                  <Icon name="cloud" size={16} />
                  {cloudBusy ? 'Menyambungkan...' : 'Simpan & Hubungkan Cloud'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowSql((v) => !v)}
                >
                  {showSql ? 'Tutup Panduan SQL' : 'Lihat Panduan Setup Supabase (1 Menit)'}
                </button>
              </div>
            </form>

            {showSql && (
              <div className="form-stack" style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border-soft)' }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Langkah Setup Supabase Gratis:</div>
                <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <li>Daftar gratis di <strong>supabase.com</strong> lalu klik <strong>New project</strong>.</li>
                  <li>Buka menu <strong>SQL Editor → New query</strong>, tempel script SQL di bawah, lalu klik <strong>Run</strong>.</li>
                  <li>Buka <strong>Project Settings → API</strong>, salin <strong>Project URL</strong> dan <strong>anon public</strong> key ke kolom di atas lalu klik <strong>Simpan & Hubungkan Cloud</strong>.</li>
                  <li>Setelah terhubung, klik <strong>Salin Link Undangan</strong> dan kirim ke WhatsApp keluarga!</li>
                </ol>
                <pre className="code-box">{SUPABASE_SQL_SNIPPET}</pre>
                <div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopySql}>
                    <Icon name="copy" size={14} />
                    Salin Script SQL
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}

      {/* TAB: MODULES */}
      {tab === 'modules' && (
        <>
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Tambah Fitur Siap Pakai (1 Klik)</h2>
                <p className="card-subtitle">
                  Butuh pencatatan tambahan? Aktifkan template di bawah atau buat modul bebas sendiri.
                </p>
              </div>
            </div>

            <div className="grid-2">
              {CUSTOM_MODULE_TEMPLATES.map((tpl) => {
                const accent = getAccent(tpl.accent);
                const alreadyAdded = (state.customModules || []).some(
                  (m) => m.name.toLowerCase() === tpl.name.toLowerCase()
                );
                return (
                  <div key={tpl.templateId} className="module-card">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span className="quick-icon" style={{ background: accent.tint, color: accent.color }}>
                        <Icon name={tpl.icon} size={18} />
                      </span>
                      <button
                        type="button"
                        className={`btn btn-sm ${alreadyAdded ? 'btn-soft' : 'btn-secondary'}`}
                        onClick={() => handleAddFromTemplate(tpl)}
                      >
                        {alreadyAdded ? 'Sudah Ditambahkan' : '+ Tambahkan'}
                      </button>
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{tpl.name}</div>
                      <p style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 2 }}>
                        {tpl.description}
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {tpl.parentOnly && <span className="badge badge-terracotta">Khusus Orang Tua</span>}
                      {tpl.hasAmount && <span className="badge badge-brand">Masuk Rekap Rp</span>}
                      {tpl.hasDueDate && <span className="badge badge-amber">Ada Pengingat</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {(state.customModules || []).length > 0 && (
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Modul Kustom Keluarga Anda</h2>
                  <p className="card-subtitle">Fitur tambahan yang sudah dibuat khusus untuk keluarga ini</p>
                </div>
              </div>
              <div className="item-list">
                {state.customModules.map((mod) => {
                  const accent = getAccent(mod.accent);
                  const isOn = mod.enabled !== false;
                  return (
                    <div key={mod.id} className="list-row" style={{ alignItems: 'center' }}>
                      <span className="quick-icon" style={{ background: accent.tint, color: accent.color }}>
                        <Icon name={mod.icon} size={17} />
                      </span>
                      <div className="row-main">
                        <div className="row-title">{mod.name}</div>
                        <div className="row-meta">
                          {mod.parentOnly && <span className="badge badge-terracotta">Khusus Orang Tua</span>}
                          <span>{mod.description}</span>
                          <span>• {(mod.items || []).length} catatan</span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setActiveRoute(`custom:${mod.id}`)}
                        >
                          Buka
                        </button>
                        <button
                          type="button"
                          className={`switch ${isOn ? 'is-on' : ''}`}
                          onClick={() => toggleCustomModuleEnabled(mod.id)}
                          aria-label={`Aktifkan modul ${mod.name}`}
                        />
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => {
                            if (window.confirm(`Hapus modul "${mod.name}" beserta isinya?`)) {
                              deleteCustomModule(mod.id);
                            }
                          }}
                          title="Hapus modul"
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Modul Bawaan RumahKita</h2>
                <p className="card-subtitle">
                  Matikan modul yang belum dipakai agar tampilan tetap bersih. Modul berlabel Khusus Orang Tua otomatis tersembunyi di Mode Anak.
                </p>
              </div>
            </div>

            <div className="item-list">
              {toggleableBuiltins.map((mod) => {
                const accent = getAccent(mod.accent);
                const isOn = state.enabledModules?.[mod.id] !== false;
                return (
                  <div key={mod.id} className="list-row" style={{ alignItems: 'center' }}>
                    <span className="quick-icon" style={{ background: accent.tint, color: accent.color }}>
                      <Icon name={mod.icon} size={17} />
                    </span>
                    <div className="row-main">
                      <div className="row-title">{mod.name}</div>
                      <div className="row-meta">
                        <span className="badge badge-neutral">{mod.ownerHint}</span>
                        {mod.parentOnly && <span className="badge badge-terracotta">Khusus Orang Tua</span>}
                        <span>{mod.description}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`switch ${isOn ? 'is-on' : ''}`}
                      onClick={() => toggleModuleEnabled(mod.id)}
                      aria-label={`Aktifkan atau nonaktifkan ${mod.name}`}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* TAB: FAMILY MEMBERS & PIN */}
      {tab === 'family' && (
        <>
          <section className="card card-compact">
            <form
              style={{ display: 'flex', alignItems: 'flex-end', gap: 10, flexWrap: 'wrap' }}
              onSubmit={(e) => {
                e.preventDefault();
                if (!familyNameDraft.trim()) return;
                updateFamilySettings({ familyName: familyNameDraft.trim() });
              }}
            >
              <div className="field" style={{ flex: 1, minWidth: 220 }}>
                <label htmlFor="fam-name-input">Nama Keluarga</label>
                <input
                  id="fam-name-input"
                  className="input"
                  value={familyNameDraft}
                  onChange={(e) => setFamilyNameDraft(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary">
                Simpan Nama
              </button>
            </form>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Anggota Keluarga & PIN Masuk</h2>
                <p className="card-subtitle">
                  Atur PIN masing-masing anggota agar anak tidak bisa masuk ke profil Ayah/Ibu.
                </p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setMemberModalOpen(true)}>
                <Icon name="plus" size={14} />
                Tambah Anggota
              </button>
            </div>

            <div className="item-list">
              {state.members.map((m) => (
                <div key={m.id} className="list-row" style={{ alignItems: 'center' }}>
                  <span
                    className="avatar-dot"
                    style={{ width: 38, height: 38, fontSize: 20, background: m.tint }}
                  >
                    {m.avatar}
                  </span>
                  <div className="row-main">
                    <div className="row-title">{m.name}</div>
                    <div className="row-meta">
                      <span className={`badge ${m.role === 'parent' ? 'badge-brand' : 'badge-amber'}`}>
                        {m.role === 'parent' ? 'Orang Tua (Akses Penuh)' : 'Mode Anak'}
                      </span>
                      <span className="num">PIN: ••••</span>
                      {m.role === 'child' && (
                        <span className="num">• Uang saku: {formatRupiah(m.weeklyAllowance)}/minggu</span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        setPinEditMember(m);
                        setPinDraft(m.pin || '');
                      }}
                    >
                      <Icon name="lock" size={13} />
                      Ubah PIN
                    </button>
                    {state.members.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => {
                          if (window.confirm(`Hapus ${m.name} dari daftar anggota?`)) {
                            deleteMember(m.id);
                          }
                        }}
                        title="Hapus anggota"
                      >
                        <Icon name="trash" size={15} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {/* TAB: BACKUP */}
      {tab === 'backup' && (
        <section className="card form-stack">
          <div>
            <h2 className="card-title">Cadangan & Pemulihan Data (.json)</h2>
            <p className="card-subtitle" style={{ marginTop: 4 }}>
              Unduh cadangan penuh kapan saja untuk arsip pribadi, atau pulihkan dari file cadangan sebelumnya.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={handleExportBackup}>
              <Icon name="download" size={16} />
              Unduh Cadangan (.json)
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Icon name="upload" size={16} />
              Pulihkan dari File
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
            <button
              id="btn-fresh-start"
              type="button"
              className="btn btn-danger-soft"
              onClick={() => {
                if (
                  window.confirm(
                    'Kosongkan semua catatan (pengingat, kendaraan, bensin, belanja, jajan, menu, jadwal) untuk Fresh Start? Nama anggota, PIN, dan koneksi cloud tetap aman.'
                  )
                ) {
                  clearAllDataForFreshStart();
                }
              }}
            >
              <Icon name="trash" size={15} />
              Kosongkan Semua Data (Fresh Start)
            </button>
          </div>
        </section>
      )}

      {/* Modal Create Custom Module */}
      <Modal
        open={customModalOpen}
        title="Buat Modul Fitur Baru"
        onClose={() => setCustomModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleCreateCustom}>
          <div className="field">
            <label htmlFor="new-mod-name">Nama modul</label>
            <input
              id="new-mod-name"
              className="input"
              placeholder="Contoh: Arisan Keluarga, Perawatan Hewan, Stok Obat..."
              value={cmName}
              onChange={(e) => setCmName(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="new-mod-desc">Deskripsi singkat</label>
            <input
              id="new-mod-desc"
              className="input"
              placeholder="Untuk mencatat apa?"
              value={cmDesc}
              onChange={(e) => setCmDesc(e.target.value)}
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="new-mod-owner">Biasanya dipakai siapa?</label>
              <input
                id="new-mod-owner"
                className="input"
                placeholder="Semua / Ayah / Ibu"
                value={cmOwner}
                onChange={(e) => setCmOwner(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="new-mod-icon">Ikon</label>
              <select
                id="new-mod-icon"
                className="select"
                value={cmIcon}
                onChange={(e) => setCmIcon(e.target.value)}
              >
                {CUSTOM_ICONS.map((ic) => (
                  <option key={ic.id} value={ic.id}>
                    {ic.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label>Warna tema modul</label>
            <div className="chip-row">
              {ACCENT_PALETTE.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`chip ${cmAccent === a.id ? 'is-active' : ''}`}
                  style={
                    cmAccent === a.id
                      ? { background: a.color, borderColor: a.color }
                      : { background: a.tint, color: a.color, borderColor: 'transparent' }
                  }
                  onClick={() => setCmAccent(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="new-mod-cats">Kategori (pisahkan dengan koma)</label>
            <input
              id="new-mod-cats"
              className="input"
              value={cmCats}
              onChange={(e) => setCmCats(e.target.value)}
            />
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={cmParentOnly}
              onChange={(e) => setCmParentOnly(e.target.checked)}
            />
            Khusus Orang Tua (sembunyikan dari Mode Anak)
          </label>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={cmHasAmount}
              onChange={(e) => setCmHasAmount(e.target.checked)}
            />
            Punya kolom nominal Rupiah (otomatis masuk Ringkasan Pengeluaran)
          </label>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={cmHasDueDate}
              onChange={(e) => setCmHasDueDate(e.target.checked)}
            />
            Punya tanggal pengingat / jatuh tempo (muncul otomatis di Beranda)
          </label>

          <button type="submit" className="btn btn-primary">
            Buat & Buka Modul
          </button>
        </form>
      </Modal>

      {/* Modal Add Member */}
      <Modal open={memberModalOpen} title="Tambah Anggota Keluarga" onClose={() => setMemberModalOpen(false)}>
        <form className="form-stack" onSubmit={handleAddMember}>
          <div className="field">
            <label htmlFor="mem-name">Nama panggilan</label>
            <input
              id="mem-name"
              className="input"
              placeholder="Contoh: Nenek, Kakak 3, Om..."
              value={memName}
              onChange={(e) => setMemName(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label>Pilih avatar</label>
            <div className="chip-row">
              {AVATARS.map((av) => (
                <button
                  key={av}
                  type="button"
                  className={`chip ${memAvatar === av ? 'is-active' : ''}`}
                  onClick={() => setMemAvatar(av)}
                  style={{ fontSize: 18, padding: '6px 11px' }}
                >
                  {av}
                </button>
              ))}
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="mem-role">Peran</label>
              <select
                id="mem-role"
                className="select"
                value={memRole}
                onChange={(e) => {
                  setMemRole(e.target.value);
                  setMemPin(e.target.value === 'parent' ? '1234' : '0000');
                }}
              >
                <option value="parent">Orang Tua / Dewasa</option>
                <option value="child">Anak</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="mem-pin">PIN Masuk (4 digit)</label>
              <input
                id="mem-pin"
                type="text"
                inputMode="numeric"
                maxLength={8}
                className="input num"
                value={memPin}
                onChange={(e) => setMemPin(e.target.value)}
                required
              />
            </div>
          </div>

          {memRole === 'child' && (
            <div className="field">
              <label htmlFor="mem-allow">Uang saku mingguan (Rp)</label>
              <input
                id="mem-allow"
                type="number"
                min="0"
                className="input num"
                value={memAllowance}
                onChange={(e) => setMemAllowance(e.target.value)}
              />
            </div>
          )}

          <button type="submit" className="btn btn-primary">
            Tambah ke Keluarga
          </button>
        </form>
      </Modal>

      {/* Modal Edit Member PIN */}
      <Modal
        open={Boolean(pinEditMember)}
        title={`Ubah PIN — ${pinEditMember?.name || ''}`}
        onClose={() => setPinEditMember(null)}
      >
        <form className="form-stack" onSubmit={handleSavePin}>
          <div className="field">
            <label htmlFor="edit-member-pin">PIN baru (angka 4–6 digit)</label>
            <input
              id="edit-member-pin"
              type="text"
              inputMode="numeric"
              maxLength={8}
              className="input pin-input num"
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Simpan PIN Baru
          </button>
        </form>
      </Modal>
    </>
  );
}
