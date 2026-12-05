import { useRef, useState } from 'react';
import { Icon } from '../components/Icons';
import { Modal } from '../components/Modal';
import { formatRupiah, todayISO } from '../core/format';
import {
  ACCENT_PALETTE,
  BUILTIN_MODULES,
  CUSTOM_MODULE_TEMPLATES,
  getAccent,
} from '../core/registry';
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
    setActiveRoute,
    toggleModuleEnabled,
    createCustomModule,
    toggleCustomModuleEnabled,
    deleteCustomModule,
    addMember,
    deleteMember,
    updateFamilySettings,
    importFullState,
    resetDemoData,
    notify,
  } = useFamily();

  const [tab, setTab] = useState('modules');
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const fileInputRef = useRef(null);

  // Family name form
  const [familyNameDraft, setFamilyNameDraft] = useState(state.familyName);

  // Custom module form
  const [cmName, setCmName] = useState('');
  const [cmDesc, setCmDesc] = useState('');
  const [cmOwner, setCmOwner] = useState('Semua');
  const [cmIcon, setCmIcon] = useState('folder');
  const [cmAccent, setCmAccent] = useState('brand');
  const [cmHasAmount, setCmHasAmount] = useState(true);
  const [cmHasDueDate, setCmHasDueDate] = useState(true);
  const [cmCats, setCmCats] = useState('Umum, Penting, Rutin');

  // New member form
  const [memName, setMemName] = useState('');
  const [memRole, setMemRole] = useState('child');
  const [memAvatar, setMemAvatar] = useState('👦🏻');
  const [memAllowance, setMemAllowance] = useState('75000');

  const toggleableBuiltins = BUILTIN_MODULES.filter((m) => !m.core);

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
      hasAmount: cmHasAmount,
      hasDueDate: cmHasDueDate,
      categories: categories.length > 0 ? categories : ['Umum'],
    });
    setCmName('');
    setCmDesc('');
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
      weeklyAllowance: memRole === 'child' ? Number(memAllowance) || 0 : 0,
    });
    setMemName('');
    setMemberModalOpen(false);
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
        if (window.confirm('Pulihkan data dari file ini? Data di browser saat ini akan diganti.')) {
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
          <h1 className="page-title">Kelola Modul & Keluarga</h1>
          <p className="page-desc">
            Nyalakan fitur yang dibutuhkan, tambah modul baru tanpa coding, atur profil keluarga, dan cadangkan data.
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

      <div className="tabs" role="tablist">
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
          Anggota Keluarga ({state.members.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'backup' ? 'is-active' : ''}`}
          onClick={() => setTab('backup')}
        >
          Cadangan Data
        </button>
      </div>

      {tab === 'modules' && (
        <>
          {/* One-Click Starter Templates */}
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
                      {tpl.hasAmount && <span className="badge badge-brand">Masuk Rekap Rp</span>}
                      {tpl.hasDueDate && <span className="badge badge-amber">Ada Pengingat</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Custom Modules Created */}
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

          {/* Built-in Modules Toggle */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Modul Bawaan RumahKita</h2>
                <p className="card-subtitle">
                  Matikan modul yang belum dipakai agar tampilan tetap bersih, dan nyalakan lagi kapan saja.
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
                <h2 className="card-title">Daftar Anggota Keluarga</h2>
                <p className="card-subtitle">Semua anggota bisa berganti profil di bagian atas tanpa ribet login</p>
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
                      <span className="badge badge-neutral">
                        {m.role === 'parent' ? 'Orang Tua' : 'Anak'}
                      </span>
                      {m.role === 'child' && (
                        <span className="num">Uang saku: {formatRupiah(m.weeklyAllowance)}/minggu</span>
                      )}
                    </div>
                  </div>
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
              ))}
            </div>
          </section>
        </>
      )}

      {tab === 'backup' && (
        <section className="card form-stack">
          <div>
            <h2 className="card-title">Penyimpanan Lokal & Cadangan Data</h2>
            <p className="card-subtitle" style={{ marginTop: 4 }}>
              Saat ini seluruh catatan tersimpan otomatis di browser perangkat ini (LocalStorage) melalui lapisan{' '}
              <code>StorageAdapter</code> modular — jadi nanti sangat mudah disambungkan ke server rumah atau cloud.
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
              type="button"
              className="btn btn-danger-soft"
              onClick={() => {
                if (window.confirm('Kembalikan ke data contoh awal? Catatan Anda yang belum di-backup akan hilang.')) {
                  resetDemoData();
                }
              }}
            >
              Muat Ulang Data Contoh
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
            <label htmlFor="new-mod-accent">Warna tema modul</label>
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
                onChange={(e) => setMemRole(e.target.value)}
              >
                <option value="parent">Orang Tua / Dewasa</option>
                <option value="child">Anak</option>
              </select>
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
          </div>

          <button type="submit" className="btn btn-primary">
            Tambah ke Keluarga
          </button>
        </form>
      </Modal>
    </>
  );
}
