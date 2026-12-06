import { useMemo, useState } from 'react';
import { Icon } from '../components/Icons';
import { Modal } from '../components/Modal';
import {
  currentMonthISO,
  DAYS_OF_WEEK,
  formatDayName,
  formatRupiah,
  todayDayKey,
  todayISO,
} from '../core/format';
import { useFamily } from '../core/store';

const MEAL_TIMES = ['Sarapan', 'Bekal Sekolah', 'Makan Siang', 'Makan Malam', 'Camilan'];
const MEAL_SOURCES = ['Masak Sendiri', 'Beli / Pesan Online', 'Makan di Luar'];
const IDEA_CATEGORIES = ['Lauk Utama', 'Sayur & Kuah', 'Sarapan / Camilan', 'Menu Spesial', 'Minuman', 'Lainnya'];

const MEAL_TIME_ORDER = {
  Sarapan: 1,
  'Bekal Sekolah': 2,
  'Makan Siang': 3,
  Camilan: 4,
  'Makan Malam': 5,
};

const MEAL_BADGE_STYLE = {
  Sarapan: 'badge-amber',
  'Bekal Sekolah': 'badge-indigo',
  'Makan Siang': 'badge-brand',
  'Makan Malam': 'badge-teal',
  Camilan: 'badge-rose',
};

