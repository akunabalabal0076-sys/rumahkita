import { useMemo, useState } from 'react';
import { currentMonthISO, formatDate, formatMonthLabel, formatRupiah } from '../core/format';
import { useFamily } from '../core/store';

export function ExpensesModule() {
  const { state, memberById, getMonthlyExpenseSummary, updateFamilySettings } = useFamily();

  const [monthIso, setMonthIso] = useState(currentMonthISO());
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(String(state.monthlyBudget || 0));

  const summary = useMemo(
    () => getMonthlyExpenseSummary(monthIso),
    [getMonthlyExpenseSummary, monthIso]
  );

  const budget = Number(state.monthlyBudget) || 0;
  const budgetPct = budget > 0 ? Math.round((summary.total / budget) * 100) : 0;
  const remaining = budget - summary.total;

  const byMember = useMemo(() => {
    const map = new Map();
    summary.items.forEach((it) => {
      const m = memberById(it.memberId);
      const key = m ? m.id : 'other';
      const prev = map.get(key) || {
        id: key,
        name: m ? `${m.avatar} ${m.name}` : 'Keluarga',
        color: m?.color || '#245947',
        amount: 0,
        count: 0,
      };
      prev.amount += it.amount;
      prev.count += 1;
      map.set(key, prev);
    });
    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }, [summary.items, memberById]);

  function handleSaveBudget(e) {
    e.preventDefault();
    updateFamilySettings({ monthlyBudget: Number(budgetDraft) || 0 });
    setEditingBudget(false);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Ringkasan Pengeluaran Bulanan</h1>
          <p className="page-desc">
            Otomatis menggabungkan Belanjaan Ibu, Jajan Anak, Bensin & Service Kendaraan Ayah, dan Modul Kustom yang bernominal.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <label htmlFor="expense-month-picker" style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-secondary)' }}>
            Bulan:
          </label>
          <input
            id="expense-month-picker"
            type="month"
            className="input num"
            style={{ width: 'auto' }}
            value={monthIso}
            onChange={(e) => setMonthIso(e.target.value)}
          />
        </div>
      </div>

      {/* Budget Overview */}
      <section className="card">
        <div className="card-header" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="card-title">Anggaran {formatMonthLabel(monthIso)}</h2>
            <p className="card-subtitle">
              {summary.items.length} transaksi tercatat dari seluruh modul aktif
            </p>
          </div>
          {!editingBudget ? (
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => {
                setBudgetDraft(String(budget));
                setEditingBudget(true);
              }}
            >
              Atur Target Bulanan
            </button>
          ) : (
            <form onSubmit={handleSaveBudget} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="number"
                min="0"
                step="100000"
                className="input num"
                style={{ width: 160 }}
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                Simpan
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingBudget(false)}>
                Batal
              </button>
            </form>
          )}
        </div>

        <div className="grid-3" style={{ marginBottom: 16 }}>
          <div>
            <div className="stat-label">Total Terpakai</div>
            <div className="stat-value num">{formatRupiah(summary.total)}</div>
          </div>
          <div>
            <div className="stat-label">Target Anggaran</div>
            <div className="stat-value num">{formatRupiah(budget)}</div>
          </div>
          <div>
            <div className="stat-label">{remaining >= 0 ? 'Sisa Anggaran' : 'Melebihi Anggaran'}</div>
            <div
              className="stat-value num"
              style={{ color: remaining >= 0 ? 'var(--success)' : 'var(--danger)' }}
            >
              {formatRupiah(Math.abs(remaining))}
            </div>
          </div>
        </div>

        <div className="progress-track">
          <div
            className={`progress-fill ${budgetPct > 100 ? 'is-over' : budgetPct >= 80 ? 'is-warn' : ''}`}
            style={{ width: `${Math.min(100, budgetPct)}%` }}
          />
        </div>
        <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--ink-secondary)' }} className="num">
          {budget > 0 ? `${budgetPct}% dari anggaran bulanan terpakai` : 'Target anggaran belum ditetapkan'}
        </div>
      </section>

      {/* Breakdown Charts */}
      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Berdasarkan Pos / Modul</h2>
              <p className="card-subtitle">Proporsi pengeluaran bulan {formatMonthLabel(monthIso)}</p>
            </div>
          </div>

          {summary.byGroup.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 12px' }}>
              <div className="empty-state-title">Belum ada pengeluaran di bulan ini</div>
            </div>
          ) : (
            <div className="form-stack">
              {summary.byGroup.map((g) => {
                const pct = summary.total > 0 ? Math.round((g.amount / summary.total) * 100) : 0;
                return (
                  <div key={g.group} className="bar-row">
                    <div className="bar-row-head">
                      <span style={{ fontWeight: 650 }}>
                        {g.group}{' '}
                        <span style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>({g.count}x)</span>
                      </span>
                      <span className="num" style={{ fontWeight: 700 }}>
                        {formatRupiah(g.amount)} ({pct}%)
                      </span>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${pct}%`, background: g.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Berdasarkan Anggota Keluarga</h2>
              <p className="card-subtitle">Siapa yang mencatat / memakai pengeluaran</p>
            </div>
          </div>

          {byMember.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 12px' }}>
              <div className="empty-state-title">Belum ada data</div>
            </div>
          ) : (
            <div className="form-stack">
              {byMember.map((m) => {
                const pct = summary.total > 0 ? Math.round((m.amount / summary.total) * 100) : 0;
                return (
                  <div key={m.id} className="bar-row">
                    <div className="bar-row-head">
                      <span style={{ fontWeight: 650 }}>
                        {m.name}{' '}
                        <span style={{ color: 'var(--ink-muted)', fontWeight: 500 }}>({m.count}x)</span>
                      </span>
                      <span className="num" style={{ fontWeight: 700 }}>
                        {formatRupiah(m.amount)} ({pct}%)
                      </span>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${pct}%`, background: m.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Combined Ledger */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Rincian Transaksi Gabungan</h2>
            <p className="card-subtitle">Urut dari tanggal paling baru</p>
          </div>
        </div>

        {summary.items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-title">Belum ada transaksi di {formatMonthLabel(monthIso)}</div>
            <p className="empty-state-desc">
              Setiap belanjaan, jajan anak, atau service mobil yang dicatat di bulan ini otomatis muncul di sini.
            </p>
          </div>
        ) : (
          <div className="item-list">
            {summary.items.map((tx) => {
              const member = memberById(tx.memberId);
              return (
                <div key={`${tx.group}-${tx.id}`} className="list-row">
                  <div className="row-main">
                    <div className="row-title">{tx.title}</div>
                    {tx.subtitle && (
                      <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 2 }}>
                        {tx.subtitle}
                      </div>
                    )}
                    <div className="row-meta">
                      <span
                        className="badge"
                        style={{ background: `${tx.color}18`, color: tx.color }}
                      >
                        {tx.group}
                      </span>
                      <span className="num">{formatDate(tx.date)}</span>
                      {member && <span>• {member.avatar} {member.name}</span>}
                    </div>
                  </div>
                  <div className="row-end">
                    <span className="row-amount num">{formatRupiah(tx.amount)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
