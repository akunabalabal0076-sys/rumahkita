import { useMemo, useState } from 'react';
import { Icon } from '../components/Icons';
import { Modal } from '../components/Modal';
import { daysUntil, formatDate, formatRupiah, todayISO } from '../core/format';
import { useFamily } from '../core/store';

const SNACK_CATEGORIES = ['Camilan', 'Kantin Sekolah', 'Minuman', 'Alat Tulis', 'Mainan', 'Lainnya'];

const QUICK_PRESETS = [
  { label: 'Es krim', category: 'Camilan', amount: 5000 },
  { label: 'Cilok / gorengan', category: 'Camilan', amount: 5000 },
  { label: 'Minuman dingin', category: 'Minuman', amount: 7000 },
  { label: 'Makan kantin', category: 'Kantin Sekolah', amount: 15000 },
  { label: 'Alat tulis', category: 'Alat Tulis', amount: 10000 },
];

export function AllowanceModule() {
  const {
    state,
    activeMember,
    isChild,
    memberById,
    addSnackLog,
    deleteSnackLog,
    updateMember,
  } = useFamily();

  const children = useMemo(() => {
    const allKids = state.members.filter((m) => m.role === 'child');
    if (isChild && activeMember) {
      return allKids.filter((m) => m.id === activeMember.id);
    }
    return allKids;
  }, [state.members, isChild, activeMember]);

  const [selectedChildId, setSelectedChildId] = useState(
    isChild && activeMember ? activeMember.id : 'all'
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [allowanceEditChild, setAllowanceEditChild] = useState(null);
  const [allowanceDraft, setAllowanceDraft] = useState('');

  // Snack form
  const [memberId, setMemberId] = useState(
    isChild && activeMember ? activeMember.id : children[0]?.id || state.members[0]?.id
  );
  const [item, setItem] = useState('');
  const [category, setCategory] = useState('Camilan');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');

  const childStats = useMemo(() => {
    return children.map((child) => {
      const logs = state.snackLogs.filter((s) => s.memberId === child.id);
      const last7DaysSpend = logs
        .filter((s) => {
          const diff = daysUntil(s.date);
          return diff !== null && diff <= 0 && diff >= -6;
        })
        .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
      const todaySpend = logs
        .filter((s) => s.date === todayISO())
        .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
      const budget = Number(child.weeklyAllowance) || 0;
      const remaining = Math.max(0, budget - last7DaysSpend);
      const ratio = budget > 0 ? Math.min(100, Math.round((last7DaysSpend / budget) * 100)) : 0;
      const isOver = budget > 0 && last7DaysSpend > budget;

      return { child, last7DaysSpend, todaySpend, budget, remaining, ratio, isOver };
    });
  }, [children, state.snackLogs]);

  const effectiveFilterId = isChild && activeMember ? activeMember.id : selectedChildId;

  const visibleLogs = useMemo(() => {
    return state.snackLogs
      .filter((s) => effectiveFilterId === 'all' || s.memberId === effectiveFilterId)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [state.snackLogs, effectiveFilterId]);

  function openAddModal(preset = null, forChildId = null) {
    const target = isChild
      ? activeMember?.id
      : forChildId ||
        (selectedChildId !== 'all' ? selectedChildId : null) ||
        children[0]?.id;
    if (target) setMemberId(target);
    if (preset) {
      setItem(preset.label);
      setCategory(preset.category);
      setAmount(String(preset.amount));
    } else {
      setItem('');
      setAmount('');
    }
    setDate(todayISO());
    setNote('');
    setModalOpen(true);
  }

  function handleSaveSnack(e) {
    e.preventDefault();
    if (!item.trim() || !amount) return;
    addSnackLog({
      memberId: isChild ? activeMember.id : memberId || children[0]?.id,
      item,
      category,
      amount: Number(amount) || 0,
      date,
      note,
    });
    setModalOpen(false);
  }

  function handleSaveAllowance(e) {
    e.preventDefault();
    if (!allowanceEditChild) return;
    updateMember(allowanceEditChild.id, { weeklyAllowance: Number(allowanceDraft) || 0 });
    setAllowanceEditChild(null);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">
            {isChild ? `Jajan & Uang Saku ${activeMember?.name}` : 'Jajan Anak & Uang Saku'}
          </h1>
          <p className="page-desc">
            {isChild
              ? 'Catat jajan kamu setiap hari dan lihat sisa uang saku yang bisa ditabung.'
              : 'Catat jajan Kakak & Adik dengan cepat, pantau sisa uang saku mingguan, dan latih kebiasaan menabung.'}
          </p>
        </div>
        <button
          id="btn-add-snack"
          type="button"
          className="btn btn-primary"
          onClick={() => openAddModal()}
        >
          <Icon name="plus" size={16} />
          Catat Jajan
        </button>
      </div>

      {/* Per-Child Allowance Cards */}
      <div className={children.length > 1 ? 'grid-2' : ''}>
        {childStats.map(({ child, last7DaysSpend, todaySpend, budget, remaining, ratio, isOver }) => (
          <section key={child.id} className="card">
            <div className="card-header" style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  className="avatar-dot"
                  style={{ width: 40, height: 40, fontSize: 21, background: child.tint }}
                >
                  {child.avatar}
                </span>
                <div>
                  <h2 className="card-title">{child.name}</h2>
                  <p className="card-subtitle num">
                    Hari ini: {formatRupiah(todaySpend)}
                  </p>
                </div>
              </div>
              {!isChild && (
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => {
                    setAllowanceEditChild(child);
                    setAllowanceDraft(String(child.weeklyAllowance || 0));
                  }}
                >
                  Atur Uang Saku
                </button>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
              <div>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)', fontWeight: 600 }}>
                  Terpakai 7 hari terakhir
                </div>
                <div className="num" style={{ fontSize: 21, fontWeight: 800 }}>
                  {formatRupiah(last7DaysSpend)}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 12, color: 'var(--ink-secondary)', fontWeight: 600 }}>
                  {isOver ? 'Melebihi batas' : 'Sisa bisa ditabung'}
                </div>
                <div
                  className="num"
                  style={{
                    fontSize: 16,
                    fontWeight: 700,
                    color: isOver ? 'var(--danger)' : 'var(--success)',
                  }}
                >
                  {isOver
                    ? `-${formatRupiah(last7DaysSpend - budget)}`
                    : formatRupiah(remaining)}
                </div>
              </div>
            </div>

            <div className="progress-track" aria-label={`Pemakaian uang saku ${child.name}`}>
              <div
                className={`progress-fill ${isOver ? 'is-over' : ratio >= 80 ? 'is-warn' : ''}`}
                style={{ width: `${Math.min(100, ratio)}%` }}
              />
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: 10,
                fontSize: 12.5,
                color: 'var(--ink-secondary)',
              }}
            >
              <span className="num">Batas mingguan: {formatRupiah(budget)}</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => openAddModal(null, child.id)}
              >
                + Catat jajan {child.name}
              </button>
            </div>
          </section>
        ))}
      </div>

      {/* Quick Tap Snack Chips */}
      <section className="card card-compact">
        <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 10 }}>
          Pilih Cepat (1 Klik Langsung Isi)
        </div>
        <div className="chip-row">
          {QUICK_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="chip"
              onClick={() => openAddModal(p)}
            >
              <span>{p.label}</span>
              <span className="num" style={{ opacity: 0.72 }}>
                {formatRupiah(p.amount)}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Snack History */}
      <section className="card">
        <div className="card-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="card-title">Riwayat Jajan</h2>
            <p className="card-subtitle">Semua catatan jajan otomatis ikut direkap di pengeluaran bulanan</p>
          </div>
          {!isChild && (
            <div className="tabs">
              <button
                type="button"
                className={`tab-btn ${selectedChildId === 'all' ? 'is-active' : ''}`}
                onClick={() => setSelectedChildId('all')}
              >
                Semua Anak
              </button>
              {children.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`tab-btn ${selectedChildId === c.id ? 'is-active' : ''}`}
                  onClick={() => setSelectedChildId(c.id)}
                >
                  {c.avatar} {c.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {visibleLogs.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-title">Belum ada catatan jajan</div>
            <p className="empty-state-desc">Klik tombol Catat Jajan atau pilih pintasan cepat di atas.</p>
          </div>
        ) : (
          <div className="item-list">
            {visibleLogs.map((log) => {
              const kid = memberById(log.memberId);
              return (
                <article key={log.id} className="list-row">
                  <div className="row-main">
                    <div className="row-title">{log.item}</div>
                    <div className="row-meta">
                      {kid && (
                        <span className="badge badge-amber">
                          {kid.avatar} {kid.name}
                        </span>
                      )}
                      <span className="badge badge-neutral">{log.category}</span>
                      <span className="num">{formatDate(log.date)}</span>
                      {log.note && <span>• {log.note}</span>}
                    </div>
                  </div>
                  <div className="row-end" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <span className="row-amount num">{formatRupiah(log.amount)}</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => deleteSnackLog(log.id)}
                      title="Hapus catatan jajan"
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

      {/* Add Snack Modal */}
      <Modal open={modalOpen} title="Catat Jajan Anak" onClose={() => setModalOpen(false)}>
        <form className="form-stack" onSubmit={handleSaveSnack}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="snk-child">Anak</label>
              <select
                id="snk-child"
                className="select"
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
              >
                {(children.length > 0 ? children : state.members).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.avatar} {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="snk-date">Tanggal</label>
              <input
                id="snk-date"
                type="date"
                className="input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="snk-item">Beli jajan apa?</label>
            <input
              id="snk-item"
              className="input"
              placeholder="Contoh: Es krim cokelat, bakso kantin, susu..."
              value={item}
              onChange={(e) => setItem(e.target.value)}
              required
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="snk-cat">Kategori</label>
              <select
                id="snk-cat"
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {SNACK_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="snk-amt">Nominal (Rp)</label>
              <input
                id="snk-amt"
                type="number"
                min="0"
                className="input num"
                placeholder="10000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="snk-note">Catatan (opsional)</label>
            <input
              id="snk-note"
              className="input"
              placeholder="Pulang sekolah / jam istirahat"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary">
            Simpan Jajan
          </button>
        </form>
      </Modal>

      {/* Edit Weekly Allowance Modal */}
      <Modal
        open={Boolean(allowanceEditChild)}
        title={`Atur Uang Saku — ${allowanceEditChild?.name || ''}`}
        onClose={() => setAllowanceEditChild(null)}
      >
        <form className="form-stack" onSubmit={handleSaveAllowance}>
          <div className="field">
            <label htmlFor="edit-allowance">Batas uang saku per minggu (Rp)</label>
            <input
              id="edit-allowance"
              type="number"
              min="0"
              step="5000"
              className="input num"
              value={allowanceDraft}
              onChange={(e) => setAllowanceDraft(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Simpan Batas Uang Saku
          </button>
        </form>
      </Modal>
    </>
  );
}
