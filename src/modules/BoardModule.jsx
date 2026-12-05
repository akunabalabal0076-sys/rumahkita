import { useMemo, useState } from 'react';
import { Icon } from '../components/Icons';
import { Modal } from '../components/Modal';
import { daysUntil, relativeDueLabel, todayISO } from '../core/format';
import { useFamily } from '../core/store';

const CATEGORIES = ['Rumah', 'Tagihan', 'Sekolah', 'Kesehatan', 'Belanja', 'Umum'];

export function BoardModule() {
  const {
    state,
    activeMember,
    isChild,
    memberById,
    addBoardPost,
    toggleBoardDone,
    toggleBoardPin,
    deleteBoardPost,
  } = useFamily();

  const [filter, setFilter] = useState('open');
  const [onlyForMe, setOnlyForMe] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const [type, setType] = useState('reminder');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [targetId, setTargetId] = useState('all');
  const [dueDate, setDueDate] = useState(todayISO());
  const [dueTime, setDueTime] = useState('');
  const [category, setCategory] = useState('Rumah');
  const [pinned, setPinned] = useState(false);

  const visibleBasePosts = useMemo(() => {
    if (!isChild) return state.boardPosts;
    return state.boardPosts.filter(
      (p) => p.targetId === 'all' || p.targetId === activeMember?.id || p.authorId === activeMember?.id
    );
  }, [state.boardPosts, isChild, activeMember]);

  const filteredPosts = useMemo(() => {
    return visibleBasePosts
      .filter((p) => {
        if (filter === 'open' && p.done) return false;
        if (filter === 'pinned' && (!p.pinned || p.done)) return false;
        if (filter === 'done' && !p.done) return false;
        if (onlyForMe && p.targetId !== 'all' && p.targetId !== activeMember?.id) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
      });
  }, [visibleBasePosts, filter, onlyForMe, activeMember]);

  const openCount = visibleBasePosts.filter((p) => !p.done).length;
  const overdueCount = visibleBasePosts.filter(
    (p) => !p.done && p.dueDate && daysUntil(p.dueDate) < 0
  ).length;

  function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) return;
    addBoardPost({
      type,
      title,
      note,
      targetId,
      dueDate,
      dueTime,
      category,
      pinned,
    });
    setTitle('');
    setNote('');
    setDueTime('');
    setPinned(false);
    setModalOpen(false);
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Papan Pesan & Pengingat</h1>
          <p className="page-desc">
            Titip pesan antar anggota keluarga dan pasang pengingat supaya urusan penting tidak terlewat.
          </p>
        </div>
        <button
          id="btn-add-board-post"
          type="button"
          className="btn btn-primary"
          onClick={() => setModalOpen(true)}
        >
          <Icon name="plus" size={16} />
          Tulis Pesan / Pengingat
        </button>
      </div>

      {overdueCount > 0 && (
        <div className="reminder-strip">
          <Icon name="bell" size={18} />
          <span>
            Ada <strong>{overdueCount} pengingat terlewat</strong> yang belum ditandai selesai.
          </span>
        </div>
      )}

      <div className="card">
        <div className="card-header" style={{ flexWrap: 'wrap' }}>
          <div className="tabs" role="tablist" aria-label="Filter papan pesan">
            <button
              type="button"
              className={`tab-btn ${filter === 'open' ? 'is-active' : ''}`}
              onClick={() => setFilter('open')}
            >
              Aktif ({openCount})
            </button>
            <button
              type="button"
              className={`tab-btn ${filter === 'pinned' ? 'is-active' : ''}`}
              onClick={() => setFilter('pinned')}
            >
              Disematkan
            </button>
            <button
              type="button"
              className={`tab-btn ${filter === 'done' ? 'is-active' : ''}`}
              onClick={() => setFilter('done')}
            >
              Selesai
            </button>
          </div>

          <button
            type="button"
            className={`chip ${onlyForMe ? 'is-active' : ''}`}
            onClick={() => setOnlyForMe((v) => !v)}
          >
            Untuk {activeMember?.name} / Semua
          </button>
        </div>

        {filteredPosts.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-title">Belum ada catatan di bagian ini</div>
            <p className="empty-state-desc">
              Tulis pesan untuk anggota keluarga lain atau buat pengingat biar semua tetap ingat.
            </p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setModalOpen(true)}>
              <Icon name="plus" size={14} />
              Buat Catatan Pertama
            </button>
          </div>
        ) : (
          <div className="item-list">
            {filteredPosts.map((post) => {
              const author = memberById(post.authorId);
              const target = post.targetId === 'all' ? null : memberById(post.targetId);
              const diff = post.dueDate ? daysUntil(post.dueDate) : null;
              const isOverdue = !post.done && diff !== null && diff < 0;

              return (
                <article key={post.id} className={`list-row ${post.done ? 'is-done' : ''}`}>
                  <button
                    type="button"
                    className={`check-btn ${post.done ? 'is-checked' : ''}`}
                    onClick={() => toggleBoardDone(post.id)}
                    aria-label={`Tandai "${post.title}" selesai`}
                  >
                    <Icon name="check" size={14} strokeWidth={2.6} />
                  </button>

                  <div className="row-main">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="row-title">{post.title}</span>
                      {post.pinned && !post.done && (
                        <span className="badge badge-terracotta">Disematkan</span>
                      )}
                    </div>

                    {post.note && (
                      <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
                        {post.note}
                      </p>
                    )}

                    <div className="row-meta">
                      <span className="badge badge-neutral">{post.category}</span>
                      <span>
                        Dari {author ? `${author.avatar} ${author.name}` : 'Keluarga'} →{' '}
                        <strong>{target ? `${target.avatar} ${target.name}` : 'Semua'}</strong>
                      </span>
                      {post.dueDate && (
                        <span
                          className={`badge ${isOverdue ? 'badge-danger' : 'badge-amber'} num`}
                        >
                          {relativeDueLabel(post.dueDate)}
                          {post.dueTime ? ` • ${post.dueTime}` : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="row-end" style={{ flexDirection: 'row', gap: 4 }}>
                    {!isChild && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => toggleBoardPin(post.id)}
                        title={post.pinned ? 'Lepas sematan' : 'Sematkan di Beranda'}
                        style={{ color: post.pinned ? 'var(--accent-terracotta)' : undefined }}
                      >
                        <Icon name="pin" size={16} />
                      </button>
                    )}
                    {(!isChild || post.authorId === activeMember?.id) && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => deleteBoardPost(post.id)}
                        title="Hapus catatan"
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <Modal open={modalOpen} title="Tulis Pesan atau Pengingat" onClose={() => setModalOpen(false)}>
        <form className="form-stack" onSubmit={handleSubmit}>
          <div className="tabs" style={{ width: 'fit-content' }}>
            <button
              type="button"
              className={`tab-btn ${type === 'reminder' ? 'is-active' : ''}`}
              onClick={() => setType('reminder')}
            >
              Pengingat
            </button>
            <button
              type="button"
              className={`tab-btn ${type === 'message' ? 'is-active' : ''}`}
              onClick={() => setType('message')}
            >
              Pesan Keluarga
            </button>
          </div>

          <div className="field">
            <label htmlFor="board-title">Judul / Inti pesan</label>
            <input
              id="board-title"
              className="input"
              placeholder="Contoh: Ambil laundry sebelum jam 5 sore"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="board-note">Detail tambahan (opsional)</label>
            <textarea
              id="board-note"
              className="textarea"
              placeholder="Tulis info tambahan, lokasi, atau nomor kontak..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="board-target">Ditujukan untuk</label>
              <select
                id="board-target"
                className="select"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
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
              <label htmlFor="board-cat">Kategori</label>
              <select
                id="board-cat"
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="board-date">Tanggal pengingat</label>
              <input
                id="board-date"
                type="date"
                className="input"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="board-time">Jam (opsional)</label>
              <input
                id="board-time"
                type="time"
                className="input"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
              />
            </div>
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
            />
            Sematkan di Beranda & bagian atas papan
          </label>

          <button type="submit" className="btn btn-primary">
            Simpan ke Papan Keluarga
          </button>
        </form>
      </Modal>
    </>
  );
}