export function MealsModule() {
  const {
    state,
    activeMember,
    isChild,
    memberById,
    setActiveRoute,
    addMealPlan,
    deleteMealPlan,
    addMealIdea,
    deleteMealIdea,
    addMealHistory,
    toggleMealHistoryFavorite,
    deleteMealHistory,
    sendIngredientsToShopping,
    pullDayMealIngredientsToShopping,
  } = useFamily();

  const today = todayISO();
  const todayKey = todayDayKey();
  const mealPlans = useMemo(() => state.mealPlans || [], [state.mealPlans]);
  const mealIdeas = useMemo(() => state.mealIdeas || [], [state.mealIdeas]);
  const mealHistory = useMemo(() => state.mealHistory || [], [state.mealHistory]);

  const [tab, setTab] = useState('plan');
  const [selectedDay, setSelectedDay] = useState(todayKey);

  // History filters
  const [histMonth, setHistMonth] = useState(currentMonthISO());
  const [histAllMonths, setHistAllMonths] = useState(false);
  const [histQuery, setHistQuery] = useState('');
  const [histOnlyFav, setHistOnlyFav] = useState(false);

  // Add Meal Plan modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [dayOfWeek, setDayOfWeek] = useState(todayKey);
  const [mealTime, setMealTime] = useState('Makan Siang');
  const [name, setName] = useState('');
  const [requestedBy, setRequestedBy] = useState(activeMember?.id || 'all');
  const [ingredients, setIngredients] = useState('');
  const [note, setNote] = useState('');

  // Add Meal History modal
  const [histModalOpen, setHistModalOpen] = useState(false);
  const [hDate, setHDate] = useState(today);
  const [hMealTime, setHMealTime] = useState('Makan Siang');
  const [hName, setHName] = useState('');
  const [hSource, setHSource] = useState('Masak Sendiri');
  const [hReqBy, setHReqBy] = useState(activeMember?.id || 'all');
  const [hIngredients, setHIngredients] = useState('');
  const [hCost, setHCost] = useState('');
  const [hPlace, setHPlace] = useState('');
  const [hSyncShop, setHSyncShop] = useState(true);
  const [hNote, setHNote] = useState('');
  const [hFavorite, setHFavorite] = useState(false);

  // Add Meal Idea modal
  const [ideaModalOpen, setIdeaModalOpen] = useState(false);
  const [ideaName, setIdeaName] = useState('');
  const [ideaCat, setIdeaCat] = useState('Lauk Utama');
  const [ideaReqBy, setIdeaReqBy] = useState(activeMember?.id || 'all');
  const [ideaIngredients, setIdeaIngredients] = useState('');
  const [ideaNote, setIdeaNote] = useState('');

  const visiblePlans = useMemo(() => {
    return mealPlans
      .filter((m) => selectedDay === 'all' || m.dayOfWeek === selectedDay)
      .sort((a, b) => {
        if (selectedDay === 'all' && a.dayOfWeek !== b.dayOfWeek) {
          const idxA = DAYS_OF_WEEK.findIndex((d) => d.key === a.dayOfWeek);
          const idxB = DAYS_OF_WEEK.findIndex((d) => d.key === b.dayOfWeek);
          return idxA - idxB;
        }
        return (MEAL_TIME_ORDER[a.mealTime] || 9) - (MEAL_TIME_ORDER[b.mealTime] || 9);
      });
  }, [mealPlans, selectedDay]);

  const filteredHistory = useMemo(() => {
    const q = histQuery.trim().toLowerCase();
    return mealHistory
      .filter((h) => {
        if (!histAllMonths && histMonth && !(h.date || '').startsWith(histMonth)) return false;
        if (histOnlyFav && !h.favorite) return false;
        if (q) {
          const haystack = `${h.name} ${h.ingredients || ''} ${h.note || ''} ${h.source || ''}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dCmp = (b.date || '').localeCompare(a.date || '');
        if (dCmp !== 0) return dCmp;
        return (MEAL_TIME_ORDER[b.mealTime] || 0) - (MEAL_TIME_ORDER[a.mealTime] || 0);
      });
  }, [mealHistory, histAllMonths, histMonth, histOnlyFav, histQuery]);

  const groupedHistory = useMemo(() => {
    const groups = [];
    const map = new Map();
    filteredHistory.forEach((entry) => {
      const key = entry.date || 'Lainnya';
      if (!map.has(key)) {
        const bucket = { date: key, entries: [] };
        map.set(key, bucket);
        groups.push(bucket);
      }
      map.get(key).entries.push(entry);
    });
    return groups;
  }, [filteredHistory]);

  const todayMealsCount = mealPlans.filter((m) => m.dayOfWeek === todayKey).length;
  const thisMonthHistoryCount = mealHistory.filter((h) =>
    (h.date || '').startsWith(currentMonthISO())
  ).length;

  function isLoggedToday(planMeal) {
    return mealHistory.some(
      (h) =>
        h.date === today &&
        h.mealTime === planMeal.mealTime &&
        h.name.toLowerCase() === planMeal.name.toLowerCase()
    );
  }

  function handleQuickLogPlan(meal) {
    addMealHistory({
      date: today,
      mealTime: meal.mealTime,
      name: meal.name,
      source: 'Masak Sendiri',
      requestedBy: meal.requestedBy || 'all',
      ingredients: meal.ingredients || '',
      note: meal.note || '',
      favorite: false,
    });
  }

  function openNewPlanModal(prefill = null) {
    setDayOfWeek(selectedDay === 'all' ? todayKey : selectedDay);
    setMealTime(prefill?.mealTime || 'Makan Siang');
    if (prefill) {
      setName(prefill.name);
      setRequestedBy(prefill.requestedBy || 'all');
      setIngredients(prefill.ingredients || '');
      setNote(prefill.note || '');
    } else {
      setName('');
      setRequestedBy(activeMember?.id || 'all');
      setIngredients('');
      setNote('');
    }
    setPlanModalOpen(true);
  }

  function openNewHistoryModal() {
    setHDate(today);
    setHMealTime('Makan Siang');
    setHName('');
    setHSource('Masak Sendiri');
    setHReqBy(activeMember?.id || 'all');
    setHIngredients('');
    setHCost('');
    setHPlace('');
    setHSyncShop(true);
    setHNote('');
    setHFavorite(false);
    setHistModalOpen(true);
  }

  function handleSavePlan(e) {
    e.preventDefault();
    if (!name.trim()) return;
    addMealPlan({
      dayOfWeek,
      mealTime,
      name,
      requestedBy,
      ingredients,
      note,
    });
    setPlanModalOpen(false);
    setTab('plan');
    setSelectedDay(dayOfWeek);
  }

  function handleSaveHistory(e) {
    e.preventDefault();
    if (!hName.trim()) return;
    addMealHistory({
      date: hDate,
      mealTime: hMealTime,
      name: hName,
      source: hSource,
      requestedBy: hReqBy,
      ingredients: hIngredients,
      cost: !isChild ? Number(hCost) || 0 : 0,
      place: hPlace,
      syncToShopping: !isChild && hSyncShop,
      note: hNote,
      favorite: hFavorite,
    });
    setHistModalOpen(false);
    setTab('history');
  }

  function handleSaveIdea(e) {
    e.preventDefault();
    if (!ideaName.trim()) return;
    addMealIdea({
      name: ideaName,
      category: ideaCat,
      requestedBy: ideaReqBy,
      ingredients: ideaIngredients,
      note: ideaNote,
    });
    setIdeaName('');
    setIdeaIngredients('');
    setIdeaNote('');
    setIdeaModalOpen(false);
  }

  return (
    <>
      <div className="page-head">
        <div style={{ maxWidth: 540 }}>
          <h1 className="page-title">Menu Makanan Keluarga</h1>
          <p className="page-desc">
            Catat rencana menu harian, simpan riwayat masakan per tanggal biar nggak bosan, dan kirim bahan ke Checklist Belanja.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flexShrink: 0 }}>
          <button
            id="btn-add-meal-idea"
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setIdeaReqBy(activeMember?.id || 'all');
              setIdeaModalOpen(true);
            }}
          >
            + Request / Ide
          </button>
          <button
            id="btn-add-meal-history"
            type="button"
            className="btn btn-secondary"
            onClick={openNewHistoryModal}
          >
            + Catat Riwayat
          </button>
          <button
            id="btn-add-meal-plan"
            type="button"
            className="btn btn-primary"
            onClick={() => openNewPlanModal()}
          >
            <Icon name="plus" size={16} />
            Tambah Menu
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid-3">
        <div className="stat-card">
          <span className="stat-label">Menu Hari Ini ({todayKey})</span>
          <span className="stat-value num">{todayMealsCount} menu</span>
          <span className="stat-hint">Sarapan, makan siang, dan malam</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Riwayat Bulan Ini</span>
          <span className="stat-value num">{thisMonthHistoryCount} catatan</span>
          <span className="stat-hint">Total {mealHistory.length} riwayat tersimpan</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Daftar Ide & Request</span>
          <span className="stat-value num">{mealIdeas.length} ide</span>
          <span className="stat-hint">Bisa langsung dijadwalkan kapan saja</span>
        </div>
      </div>

      <div className="tabs" role="tablist" style={{ flexWrap: 'wrap' }}>
        <button
          id="tab-meal-plan"
          type="button"
          className={`tab-btn ${tab === 'plan' ? 'is-active' : ''}`}
          onClick={() => setTab('plan')}
        >
          Jadwal Menu ({mealPlans.length})
        </button>
        <button
          id="tab-meal-history"
          type="button"
          className={`tab-btn ${tab === 'history' ? 'is-active' : ''}`}
          onClick={() => setTab('history')}
        >
          Riwayat Menu ({mealHistory.length})
        </button>
        <button
          id="tab-meal-ideas"
          type="button"
          className={`tab-btn ${tab === 'ideas' ? 'is-active' : ''}`}
          onClick={() => setTab('ideas')}
        >
          Daftar Ide & Request ({mealIdeas.length})
        </button>
      </div>

      {/* TAB 1: JADWAL MENU */}
      {tab === 'plan' && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div className="chip-row" role="tablist" aria-label="Pilih hari menu">
              <button
                type="button"
                className={`chip ${selectedDay === 'all' ? 'is-active' : ''}`}
                onClick={() => setSelectedDay('all')}
              >
                Semua Hari
              </button>
              {DAYS_OF_WEEK.map((d) => {
                const count = mealPlans.filter((m) => m.dayOfWeek === d.key).length;
                return (
                  <button
                    key={d.key}
                    type="button"
                    className={`chip ${selectedDay === d.key ? 'is-active' : ''}`}
                    onClick={() => setSelectedDay(d.key)}
                  >
                    <span>{d.key === todayKey ? `${d.key} (Hari ini)` : d.key}</span>
                    {count > 0 && <span style={{ opacity: 0.72 }}>({count})</span>}
                  </button>
                );
              })}
            </div>

            {visiblePlans.some((m) => m.ingredients) && (
              <button
                id="btn-send-day-ingredients"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => pullDayMealIngredientsToShopping(selectedDay)}
              >
                <Icon name="cart" size={14} />
                Kirim Semua Bahan {selectedDay === 'all' ? 'Minggu Ini' : selectedDay} ke Belanja
              </button>
            )}
          </div>

          <section className="card">
            {visiblePlans.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-title">
                  Belum ada menu {selectedDay === 'all' ? 'yang dicatat' : `untuk hari ${selectedDay}`}
                </div>
                <p className="empty-state-desc">
                  Tambahkan menu sarapan, makan siang, atau makan malam biar nggak bingung mau masak apa.
                </p>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => openNewPlanModal()}>
                  + Tambah Menu
                </button>
              </div>
            ) : (
              <div className="item-list">
                {visiblePlans.map((meal) => {
                  const requester = meal.requestedBy === 'all' ? null : memberById(meal.requestedBy);
                  const badgeCls = MEAL_BADGE_STYLE[meal.mealTime] || 'badge-neutral';
                  const logged = isLoggedToday(meal);

                  return (
                    <article key={meal.id} className="list-row">
                      <div className="row-main">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span className={`badge ${badgeCls}`}>{meal.mealTime}</span>
                          {selectedDay === 'all' && (
                            <span className="badge badge-neutral">{meal.dayOfWeek}</span>
                          )}
                          <span className="row-title">{meal.name}</span>
                        </div>

                        {meal.ingredients && (
                          <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 6 }}>
                            <strong>Bahan:</strong> {meal.ingredients}
                          </div>
                        )}
                        {meal.note && (
                          <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                            Catatan: {meal.note}
                          </div>
                        )}

                        <div className="row-meta" style={{ marginTop: 6 }}>
                          <span>
                            {requester
                              ? `Request ${requester.avatar} ${requester.name}`
                              : '👨‍👩‍👧‍👦 Menu keluarga'}
                          </span>
                          {logged && <span className="badge badge-success">✓ Tercatat di Riwayat hari ini</span>}
                        </div>
                      </div>

                      <div className="row-end" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {!logged && (
                          <button
                            type="button"
                            className="btn btn-soft btn-sm"
                            onClick={() => handleQuickLogPlan(meal)}
                            title="Simpan menu ini ke Riwayat hari ini"
                          >
                            <Icon name="check" size={14} />
                            Sudah Disajikan
                          </button>
                        )}
                        {meal.ingredients && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => sendIngredientsToShopping(meal.ingredients, meal.name)}
                            title="Masukkan semua bahan ke Checklist Belanja"
                          >
                            <Icon name="cart" size={14} />
                            Masuk Belanja
                          </button>
                        )}
                        {!isChild && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            onClick={() => deleteMealPlan(meal.id)}
                            title="Hapus menu"
                          >
                            <Icon name="trash" size={15} />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* TAB 2: RIWAYAT MENU (HISTORY) */}
      {tab === 'history' && (
        <>
          <section className="card card-compact">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <input
                id="meal-history-search"
                className="input"
                style={{ flex: '1 1 200px' }}
                placeholder="Cari riwayat menu (misal: ayam, sop, martabak)..."
                value={histQuery}
                onChange={(e) => setHistQuery(e.target.value)}
              />
              {!histAllMonths && (
                <input
                  id="meal-history-month"
                  type="month"
                  className="input num"
                  style={{ width: 'auto' }}
                  value={histMonth}
                  onChange={(e) => setHistMonth(e.target.value)}
                />
              )}
              <button
                type="button"
                className={`chip ${histAllMonths ? 'is-active' : ''}`}
                onClick={() => setHistAllMonths((v) => !v)}
              >
                Semua Bulan
              </button>
              <button
                type="button"
                className={`chip ${histOnlyFav ? 'is-active' : ''}`}
                onClick={() => setHistOnlyFav((v) => !v)}
              >
                <Icon name="heart" size={14} />
                Favorit Saja
              </button>
            </div>
          </section>

          {groupedHistory.length === 0 ? (
            <section className="card empty-state">
              <div className="empty-state-title">Belum ada riwayat menu yang cocok</div>
              <p className="empty-state-desc">
                Klik <strong>Sudah Disajikan</strong> pada menu di Jadwal Menu atau klik <strong>+ Catat Riwayat</strong> untuk mencatat makanan hari ini.
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={openNewHistoryModal}>
                + Catat Riwayat Pertama
              </button>
            </section>
          ) : (
            <div className="form-stack">
              {groupedHistory.map((group) => (
                <section key={group.date} className="card">
                  <div className="card-header" style={{ marginBottom: 10 }}>
                    <h2 className="card-title" style={{ fontSize: 15 }}>
                      {group.date === today
                        ? `Hari Ini — ${formatDayName(group.date)}`
                        : formatDayName(group.date)}
                    </h2>
                    <span className="badge badge-neutral num">{group.entries.length} menu</span>
                  </div>

                  <div className="item-list">
                    {group.entries.map((entry) => {
                      const requester =
                        entry.requestedBy === 'all' ? null : memberById(entry.requestedBy);
                      const badgeCls = MEAL_BADGE_STYLE[entry.mealTime] || 'badge-neutral';

                      return (
                        <article key={entry.id} className="list-row">
                          <div className="row-main">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span className={`badge ${badgeCls}`}>{entry.mealTime}</span>
                              <span className="badge badge-neutral">{entry.source || 'Masak Sendiri'}</span>
                              {entry.favorite && <span className="badge badge-rose">♥ Favorit</span>}
                              {!isChild && entry.linkedShoppingLogId && (
                                <button
                                  type="button"
                                  className="badge badge-brand"
                                  onClick={() => setActiveRoute('shopping')}
                                  style={{ cursor: 'pointer' }}
                                  title="Tercatat juga di Riwayat Belanja"
                                >
                                  <Icon name="cart" size={12} />
                                  Terhubung Belanja
                                </button>
                              )}
                              <span className="row-title">{entry.name}</span>
                            </div>

                            {entry.ingredients && (
                              <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 5 }}>
                                <strong>Bahan:</strong> {entry.ingredients}
                              </div>
                            )}
                            {entry.note && (
                              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                                Catatan: {entry.note}
                              </div>
                            )}
                            <div className="row-meta" style={{ marginTop: 5 }}>
                              <span>
                                {requester
                                  ? `Favorit/Request ${requester.avatar} ${requester.name}`
                                  : '👨‍👩‍👧‍👦 Menu keluarga'}
                              </span>
                              {entry.place && <span>• {entry.place}</span>}
                              {!isChild && Number(entry.cost) > 0 && (
                                <span className="num" style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
                                  • {formatRupiah(entry.cost)}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="row-end" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="btn btn-ghost btn-icon"
                              onClick={() => toggleMealHistoryFavorite(entry.id)}
                              title={entry.favorite ? 'Hapus dari favorit' : 'Tandai favorit keluarga'}
                              style={{ color: entry.favorite ? 'var(--accent-rose)' : undefined }}
                            >
                              <Icon name="heart" size={16} />
                            </button>
                            {entry.ingredients && (
                              <button
                                type="button"
                                className="btn btn-soft btn-sm"
                                onClick={() => sendIngredientsToShopping(entry.ingredients, entry.name)}
                                title="Masukkan bahan menu ini ke Checklist Belanja"
                              >
                                <Icon name="cart" size={14} />
                                Belanja Bahan
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openNewPlanModal(entry)}
                              title="Jadwalkan ulang menu ini ke Jadwal Menu"
                            >
                              <Icon name="calendar" size={14} />
                              Masak Lagi
                            </button>
                            {(!isChild || entry.createdBy === activeMember?.id) && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon"
                                onClick={() => deleteMealHistory(entry.id)}
                                title="Hapus riwayat"
                              >
                                <Icon name="trash" size={15} />
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      {/* TAB 3: DAFTAR IDE & REQUEST */}
      {tab === 'ideas' && (
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Bank Ide & Request Masakan</h2>
              <p className="card-subtitle">
                Ayah, Ibu, Kakak, dan Adik bisa tulis makanan yang lagi dipengen — tinggal klik Jadwalkan saat mau dimasak.
              </p>
            </div>
          </div>

          {mealIdeas.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">Belum ada ide atau request menu</div>
              <p className="empty-state-desc">
                Simpan daftar menu favorit keluarga supaya gampang dipilih setiap minggu.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setIdeaModalOpen(true)}
              >
                + Tambah Ide Menu
              </button>
            </div>
          ) : (
            <div className="item-list">
              {mealIdeas.map((idea) => {
                const requester = idea.requestedBy === 'all' ? null : memberById(idea.requestedBy);
                return (
                  <article key={idea.id} className="list-row">
                    <div className="row-main">
                      <div className="row-title">{idea.name}</div>
                      {idea.ingredients && (
                        <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 4 }}>
                          <strong>Bahan:</strong> {idea.ingredients}
                        </div>
                      )}
                      {idea.note && (
                        <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                          {idea.note}
                        </div>
                      )}
                      <div className="row-meta">
                        <span className="badge badge-brand">{idea.category}</span>
                        <span>
                          {requester
                            ? `Dari ${requester.avatar} ${requester.name}`
                            : '👨‍👩‍👧‍👦 Favorit keluarga'}
                        </span>
                      </div>
                    </div>

                    <div className="row-end" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {idea.ingredients && (
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => sendIngredientsToShopping(idea.ingredients, idea.name)}
                        >
                          <Icon name="cart" size={14} />
                          Masuk Belanja
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openNewPlanModal(idea)}
                      >
                        <Icon name="calendar" size={14} />
                        Jadwalkan
                      </button>
                      {(!isChild || idea.requestedBy === activeMember?.id) && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => deleteMealIdea(idea.id)}
                          title="Hapus ide menu"
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Modal Tambah Menu ke Jadwal */}
      <Modal open={planModalOpen} title="Tambah Menu Makanan" onClose={() => setPlanModalOpen(false)}>
        <form className="form-stack" onSubmit={handleSavePlan}>
          <div className="field">
            <label htmlFor="meal-name">Nama menu / masakan</label>
            <input
              id="meal-name"
              className="input"
              placeholder="Contoh: Rendang daging, sayur bayam & jagung, nasi uduk..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="meal-day">Hari</label>
              <select
                id="meal-day"
                className="select"
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value)}
              >
                {DAYS_OF_WEEK.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.key}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="meal-time">Waktu makan</label>
              <select
                id="meal-time"
                className="select"
                value={mealTime}
                onChange={(e) => setMealTime(e.target.value)}
              >
                {MEAL_TIMES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="meal-req">Request / favorit siapa?</label>
            <select
              id="meal-req"
              className="select"
              value={requestedBy}
              onChange={(e) => setRequestedBy(e.target.value)}
            >
              <option value="all">👨‍👩‍👧‍👦 Semua Keluarga</option>
              {state.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.avatar} {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="meal-ing">Daftar bahan (pisahkan dengan koma, opsional)</label>
            <textarea
              id="meal-ing"
              className="textarea"
              placeholder="Contoh: Ayam 1/2 kg, wortel, kentang, daun bawang"
              value={ingredients}
              onChange={(e) => setIngredients(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="meal-note">Catatan memasak (opsional)</label>
            <input
              id="meal-note"
              className="input"
              placeholder="Contoh: Jangan terlalu pedas buat Adik"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary">
            Simpan ke Jadwal Menu
          </button>
        </form>
      </Modal>

      {/* Modal Catat Riwayat Menu Langsung */}
      <Modal
        open={histModalOpen}
        title="Catat Riwayat & Belanja Makanan"
        onClose={() => setHistModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleSaveHistory}>
          <div className="field">
            <label htmlFor="mhist-name">Menu yang dimakan / dibeli</label>
            <input
              id="mhist-name"
              className="input"
              placeholder="Contoh: Soto betawi, rawon, ayam penyet..."
              value={hName}
              onChange={(e) => setHName(e.target.value)}
              required
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="mhist-date">Tanggal</label>
              <input
                id="mhist-date"
                type="date"
                className="input"
                value={hDate}
                onChange={(e) => setHDate(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="mhist-time">Waktu makan</label>
              <select
                id="mhist-time"
                className="select"
                value={hMealTime}
                onChange={(e) => setHMealTime(e.target.value)}
              >
                {MEAL_TIMES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="mhist-source">Sumber makanan</label>
              <select
                id="mhist-source"
                className="select"
                value={hSource}
                onChange={(e) => setHSource(e.target.value)}
              >
                {MEAL_SOURCES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="mhist-req">Request / favorit siapa?</label>
              <select
                id="mhist-req"
                className="select"
                value={hReqBy}
                onChange={(e) => setHReqBy(e.target.value)}
              >
                <option value="all">👨‍👩‍👧‍👦 Semua Keluarga</option>
                {state.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.avatar} {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!isChild && (
            <>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="mhist-cost">Biaya / Belanja makanan (Rp, opsional)</label>
                  <input
                    id="mhist-cost"
                    type="number"
                    min="0"
                    className="input num"
                    placeholder="Contoh: 120000"
                    value={hCost}
                    onChange={(e) => setHCost(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="mhist-place">Tempat / Resto / Warung (opsional)</label>
                  <input
                    id="mhist-place"
                    className="input"
                    placeholder="GoFood / RM Padang / Pasar..."
                    value={hPlace}
                    onChange={(e) => setHPlace(e.target.value)}
                  />
                </div>
              </div>

              {Number(hCost) > 0 && (
                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={hSyncShop}
                    onChange={(e) => setHSyncShop(e.target.checked)}
                  />
                  Otomatis catat ke Riwayat Belanja & Pengeluaran Bulanan
                </label>
              )}
            </>
          )}

          <div className="field">
            <label htmlFor="mhist-ing">Bahan utama (opsional, pisahkan koma)</label>
            <input
              id="mhist-ing"
              className="input"
              placeholder="Contoh: Daging sapi, santan, kentang, tomat"
              value={hIngredients}
              onChange={(e) => setHIngredients(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="mhist-note">Catatan / kesan keluarga (opsional)</label>
            <input
              id="mhist-note"
              className="input"
              placeholder="Contoh: Anak-anak suka banget, bisa diulang minggu depan"
              value={hNote}
              onChange={(e) => setHNote(e.target.value)}
            />
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={hFavorite}
              onChange={(e) => setHFavorite(e.target.checked)}
            />
            Tandai sebagai menu favorit keluarga
          </label>

          <button type="submit" className="btn btn-primary">
            Simpan ke Riwayat Menu
          </button>
        </form>
      </Modal>

      {/* Modal Tambah Ide / Request Menu */}
      <Modal
        open={ideaModalOpen}
        title="Tambah Ide / Request Menu"
        onClose={() => setIdeaModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleSaveIdea}>
          <div className="field">
            <label htmlFor="idea-name">Nama makanan yang diinginkan</label>
            <input
              id="idea-name"
              className="input"
              placeholder="Contoh: Ayam bakar madu, capcay goreng, pempek..."
              value={ideaName}
              onChange={(e) => setIdeaName(e.target.value)}
              required
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="idea-cat">Kategori</label>
              <select
                id="idea-cat"
                className="select"
                value={ideaCat}
                onChange={(e) => setIdeaCat(e.target.value)}
              >
                {IDEA_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="idea-req">Siapa yang request?</label>
              <select
                id="idea-req"
                className="select"
                value={ideaReqBy}
                onChange={(e) => setIdeaReqBy(e.target.value)}
              >
                <option value="all">👨‍👩‍👧‍👦 Semua Keluarga</option>
                {state.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.avatar} {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="idea-ing">Bahan utama (pisahkan koma, opsional)</label>
            <textarea
              id="idea-ing"
              className="textarea"
              placeholder="Contoh: Fillet ayam, madu, kecap manis, bawang putih"
              value={ideaIngredients}
              onChange={(e) => setIdeaIngredients(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="idea-note">Catatan (opsional)</label>
            <input
              id="idea-note"
              className="input"
              placeholder="Misal: Buat makan malam hari Sabtu"
              value={ideaNote}
              onChange={(e) => setIdeaNote(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary">
            Simpan ke Daftar Ide Menu
          </button>
        </form>
      </Modal>
    </>
  );
}
