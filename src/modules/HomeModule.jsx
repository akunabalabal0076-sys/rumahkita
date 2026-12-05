import { useState } from 'react';
import { Icon } from '../components/Icons';
import {
  currentMonthISO,
  formatDayName,
  formatRupiah,
  relativeDueLabel,
  todayDayKey,
  todayISO,
} from '../core/format';
import { getAccent, getEnabledNavModules } from '../core/registry';
import { useFamily } from '../core/store';

export function HomeModule({ onOpenQuickAdd }) {
  const {
    state,
    activeMember,
    isChild,
    memberById,
    setActiveRoute,
    urgentAlerts,
    getMonthlyExpenseSummary,
    toggleScheduleToday,
    toggleChecklistItem,
  } = useFamily();

  const today = todayISO();
  const todayKey = todayDayKey();
  const monthSummary = getMonthlyExpenseSummary(currentMonthISO());

  const todaySchedules = state.schedules.filter((s) => s.dayOfWeek === todayKey);
  const todayMeals = (state.mealPlans || []).filter((m) => m.dayOfWeek === todayKey);
  const pendingShopping = state.shoppingChecklist.filter((c) => !c.checked);
  const activeModules = getEnabledNavModules(state, activeMember?.role || 'child').filter(
    (m) => m.id !== 'home' && m.id !== 'settings'
  );

  const [hour] = useState(() => new Date().getHours());
  const greeting =
    hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 18 ? 'Selamat sore' : 'Selamat malam';

  function moduleLiveStat(mod) {
    if (mod.id === 'board') {
      const open = state.boardPosts.filter((p) => {
        if (p.done) return false;
        if (isChild && p.targetId !== 'all' && p.targetId !== activeMember?.id && p.authorId !== activeMember?.id) {
          return false;
        }
        return true;
      }).length;
      return `${open} catatan aktif`;
    }
    if (mod.id === 'vehicle') {
      return `${state.vehicles.length} kendaraan tercatat`;
    }
    if (mod.id === 'shopping') {
      return `${pendingShopping.length} barang belum dibeli`;
    }
    if (mod.id === 'meals') {
      return `${todayMeals.length} menu hari ini`;
    }
    if (mod.id === 'allowance') {
      if (isChild) return 'Pantau uang saku kamu';
      const children = state.members.filter((m) => m.role === 'child');
      return `${children.length} anak dipantau`;
    }
    if (mod.id === 'schedule') {
      return `${todaySchedules.length} kegiatan hari ini`;
    }
    if (mod.id === 'expenses') {
      return `${formatRupiah(monthSummary.total)} bulan ini`;
    }
    if (mod.isCustom) {
      const custom = (state.customModules || []).find((c) => c.id === mod.customId);
      const count = custom?.items?.length || 0;
      return `${count} catatan`;
    }
    return mod.ownerHint;
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--brand)', marginBottom: 4 }}>
            {formatDayName(today)} • {state.familyName}
          </p>
          <h1 className="page-title">
            {greeting}, {activeMember?.name} {activeMember?.avatar}
          </h1>
          <p className="page-desc">
            {isChild
              ? 'Lihat jadwal hari ini, menu makanan, titip belanja, dan catat jajan kamu di sini.'
              : 'Semua pengingat, belanja, jajan anak, dan urusan rumah ada di satu tempat.'}
          </p>
        </div>
        <button
          id="btn-home-quick-add"
          type="button"
          className="btn btn-primary"
          onClick={() => onOpenQuickAdd('reminder')}
        >
          <Icon name="plus" size={16} />
          Catat Cepat
        </button>
      </div>

      {/* Quick Shortcuts */}
      <section aria-label="Pintasan cepat">
        <div className="quick-grid">
          <button
            id="quick-reminder"
            type="button"
            className="quick-btn"
            onClick={() => onOpenQuickAdd('reminder')}
          >
            <span className="quick-icon" style={{ background: 'var(--accent-terracotta-tint)', color: 'var(--accent-terracotta)' }}>
              <Icon name="bell" size={18} />
            </span>
            <div>
              <div className="quick-label">Titip Pesan</div>
              <div className="quick-sub">Pengingat keluarga</div>
            </div>
          </button>

          <button
            id="quick-shopping"
            type="button"
            className="quick-btn"
            onClick={() => onOpenQuickAdd('shopping')}
          >
            <span className="quick-icon" style={{ background: 'var(--accent-rose-tint)', color: 'var(--accent-rose)' }}>
              <Icon name="cart" size={18} />
            </span>
            <div>
              <div className="quick-label">Titip Belanja</div>
              <div className="quick-sub">Masuk checklist Ibu</div>
            </div>
          </button>

          <button
            id="quick-snack"
            type="button"
            className="quick-btn"
            onClick={() => onOpenQuickAdd('snack')}
          >
            <span className="quick-icon" style={{ background: 'var(--accent-amber-tint)', color: 'var(--accent-amber)' }}>
              <Icon name="piggy" size={18} />
            </span>
            <div>
              <div className="quick-label">Catat Jajan</div>
              <div className="quick-sub">{isChild ? 'Uang saku kamu' : 'Kakak & Adik'}</div>
            </div>
          </button>

          {!isChild ? (
            <button
              id="quick-service"
              type="button"
              className="quick-btn"
              onClick={() => onOpenQuickAdd('service')}
            >
              <span className="quick-icon" style={{ background: 'var(--accent-teal-tint)', color: 'var(--accent-teal)' }}>
                <Icon name="car" size={18} />
              </span>
              <div>
                <div className="quick-label">Bensin & Service</div>
                <div className="quick-sub">BBM, KM & bengkel</div>
              </div>
            </button>
          ) : (
            <button
              id="quick-meals"
              type="button"
              className="quick-btn"
              onClick={() => setActiveRoute('meals')}
            >
              <span className="quick-icon" style={{ background: 'var(--accent-olive-tint)', color: 'var(--accent-olive)' }}>
                <Icon name="utensils" size={18} />
              </span>
              <div>
                <div className="quick-label">Menu Makanan</div>
                <div className="quick-sub">Lihat & request menu</div>
              </div>
            </button>
          )}
        </div>
      </section>

      {/* Urgent Reminders Cross-Module Feed */}
      <section className="card" aria-labelledby="home-alerts-heading">
        <div className="card-header">
          <div>
            <h2 id="home-alerts-heading" className="card-title">
              Jangan Sampai Lupa
            </h2>
            <p className="card-subtitle">
              Gabungan otomatis dari papan pengingat, service kendaraan, dan modul aktif lainnya
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveRoute('board')}>
            Lihat papan
            <Icon name="arrowRight" size={14} />
          </button>
        </div>

        {urgentAlerts.length === 0 ? (
          <div className="empty-state" style={{ padding: '22px 12px' }}>
            <div className="empty-state-title">Semua urusan penting sudah beres</div>
            <p className="empty-state-desc">Tidak ada pengingat mendesak atau jadwal service yang mepet saat ini.</p>
          </div>
        ) : (
          <div className="item-list">
            {urgentAlerts.slice(0, 5).map((alert) => (
              <div key={alert.id} className="list-row" style={{ alignItems: 'center' }}>
                <div className="row-main">
                  <div className="row-title">{alert.title}</div>
                  <div className="row-meta">
                    <span className={`badge ${alert.overdue ? 'badge-danger' : 'badge-terracotta'}`}>
                      {alert.source}
                    </span>
                    {alert.dueDate && (
                      <span className="num" style={{ fontWeight: 600, color: alert.overdue ? 'var(--danger)' : 'var(--ink-primary)' }}>
                        {relativeDueLabel(alert.dueDate)}
                      </span>
                    )}
                    {alert.detail && <span>{alert.detail}</span>}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActiveRoute(alert.route)}
                >
                  Buka
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Today's Schedule + Pending Shopping */}
      <div className="grid-2">
        <section className="card" aria-labelledby="home-schedule-heading">
          <div className="card-header">
            <div>
              <h2 id="home-schedule-heading" className="card-title">
                Jadwal Hari Ini ({todayKey})
              </h2>
              <p className="card-subtitle">Centang langsung kalau sudah dikerjakan</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveRoute('schedule')}>
              Semua
            </button>
          </div>

          {todaySchedules.length === 0 ? (
            <div className="empty-state" style={{ padding: '20px 10px' }}>
              <div className="empty-state-title">Belum ada jadwal hari {todayKey}</div>
              <p className="empty-state-desc">Tambahkan jadwal antar-jemput atau piket di menu Jadwal.</p>
            </div>
          ) : (
            <div className="item-list">
              {todaySchedules.map((sch) => {
                const isDone = (sch.completedDates || []).includes(today);
                const assignee = sch.assigneeId === 'all' ? null : memberById(sch.assigneeId);
                return (
                  <div key={sch.id} className={`list-row ${isDone ? 'is-done' : ''}`}>
                    <button
                      type="button"
                      className={`check-btn ${isDone ? 'is-checked' : ''}`}
                      onClick={() => toggleScheduleToday(sch.id)}
                      aria-label={`Tandai ${sch.title} selesai`}
                    >
                      <Icon name="check" size={14} strokeWidth={2.6} />
                    </button>
                    <div className="row-main">
                      <div className="row-title">{sch.title}</div>
                      <div className="row-meta">
                        {sch.time && <span className="num">⏰ {sch.time}</span>}
                        <span>{assignee ? `${assignee.avatar} ${assignee.name}` : '👨‍👩‍👧‍👦 Semua'}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="card" aria-labelledby="home-shop-heading">
          <div className="card-header">
            <div>
              <h2 id="home-shop-heading" className="card-title">
                Titipan Belanja ({pendingShopping.length})
              </h2>
              <p className="card-subtitle">Daftar barang yang perlu dibeli berikutnya</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveRoute('shopping')}>
              Kelola
            </button>
          </div>

          {pendingShopping.length === 0 ? (
            <div className="empty-state" style={{ padding: '20px 10px' }}>
              <div className="empty-state-title">Checklist belanja kosong</div>
              <p className="empty-state-desc">Semua barang kebutuhan rumah sudah terbeli.</p>
            </div>
          ) : (
            <div className="item-list">
              {pendingShopping.slice(0, 4).map((item) => {
                const requester = memberById(item.addedBy);
                return (
                  <div key={item.id} className="list-row">
                    <button
                      type="button"
                      className="check-btn"
                      onClick={() => toggleChecklistItem(item.id)}
                      aria-label={`Centang ${item.name}`}
                    >
                      <Icon name="check" size={14} strokeWidth={2.6} />
                    </button>
                    <div className="row-main">
                      <div className="row-title">{item.name}</div>
                      <div className="row-meta">
                        <span>{item.qty}</span>
                        <span>• {item.category}</span>
                        {requester && <span>• titip {requester.name}</span>}
                      </div>
                    </div>
                    {item.estPrice > 0 && (
                      <div className="row-end">
                        <span className="num" style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                          ~{formatRupiah(item.estPrice)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Today's Food Menu Preview */}
      {state.enabledModules?.meals !== false && (
        <section className="card" aria-labelledby="home-meals-heading">
          <div className="card-header">
            <div>
              <h2 id="home-meals-heading" className="card-title">
                Menu Makanan Hari Ini ({todayKey})
              </h2>
              <p className="card-subtitle">Rencana sarapan, makan siang, dan makan malam keluarga</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveRoute('meals')}>
              Kelola menu
              <Icon name="arrowRight" size={14} />
            </button>
          </div>

          {todayMeals.length === 0 ? (
            <div className="empty-state" style={{ padding: '18px 10px' }}>
              <div className="empty-state-title">Belum ada menu untuk hari {todayKey}</div>
              <p className="empty-state-desc">Catat rencana masakan hari ini di Menu Makanan.</p>
            </div>
          ) : (
            <div className="grid-3">
              {todayMeals.map((meal) => (
                <div key={meal.id} className="list-row" style={{ flexDirection: 'column', gap: 6 }}>
                  <span className="badge badge-brand">{meal.mealTime}</span>
                  <div className="row-title">{meal.name}</div>
                  {meal.note && (
                    <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>{meal.note}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modular Feature Directory */}
      <section aria-labelledby="home-modules-heading">
        <div className="card-header" style={{ marginBottom: 12 }}>
          <div>
            <h2 id="home-modules-heading" className="card-title">
              Ruang Fitur Keluarga
            </h2>
            <p className="card-subtitle">
              Pilih modul atau tambahkan fitur baru sesuai kebutuhan keluarga
            </p>
          </div>
          {!isChild && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActiveRoute('settings')}>
              <Icon name="plus" size={14} />
              Tambah / Atur Modul
            </button>
          )}
        </div>

        <div className="grid-3">
          {activeModules.map((mod) => {
            const accent = getAccent(mod.accent);
            return (
              <button
                key={mod.id}
                type="button"
                className="module-card module-card-btn"
                onClick={() => setActiveRoute(mod.id)}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                  <span
                    className="quick-icon"
                    style={{ background: accent.tint, color: accent.color }}
                  >
                    <Icon name={mod.icon} size={18} />
                  </span>
                  <span className="badge badge-neutral">{mod.ownerHint}</span>
                </div>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink-primary)' }}>{mod.name}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
                    {moduleLiveStat(mod)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
}
