import { useMemo, useState } from 'react';
import { Icon } from '../components/Icons';
import { Modal } from '../components/Modal';
import { currentMonthISO, formatDate, formatRupiah, todayDayKey, todayISO } from '../core/format';
import { useFamily } from '../core/store';

const SHOP_CATEGORIES = ['Dapur', 'Sayur & Buah', 'Minuman', 'Rumah Tangga', 'Anak', 'Lainnya'];
const MEAL_TIMES = ['Sarapan', 'Bekal Sekolah', 'Makan Siang', 'Makan Malam', 'Camilan'];

export function ShoppingModule() {
  const {
    state,
    isChild,
    memberById,
    setActiveRoute,
    addChecklistItem,
    toggleChecklistItem,
    deleteChecklistItem,
    addShoppingLog,
    deleteShoppingLog,
    pullDayMealIngredientsToShopping,
  } = useFamily();

  const todayKey = todayDayKey();
  const [tab, setTab] = useState('checklist');
  const [historyFilter, setHistoryFilter] = useState('all');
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
  const [syncToMealHistory, setSyncToMealHistory] = useState(false);
  const [mealTime, setMealTime] = useState('Makan Siang');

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
  const thisMonthLogs = state.shoppingLogs.filter((l) => (l.date || '').startsWith(monthIso));
  const thisMonthTotal = thisMonthLogs.reduce((s, l) => s + (Number(l.total) || 0), 0);
  const thisMonthFoodTotal = thisMonthLogs
    .filter((l) => l.category === 'Belanja Makanan')
    .reduce((s, l) => s + (Number(l.total) || 0), 0);

  const todayMealsWithIngredients = useMemo(
    () => (state.mealPlans || []).filter((m) => m.dayOfWeek === todayKey && m.ingredients),
    [state.mealPlans, todayKey]
  );

  const visibleShoppingLogs = useMemo(() => {
    return state.shoppingLogs.filter((log) => {
      if (historyFilter === 'food') return log.category === 'Belanja Makanan';
      if (historyFilter === 'groceries') return log.category !== 'Belanja Makanan';
      return true;
    });
  }, [state.shoppingLogs, historyFilter]);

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
    setSyncToMealHistory(false);
    setMealTime('Makan Siang');
    setClearCheckedOnSave(true);
    setLogModalOpen(true);
  }

  function openDirectLog(defaultCategory = 'Belanja Mingguan') {
    setStore('');
    setLogDate(todayISO());
    setLogCategory(defaultCategory);
    setItemsSummary('');
    setTotal('');
    setSyncToMealHistory(defaultCategory === 'Belanja Makanan');
    setMealTime('Makan Siang');
    setClearCheckedOnSave(false);
    setLogModalOpen(true);
  }

  function handleCategoryChange(nextCat) {
    setLogCategory(nextCat);
    if (nextCat === 'Belanja Makanan') {
      setSyncToMealHistory(true);
    }
  }

  function handleSaveLog(e) {
    e.preventDefault();
    if (!total) return;
    addShoppingLog(
      {
        date: logDate,
        store: store || (logCategory === 'Belanja Makanan' ? 'Belanja Makanan' : 'Belanja Harian'),
        category: logCategory,
        itemsSummary,
        total: Number(total) || 0,
        syncToMealHistory,
        mealTime,
        mealName: itemsSummary || store,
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
              : 'Terhubung langsung dengan Menu Makanan: tarik bahan masakan ke checklist, atau catat belanja makanan langsung ke Riwayat Menu.'}
          </p>
        </div>
        {!isChild && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flexShrink: 0 }}>
            <button
              id="btn-add-food-shop"
              type="button"
              className="btn btn-secondary"
              onClick={() => openDirectLog('Belanja Makanan')}
            >
              <Icon name="utensils" size={15} />
              Belanja Makanan
            </button>
            <button
              id="btn-add-shop-log"
              type="button"
              className="btn btn-primary"
              onClick={() => openDirectLog('Belanja Mingguan')}
            >
              <Icon name="plus" size={16} />
              Catat Belanja
            </button>
          </div>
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
            <span className="stat-label">Belanja Makanan Bulan Ini</span>
            <span className="stat-value num">{formatRupiah(thisMonthFoodTotal)}</span>
            <span className="stat-hint">Terhubung dengan Riwayat Menu</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Total Belanja Bulan Ini</span>
            <span className="stat-value num">{formatRupiah(thisMonthTotal)}</span>
            <span className="stat-hint">{thisMonthLogs.length} struk bulan ini</span>
          </div>
        </div>
      )}

      {!isChild && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div className="tabs" role="tablist">
            <button
              id="tab-shop-checklist"
              type="button"
              className={`tab-btn ${activeTab === 'checklist' ? 'is-active' : ''}`}
              onClick={() => setTab('checklist')}
            >
              Checklist Bersama ({pendingItems.length})
            </button>
            <button
              id="tab-shop-history"
              type="button"
              className={`tab-btn ${activeTab === 'history' ? 'is-active' : ''}`}
              onClick={() => setTab('history')}
            >
              Riwayat Belanja ({state.shoppingLogs.length})
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {activeTab === 'checklist' && todayMealsWithIngredients.length > 0 && (
              <button
                id="btn-pull-today-meals"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => pullDayMealIngredientsToShopping(todayKey)}
              >
                <Icon name="utensils" size={14} />
                Tarik Bahan Menu Hari Ini ({todayKey})
              </button>
            )}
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
                  Tambahkan kebutuhan dapur, titipan anak, atau tarik bahan langsung dari Menu Makanan hari ini.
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
                          {item.forMeal && (
                            <span className="badge badge-brand">
                              <Icon name="utensils" size={11} />
                              Menu: {item.forMeal}
                            </span>
                          )}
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
          <div className="card-header" style={{ flexWrap: 'wrap' }}>
            <div>
              <h2 className="card-title">Riwayat Belanja & Belanja Makanan</h2>
              <p className="card-subtitle">Semua struk belanja dapur, rumah tangga, maupun makanan jadi</p>
            </div>
            <div className="chip-row">
              <button
                type="button"
                className={`chip ${historyFilter === 'all' ? 'is-active' : ''}`}
                onClick={() => setHistoryFilter('all')}
              >
                Semua ({state.shoppingLogs.length})
              </button>
              <button
                type="button"
                className={`chip ${historyFilter === 'food' ? 'is-active' : ''}`}
                onClick={() => setHistoryFilter('food')}
              >
                Belanja Makanan
              </button>
              <button
                type="button"
                className={`chip ${historyFilter === 'groceries' ? 'is-active' : ''}`}
                onClick={() => setHistoryFilter('groceries')}
              >
                Dapur & Rumah
              </button>
            </div>
          </div>

          {visibleShoppingLogs.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">Belum ada riwayat belanja di kategori ini</div>
              <p className="empty-state-desc">Catat setiap belanjaan atau belanja makanan supaya pengeluaran bulanan otomatis terekap.</p>
            </div>
          ) : (
            <div className="item-list">
              {visibleShoppingLogs.map((log) => {
                const buyer = memberById(log.buyerId);
                const isFood = log.category === 'Belanja Makanan';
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
                        <span className={`badge ${isFood ? 'badge-brand' : 'badge-rose'}`}>
                          {log.category}
                        </span>
                        {log.linkedMealHistoryId && (
                          <button
                            type="button"
                            className="badge badge-amber"
                            onClick={() => setActiveRoute('meals')}
                            style={{ cursor: 'pointer' }}
                            title="Buka di Menu Makanan"
                          >
                            <Icon name="utensils" size={11} />
                            Terhubung Menu Makanan
                          </button>
                        )}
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
        title={
          clearCheckedOnSave
            ? 'Selesaikan Belanja dari Checklist'
            : logCategory === 'Belanja Makanan'
            ? 'Catat Belanja Makanan'
            : 'Catat Belanjaan Baru'
        }
        onClose={() => setLogModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleSaveLog}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="shop-log-store">
                {logCategory === 'Belanja Makanan' ? 'Tempat / Resto / Aplikasi' : 'Tempat belanja'}
              </label>
              <input
                id="shop-log-store"
                className="input"
                placeholder={
                  logCategory === 'Belanja Makanan'
                    ? 'RM Padang, GoFood, Warung Sate...'
                    : 'Pasar, Superindo, Indomaret, Online...'
                }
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
                onChange={(e) => handleCategoryChange(e.target.value)}
              >
                <option>Belanja Mingguan</option>
                <option>Belanja Makanan</option>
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
            <label htmlFor="shop-log-items">
              {logCategory === 'Belanja Makanan' ? 'Menu makanan yang dibeli' : 'Rincian barang'}
            </label>
            <textarea
              id="shop-log-items"
              className="textarea"
              placeholder={
                logCategory === 'Belanja Makanan'
                  ? 'Contoh: Nasi padang rendang 4 porsi & es teh'
                  : 'Beras 5kg, telur, sayur, buah...'
              }
              value={itemsSummary}
              onChange={(e) => setItemsSummary(e.target.value)}
            />
          </div>

          <label className="checkbox-row">
            <input
              id="shop-sync-meal"
              type="checkbox"
              checked={syncToMealHistory}
              onChange={(e) => setSyncToMealHistory(e.target.checked)}
            />
            Sekalian catat ke Riwayat Menu Makanan
          </label>

          {syncToMealHistory && (
            <div className="field">
              <label htmlFor="shop-meal-time">Waktu makan (untuk Riwayat Menu)</label>
              <select
                id="shop-meal-time"
                className="select"
                value={mealTime}
                onChange={(e) => setMealTime(e.target.value)}
              >
                {MEAL_TIMES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
          )}

          <button type="submit" className="btn btn-primary">
            Simpan ke Riwayat Belanja
          </button>
        </form>
      </Modal>
    </>
  );
}
