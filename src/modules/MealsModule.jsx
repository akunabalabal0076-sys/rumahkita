import { useMemo, useState } from 'react';
import { Icon } from '../components/Icons';
import { Modal } from '../components/Modal';
import { DAYS_OF_WEEK, todayDayKey } from '../core/format';
import { useFamily } from '../core/store';

const MEAL_TIMES = ['Sarapan', 'Bekal Sekolah', 'Makan Siang', 'Makan Malam', 'Camilan'];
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
    memberById,
    addMealPlan,
    deleteMealPlan,
    addMealIdea,
    deleteMealIdea,
    sendIngredientsToShopping,
  } = useFamily();

  const todayKey = todayDayKey();
  const mealPlans = useMemo(() => state.mealPlans || [], [state.mealPlans]);
  const mealIdeas = useMemo(() => state.mealIdeas || [], [state.mealIdeas]);

  const [tab, setTab] = useState('plan');
  const [selectedDay, setSelectedDay] = useState(todayKey);

  // Add Meal Plan modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [dayOfWeek, setDayOfWeek] = useState(todayKey);
  const [mealTime, setMealTime] = useState('Makan Siang');
  const [name, setName] = useState('');
  const [requestedBy, setRequestedBy] = useState(activeMember?.id || 'all');
  const [ingredients, setIngredients] = useState('');
  const [note, setNote] = useState('');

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

  const todayMealsCount = mealPlans.filter((m) => m.dayOfWeek === todayKey).length;

  function openNewPlanModal(prefill = null) {
    setDayOfWeek(selectedDay === 'all' ? todayKey : selectedDay);
    setMealTime('Makan Siang');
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
        <div style={{ maxWidth: 560 }}>
          <h1 className="page-title">Menu Makanan Keluarga</h1>
          <p className="page-desc">
            Catat rencana menu harian, kumpulkan request masakan dari keluarga, dan kirim bahannya langsung ke Checklist Belanja.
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
            + Request / Ide Menu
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
          <span className="stat-label">Total Menu Terjadwal</span>
          <span className="stat-value num">{mealPlans.length} menu</span>
          <span className="stat-hint">Rencana masakan mingguan</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Daftar Ide & Request</span>
          <span className="stat-value num">{mealIdeas.length} ide</span>
          <span className="stat-hint">Bisa langsung dijadwalkan kapan saja</span>
        </div>
      </div>

      <div className="tabs" role="tablist">
        <button
          type="button"
          className={`tab-btn ${tab === 'plan' ? 'is-active' : ''}`}
          onClick={() => setTab('plan')}
        >
          Jadwal Menu ({mealPlans.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'ideas' ? 'is-active' : ''}`}
          onClick={() => setTab('ideas')}
        >
          Daftar Ide & Request ({mealIdeas.length})
        </button>
      </div>

      {tab === 'plan' && (
        <>
          {/* Day Chips */}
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
                        </div>
                      </div>

                      <div className="row-end" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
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
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => deleteMealPlan(meal.id)}
                          title="Hapus menu"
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
        </>
      )}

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

                    <div className="row-end" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openNewPlanModal(idea)}
                      >
                        <Icon name="calendar" size={14} />
                        Jadwalkan
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => deleteMealIdea(idea.id)}
                        title="Hapus ide menu"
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
