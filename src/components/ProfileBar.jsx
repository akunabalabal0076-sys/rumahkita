import { useFamily } from '../core/store';

export function ProfileBar() {
  const { state, activeMember, setActiveMember } = useFamily();

  return (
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
            title={`Masuk sebagai ${m.name}`}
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
  );
}
