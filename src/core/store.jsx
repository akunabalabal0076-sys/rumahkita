import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearCloudConfig,
  clearInviteQueryParam,
  fetchFamilyRoom,
  getClientId,
  loadCloudConfig,
  normalizeRoomCode,
  parseInviteFromUrl,
  saveCloudConfig,
  saveFamilyRoom,
  subscribeFamilyRoom,
} from './cloudSync';
import { currentMonthISO, daysUntil, todayISO, uid } from './format';
import {
  checkIsSaasAdmin,
  isAdminUrlActive,
  setAdminUrlHash,
  signInAdminEmail,
} from './adminClient';
import {
  clearSaasInviteParam,
  computePlanStatus,
  createFamilyForCurrentUser,
  fetchMyFamily,
  getAuthSession,
  getSaasEnvConfig,
  joinFamilyWithInviteCode,
  parseSaasInviteFromUrl,
  redeemFamilyVoucher,
  rotateFamilyInviteCode,
  saveSaasFamilyData,
  signInFamilyEmail,
  signOutSaasAccount,
  signUpFamilyOwner,
  subscribeSaasFamily,
} from './saasClient';
import { createSeedState } from './seedData';
import { defaultStorage } from './storage';

const DEVICE_SESSION_KEY = 'rumahkita.deviceSession.v1';
const FamilyContext = createContext(null);

function normalizeState(raw) {
  const seed = createSeedState();
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.members) || raw.members.length === 0) {
    return seed;
  }
  const members = raw.members.map((m) => ({
    ...m,
    pin: typeof m.pin === 'string' && m.pin.length > 0 ? m.pin : m.role === 'parent' ? '1234' : '0000',
  }));
  return {
    ...seed,
    ...raw,
    members,
    enabledModules: { ...seed.enabledModules, ...(raw.enabledModules || {}) },
    fuelRecords: Array.isArray(raw.fuelRecords) ? raw.fuelRecords : [],
    mealPlans: Array.isArray(raw.mealPlans) ? raw.mealPlans : seed.mealPlans,
    mealIdeas: Array.isArray(raw.mealIdeas) ? raw.mealIdeas : seed.mealIdeas,
    mealHistory: Array.isArray(raw.mealHistory) ? raw.mealHistory : [],
    customModules: Array.isArray(raw.customModules) ? raw.customModules : [],
  };
}

