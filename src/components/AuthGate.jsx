import { useState } from 'react';
import { getEnvSupabaseDefaults, SUPABASE_SQL_SNIPPET } from '../core/cloudSync';
import { useFamily } from '../core/store';
import { Icon } from './Icons';

export function AuthGate() {
  const {
    state,
    saasEnabled,
    saasFamily,
    isSaasAdmin,
    enterAdminMode,
    planStatus,
    cloudConfig,
    syncStatus,
    syncError,
    inviteBanner,
    loginAsMember,
    registerSaasFamily,
    loginSaasEmail,
    joinSaasByInvite,
    logoutSaasAccount,
    connectCloudRoom,
    disconnectCloud,
    notify,
  } = useFamily();

  const envDefaults = getEnvSupabaseDefaults();

  // SaaS account auth tabs (when saasEnabled && !saasFamily)
  const [saasTab, setSaasTab] = useState('login'); // 'login' | 'register' | 'invite'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Profile + PIN step (once family is loaded, or in Local mode)
  const [legacyTab, setLegacyTab] = useState('login');
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');

  // Legacy manual cloud setup form (only used when !saasEnabled)
  const [url, setUrl] = useState(cloudConfig?.url || envDefaults.url || '');
  const [anonKey, setAnonKey] = useState(cloudConfig?.anonKey || envDefaults.anonKey || '');
  const [roomCode, setRoomCode] = useState(cloudConfig?.roomCode || 'KELUARGA-KITA');
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudMsg, setCloudMsg] = useState('');
  const [showSql, setShowSql] = useState(false);

  const selectedMember = state.members.find((m) => m.id === selectedMemberId) || null;
  const needsSaasAccount = saasEnabled && !saasFamily;

  async function handleSaasLogin(e) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError('');
    const res = await loginSaasEmail({ email, password });
    setAuthBusy(false);
    if (!res.ok) setAuthError(res.error);
  }

  async function handleSaasRegister(e) {
    e.preventDefault();
    if (password.length < 6) {
      setAuthError('Password minimal 6 karakter.');
      return;
    }
    setAuthBusy(true);
    setAuthError('');
    const res = await registerSaasFamily({ email, password, familyName });
    setAuthBusy(false);
    if (!res.ok) setAuthError(res.error);
  }

  async function handleSaasJoinInvite(e) {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setAuthBusy(true);
    setAuthError('');
    const res = await joinSaasByInvite(inviteCode);
    setAuthBusy(false);
    if (!res.ok) setAuthError(res.error);
  }

  function handleSelectMember(m) {
    setSelectedMemberId(m.id);
    setPin('');
    setPinError('');
  }

  function handlePinSubmit(e) {
    e.preventDefault();
    if (!selectedMember) return;
    const res = loginAsMember(selectedMember.id, pin);
    if (!res.ok) setPinError(res.error);
  }

  async function handleConnectCloud(e) {
    e.preventDefault();
    setCloudBusy(true);
    setCloudMsg('');
    const res = await connectCloudRoom({ url, anonKey, roomCode, action: 'auto' });
    setCloudBusy(false);
    if (res.ok) {
      setLegacyTab('login');
      setSelectedMemberId(null);
    } else {
      setCloudMsg(res.error || 'Gagal menyambungkan ke Supabase.');
    }
  }

  function handleCopySql() {
    navigator.clipboard?.writeText(SUPABASE_SQL_SNIPPET);
    notify('Script SQL Supabase disalin');
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-mark" style={{ width: 46, height: 46, borderRadius: 14 }}>
            <img src="./icons/icon.svg" alt="RumahKita" width={46} height={46} />
          </div>
          <div>
            <h1 className="auth-title">RumahKita</h1>
            <p className="auth-sub">
              {needsSaasAccount
                ? 'Aplikasi Hub Keluarga Multi-HP'
                : `${saasFamily?.name || state.familyName} • Hub Keluarga`}
            </p>
          </div>
        </div>

        {/* STEP 1 (SaaS Mode): Sign In / Register New Family / Join by Invite Code */}
        {needsSaasAccount && (
          <>
            <div className="tabs" role="tablist" style={{ width: '100%', justifyContent: 'space-between' }}>
              <button
                id="saas-tab-login"
                type="button"
                className={`tab-btn ${saasTab === 'login' ? 'is-active' : ''}`}
                onClick={() => {
                  setSaasTab('login');
                  setAuthError('');
                }}
              >
                Masuk Akun
              </button>
              <button
                id="saas-tab-register"
                type="button"
                className={`tab-btn ${saasTab === 'register' ? 'is-active' : ''}`}
                onClick={() => {
                  setSaasTab('register');
                  setAuthError('');
                }}
              >
                Daftar Baru
              </button>
              <button
                id="saas-tab-invite"
                type="button"
                className={`tab-btn ${saasTab === 'invite' ? 'is-active' : ''}`}
                onClick={() => {
                  setSaasTab('invite');
                  setAuthError('');
                }}
              >
                Kode Undangan
              </button>
            </div>

            {(authError || syncError) && (
              <div className="reminder-strip">
                <Icon name="bell" size={16} />
                <span>{authError || syncError}</span>
              </div>
            )}

            {saasTab === 'login' && (
              <form className="form-stack" onSubmit={handleSaasLogin}>
                <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                  Masuk menggunakan Email & Password akun keluarga kamu. Data tiap keluarga terpisah aman.
                </p>
                <div className="field">
                  <label htmlFor="saas-login-email">Email</label>
                  <input
                    id="saas-login-email"
                    type="email"
                    className="input"
                    placeholder="ayah@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="saas-login-pass">Password</label>
                  <input
                    id="saas-login-pass"
                    type="password"
                    className="input"
                    placeholder="Minimal 6 karakter"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary" style={{ height: 44 }} disabled={authBusy}>
                  <Icon name="lock" size={16} />
                  {authBusy ? 'Memeriksa akun...' : 'Masuk ke Ruang Keluarga'}
                </button>
              </form>
            )}

            {saasTab === 'register' && (
              <form className="form-stack" onSubmit={handleSaasRegister}>
                <div className="reminder-strip" style={{ background: 'var(--brand-tint)', color: 'var(--brand-ink)' }}>
                  <Icon name="sparkles" size={16} />
                  <span>
                    Daftar keluarga baru langsung dapat <strong>Trial Gratis 14 Hari</strong> penuh untuk semua HP keluarga!
                  </span>
                </div>
                <div className="field">
                  <label htmlFor="saas-reg-name">Nama Keluarga</label>
                  <input
                    id="saas-reg-name"
                    className="input"
                    placeholder="Contoh: Keluarga Budi & Sari"
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="saas-reg-email">Email Orang Tua</label>
                  <input
                    id="saas-reg-email"
                    type="email"
                    className="input"
                    placeholder="nama@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="saas-reg-pass">Buat Password</label>
                  <input
                    id="saas-reg-pass"
                    type="password"
                    minLength={6}
                    className="input"
                    placeholder="Minimal 6 karakter"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary" style={{ height: 44 }} disabled={authBusy}>
                  <Icon name="shield" size={16} />
                  {authBusy ? 'Membuat ruang keluarga...' : 'Buat Akun & Mulai Trial Gratis'}
                </button>
              </form>
            )}

            {saasTab === 'invite' && (
              <form className="form-stack" onSubmit={handleSaasJoinInvite}>
                <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                  Untuk HP <strong>Ibu, Kakak, atau Adik</strong>: masukkan Kode Undangan dari Ayah/Ibu (atau langsung klik link undangan WhatsApp).
                </p>
                <div className="field">
                  <label htmlFor="saas-invite-code">Kode Undangan Keluarga</label>
                  <input
                    id="saas-invite-code"
                    className="input num"
                    style={{ textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.08em' }}
                    placeholder="RK-XXXXXXXX"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary" style={{ height: 44 }} disabled={authBusy}>
                  <Icon name="cloud" size={16} />
                  {authBusy ? 'Menyambungkan...' : 'Gabung ke Keluarga'}
                </button>
              </form>
            )}

            <div
              style={{
                borderTop: '1px solid var(--border-soft)',
                paddingTop: 12,
                display: 'flex',
                justifyContent: 'center',
              }}
            >
              <button type="button" className="btn btn-ghost btn-sm" onClick={enterAdminMode}>
                <Icon name="shield" size={14} />
                Masuk Admin Panel
              </button>
            </div>
          </>
        )}

        {/* STEP 2: Profile Picker + 4-digit PIN (SaaS family loaded OR Local mode) */}
        {!needsSaasAccount && (
          <>
            <div className="auth-status-row" style={{ flexWrap: 'wrap', gap: 8 }}>
              {saasEnabled && saasFamily ? (
                <span className={`badge ${planStatus.isActive ? 'badge-success' : 'badge-danger'}`}>
                  <Icon name="shield" size={13} />
                  {planStatus.label}
                </span>
              ) : cloudConfig ? (
                <span className="badge badge-success">
                  <Icon name="cloud" size={13} />
                  Online • Ruang {cloudConfig.roomCode}
                  {syncStatus === 'connecting' ? ' (menyambungkan...)' : ''}
                </span>
              ) : (
                <span className="badge badge-neutral">
                  <Icon name="lock" size={13} />
                  Mode Lokal (Perangkat ini)
                </span>
              )}

              {saasEnabled && isSaasAdmin && (
                <button type="button" className="btn btn-soft btn-sm" onClick={enterAdminMode}>
                  <Icon name="shield" size={13} />
                  Admin Panel
                </button>
              )}

              {saasEnabled && saasFamily ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={logoutSaasAccount}
                >
                  Ganti Keluarga
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setLegacyTab(legacyTab === 'login' ? 'cloud' : 'login')}
                >
                  {legacyTab === 'login'
                    ? cloudConfig
                      ? 'Atur Cloud'
                      : 'Hubungkan Multi-HP'
                    : 'Kembali ke Masuk'}
                </button>
              )}
            </div>

            {inviteBanner && (
              <div className="reminder-strip" style={{ background: 'var(--success-tint)', color: 'var(--success)' }}>
                <Icon name="cloud" size={18} />
                <span>{inviteBanner}</span>
              </div>
            )}

            {syncError && legacyTab === 'login' && (
              <div className="reminder-strip">
                <Icon name="bell" size={16} />
                <span>{syncError}</span>
              </div>
            )}

            {legacyTab === 'login' && (
              <>
                {!selectedMember ? (
                  <div className="form-stack">
                    <div>
                      <h2 style={{ fontSize: 17, fontWeight: 700 }}>Siapa yang memakai perangkat ini?</h2>
                      <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 3 }}>
                        Pilih profil kamu. Mode Anak hanya menampilkan menu khusus anak & tidak bisa membuka data Orang Tua.
                      </p>
                    </div>

                    <div className="member-pick-grid">
                      {state.members.map((m) => (
                        <button
                          key={m.id}
                          id={`auth-pick-${m.id}`}
                          type="button"
                          className="member-pick-card"
                          onClick={() => handleSelectMember(m)}
                        >
                          <span
                            className="avatar-dot"
                            style={{ width: 48, height: 48, fontSize: 26, background: m.tint }}
                          >
                            {m.avatar}
                          </span>
                          <div style={{ fontWeight: 750, fontSize: 15.5, color: 'var(--ink-primary)' }}>
                            {m.name}
                          </div>
                          <span className={`badge ${m.role === 'parent' ? 'badge-brand' : 'badge-amber'}`}>
                            {m.role === 'parent' ? 'Orang Tua' : 'Mode Anak'}
                          </span>
                        </button>
                      ))}
                    </div>

                    <p style={{ fontSize: 12.5, color: 'var(--ink-muted)', textAlign: 'center' }}>
                      PIN bawaan awal: Orang Tua <strong className="num">1234</strong> • Anak{' '}
                      <strong className="num">0000</strong> (bisa diubah di menu Pengaturan).
                    </p>
                  </div>
                ) : (
                  <form className="form-stack" onSubmit={handlePinSubmit}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span
                        className="avatar-dot"
                        style={{ width: 46, height: 46, fontSize: 24, background: selectedMember.tint }}
                      >
                        {selectedMember.avatar}
                      </span>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 16.5, fontWeight: 750 }}>
                          Masuk sebagai {selectedMember.name}
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                          {selectedMember.role === 'parent'
                            ? 'Akses penuh Orang Tua'
                            : 'Mode Anak (hanya fitur khusus anak)'}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          setSelectedMemberId(null);
                          setPin('');
                          setPinError('');
                        }}
                      >
                        Ganti
                      </button>
                    </div>

                    <div className="field">
                      <label htmlFor="auth-pin-input">Masukkan PIN 4 digit</label>
                      <input
                        id="auth-pin-input"
                        type="password"
                        inputMode="numeric"
                        maxLength={8}
                        autoFocus
                        className="input pin-input num"
                        placeholder="••••"
                        value={pin}
                        onChange={(e) => {
                          setPin(e.target.value);
                          setPinError('');
                        }}
                        required
                      />
                      {pinError && (
                        <span style={{ fontSize: 13, color: 'var(--danger)', fontWeight: 600 }}>
                          {pinError}
                        </span>
                      )}
                    </div>

                    <button id="btn-auth-submit" type="submit" className="btn btn-primary" style={{ height: 44 }}>
                      <Icon name="lock" size={16} />
                      Masuk ke RumahKita
                    </button>
                  </form>
                )}
              </>
            )}

            {!saasEnabled && legacyTab === 'cloud' && (
              <form className="form-stack" onSubmit={handleConnectCloud}>
                <div>
                  <h2 style={{ fontSize: 16.5, fontWeight: 700 }}>Sinkronisasi Online Multi-HP (Supabase)</h2>
                  <p style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 3 }}>
                    Hubungkan sekali saja di HP Ayah/Ibu, lalu kirim <strong>Link Undangan</strong> ke HP anggota keluarga lain.
                  </p>
                </div>

                <div className="field">
                  <label htmlFor="cloud-room-code">Kode Keluarga</label>
                  <input
                    id="cloud-room-code"
                    className="input"
                    placeholder="Contoh: KELUARGA-BUDI-2026"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="cloud-url">Supabase Project URL</label>
                  <input
                    id="cloud-url"
                    type="url"
                    className="input"
                    placeholder="https://xxxxxxxx.supabase.co"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="cloud-key">Supabase Anon Public Key</label>
                  <input
                    id="cloud-key"
                    className="input"
                    placeholder="sb_publishable_... / eyJ..."
                    value={anonKey}
                    onChange={(e) => setAnonKey(e.target.value)}
                    required
                  />
                </div>

                {cloudMsg && (
                  <div className="reminder-strip">
                    <Icon name="bell" size={16} />
                    <span>{cloudMsg}</span>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="submit" className="btn btn-primary" disabled={cloudBusy} style={{ flex: 1 }}>
                    <Icon name="cloud" size={16} />
                    {cloudBusy ? 'Menyambungkan...' : 'Hubungkan & Sinkronkan'}
                  </button>
                  {cloudConfig && (
                    <button
                      type="button"
                      className="btn btn-danger-soft"
                      onClick={() => {
                        disconnectCloud();
                        setLegacyTab('login');
                      }}
                    >
                      Putuskan
                    </button>
                  )}
                </div>

                <div style={{ borderTop: '1px solid var(--border-soft)', paddingTop: 12 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowSql((v) => !v)}
                  >
                    {showSql ? 'Sembunyikan panduan SQL Supabase' : 'Belum buat tabel? Lihat panduan 1 menit'}
                  </button>
                  {showSql && (
                    <div className="form-stack" style={{ marginTop: 10, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      <pre className="code-box">{SUPABASE_SQL_SNIPPET}</pre>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopySql}>
                        <Icon name="copy" size={14} />
                        Salin Script SQL
                      </button>
                    </div>
                  )}
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
