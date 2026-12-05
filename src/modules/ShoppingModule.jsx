import { useMemo, useState } from 'react';
import { Icon } from '../components/Icons';
import { Modal } from '../components/Modal';
import { currentMonthISO, formatDate, formatRupiah, todayISO } from '../core/format';
import { useFamily } from '../core/store';

const SHOP_CATEGORIES = ['Dapur', 'Sayur & Buah', 'Minuman', 'Rumah Tangga', 'Anak', 'Lainnya'];

export function ShoppingModule() {
  const {
    state,
    isChild,
    memberById,
    addChecklistItem,
    toggleChecklistItem,
    deleteChecklistItem,
    addShoppingLog,
    deleteShoppingLog,
  } = useFamily();

  const [tab, setTab] = useState('checklist');
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [category, setCategory] = useState('Dapur');
  const [estPrice, setEstPrice] = useState('');

  // Log / Checkout modal
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [clearCheckedOnSave, setClearCheckedOnSave] = useState(false);
  const [store, setStore] = useState('');
  const [logDate, setLogDate] = useState(todayISO());
  const [logCategory, setLogCategory] = useState('Belanja Mingguan');
  const [itemsSummary, setItemsSummary] = useState('');
  const [total, setTotal] = useState('');

  const pendingItems = useMemo(
    () => state.shoppingChecklist.filter((c) => !c.checked),
    [state.shoppingChecklist]
  );
  const checkedItems = useMemo(
    () => state.shoppingChecklist.filter((c) => c.checked),
    [state.shoppingChecklist]
  );
  const estPendingTotal = pendingItems.reduce((s, c) => s + (Number(c.estPrice) || 0), 0);

  const monthIso = currentMonthISO();
  const thisMonthTotal = state.shoppingLogs
    .filter((l) => (l.date || '').startsWith(monthIso))
    .reduce((s, l) => s + (Number(l.total) || 0), 0);

  function handleQuickAddItem(e) {
    e.preventDefault();
    if (!name.trim()) return;
    addChecklistItem({
      name,
      qty,
      category,
      estPrice: Number(estPrice) || 0,
    });
    setName('');
    setQty('1');
    setEstPrice('');
  }

  function openCheckoutFromChecked() {
    const summary = checkedItems.map((i) => `${i.name}${i.qty ? ` (${i.qty})` : ''}`).join(', ');
    const estSum = checkedItems.reduce((s, i) => s + (Number(i.estPrice) || 0), 0);
    setStore('Belanja Harian');
    setLogDate(todayISO());
    setLogCategory('Belanja Mingguan');
    setItemsSummary(summary);
    setTotal(estSum > 0 ? String(estSum) : '');
    setClearCheckedOnSave(true);
    setLogModalOpen(true);
  }

  function openDirectLog() {
    setStore('');
    setLogDate(todayISO());
    setLogCategory('Belanja Mingguan');
    setItemsSummary('');
    setTotal('');
    setClearCheckedOnSave(false);
    setLogModalOpen(true);
  }

  function handleSaveLog(e) {
    e.preventDefault();
    if (!total) return;
    addShoppingLog(
      {
        date: logDate,
        store: store || 'Belanja Harian',
        category: logCategory,
        itemsSummary,
        total: Number(total) || 0,
      },
      clearCheckedOnSave
    );
    setLogModalOpen(false);
  }

  const activeTab = isChild ? 'checklist' : tab;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">
            {isChild ? 'Titip Belanja Keluarga' : 'Belanjaan & Checklist Bersama'}
          </h1>
          <p className="page-desc">
            {isChild
              ? 'Tulis barang yang kamu butuhkan supaya Ibu & Ayah tidak lupa saat belanja.'
              : 'Siapa saja bisa titip barang ke checklist, lalu Ibu tinggal centang dan catat langsung ke riwayat belanja.'}
          </p>
        </div>
        {!isChild && (
          <button id="btn-add-shop-log" type="button" className="btn btn-primary" onClick={openDirectLog}>
            <Icon name="plus" size={16} />
            Catat Belanja
          </button>
        )}
      </div>

      {/* Summary Row */}
      {!isChild && (
        <div className="grid-3">
          <div className="stat-card">
            <span className="stat-label">Belum Dibeli</span>
            <span className="stat-value num">{pendingItems.length} barang</span>
            <span className="stat-hint">Estimasi {formatRupiah(estPendingTotal)}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Sudah Dicentang</span>
            <span className="stat-value num">{checkedItems.length} barang</span>
            <span className="stat-hint">Siap dipindah ke riwayat belanja</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Total Belanja Bulan Ini</span>
            <span className="stat-value num">{formatRupiah(thisMonthTotal)}</span>
            <span className="stat-hint">{state.shoppingLogs.length} struk tercatat</span>
          </div>
        </div>
      )}

      {!isChild && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div className="tabs" role="tablist">
            <button
              type="button"
              className={`tab-btn ${activeTab === 'checklist' ? 'is-active' : ''}`}
              onClick={() => setTab('checklist')}
            >
              Checklist Bersama ({pendingItems.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'history' ? 'is-active' : ''}`}
              onClick={() => setTab('history')}
            >
              Riwayat Belanja ({state.shoppingLogs.length})
            </button>
          </div>

          {activeTab === 'checklist' && checkedItems.length > 0 && (
            <button
              id="btn-checkout-checked"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={openCheckoutFromChecked}
            >
              <Icon name="check" size={15} />
              Selesai Belanja ({checkedItems.length}) → Catat Pengeluaran
            </button>
          )}
        </div>
      )}

      {activeTab === 'checklist' && (
        <>
          {/* Inline Quick Add to Shared Checklist */}
          <form className="card card-compact" onSubmit={handleQuickAddItem}>
            <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 10 }}>
              Titip Barang ke Daftar Belanja
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1.2fr 1fr auto', gap: 8 }} className="shop-inline-grid">
              <input
                id="shop-inline-name"
                className="input"
                placeholder="Nama barang (misal: Minyak goreng 2L)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <input
                className="input"
                placeholder="Qty (1 kg)"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
              <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {SHOP_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                className="input num"
                placeholder="Est. Rp"
                value={estPrice}
                onChange={(e) => setEstPrice(e.target.value)}
              />
              <button type="submit" className="btn btn-primary">
                <Icon name="plus" size={16} />
                Tambah
              </button>
            </div>
            <style>{`
              @media (max-width: 780px) {
                .shop-inline-grid {
                  grid-template-columns: 1fr 1fr !important;
                }
                .shop-inline-grid > :first-child,
                .shop-inline-grid > :last-child {
                  grid-column: 1 / -1;
                }
              }
            `}</style>
          </form>

          <section className="card">
            {state.shoppingChecklist.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-title">Daftar belanja masih kosong</div>
                <p className="empty-state-desc">
                  Tambahkan kebutuhan dapur atau titipan anak di kolom atas supaya tidak lupa saat ke pasar atau minimarket.
                </p>
              </div>
            ) : (
              <div className="item-list">
                {[...pendingItems, ...checkedItems].map((item) => {
                  const requester = memberById(item.addedBy);
                  return (
                    <div key={item.id} className={`list-row ${item.checked ? 'is-done' : ''}`}>
                      <button
                        type="button"
                        className={`check-btn ${item.checked ? 'is-checked' : ''}`}
                        onClick={() => toggleChecklistItem(item.id)}
                        aria-label={`Centang ${item.name}`}
                      >
                        <Icon name="check" size={14} strokeWidth={2.6} />
                      </button>
                      <div className="row-main">
                        <div className="row-title">{item.name}</div>
                        <div className="row-meta">
                          <span className="badge badge-rose">{item.category}</span>
                          {item.qty && <span>Jumlah: {item.qty}</span>}
                          {requester && (
                            <span>
                              • Ditambahkan {requester.avatar} {requester.name}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="row-end" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        {item.estPrice > 0 && (
                          <span className="num" style={{ fontSize: 13.5, fontWeight: 600 }}>
                            {formatRupiah(item.estPrice)}
                          </span>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => deleteChecklistItem(item.id)}
                          title="Hapus dari daftar"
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
        </>
      )}

      {activeTab === 'history' && (
        <section className="card">
          {state.shoppingLogs.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">Belum ada riwayat belanja</div>
              <p className="empty-state-desc">Catat setiap belanjaan supaya pengeluaran bulanan otomatis terekap.</p>
            </div>
          ) : (
            <div className="item-list">
              {state.shoppingLogs.map((log) => {
                const buyer = memberById(log.buyerId);
                return (
                  <article key={log.id} className="list-row">
                    <div className="row-main">
                      <div className="row-title">{log.store}</div>
                      {log.itemsSummary && (
                        <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 3 }}>
                          {log.itemsSummary}
                        </p>
                      )}
                      <div className="row-meta">
                        <span className="badge badge-rose">{log.category}</span>
                        <span className="num">{formatDate(log.date)}</span>
                        {buyer && <span>• Oleh {buyer.avatar} {buyer.name}</span>}
                      </div>
                    </div>
                    <div className="row-end">
                      <span className="row-amount num">{formatRupiah(log.total)}</span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => deleteShoppingLog(log.id)}
                        title="Hapus riwayat"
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
      )}

      <Modal
        open={logModalOpen}
        title={clearCheckedOnSave ? 'Selesaikan Belanja dari Checklist' : 'Catat Belanjaan Baru'}
        onClose={() => setLogModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleSaveLog}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="shop-log-store">Tempat belanja</label>
              <input
                id="shop-log-store"
                className="input"
                placeholder="Pasar, Superindo, Indomaret, Online..."
                value={store}
                onChange={(e) => setStore(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="shop-log-date">Tanggal</label>
              <input
                id="shop-log-date"
                type="date"
                className="input"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="shop-log-cat">Jenis belanja</label>
              <select
                id="shop-log-cat"
                className="select"
                value={logCategory}
                onChange={(e) => setLogCategory(e.target.value)}
              >
                <option>Belanja Mingguan</option>
                <option>Belanja Harian</option>
                <option>Kebutuhan Rumah</option>
                <option>Belanja Online</option>
                <option>Lainnya</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="shop-log-total">Total bayar aktual (Rp)</label>
              <input
                id="shop-log-total"
                type="number"
                min="0"
                className="input num"
                placeholder="250000"
                value={total}
                onChange={(e) => setTotal(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="shop-log-items">Rincian barang</label>
            <textarea
              id="shop-log-items"
              className="textarea"
              placeholder="Beras 5kg, telur, sayur, buah..."
              value={itemsSummary}
              onChange={(e) => setItemsSummary(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary">
            Simpan ke Riwayat Belanja
          </button>
        </form>
      </Modal>
    </>
  );
}