function loadDeviceSession() {
  try {
    const raw = window.localStorage.getItem(DEVICE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.memberId) return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveDeviceSession(session) {
  try {
    if (!session) {
      window.localStorage.removeItem(DEVICE_SESSION_KEY);
    } else {
      window.localStorage.setItem(DEVICE_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore
  }
}

export function FamilyProvider({ children }) {
  const saasEnv = useMemo(() => getSaasEnvConfig(), []);
  const saasEnabled = saasEnv.enabled;

  const [state, setState] = useState(() => normalizeState(defaultStorage.load()));
  const [deviceSession, setDeviceSession] = useState(loadDeviceSession);
  const [cloudConfig, setCloudConfig] = useState(() => (saasEnabled ? null : loadCloudConfig()));
  const [saasReady, setSaasReady] = useState(!saasEnabled);
  const [saasSession, setSaasSession] = useState(null);
  const [saasFamily, setSaasFamily] = useState(null);
  const [isSaasAdmin, setIsSaasAdmin] = useState(false);
  const [adminMode, setAdminMode] = useState(() => isAdminUrlActive());
  const [syncStatus, setSyncStatus] = useState(() =>
    saasEnabled ? 'connecting' : loadCloudConfig() ? 'connecting' : 'local'
  );
  const [syncError, setSyncError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [inviteBanner, setInviteBanner] = useState('');
  const [activeRoute, setActiveRoute] = useState('home');
  const [toast, setToast] = useState(null);

  const clientIdRef = useRef(getClientId());
  const skipNextPushRef = useRef(true);
  const pushTimerRef = useRef(null);

  const planStatus = useMemo(() => computePlanStatus(saasFamily), [saasFamily]);

  const notify = useCallback((message) => {
    setToast({ id: Date.now(), message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onHashChange = () => setAdminMode(isAdminUrlActive());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Bootstrap Multi-Tenant SaaS Auth + ?invite=RK-XXXX auto-join
  useEffect(() => {
    if (!saasEnabled) return;
    let cancelled = false;

    async function bootSaas() {
      try {
        const urlInvite = parseSaasInviteFromUrl();
        if (urlInvite) {
          setSyncStatus('connecting');
          const { session, family } = await joinFamilyWithInviteCode(urlInvite);
          if (cancelled) return;
          clearSaasInviteParam();
          saveDeviceSession(null);
          setDeviceSession(null);
          setSaasSession(session);
          setSaasFamily(family);
          const adminOk = await checkIsSaasAdmin();
          if (cancelled) return;
          setIsSaasAdmin(adminOk);
          if (family?.data) {
            skipNextPushRef.current = true;
            setState(normalizeState(family.data));
          }
          setLastSyncedAt(family?.updated_at || new Date().toISOString());
          setSyncStatus('synced');
          setInviteBanner(`Terhubung ke ${family.name}! Pilih profil kamu & masukkan PIN.`);
          setSaasReady(true);
          return;
        }

        const session = await getAuthSession();
        if (cancelled) return;
        setSaasSession(session);
        if (session) {
          const [fam, adminOk] = await Promise.all([fetchMyFamily(), checkIsSaasAdmin()]);
          if (cancelled) return;
          setIsSaasAdmin(adminOk);
          if (fam) {
            setSaasFamily(fam);
            if (fam.data) {
              skipNextPushRef.current = true;
              setState(normalizeState(fam.data));
            }
            setLastSyncedAt(fam.updated_at || new Date().toISOString());
            setSyncStatus('synced');
          } else {
            setSyncStatus('local');
          }
        } else {
          setIsSaasAdmin(false);
          setSyncStatus('local');
        }
      } catch (err) {
        if (!cancelled) {
          setSyncStatus('error');
          setSyncError(err.message || 'Gagal memuat akun keluarga.');
        }
      } finally {
        if (!cancelled) setSaasReady(true);
      }
    }

    bootSaas();
    return () => {
      cancelled = true;
    };
  }, [saasEnabled]);

  // Subscribe Realtime to public.families when in SaaS mode
  useEffect(() => {
    if (!saasEnabled || !saasFamily?.id) return;
    let cancelled = false;

    const unsubscribe = subscribeSaasFamily(
      saasFamily.id,
      (remoteRow) => {
        if (cancelled) return;
        setSaasFamily((prev) => ({ ...(prev || {}), ...remoteRow }));
        if (remoteRow.data) {
          skipNextPushRef.current = true;
          setState(normalizeState(remoteRow.data));
        }
        setLastSyncedAt(remoteRow.updated_at || new Date().toISOString());
        setSyncStatus('synced');
      },
      clientIdRef.current
    );

    const onFocus = async () => {
      try {
        const fam = await fetchMyFamily();
        if (!cancelled && fam) {
          setSaasFamily(fam);
          if (fam.data) {
            skipNextPushRef.current = true;
            setState(normalizeState(fam.data));
          }
          setLastSyncedAt(fam.updated_at || new Date().toISOString());
          setSyncStatus('synced');
        }
      } catch {
        // ignore transient offline focus refresh
      }
    };
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      unsubscribe();
      window.removeEventListener('focus', onFocus);
    };
  }, [saasEnabled, saasFamily?.id]);

  // Save state to localStorage and debounced push to Supabase (SaaS or legacy)
  useEffect(() => {
    defaultStorage.save(state);

    const canPushSaas = saasEnabled && Boolean(saasFamily?.id);
    const canPushLegacy = !saasEnabled && Boolean(cloudConfig);
    if (!canPushSaas && !canPushLegacy) return;

    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }

    if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
    pushTimerRef.current = setTimeout(async () => {
      try {
        setSyncStatus('syncing');
        const sharedPayload = { ...state };
        delete sharedPayload.activeMemberId;
        if (canPushSaas) {
          await saveSaasFamilyData(saasFamily.id, sharedPayload, clientIdRef.current);
        } else {
          await saveFamilyRoom(cloudConfig, sharedPayload, clientIdRef.current);
        }
        setSyncStatus('synced');
        setSyncError('');
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        setSyncStatus('error');
        setSyncError(err.message || 'Gagal sinkronisasi ke cloud');
      }
    }, 450);

    return () => {
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
    };
  }, [state, cloudConfig, saasEnabled, saasFamily?.id]);

  // Legacy single-room sync (only when SaaS env is not enabled)
  useEffect(() => {
    if (saasEnabled || !cloudConfig) return;

    let cancelled = false;
    let unsubscribe = () => {};

    async function initCloud() {
      setSyncStatus('connecting');
      setSyncError('');
      try {
        const row = await fetchFamilyRoom(cloudConfig);
        if (cancelled) return;
        if (row && row.data) {
          skipNextPushRef.current = true;
          setState(normalizeState(row.data));
          setLastSyncedAt(row.updated_at || new Date().toISOString());
        } else {
          const initialPayload = normalizeState(defaultStorage.load());
          delete initialPayload.activeMemberId;
          await saveFamilyRoom(cloudConfig, initialPayload, clientIdRef.current);
          setLastSyncedAt(new Date().toISOString());
        }
        setSyncStatus('synced');

        unsubscribe = subscribeFamilyRoom(
          cloudConfig,
          (remoteData, updatedAt) => {
            skipNextPushRef.current = true;
            setState(normalizeState(remoteData));
            setLastSyncedAt(updatedAt || new Date().toISOString());
            setSyncStatus('synced');
          },
          clientIdRef.current
        );
      } catch (err) {
        if (cancelled) return;
        setSyncStatus('error');
        setSyncError(err.message || 'Tidak dapat terhubung ke Supabase');
      }
    }

    initCloud();

    const onFocus = async () => {
      try {
        const row = await fetchFamilyRoom(cloudConfig);
        if (!cancelled && row && row.data) {
          skipNextPushRef.current = true;
          setState(normalizeState(row.data));
          setLastSyncedAt(row.updated_at || new Date().toISOString());
          setSyncStatus('synced');
        }
      } catch {
        // ignore transient offline focus refresh
      }
    };
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      unsubscribe();
      window.removeEventListener('focus', onFocus);
    };
  }, [saasEnabled, cloudConfig]);

  // Auto-handle legacy ?join=... invite link
  useEffect(() => {
    if (saasEnabled) return;
    const invite = parseInviteFromUrl();
    if (!invite) return;

    let cancelled = false;
    (async () => {
      try {
        setSyncStatus('connecting');
        const row = await fetchFamilyRoom(invite);
        if (cancelled) return;
        saveCloudConfig(invite);
        setCloudConfig(invite);
        clearInviteQueryParam();
        saveDeviceSession(null);
        setDeviceSession(null);
        if (row && row.data) {
          skipNextPushRef.current = true;
          setState(normalizeState(row.data));
        }
        setInviteBanner(`Terhubung ke Ruang Keluarga "${invite.roomCode}"! Pilih profil kamu di bawah.`);
        notify(`Terhubung ke ruang ${invite.roomCode}`);
      } catch (err) {
        if (cancelled) return;
        setSyncError(err.message || 'Link undangan tidak valid atau gagal terhubung');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [saasEnabled, notify]);

  const activeMember = useMemo(() => {
    if (deviceSession?.memberId) {
      return state.members.find((m) => m.id === deviceSession.memberId) || null;
    }
    return null;
  }, [state.members, deviceSession]);

  const isAuthenticated = Boolean(activeMember);
  const isParent = activeMember?.role === 'parent';
  const isChild = activeMember?.role === 'child';

  const memberById = useCallback(
    (id) => state.members.find((m) => m.id === id) || null,
    [state.members]
  );

  const updateState = useCallback((updater) => {
    setState((prev) => (typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }));
  }, []);

  // --- Auth & Device Session Actions ---
  const loginAsMember = useCallback(
    (memberId, pinInput) => {
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return { ok: false, error: 'Anggota tidak ditemukan.' };
      const expectedPin = target.pin || (target.role === 'parent' ? '1234' : '0000');
      if (String(pinInput || '').trim() !== expectedPin) {
        return { ok: false, error: 'PIN salah. Coba cek lagi ya.' };
      }
      const nextSession = { memberId: target.id, loggedInAt: new Date().toISOString() };
      saveDeviceSession(nextSession);
      setDeviceSession(nextSession);
      setActiveRoute('home');
      setInviteBanner('');
      notify(`Masuk sebagai ${target.name} ${target.avatar}`);
      return { ok: true };
    },
    [state.members, notify]
  );

  const logoutDevice = useCallback(() => {
    saveDeviceSession(null);
    setDeviceSession(null);
    setActiveRoute('home');
  }, []);

  // Parent can switch straight to child or self; switching to another parent checks PIN in UI
  const setActiveMember = useCallback(
    (id) => {
      const target = state.members.find((m) => m.id === id);
      if (!target) return;
      const nextSession = { memberId: target.id, loggedInAt: new Date().toISOString() };
      saveDeviceSession(nextSession);
      setDeviceSession(nextSession);
      if (target.role === 'child') {
        setActiveRoute('home');
      }
      notify(`Aktif sebagai ${target.name} ${target.avatar}`);
    },
    [state.members, notify]
  );

  // --- Cloud Sync Management ---
  const connectCloudRoom = useCallback(
    async ({ url, anonKey, roomCode, action = 'auto' }) => {
      const cleanConfig = {
        url: String(url || '').trim().replace(/\/+$/, ''),
        anonKey: String(anonKey || '').trim(),
        roomCode: normalizeRoomCode(roomCode),
      };
      if (!cleanConfig.url || !cleanConfig.anonKey || !cleanConfig.roomCode) {
        return { ok: false, error: 'Lengkapi Project URL, Anon Key, dan Kode Keluarga.' };
      }

      try {
        setSyncStatus('connecting');
        setSyncError('');
        const existing = await fetchFamilyRoom(cleanConfig);

        if (action === 'join' && !existing) {
          setSyncStatus(cloudConfig ? 'synced' : 'local');
          return {
            ok: false,
            error: `Kode Keluarga "${cleanConfig.roomCode}" belum ditemukan. Cek ejaan atau buat ruang baru.`,
          };
        }

        if (existing && existing.data) {
          skipNextPushRef.current = true;
          setState(normalizeState(existing.data));
          setLastSyncedAt(existing.updated_at || new Date().toISOString());
        } else {
          const sharedPayload = { ...state };
          delete sharedPayload.activeMemberId;
          await saveFamilyRoom(cleanConfig, sharedPayload, clientIdRef.current);
          setLastSyncedAt(new Date().toISOString());
        }

        saveCloudConfig(cleanConfig);
        setCloudConfig(cleanConfig);
        setSyncStatus('synced');
        notify(
          existing
            ? `Berhasil bergabung ke ruang "${cleanConfig.roomCode}"`
            : `Ruang cloud "${cleanConfig.roomCode}" dibuat & tersinkron!`
        );
        return { ok: true, joinedExisting: Boolean(existing) };
      } catch (err) {
        setSyncStatus('error');
        const msg = err.message || 'Gagal terhubung ke Supabase. Pastikan tabel family_rooms sudah dibuat.';
        setSyncError(msg);
        return { ok: false, error: msg };
      }
    },
    [cloudConfig, state, notify]
  );

  const disconnectCloud = useCallback(() => {
    clearCloudConfig();
    setCloudConfig(null);
    setSyncStatus('local');
    setSyncError('');
    notify('Sinkronisasi cloud dimatikan (mode lokal)');
  }, [notify]);

  // --- Multi-Tenant SaaS Auth, Invite & Voucher Actions ---
  const registerSaasFamily = useCallback(
    async ({ email, password, familyName }) => {
      try {
        setSyncError('');
        const initial = createSeedState();
        const { session, family } = await signUpFamilyOwner({
          email,
          password,
          familyName,
          initialData: initial,
        });
        setSaasSession(session);
        setSaasFamily(family);
        const adminOk = await checkIsSaasAdmin();
        setIsSaasAdmin(adminOk);
        skipNextPushRef.current = true;
        setState(normalizeState(family.data));
        setLastSyncedAt(family.updated_at || new Date().toISOString());
        setSyncStatus('synced');
        notify(`Ruang "${family.name}" berhasil dibuat! Trial Gratis 14 hari aktif.`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err.message || 'Gagal membuat akun keluarga.' };
      }
    },
    [notify]
  );

  const loginSaasEmail = useCallback(
    async ({ email, password }) => {
      try {
        setSyncError('');
        const { session, family: existingFamily } = await signInFamilyEmail({ email, password });
        const adminOk = await checkIsSaasAdmin();
        setIsSaasAdmin(adminOk);
        let family = existingFamily;
        if (!family) {
          if (adminOk) {
            setSaasSession(session);
            setAdminMode(true);
            setAdminUrlHash(true);
            notify('Masuk sebagai Admin RumahKita');
            return { ok: true, isAdmin: true };
          }
          // Auto-recover accounts that signed up previously before a family row was created
          family = await createFamilyForCurrentUser({
            userId: session.user.id,
            familyName: 'Keluarga Kita',
            initialData: createSeedState(),
          });
        }
        setSaasSession(session);
        setSaasFamily(family);
        skipNextPushRef.current = true;
        setState(normalizeState(family.data));
        setLastSyncedAt(family.updated_at || new Date().toISOString());
        setSyncStatus('synced');
        notify(
          existingFamily
            ? `Terhubung ke ${family.name}`
            : `Ruang "${family.name}" berhasil disiapkan! Trial Gratis 14 hari aktif.`
        );
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err.message || 'Email atau password salah.' };
      }
    },
    [notify]
  );

  const loginSaasAdmin = useCallback(
    async ({ email, password }) => {
      try {
        setSyncError('');
        const { session } = await signInAdminEmail({ email, password });
        setSaasSession(session);
        setIsSaasAdmin(true);
        const fam = await fetchMyFamily().catch(() => null);
        if (fam) {
          setSaasFamily(fam);
          if (fam.data) {
            skipNextPushRef.current = true;
            setState(normalizeState(fam.data));
          }
          setLastSyncedAt(fam.updated_at || new Date().toISOString());
          setSyncStatus('synced');
        }
        setAdminMode(true);
        setAdminUrlHash(true);
        notify('Berhasil masuk ke Admin Panel');
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err.message || 'Gagal masuk Admin Panel.' };
      }
    },
    [notify]
  );

  const enterAdminMode = useCallback(() => {
    setAdminMode(true);
    setAdminUrlHash(true);
  }, []);

  const exitAdminMode = useCallback(() => {
    setAdminMode(false);
    setAdminUrlHash(false);
  }, []);

  const joinSaasByInvite = useCallback(
    async (inviteCode) => {
      try {
        setSyncError('');
        const { session, family } = await joinFamilyWithInviteCode(inviteCode);
        setSaasSession(session);
        setSaasFamily(family);
        const adminOk = await checkIsSaasAdmin();
        setIsSaasAdmin(adminOk);
        skipNextPushRef.current = true;
        setState(normalizeState(family.data));
        setLastSyncedAt(family.updated_at || new Date().toISOString());
        setSyncStatus('synced');
        notify(`Berhasil bergabung ke ${family.name}`);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err.message || 'Kode undangan tidak valid.' };
      }
    },
    [notify]
  );

  const rotateInviteCode = useCallback(async () => {
    if (!saasFamily?.id) return { ok: false, error: 'Tidak dalam mode cloud SaaS.' };
    try {
      const newCode = await rotateFamilyInviteCode(saasFamily.id);
      setSaasFamily((prev) => (prev ? { ...prev, invite_code: newCode } : prev));
      notify(`Kode undangan baru: ${newCode}`);
      return { ok: true, code: newCode };
    } catch (err) {
      notify(err.message || 'Gagal mengganti kode undangan');
      return { ok: false, error: err.message };
    }
  }, [saasFamily, notify]);

  const redeemVoucher = useCallback(
    async (voucherCode) => {
      if (!saasFamily?.id) return { ok: false, error: 'Masuk ke akun keluarga dulu.' };
      try {
        const res = await redeemFamilyVoucher(saasFamily.id, voucherCode);
        setSaasFamily((prev) =>
          prev
            ? {
                ...prev,
                plan: res.plan,
                plan_expires_at: res.plan_expires_at,
              }
            : prev
        );
        notify(`Voucher aktif! Paket Keluarga Pro diperpanjang ${res.duration_days} hari.`);
        return { ok: true, ...res };
      } catch (err) {
        return { ok: false, error: err.message || 'Kode voucher tidak valid.' };
      }
    },
    [saasFamily, notify]
  );

  const logoutSaasAccount = useCallback(async () => {
    await signOutSaasAccount();
    saveDeviceSession(null);
    setDeviceSession(null);
    setSaasSession(null);
    setSaasFamily(null);
    setIsSaasAdmin(false);
    setSyncStatus('local');
    setActiveRoute('home');
    notify('Keluar dari akun');
  }, [notify]);

  const syncNow = useCallback(async () => {
    if (saasEnabled && saasFamily?.id) {
      try {
        setSyncStatus('syncing');
        const fam = await fetchMyFamily();
        if (fam) {
          setSaasFamily(fam);
          if (fam.data) {
            skipNextPushRef.current = true;
            setState(normalizeState(fam.data));
          }
          setLastSyncedAt(fam.updated_at || new Date().toISOString());
        }
        setSyncStatus('synced');
        setSyncError('');
        notify('Data keluarga sudah paling baru');
      } catch (err) {
        setSyncStatus('error');
        setSyncError(err.message || 'Gagal menyinkronkan data');
        notify('Gagal sinkronisasi, cek koneksi internet');
      }
      return;
    }
    if (!cloudConfig) return;
    try {
      setSyncStatus('syncing');
      const row = await fetchFamilyRoom(cloudConfig);
      if (row && row.data) {
        skipNextPushRef.current = true;
        setState(normalizeState(row.data));
        setLastSyncedAt(row.updated_at || new Date().toISOString());
      }
      setSyncStatus('synced');
      setSyncError('');
      notify('Data keluarga sudah paling baru');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err.message || 'Gagal menyinkronkan data');
      notify('Gagal sinkronisasi, cek koneksi internet');
    }
  }, [saasEnabled, saasFamily?.id, cloudConfig, notify]);

  // --- Member actions ---
  const addMember = useCallback((member) => {
    const newMember = {
      id: uid('mem'),
      name: member.name.trim(),
      role: member.role || 'child',
      avatar: member.avatar || '🙂',
      color: member.color || '#245947',
      tint: member.tint || '#E7F2ED',
      pin: String(member.pin || (member.role === 'parent' ? '1234' : '0000')).trim(),
      weeklyAllowance: Number(member.weeklyAllowance) || 0,
    };
    updateState((prev) => ({ ...prev, members: [...prev.members, newMember] }));
    notify(`${newMember.name} ditambahkan ke keluarga`);
  }, [updateState, notify]);

  const updateMember = useCallback((id, patch) => {
    updateState((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
    notify('Profil anggota diperbarui');
  }, [updateState, notify]);

  const deleteMember = useCallback((id) => {
    updateState((prev) => {
      if (prev.members.length <= 1) return prev;
      return {
        ...prev,
        members: prev.members.filter((m) => m.id !== id),
      };
    });
    notify('Anggota dihapus');
  }, [updateState, notify]);

  // --- Board & Reminders ---
  const addBoardPost = useCallback((post) => {
    const entry = {
      id: uid('post'),
      type: post.type || 'reminder',
      title: post.title.trim(),
      note: (post.note || '').trim(),
      authorId: post.authorId || activeMember?.id || state.members[0]?.id,
      targetId: post.targetId || 'all',
      dueDate: post.dueDate || '',
      dueTime: post.dueTime || '',
      category: post.category || 'Umum',
      pinned: Boolean(post.pinned),
      done: false,
      createdAt: todayISO(),
    };
    updateState((prev) => ({ ...prev, boardPosts: [entry, ...prev.boardPosts] }));
    notify(entry.type === 'reminder' ? 'Pengingat keluarga disimpan' : 'Pesan ditempel ke papan');
  }, [activeMember, state.members, updateState, notify]);

  const toggleBoardDone = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      boardPosts: prev.boardPosts.map((p) => (p.id === id ? { ...p, done: !p.done } : p)),
    }));
  }, [updateState]);

  const toggleBoardPin = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      boardPosts: prev.boardPosts.map((p) => (p.id === id ? { ...p, pinned: !p.pinned } : p)),
    }));
  }, [updateState]);

  const deleteBoardPost = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      boardPosts: prev.boardPosts.filter((p) => p.id !== id),
    }));
    notify('Catatan dihapus');
  }, [updateState, notify]);

  // --- Vehicle & Service ---
  const addVehicle = useCallback((veh) => {
    const entry = {
      id: uid('veh'),
      name: veh.name.trim(),
      plate: (veh.plate || '').trim().toUpperCase(),
      currentKm: Number(veh.currentKm) || 0,
      nextServiceKm: Number(veh.nextServiceKm) || 0,
      nextServiceDate: veh.nextServiceDate || '',
      taxDueDate: veh.taxDueDate || '',
    };
    updateState((prev) => ({ ...prev, vehicles: [...prev.vehicles, entry] }));
    notify(`${entry.name} ditambahkan`);
  }, [updateState, notify]);

  const updateVehicleKm = useCallback((vehicleId, km) => {
    const numKm = Number(km);
    if (Number.isNaN(numKm) || numKm < 0) return;
    updateState((prev) => ({
      ...prev,
      vehicles: prev.vehicles.map((v) => (v.id === vehicleId ? { ...v, currentKm: numKm } : v)),
    }));
    notify('Kilometer kendaraan diperbarui');
  }, [updateState, notify]);

  const addServiceRecord = useCallback((rec) => {
    const entry = {
      id: uid('srv'),
      vehicleId: rec.vehicleId,
      date: rec.date || todayISO(),
      odometer: Number(rec.odometer) || 0,
      workshop: (rec.workshop || '').trim(),
      items: rec.items.trim(),
      cost: Number(rec.cost) || 0,
      nextKm: Number(rec.nextKm) || 0,
      nextDate: rec.nextDate || '',
      notes: (rec.notes || '').trim(),
      createdBy: activeMember?.id || 'ayah',
    };
    updateState((prev) => ({
      ...prev,
      serviceRecords: [entry, ...prev.serviceRecords],
      vehicles: prev.vehicles.map((v) => {
        if (v.id !== entry.vehicleId) return v;
        return {
          ...v,
          currentKm: Math.max(Number(v.currentKm) || 0, entry.odometer),
          nextServiceKm: entry.nextKm || v.nextServiceKm,
          nextServiceDate: entry.nextDate || v.nextServiceDate,
        };
      }),
    }));
    notify('Catatan service tersimpan');
  }, [activeMember, updateState, notify]);

  const deleteServiceRecord = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      serviceRecords: prev.serviceRecords.filter((r) => r.id !== id),
    }));
    notify('Riwayat service dihapus');
  }, [updateState, notify]);

  const addFuelRecord = useCallback((rec) => {
    const odo = Number(rec.odometer) || 0;
    const entry = {
      id: uid('fuel'),
      vehicleId: rec.vehicleId,
      date: rec.date || todayISO(),
      fuelType: (rec.fuelType || 'Pertamax').trim(),
      liters: Number(rec.liters) || 0,
      cost: Number(rec.cost) || 0,
      odometer: odo,
      station: (rec.station || '').trim(),
      notes: (rec.notes || '').trim(),
      createdBy: activeMember?.id || 'ayah',
    };
    updateState((prev) => ({
      ...prev,
      fuelRecords: [entry, ...(prev.fuelRecords || [])],
      vehicles:
        odo > 0
          ? prev.vehicles.map((v) =>
              v.id === entry.vehicleId
                ? { ...v, currentKm: Math.max(Number(v.currentKm) || 0, odo) }
                : v
            )
          : prev.vehicles,
    }));
    notify('Pengeluaran bensin tersimpan');
  }, [activeMember, updateState, notify]);

  const deleteFuelRecord = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      fuelRecords: (prev.fuelRecords || []).filter((r) => r.id !== id),
    }));
    notify('Catatan bensin dihapus');
  }, [updateState, notify]);

  // --- Shopping & Shared Checklist ---
  const addChecklistItem = useCallback((item) => {
    const entry = {
      id: uid('chk'),
      name: item.name.trim(),
      qty: (item.qty || '1').trim(),
      category: item.category || 'Dapur',
      estPrice: Number(item.estPrice) || 0,
      addedBy: item.addedBy || activeMember?.id || state.members[0]?.id,
      checked: false,
    };
    updateState((prev) => ({
      ...prev,
      shoppingChecklist: [entry, ...prev.shoppingChecklist],
    }));
    notify(`"${entry.name}" masuk daftar belanja`);
  }, [activeMember, state.members, updateState, notify]);

  const toggleChecklistItem = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      shoppingChecklist: prev.shoppingChecklist.map((c) =>
        c.id === id ? { ...c, checked: !c.checked } : c
      ),
    }));
  }, [updateState]);

  const deleteChecklistItem = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      shoppingChecklist: prev.shoppingChecklist.filter((c) => c.id !== id),
    }));
  }, [updateState]);

  const addShoppingLog = useCallback((log, clearChecked = false) => {
    const shopId = uid('shop');
    const shouldLinkMeal = Boolean(log.syncToMealHistory);
    const mealHistId = shouldLinkMeal ? uid('mhist') : '';

    const entry = {
      id: shopId,
      date: log.date || todayISO(),
      store: (log.store || 'Belanja Harian').trim(),
      category: log.category || 'Belanja Harian',
      itemsSummary: (log.itemsSummary || '').trim(),
      total: Number(log.total) || 0,
      buyerId: log.buyerId || activeMember?.id || 'ibu',
      linkedMealHistoryId: mealHistId || undefined,
    };

    const linkedMealEntry = shouldLinkMeal
      ? {
          id: mealHistId,
          date: entry.date,
          mealTime: log.mealTime || 'Makan Siang',
          name: (log.mealName || log.itemsSummary || log.store || 'Belanja Makanan').trim(),
          source: log.mealSource || 'Beli / Pesan Online',
          requestedBy: activeMember?.id || 'all',
          ingredients: '',
          note: entry.store ? `Dari ${entry.store}` : '',
          cost: entry.total,
          place: entry.store,
          favorite: false,
          createdBy: activeMember?.id || 'ibu',
          linkedShoppingLogId: shopId,
        }
      : null;

    updateState((prev) => ({
      ...prev,
      shoppingLogs: [entry, ...prev.shoppingLogs],
      shoppingChecklist: clearChecked
        ? prev.shoppingChecklist.filter((c) => !c.checked)
        : prev.shoppingChecklist,
      mealHistory: linkedMealEntry
        ? [linkedMealEntry, ...(prev.mealHistory || [])]
        : prev.mealHistory || [],
    }));
    notify(
      linkedMealEntry
        ? 'Belanja makanan tersimpan & masuk Riwayat Menu'
        : 'Catatan belanja tersimpan'
    );
  }, [activeMember, updateState, notify]);

  const deleteShoppingLog = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      shoppingLogs: prev.shoppingLogs.filter((s) => s.id !== id),
    }));
    notify('Riwayat belanja dihapus');
  }, [updateState, notify]);

  // --- Kids Snacks / Allowance ---
  const addSnackLog = useCallback((snack) => {
    const entry = {
      id: uid('snk'),
      memberId: snack.memberId,
      date: snack.date || todayISO(),
      item: snack.item.trim(),
      category: snack.category || 'Camilan',
      amount: Number(snack.amount) || 0,
      note: (snack.note || '').trim(),
    };
    updateState((prev) => ({
      ...prev,
      snackLogs: [entry, ...prev.snackLogs],
    }));
    notify('Catatan jajan tersimpan');
  }, [updateState, notify]);

  const deleteSnackLog = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      snackLogs: prev.snackLogs.filter((s) => s.id !== id),
    }));
    notify('Catatan jajan dihapus');
  }, [updateState, notify]);

  // --- Schedule & Chores ---
  const addSchedule = useCallback((sch) => {
    const entry = {
      id: uid('sch'),
      title: sch.title.trim(),
      dayOfWeek: sch.dayOfWeek,
      time: sch.time || '',
      assigneeId: sch.assigneeId || 'all',
      category: sch.category || 'Rumah',
      repeatWeekly: sch.repeatWeekly !== false,
      completedDates: [],
    };
    updateState((prev) => ({
      ...prev,
      schedules: [...prev.schedules, entry],
    }));
    notify('Jadwal keluarga ditambahkan');
  }, [updateState, notify]);

  const toggleScheduleToday = useCallback((id) => {
    const today = todayISO();
    updateState((prev) => ({
      ...prev,
      schedules: prev.schedules.map((s) => {
        if (s.id !== id) return s;
        const done = (s.completedDates || []).includes(today);
        return {
          ...s,
          completedDates: done
            ? s.completedDates.filter((d) => d !== today)
            : [...(s.completedDates || []), today],
        };
      }),
    }));
  }, [updateState]);

  const deleteSchedule = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      schedules: prev.schedules.filter((s) => s.id !== id),
    }));
    notify('Jadwal dihapus');
  }, [updateState, notify]);

  // --- Meals / Menu Makanan ---
  const addMealPlan = useCallback((meal) => {
    const entry = {
      id: uid('meal'),
      dayOfWeek: meal.dayOfWeek || 'Senin',
      mealTime: meal.mealTime || 'Makan Siang',
      name: meal.name.trim(),
      requestedBy: meal.requestedBy || activeMember?.id || 'all',
      ingredients: (meal.ingredients || '').trim(),
      note: (meal.note || '').trim(),
    };
    updateState((prev) => ({
      ...prev,
      mealPlans: [...(prev.mealPlans || []), entry],
    }));
    notify(`Menu "${entry.name}" ditambahkan`);
  }, [activeMember, updateState, notify]);

  const deleteMealPlan = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      mealPlans: (prev.mealPlans || []).filter((m) => m.id !== id),
    }));
    notify('Menu dihapus dari jadwal');
  }, [updateState, notify]);

  const addMealIdea = useCallback((idea) => {
    const entry = {
      id: uid('idea'),
      name: idea.name.trim(),
      category: idea.category || 'Lauk Utama',
      requestedBy: idea.requestedBy || activeMember?.id || 'all',
      ingredients: (idea.ingredients || '').trim(),
      note: (idea.note || '').trim(),
    };
    updateState((prev) => ({
      ...prev,
      mealIdeas: [entry, ...(prev.mealIdeas || [])],
    }));
    notify(`Ide menu "${entry.name}" tersimpan`);
  }, [activeMember, updateState, notify]);

  const deleteMealIdea = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      mealIdeas: (prev.mealIdeas || []).filter((i) => i.id !== id),
    }));
    notify('Ide menu dihapus');
  }, [updateState, notify]);

  const addMealHistory = useCallback((rec) => {
    const histId = uid('mhist');
    const costNum = Number(rec.cost) || 0;
    const shouldSyncShop = costNum > 0 && rec.syncToShopping !== false;
    const shopId = shouldSyncShop ? uid('shop') : '';

    const entry = {
      id: histId,
      date: rec.date || todayISO(),
      mealTime: rec.mealTime || 'Makan Siang',
      name: rec.name.trim(),
      source: rec.source || 'Masak Sendiri',
      requestedBy: rec.requestedBy || activeMember?.id || 'all',
      ingredients: (rec.ingredients || '').trim(),
      note: (rec.note || '').trim(),
      cost: costNum,
      place: (rec.place || '').trim(),
      favorite: Boolean(rec.favorite),
      createdBy: activeMember?.id || 'ibu',
      linkedShoppingLogId: shopId || undefined,
    };

    const linkedShopEntry = shouldSyncShop
      ? {
          id: shopId,
          date: entry.date,
          store: entry.place || entry.source || 'Belanja Makanan',
          category: 'Belanja Makanan',
          itemsSummary: `${entry.mealTime}: ${entry.name}${entry.note ? ` (${entry.note})` : ''}`,
          total: costNum,
          buyerId: activeMember?.id || 'ibu',
          linkedMealHistoryId: histId,
        }
      : null;

    updateState((prev) => ({
      ...prev,
      mealHistory: [entry, ...(prev.mealHistory || [])],
      shoppingLogs: linkedShopEntry
        ? [linkedShopEntry, ...(prev.shoppingLogs || [])]
        : prev.shoppingLogs || [],
    }));
    notify(
      linkedShopEntry
        ? `"${entry.name}" tercatat di Riwayat Menu & Belanja`
        : `"${entry.name}" tercatat ke Riwayat Menu`
    );
  }, [activeMember, updateState, notify]);

  const toggleMealHistoryFavorite = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      mealHistory: (prev.mealHistory || []).map((h) =>
        h.id === id ? { ...h, favorite: !h.favorite } : h
      ),
    }));
  }, [updateState]);

  const deleteMealHistory = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      mealHistory: (prev.mealHistory || []).filter((h) => h.id !== id),
    }));
    notify('Riwayat menu dihapus');
  }, [updateState, notify]);

  const sendIngredientsToShopping = useCallback((ingredientsText, mealName) => {
    const parts = (ingredientsText || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const existingNames = new Set(
      (state.shoppingChecklist || [])
        .filter((c) => !c.checked)
        .map((c) => c.name.toLowerCase())
    );
    const newItems = [];
    parts.forEach((p) => {
      if (!existingNames.has(p.toLowerCase())) {
        existingNames.add(p.toLowerCase());
        newItems.push({
          id: uid('chk'),
          name: p,
          qty: 'secukupnya',
          category: 'Dapur',
          estPrice: 0,
          addedBy: activeMember?.id || 'ibu',
          forMeal: mealName || '',
          checked: false,
        });
      }
    });

    if (newItems.length > 0) {
      updateState((prev) => ({
        ...prev,
        shoppingChecklist: [...newItems, ...(prev.shoppingChecklist || [])],
      }));
      notify(`${newItems.length} bahan "${mealName}" masuk Checklist Belanja`);
    } else {
      notify('Semua bahan sudah ada di Checklist Belanja');
    }
  }, [state.shoppingChecklist, activeMember, updateState, notify]);

  const pullDayMealIngredientsToShopping = useCallback((dayKey) => {
    const dayMeals = (state.mealPlans || []).filter(
      (m) => (dayKey === 'all' || m.dayOfWeek === dayKey) && m.ingredients
    );
    if (dayMeals.length === 0) {
      notify('Tidak ada daftar bahan pada menu tersebut');
      return;
    }

    const existingNames = new Set(
      (state.shoppingChecklist || [])
        .filter((c) => !c.checked)
        .map((c) => c.name.toLowerCase())
    );
    const newItems = [];
    dayMeals.forEach((meal) => {
      (meal.ingredients || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((p) => {
          if (!existingNames.has(p.toLowerCase())) {
            existingNames.add(p.toLowerCase());
            newItems.push({
              id: uid('chk'),
              name: p,
              qty: 'secukupnya',
              category: 'Dapur',
              estPrice: 0,
              addedBy: activeMember?.id || 'ibu',
              forMeal: meal.name,
              checked: false,
            });
          }
        });
    });

    if (newItems.length > 0) {
      updateState((prev) => ({
        ...prev,
        shoppingChecklist: [...newItems, ...(prev.shoppingChecklist || [])],
      }));
      notify(`${newItems.length} bahan menu ${dayKey === 'all' ? 'minggu ini' : dayKey} masuk Checklist Belanja`);
    } else {
      notify('Semua bahan menu sudah ada di Checklist Belanja');
    }
  }, [state.mealPlans, state.shoppingChecklist, activeMember, updateState, notify]);

  // --- Modularity: Toggle Built-in & Create Custom Modules ---
  const toggleModuleEnabled = useCallback((moduleId) => {
    updateState((prev) => {
      const current = prev.enabledModules?.[moduleId] !== false;
      return {
        ...prev,
        enabledModules: {
          ...prev.enabledModules,
          [moduleId]: !current,
        },
      };
    });
  }, [updateState]);

  const createCustomModule = useCallback((mod) => {
    const newMod = {
      id: uid('mod'),
      name: mod.name.trim(),
      description: (mod.description || 'Catatan khusus keluarga').trim(),
      icon: mod.icon || 'folder',
      accent: mod.accent || 'brand',
      ownerHint: mod.ownerHint || 'Semua',
      parentOnly: Boolean(mod.parentOnly),
      hasAmount: Boolean(mod.hasAmount),
      hasDueDate: Boolean(mod.hasDueDate),
      itemPlaceholder: mod.itemPlaceholder || 'Tulis judul catatan...',
      categories:
        Array.isArray(mod.categories) && mod.categories.length > 0
          ? mod.categories
          : ['Umum', 'Penting', 'Rutin'],
      enabled: true,
      items: [],
    };
    updateState((prev) => ({
      ...prev,
      customModules: [...(prev.customModules || []), newMod],
    }));
    notify(`Modul "${newMod.name}" berhasil ditambahkan!`);
    return `custom:${newMod.id}`;
  }, [updateState, notify]);

  const toggleCustomModuleEnabled = useCallback((customId) => {
    updateState((prev) => ({
      ...prev,
      customModules: (prev.customModules || []).map((m) =>
        m.id === customId ? { ...m, enabled: m.enabled === false ? true : false } : m
      ),
    }));
  }, [updateState]);

  const deleteCustomModule = useCallback((customId) => {
    updateState((prev) => ({
      ...prev,
      customModules: (prev.customModules || []).filter((m) => m.id !== customId),
    }));
    setActiveRoute((curr) => (curr === `custom:${customId}` ? 'settings' : curr));
    notify('Modul kustom dihapus');
  }, [updateState, notify]);

  const addCustomModuleItem = useCallback((customId, item) => {
    const entry = {
      id: uid('cit'),
      title: item.title.trim(),
      category: item.category || 'Umum',
      amount: Number(item.amount) || 0,
      date: item.date || todayISO(),
      dueDate: item.dueDate || '',
      note: (item.note || '').trim(),
      memberId: item.memberId || activeMember?.id || state.members[0]?.id,
      done: false,
    };
    updateState((prev) => ({
      ...prev,
      customModules: (prev.customModules || []).map((m) =>
        m.id === customId ? { ...m, items: [entry, ...(m.items || [])] } : m
      ),
    }));
    notify('Catatan tersimpan');
  }, [activeMember, state.members, updateState, notify]);

  const toggleCustomItemDone = useCallback((customId, itemId) => {
    updateState((prev) => ({
      ...prev,
      customModules: (prev.customModules || []).map((m) =>
        m.id === customId
          ? {
              ...m,
              items: (m.items || []).map((it) =>
                it.id === itemId ? { ...it, done: !it.done } : it
              ),
            }
          : m
      ),
    }));
  }, [updateState]);

  const deleteCustomItem = useCallback((customId, itemId) => {
    updateState((prev) => ({
      ...prev,
      customModules: (prev.customModules || []).map((m) =>
        m.id === customId
          ? { ...m, items: (m.items || []).filter((it) => it.id !== itemId) }
          : m
      ),
    }));
    notify('Item dihapus');
  }, [updateState, notify]);

  // --- Family Settings & Backup ---
  const updateFamilySettings = useCallback((patch) => {
    updateState((prev) => ({ ...prev, ...patch }));
    notify('Pengaturan keluarga tersimpan');
  }, [updateState, notify]);

  const importFullState = useCallback((nextData) => {
    setState(normalizeState(nextData));
    notify('Data cadangan berhasil dipulihkan');
  }, [notify]);

  const clearAllDataForFreshStart = useCallback(() => {
    updateState((prev) => ({
      ...prev,
      boardPosts: [],
      vehicles: [],
      serviceRecords: [],
      fuelRecords: [],
      shoppingChecklist: [],
      shoppingLogs: [],
      snackLogs: [],
      schedules: [],
      mealPlans: [],
      mealIdeas: [],
      mealHistory: [],
      customModules: (prev.customModules || []).map((m) => ({ ...m, items: [] })),
    }));
    setActiveRoute('home');
    notify('Semua data catatan dikosongkan — siap Fresh Start!');
  }, [updateState, notify]);

  const resetDemoData = useCallback(() => {
    setState(createSeedState());
    setActiveRoute('home');
    notify('Aplikasi direset ke kondisi awal kosong');
  }, [notify]);

  // --- Cross-module Role-Aware Urgent Reminders ---
  const urgentAlerts = useMemo(() => {
    const alerts = [];

    // 1) Board reminders (for child: only posts addressed to all, to child, or authored by child)
    if (state.enabledModules?.board !== false) {
      state.boardPosts
        .filter((p) => {
          if (p.done) return false;
          if (
            isChild &&
            p.targetId !== 'all' &&
            p.targetId !== activeMember?.id &&
            p.authorId !== activeMember?.id
          ) {
            return false;
          }
          return p.pinned || (p.dueDate && daysUntil(p.dueDate) <= 3);
        })
        .forEach((p) => {
          const d = p.dueDate ? daysUntil(p.dueDate) : null;
          alerts.push({
            id: `alert_board_${p.id}`,
            source: 'Papan Pengingat',
            route: 'board',
            title: p.title,
            dueDate: p.dueDate,
            overdue: d !== null && d < 0,
            priority: d !== null && d <= 0 ? 1 : p.pinned ? 2 : 3,
            detail: p.note || p.category,
          });
        });
    }

    // 2) Vehicle service alerts (Parent only!)
    if (isParent && state.enabledModules?.vehicle !== false) {
      state.vehicles.forEach((v) => {
        const kmLeft = v.nextServiceKm ? Number(v.nextServiceKm) - Number(v.currentKm || 0) : null;
        const dService = v.nextServiceDate ? daysUntil(v.nextServiceDate) : null;
        if ((kmLeft !== null && kmLeft <= 500) || (dService !== null && dService <= 14)) {
          const kmNote =
            kmLeft !== null && kmLeft <= 500
              ? kmLeft <= 0
                ? `Melewati target ${Math.abs(kmLeft)} km`
                : `Sisa ${kmLeft} km lagi`
              : '';
          alerts.push({
            id: `alert_veh_${v.id}`,
            source: 'Service Mobil',
            route: 'vehicle',
            title: `Jadwal service ${v.name}`,
            dueDate: v.nextServiceDate,
            overdue: (dService !== null && dService < 0) || (kmLeft !== null && kmLeft <= 0),
            priority: 1,
            detail: [v.plate, kmNote].filter(Boolean).join(' • '),
          });
        }
        const dTax = v.taxDueDate ? daysUntil(v.taxDueDate) : null;
        if (dTax !== null && dTax <= 21) {
          alerts.push({
            id: `alert_tax_${v.id}`,
            source: 'Pajak Kendaraan',
            route: 'vehicle',
            title: `Pajak STNK ${v.name}`,
            dueDate: v.taxDueDate,
            overdue: dTax < 0,
            priority: 2,
            detail: v.plate,
          });
        }
      });
    }

    // 3) Custom module items with upcoming dueDate (respect parentOnly)
    (state.customModules || [])
      .filter((m) => m.enabled !== false && m.hasDueDate && !(isChild && m.parentOnly))
      .forEach((m) => {
        (m.items || [])
          .filter((it) => !it.done && it.dueDate && daysUntil(it.dueDate) <= 5)
          .forEach((it) => {
            const d = daysUntil(it.dueDate);
            alerts.push({
              id: `alert_cust_${it.id}`,
              source: m.name,
              route: `custom:${m.id}`,
              title: it.title,
              dueDate: it.dueDate,
              overdue: d < 0,
              priority: d <= 0 ? 1 : 2,
              detail: it.category,
            });
          });
      });

    return alerts.sort((a, b) => a.priority - b.priority);
  }, [state, isParent, isChild, activeMember]);

  const getMonthlyExpenseSummary = useCallback(
    (monthIso = currentMonthISO()) => {
      const items = [];

      state.shoppingLogs
        .filter((s) => (s.date || '').startsWith(monthIso))
        .forEach((s) => {
          items.push({
            id: s.id,
            date: s.date,
            title: s.store,
            subtitle: s.itemsSummary,
            amount: Number(s.total) || 0,
            group: 'Belanjaan',
            color: '#A63D57',
            memberId: s.buyerId,
          });
        });

      state.snackLogs
        .filter((s) => (s.date || '').startsWith(monthIso))
        .forEach((s) => {
          const child = state.members.find((m) => m.id === s.memberId);
          items.push({
            id: s.id,
            date: s.date,
            title: s.item,
            subtitle: `Jajan ${child?.name || 'Anak'} • ${s.category}`,
            amount: Number(s.amount) || 0,
            group: 'Jajan Anak',
            color: '#B87318',
            memberId: s.memberId,
          });
        });

      state.serviceRecords
        .filter((s) => (s.date || '').startsWith(monthIso))
        .forEach((s) => {
          const veh = state.vehicles.find((v) => v.id === s.vehicleId);
          items.push({
            id: s.id,
            date: s.date,
            title: `Service ${veh?.name || 'Kendaraan'}`,
            subtitle: s.items,
            amount: Number(s.cost) || 0,
            group: 'Service Kendaraan',
            color: '#1D6478',
            memberId: s.createdBy || 'ayah',
          });
        });

      (state.fuelRecords || [])
        .filter((f) => (f.date || '').startsWith(monthIso))
        .forEach((f) => {
          const veh = state.vehicles.find((v) => v.id === f.vehicleId);
          const literPart = Number(f.liters) > 0 ? ` • ${f.liters} L` : '';
          items.push({
            id: f.id,
            date: f.date,
            title: `Bensin ${veh?.name || 'Kendaraan'}`,
            subtitle: `${f.fuelType}${literPart}${f.station ? ` • ${f.station}` : ''}`,
            amount: Number(f.cost) || 0,
            group: 'Bensin Kendaraan',
            color: '#0F766E',
            memberId: f.createdBy || 'ayah',
          });
        });

      (state.customModules || [])
        .filter((m) => m.hasAmount)
        .forEach((m) => {
          (m.items || [])
            .filter((it) => Number(it.amount) > 0 && (it.date || '').startsWith(monthIso))
            .forEach((it) => {
              items.push({
                id: it.id,
                date: it.date,
                title: it.title,
                subtitle: `${m.name} • ${it.category}`,
                amount: Number(it.amount) || 0,
                group: m.name,
                color: '#245947',
                memberId: it.memberId,
              });
            });
        });

      items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

      const total = items.reduce((sum, x) => sum + x.amount, 0);
      const byGroupMap = new Map();
      items.forEach((x) => {
        const prev = byGroupMap.get(x.group) || { group: x.group, amount: 0, count: 0, color: x.color };
        prev.amount += x.amount;
        prev.count += 1;
        byGroupMap.set(x.group, prev);
      });

      const byGroup = Array.from(byGroupMap.values()).sort((a, b) => b.amount - a.amount);
      return { total, items, byGroup };
    },
    [state]
  );

  const value = useMemo(
    () => ({
      state,
      activeRoute,
      setActiveRoute,
      activeMember,
      isAuthenticated,
      isParent,
      isChild,
      memberById,
      saasEnabled,
      saasReady,
      saasSession,
      saasFamily,
      isSaasAdmin,
      adminMode,
      planStatus,
      adminWhatsApp: saasEnv.adminWhatsApp,
      cloudConfig,
      syncStatus,
      syncError,
      lastSyncedAt,
      inviteBanner,
      toast,
      notify,
      urgentAlerts,
      getMonthlyExpenseSummary,
      loginAsMember,
      logoutDevice,
      setActiveMember,
      registerSaasFamily,
      loginSaasEmail,
      loginSaasAdmin,
      enterAdminMode,
      exitAdminMode,
      joinSaasByInvite,
      rotateInviteCode,
      redeemVoucher,
      logoutSaasAccount,
      connectCloudRoom,
      disconnectCloud,
      syncNow,
      addMember,
      updateMember,
      deleteMember,
      addBoardPost,
      toggleBoardDone,
      toggleBoardPin,
      deleteBoardPost,
      addVehicle,
      updateVehicleKm,
      addServiceRecord,
      deleteServiceRecord,
      addFuelRecord,
      deleteFuelRecord,
      addChecklistItem,
      toggleChecklistItem,
      deleteChecklistItem,
      addShoppingLog,
      deleteShoppingLog,
      addSnackLog,
      deleteSnackLog,
      addSchedule,
      toggleScheduleToday,
      deleteSchedule,
      addMealPlan,
      deleteMealPlan,
      addMealIdea,
      deleteMealIdea,
      addMealHistory,
      toggleMealHistoryFavorite,
      deleteMealHistory,
      sendIngredientsToShopping,
      pullDayMealIngredientsToShopping,
      toggleModuleEnabled,
      createCustomModule,
      toggleCustomModuleEnabled,
      deleteCustomModule,
      addCustomModuleItem,
      toggleCustomItemDone,
      deleteCustomItem,
      updateFamilySettings,
      importFullState,
      clearAllDataForFreshStart,
      resetDemoData,
    }),
    [
      state,
      activeRoute,
      activeMember,
      isAuthenticated,
      isParent,
      isChild,
      memberById,
      saasEnabled,
      saasReady,
      saasSession,
      saasFamily,
      isSaasAdmin,
      adminMode,
      planStatus,
      saasEnv.adminWhatsApp,
      cloudConfig,
      syncStatus,
      syncError,
      lastSyncedAt,
      inviteBanner,
      toast,
      notify,
      urgentAlerts,
      getMonthlyExpenseSummary,
      loginAsMember,
      logoutDevice,
      setActiveMember,
      registerSaasFamily,
      loginSaasEmail,
      loginSaasAdmin,
      enterAdminMode,
      exitAdminMode,
      joinSaasByInvite,
      rotateInviteCode,
      redeemVoucher,
      logoutSaasAccount,
      connectCloudRoom,
      disconnectCloud,
      syncNow,
      addMember,
      updateMember,
      deleteMember,
      addBoardPost,
      toggleBoardDone,
      toggleBoardPin,
      deleteBoardPost,
      addVehicle,
      updateVehicleKm,
      addServiceRecord,
      deleteServiceRecord,
      addFuelRecord,
      deleteFuelRecord,
      addChecklistItem,
      toggleChecklistItem,
      deleteChecklistItem,
      addShoppingLog,
      deleteShoppingLog,
      addSnackLog,
      deleteSnackLog,
      addSchedule,
      toggleScheduleToday,
      deleteSchedule,
      addMealPlan,
      deleteMealPlan,
      addMealIdea,
      deleteMealIdea,
      addMealHistory,
      toggleMealHistoryFavorite,
      deleteMealHistory,
      sendIngredientsToShopping,
      pullDayMealIngredientsToShopping,
      toggleModuleEnabled,
      createCustomModule,
      toggleCustomModuleEnabled,
      deleteCustomModule,
      addCustomModuleItem,
      toggleCustomItemDone,
      deleteCustomItem,
      updateFamilySettings,
      importFullState,
      clearAllDataForFreshStart,
      resetDemoData,
    ]
  );

  return <FamilyContext.Provider value={value}>{children}</FamilyContext.Provider>;
}

export function useFamily() {
  const ctx = useContext(FamilyContext);
  if (!ctx) throw new Error('useFamily must be used inside FamilyProvider');
  return ctx;
}
