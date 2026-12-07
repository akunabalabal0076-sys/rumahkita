import { useFamily } from '../core/store';
import { Icon } from './Icons';

export function ProfileBar() {
  const {
    state,
    activeMember,
    isParent,
    saasEnabled,
    saasFamily,
    planStatus,
    cloudConfig,
    syncStatus,
    syncNow,
    setActiveMember,
    logoutDevice,
  } = useFamily();

  const isCloudConnected = (saasEnabled && Boolean(saasFamily)) || Boolean(cloudConfig);

  const syncBadgeLabel = !isCloudConnected
    ? 'Lokal'
    : syncStatus === 'syncing'
    ? 'Menyimpan...'
    : syncStatus === 'connecting'
    ? 'Menyambung...'
    : syncStatus === 'error'
    ? 'Gangguan Sync'
    : 'Online';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', maxWidth: '100%' }}>
      {isParent ? (
        <div className="profile-strip" role="group" aria-label="Pilih anggota keluarga aktif">
          {state.members.map((m) => {
            const isActive = m.id === activeMember?.id;
            return (
              <button
                key={m.id}
                id={`profile-switch-${m.id}`}
                type="button"
                className={`profile-pill ${isActive ? 'is-active' : ''}`}
                onClick={() => setActiveMember(m.id)}
                aria-pressed={isActive}
                title={`Beralih ke ${m.name}`}
              >
                <span
                  className="avatar-dot"
                  style={{
                    background: isActive ? 'rgba(255,255,255,0.18)' : m.tint,
                  }}
                >
                  {m.avatar}
                </span>
                <span className="profile-name">{m.name}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="profile-strip" aria-label="Profil anak aktif">
          <div className="profile-pill is-active">
            <span className="avatar-dot" style={{ background: 'rgba(255,255,255,0.18)' }}>
              {activeMember?.avatar}
            </span>
            <span className="profile-name">{activeMember?.name}</span>
            <span style={{ fontSize: 11, opacity: 0.78, marginLeft: 2 }}>• Mode Anak</span>
          </div>
        </div>
      )}

      {isCloudConnected ? (
        <button
          type="button"
          className={`badge ${syncStatus === 'error' ? 'badge-danger' : 'badge-success'}`}
          onClick={syncNow}
          title="Klik untuk sinkronkan ulang data keluarga"
          style={{ cursor: 'pointer', height: 30 }}
        >
          <Icon name="cloud" size={13} />
          <span>{syncBadgeLabel}</span>
        </button>
      ) : (
        <span className="badge badge-neutral topbar-hide-sm" style={{ height: 28 }}>
          Lokal
        </span>
      )}

      {saasEnabled && saasFamily && isParent && (
        <span
          className={`badge topbar-hide-sm ${
            planStatus.plan === 'pro'
              ? 'badge-brand'
              : planStatus.plan === 'expired'
              ? 'badge-danger'
              : 'badge-amber'
          }`}
          style={{ height: 28 }}
        >
          {planStatus.label}
        </span>
      )}

      <button
        id="btn-logout-profile"
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={logoutDevice}
        title="Ganti akun / kunci dengan PIN"
      >
        <Icon name="lock" size={14} />
        <span className="topbar-hide-sm">{isParent ? 'Kunci' : 'Ganti Akun'}</span>
      </button>
    </div>
  );
}
