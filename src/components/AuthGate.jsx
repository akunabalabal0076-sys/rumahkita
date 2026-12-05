import { useState } from 'react';
import { getEnvSupabaseDefaults, SUPABASE_SQL_SNIPPET } from '../core/cloudSync';
import { useFamily } from '../core/store';
import { Icon } from './Icons';

export function AuthGate() {
  const {
    state,
    cloudConfig,
    syncStatus,
    syncError,
    inviteBanner,
    loginAsMember,
    connectCloudRoom,
    disconnectCloud,
    notify,
  } = useFamily();

  const envDefaults = getEnvSupabaseDefaults();

  const [tab, setTab] = useState('login');
  const [selectedMemberId, setSelectedMemberId] = useState(null);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');

  // Cloud setup form
  const [url, setUrl] = useState(cloudConfig?.url || envDefaults.url || '');
  const [anonKey, setAnonKey] = useState(cloudConfig?.anonKey || envDefaults.anonKey || '');
  const [roomCode, setRoomCode] = useState(cloudConfig?.roomCode || 'KELUARGA-KITA');
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudMsg, setCloudMsg] = useState('');
  const [showSql, setShowSql] = useState(false);

  const selectedMember = state.members.find((m) => m.id === selectedMemberId) || null;

  function handleSelectMember(m) {
    setSelectedMemberId(m.id);
    setPin('');
    setPinError('');
  }

  function handlePinSubmit(e) {
    e.preventDefault();
    if (!selectedMember) return;
    const res = loginAsMember(selectedMember.id, pin);
    if (!res.ok) {
      setPinError(res.error);
    }
  }

  async function handleConnectCloud(e) {
    e.preventDefault();
    setCloudBusy(true);
    setCloudMsg('');
    const res = await connectCloudRoom({ url, anonKey, roomCode, action: 'auto' });
    setCloudBusy(false);
    if (res.ok) {
      setTab('login');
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
            <p className="auth-sub">{state.familyName} • Hub Keluarga</p>
          </div>
        </div>

        {/* Cloud Connection Status Strip */}
        <div className="auth-status-row">
          {cloudConfig ? (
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
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setTab(tab === 'login' ? 'cloud' : 'login')}
          >
            {tab === 'login'
              ? cloudConfig
                ? 'Atur Cloud'
                : 'Hubungkan Multi-HP'
              : 'Kembali ke Masuk'}
          </button>
        </div>

        {inviteBanner && (
          <div className="reminder-strip" style={{ background: 'var(--success-tint)', color: 'var(--success)' }}>
            <Icon name="cloud" size={18} />
            <span>{inviteBanner}</span>
          </div>
        )}

        {syncError && tab === 'login' && (
          <div className="reminder-strip">
            <Icon name="bell" size={16} />
            <span>{syncError}</span>
          </div>
        )}

        {tab === 'login' && (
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

        {tab === 'cloud' && (
          <form className="form-stack" onSubmit={handleConnectCloud}>
            <div>
              <h2 style={{ fontSize: 16.5, fontWeight: 700 }}>Sinkronisasi Online Multi-HP (Supabase)</h2>
              <p style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 3 }}>
                Hubungkan sekali saja di HP Ayah/Ibu, lalu kirim <strong>Link Undangan</strong> ke HP anggota keluarga lain supaya langsung nyambung tanpa isi ulang.
              </p>
            </div>

            <div className="field">
              <label htmlFor="cloud-room-code">Kode Keluarga (bebas, unik untuk keluargamu)</label>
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
                placeholder="eyJhbGciOiJIUzI1NiIs..."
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
                    setTab('login');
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
                  <ol style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <li>Buat proyek gratis di <strong>supabase.com</strong>.</li>
                    <li>Buka <strong>SQL Editor → New query</strong>, tempel script di bawah lalu klik <strong>Run</strong>.</li>
                    <li>Buka <strong>Project Settings → API</strong>, salin <strong>Project URL</strong> dan <strong>anon public</strong> key ke form di atas.</li>
                  </ol>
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
      </div>
    </div>
  );
}
