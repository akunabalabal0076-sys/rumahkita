import { useEffect, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { Icon } from './components/Icons';
import { Modal } from './components/Modal';
import { ProfileBar } from './components/ProfileBar';
import { QuickAddModal } from './components/QuickAddModal';
import { getAccent, getEnabledNavModules } from './core/registry';
import { FamilyProvider, useFamily } from './core/store';
import { AllowanceModule } from './modules/AllowanceModule';
import { BoardModule } from './modules/BoardModule';
import { CustomModuleView } from './modules/CustomModuleView';
import { ExpensesModule } from './modules/ExpensesModule';
import { HomeModule } from './modules/HomeModule';
import { MealsModule } from './modules/MealsModule';
import { ScheduleModule } from './modules/ScheduleModule';
import { SettingsModule } from './modules/SettingsModule';
import { ShoppingModule } from './modules/ShoppingModule';
import { VehicleModule } from './modules/VehicleModule';

function RumahKitaShell() {
  const {
    state,
    activeRoute,
    setActiveRoute,
    activeMember,
    isAuthenticated,
    isChild,
    urgentAlerts,
    toast,
  } = useFamily();
  const [quickAddState, setQuickAddState] = useState({ open: false, tab: 'reminder' });
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const navModules = getEnabledNavModules(state, activeMember?.role || 'child');
  const activeNav = navModules.find((m) => m.id === activeRoute) || navModules[0];

  useEffect(() => {
    if (!isAuthenticated) {
      document.title = 'Masuk — RumahKita';
      return;
    }
    document.title = activeNav ? `${activeNav.name} — RumahKita` : 'RumahKita — Hub Keluarga';
  }, [activeNav, isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <>
        <AuthGate />
        {toast && (
          <div key={toast.id} className="toast" role="status" aria-live="polite">
            {toast.message}
          </div>
        )}
      </>
    );
  }

  function openQuickAdd(tab = 'reminder') {
    setQuickAddState({ open: true, tab });
  }

  function renderActiveModule() {
    if (activeRoute.startsWith('custom:')) {
      const cid = activeRoute.slice('custom:'.length);
      const customMod = (state.customModules || []).find((m) => m.id === cid);
      if (isChild && customMod?.parentOnly) {
        return <HomeModule onOpenQuickAdd={openQuickAdd} />;
      }
      return <CustomModuleView customId={cid} />;
    }

    if (isChild && (activeRoute === 'vehicle' || activeRoute === 'expenses' || activeRoute === 'settings')) {
      return <HomeModule onOpenQuickAdd={openQuickAdd} />;
    }

    switch (activeRoute) {
      case 'board':
        return <BoardModule />;
      case 'vehicle':
        return <VehicleModule />;
      case 'shopping':
        return <ShoppingModule />;
      case 'meals':
        return <MealsModule />;
      case 'allowance':
        return <AllowanceModule />;
      case 'schedule':
        return <ScheduleModule />;
      case 'expenses':
        return <ExpensesModule />;
      case 'settings':
        return <SettingsModule />;
      case 'home':
      default:
        return <HomeModule onOpenQuickAdd={openQuickAdd} />;
    }
  }

  const mobilePrimaryIds = ['home', 'board', 'shopping', 'allowance'].filter((id) =>
    navModules.some((m) => m.id === id)
  );
  const mobilePrimary = mobilePrimaryIds
    .map((id) => navModules.find((m) => m.id === id))
    .filter(Boolean);

  const visibleBoardCount = state.boardPosts.filter((p) => {
    if (p.done) return false;
    if (
      isChild &&
      p.targetId !== 'all' &&
      p.targetId !== activeMember?.id &&
      p.authorId !== activeMember?.id
    ) {
      return false;
    }
    return true;
  }).length;

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar" aria-label="Navigasi utama">
        <div className="brand-lockup">
          <div className="brand-mark">
            <img src="./icons/icon.svg" alt="RumahKita" width={38} height={38} />
          </div>
          <div>
            <div className="brand-name">RumahKita</div>
            <div className="brand-tagline">{state.familyName}</div>
          </div>
        </div>

        <nav className="nav-list" aria-label="Menu modul keluarga">
          <div className="nav-group-label">{isChild ? 'Menu Anak' : 'Menu Keluarga'}</div>
          {navModules
            .filter((m) => m.id !== 'settings' && !m.isCustom)
            .map((mod) => {
              const isActive = activeRoute === mod.id;
              const badgeCount =
                mod.id === 'board'
                  ? visibleBoardCount
                  : mod.id === 'vehicle'
                  ? urgentAlerts.filter((a) => a.route === 'vehicle').length
                  : 0;
              return (
                <button
                  key={mod.id}
                  id={`nav-${mod.id}`}
                  type="button"
                  className={`nav-item ${isActive ? 'is-active' : ''}`}
                  onClick={() => setActiveRoute(mod.id)}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <Icon name={mod.icon} size={18} />
                  <span>{mod.name}</span>
                  {badgeCount > 0 && <span className="nav-item-meta num">{badgeCount}</span>}
                </button>
              );
            })}

          {navModules.some((m) => m.isCustom) && (
            <>
              <div className="nav-group-label">Modul Tambahan</div>
              {navModules
                .filter((m) => m.isCustom)
                .map((mod) => {
                  const isActive = activeRoute === mod.id;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      className={`nav-item ${isActive ? 'is-active' : ''}`}
                      onClick={() => setActiveRoute(mod.id)}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      <Icon name={mod.icon} size={18} />
                      <span>{mod.name}</span>
                    </button>
                  );
                })}
            </>
          )}
        </nav>

        {!isChild && (
          <div className="sidebar-footer">
            <button
              id="nav-settings"
              type="button"
              className={`nav-item ${activeRoute === 'settings' ? 'is-active' : ''}`}
              onClick={() => setActiveRoute('settings')}
            >
              <Icon name="grid" size={18} />
              <span>Kelola & Tambah Modul</span>
            </button>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-brand-mobile">
            <img src="./icons/icon.svg" alt="RumahKita" width={30} height={30} style={{ borderRadius: 9 }} />
            <span className="brand-name" style={{ fontSize: 15.5 }}>RumahKita</span>
          </div>

          <ProfileBar />

          <div className="topbar-actions topbar-hide-sm">
            <button
              id="topbar-quick-add"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => openQuickAdd('reminder')}
            >
              <Icon name="plus" size={15} />
              Catat Cepat
            </button>
          </div>
        </header>

        <main className="page-container">{renderActiveModule()}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Navigasi bawah mobile">
        {mobilePrimary.map((mod) => {
          const isActive = activeRoute === mod.id;
          return (
            <button
              key={mod.id}
              type="button"
              className={`bottom-nav-btn ${isActive ? 'is-active' : ''}`}
              onClick={() => setActiveRoute(mod.id)}
            >
              <Icon name={mod.icon} size={20} />
              <span>{mod.shortName}</span>
              {mod.id === 'board' && urgentAlerts.length > 0 && <span className="bottom-nav-dot" />}
            </button>
          );
        })}
        <button
          type="button"
          className={`bottom-nav-btn ${
            !mobilePrimaryIds.includes(activeRoute) ? 'is-active' : ''
          }`}
          onClick={() => setMoreMenuOpen(true)}
        >
          <Icon name="grid" size={20} />
          <span>Menu</span>
        </button>
      </nav>

      {/* Mobile All-Modules Drawer */}
      <Modal open={moreMenuOpen} title="Semua Modul RumahKita" onClose={() => setMoreMenuOpen(false)}>
        <div className="grid-2" style={{ gap: 10 }}>
          {navModules.map((mod) => {
            const accent = getAccent(mod.accent);
            return (
              <button
                key={mod.id}
                type="button"
                className="quick-btn"
                onClick={() => {
                  setActiveRoute(mod.id);
                  setMoreMenuOpen(false);
                }}
              >
                <span className="quick-icon" style={{ background: accent.tint, color: accent.color }}>
                  <Icon name={mod.icon} size={18} />
                </span>
                <div>
                  <div className="quick-label">{mod.shortName}</div>
                  <div className="quick-sub">{mod.ownerHint}</div>
                </div>
              </button>
            );
          })}
        </div>
      </Modal>

      <QuickAddModal
        key={`${quickAddState.open}-${quickAddState.tab}-${activeMember?.id}`}
        open={quickAddState.open}
        initialTab={quickAddState.tab}
        onClose={() => setQuickAddState((s) => ({ ...s, open: false }))}
      />

      {toast && (
        <div key={toast.id} className="toast" role="status" aria-live="polite">
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <FamilyProvider>
      <RumahKitaShell />
    </FamilyProvider>
  );
}
