import { useMemo, useState } from 'react';
import { Icon } from '../components/Icons';
import { Modal } from '../components/Modal';
import { DAYS_OF_WEEK, todayDayKey, todayISO } from '../core/format';
import { useFamily } from '../core/store';

const SCHEDULE_CATEGORIES = ['Antar-Jemput', 'Les & Sekolah', 'Tugas Rumah', 'Rumah', 'Keluarga', 'Lainnya'];

export function ScheduleModule() {
  const { state, memberById, addSchedule, toggleScheduleToday, deleteSchedule } = useFamily();

  const todayKey = todayDayKey();
  const today = todayISO();

  const [selectedDay, setSelectedDay] = useState(todayKey);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState(todayKey);
  const [time, setTime] = useState('07:00');
  const [assigneeId, setAssigneeId] = useState('all');
  const [category, setCategory] = useState('Tugas Rumah');

  const visibleSchedules = useMemo(() => {
    return state.schedules
      .filter((s) => selectedDay === 'all' || s.dayOfWeek === selectedDay)
      .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
  }, [state.schedules, selectedDay]);

  function handleSave(e) {
    e.preventDefault();
    if (!title.trim()) return;
    addSchedule({
      title,
      dayOfWeek,
      time,
      assigneeId,
      category,
      repeatWeekly: true,
    });
    setTitle('');
    setModalOpen(false);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Jadwal & Tugas Rumah</h1>
          <p className="page-desc">
            Atur jadwal antar-jemput, les anak, dan pembagian tugas harian supaya semua anggota keluarga tahu perannya.
          </p>
        </div>
        <button
          id="btn-add-schedule"
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setDayOfWeek(selectedDay === 'all' ? todayKey : selectedDay);
            setModalOpen(true);
          }}
        >
          <Icon name="plus" size={16} />
          Tambah Jadwal
        </button>
      </div>

      {/* Day Filter Chips */}
      <div className="chip-row" role="tablist" aria-label="Pilih hari">
        <button
          type="button"
          className={`chip ${selectedDay === 'all' ? 'is-active' : ''}`}
          onClick={() => setSelectedDay('all')}
        >
          Semua Hari
        </button>
        {DAYS_OF_WEEK.map((d) => {
          const count = state.schedules.filter((s) => s.dayOfWeek === d.key).length;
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
        {visibleSchedules.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-title">
              Belum ada jadwal {selectedDay === 'all' ? '' : `di hari ${selectedDay}`}
            </div>
            <p className="empty-state-desc">
              Tambahkan jadwal les, antar-jemput, atau piket rumah supaya tidak lupa lagi.
            </p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setModalOpen(true)}>
              + Tambah Jadwal
            </button>
          </div>
        ) : (
          <div className="item-list">
            {visibleSchedules.map((sch) => {
              const isDoneToday = (sch.completedDates || []).includes(today);
              const assignee = sch.assigneeId === 'all' ? null : memberById(sch.assigneeId);

              return (
                <article key={sch.id} className={`list-row ${isDoneToday ? 'is-done' : ''}`}>
                  <button
                    type="button"
                    className={`check-btn ${isDoneToday ? 'is-checked' : ''}`}
                    onClick={() => toggleScheduleToday(sch.id)}
                    aria-label={`Tandai ${sch.title} selesai hari ini`}
                  >
                    <Icon name="check" size={14} strokeWidth={2.6} />
                  </button>

                  <div className="row-main">
                    <div className="row-title">{sch.title}</div>
                    <div className="row-meta">
                      <span className="badge badge-indigo">{sch.dayOfWeek}</span>
                      {sch.time && <span className="num">⏰ {sch.time}</span>}
                      <span className="badge badge-neutral">{sch.category}</span>
                      <span>
                        Penanggung jawab:{' '}
                        <strong>
                          {assignee ? `${assignee.avatar} ${assignee.name}` : '👨‍👩‍👧‍👦 Semua'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => deleteSchedule(sch.id)}
                    title="Hapus jadwal"
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <Modal open={modalOpen} title="Tambah Jadwal / Tugas Rumah" onClose={() => setModalOpen(false)}>
        <form className="form-stack" onSubmit={handleSave}>
          <div className="field">
            <label htmlFor="sch-title">Nama kegiatan / tugas</label>
            <input
              id="sch-title"
              className="input"
              placeholder="Contoh: Antar Adik les renang / Piket cuci piring"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="sch-day">Hari</label>
              <select
                id="sch-day"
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
              <label htmlFor="sch-time">Jam</label>
              <input
                id="sch-time"
                type="time"
                className="input"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="sch-assignee">Siapa yang bertugas?</label>
              <select
                id="sch-assignee"
                className="select"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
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
              <label htmlFor="sch-cat">Kategori</label>
              <select
                id="sch-cat"
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {SCHEDULE_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <button type="submit" className="btn btn-primary">
            Simpan Jadwal
          </button>
        </form>
      </Modal>
    </>
  );
}
