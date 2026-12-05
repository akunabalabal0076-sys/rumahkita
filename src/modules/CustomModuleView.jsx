import { useState } from 'react';
import { Icon } from '../components/Icons';
import { Modal } from '../components/Modal';
import { formatDate, formatRupiah, relativeDueLabel, todayISO } from '../core/format';
import { getAccent } from '../core/registry';
import { useFamily } from '../core/store';

export function CustomModuleView({ customId }) {
  const {
    state,
    memberById,
    addCustomModuleItem,
    toggleCustomItemDone,
    deleteCustomItem,
    setActiveRoute,
  } = useFamily();

  const mod = (state.customModules || []).find((m) => m.id === customId);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(mod?.categories?.[0] || 'Umum');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');

  if (!mod) {
    return (
      <div className="card empty-state">
        <div className="empty-state-title">Modul tidak ditemukan</div>
        <p className="empty-state-desc">Modul kustom ini mungkin sudah dihapus.</p>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveRoute('settings')}>
          Kembali ke Kelola Modul
        </button>
      </div>
    );
  }

  const accent = getAccent(mod.accent);
  const items = mod.items || [];
  const totalAmount = items.reduce((s, it) => s + (Number(it.amount) || 0), 0);
  const openItems = items.filter((it) => !it.done).length;

  function handleSave(e) {
    e.preventDefault();
    if (!title.trim()) return;
    addCustomModuleItem(mod.id, {
      title,
      category,
      amount: mod.hasAmount ? Number(amount) || 0 : 0,
      date,
      dueDate: mod.hasDueDate ? dueDate : '',
      note,
    });
    setTitle('');
    setAmount('');
    setDueDate('');
    setNote('');
    setModalOpen(false);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <span
              className="quick-icon"
              style={{ width: 32, height: 32, background: accent.tint, color: accent.color }}
            >
              <Icon name={mod.icon} size={17} />
            </span>
            <span className="badge badge-neutral">Modul Kustom • {mod.ownerHint}</span>
          </div>
          <h1 className="page-title">{mod.name}</h1>
          <p className="page-desc">{mod.description}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
          <Icon name="plus" size={16} />
          Tambah Catatan
        </button>
      </div>

      <div className="grid-3">
        <div className="stat-card">
          <span className="stat-label">Total Catatan</span>
          <span className="stat-value num">{items.length}</span>
          <span className="stat-hint">{openItems} belum selesai</span>
        </div>
        {mod.hasAmount && (
          <div className="stat-card">
            <span className="stat-label">Total Nominal</span>
            <span className="stat-value num">{formatRupiah(totalAmount)}</span>
            <span className="stat-hint">Otomatis masuk rekap bulanan</span>
          </div>
        )}
        {mod.hasDueDate && (
          <div className="stat-card">
            <span className="stat-label">Pengingat Aktif</span>
            <span className="stat-value num">
              {items.filter((i) => !i.done && i.dueDate).length}
            </span>
            <span className="stat-hint">Muncul otomatis di Beranda saat dekat</span>
          </div>
        )}
      </div>

      <section className="card">
        {items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-title">Belum ada catatan di {mod.name}</div>
            <p className="empty-state-desc">Mulai tambahkan item pertama untuk modul ini.</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
              + Tambah Catatan Pertama
            </button>
          </div>
        ) : (
          <div className="item-list">
            {items.map((it) => {
              const member = memberById(it.memberId);
              return (
                <article key={it.id} className={`list-row ${it.done ? 'is-done' : ''}`}>
                  <button
                    type="button"
                    className={`check-btn ${it.done ? 'is-checked' : ''}`}
                    onClick={() => toggleCustomItemDone(mod.id, it.id)}
                    aria-label={`Tandai ${it.title} selesai`}
                  >
                    <Icon name="check" size={14} strokeWidth={2.6} />
                  </button>
                  <div className="row-main">
                    <div className="row-title">{it.title}</div>
                    {it.note && (
                      <p style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 3 }}>
                        {it.note}
                      </p>
                    )}
                    <div className="row-meta">
                      <span className="badge" style={{ background: accent.tint, color: accent.color }}>
                        {it.category}
                      </span>
                      <span className="num">{formatDate(it.date)}</span>
                      {it.dueDate && (
                        <span className="badge badge-amber num">
                          Jatuh tempo: {relativeDueLabel(it.dueDate)}
                        </span>
                      )}
                      {member && <span>• {member.avatar} {member.name}</span>}
                    </div>
                  </div>
                  <div className="row-end" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    {mod.hasAmount && it.amount > 0 && (
                      <span className="row-amount num">{formatRupiah(it.amount)}</span>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => deleteCustomItem(mod.id, it.id)}
                      title="Hapus"
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <Modal open={modalOpen} title={`Tambah ke ${mod.name}`} onClose={() => setModalOpen(false)}>
        <form className="form-stack" onSubmit={handleSave}>
          <div className="field">
            <label htmlFor="cm-title">Judul catatan</label>
            <input
              id="cm-title"
              className="input"
              placeholder={mod.itemPlaceholder}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="cm-cat">Kategori</label>
              <select
                id="cm-cat"
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {(mod.categories || ['Umum']).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="cm-date">Tanggal catat</label>
              <input
                id="cm-date"
                type="date"
                className="input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>

          {(mod.hasAmount || mod.hasDueDate) && (
            <div className="form-grid">
              {mod.hasAmount && (
                <div className="field">
                  <label htmlFor="cm-amt">Nominal (Rp)</label>
                  <input
                    id="cm-amt"
                    type="number"
                    min="0"
                    className="input num"
                    placeholder="0"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </div>
              )}
              {mod.hasDueDate && (
                <div className="field">
                  <label htmlFor="cm-due">Tanggal pengingat / jatuh tempo</label>
                  <input
                    id="cm-due"
                    type="date"
                    className="input"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              )}
            </div>
          )}

          <div className="field">
            <label htmlFor="cm-note">Catatan tambahan (opsional)</label>
            <textarea
              id="cm-note"
              className="textarea"
              placeholder="Detail keterangan..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary">
            Simpan
          </button>
        </form>
      </Modal>
    </>
  );
}
