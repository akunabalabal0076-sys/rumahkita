import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { currentMonthISO, daysUntil, todayISO, uid } from './format';
import { createSeedState } from './seedData';
import { defaultStorage } from './storage';

const FamilyContext = createContext(null);

function loadInitialState() {
  const saved = defaultStorage.load();
  if (saved && Array.isArray(saved.members) && saved.members.length > 0) {
    const seed = createSeedState();
    return {
      ...seed,
      ...saved,
      enabledModules: { ...seed.enabledModules, ...(saved.enabledModules || {}) },
      customModules: Array.isArray(saved.customModules) ? saved.customModules : [],
    };
  }
  return createSeedState();
}

export function FamilyProvider({ children }) {
  const [state, setState] = useState(loadInitialState);
  const [activeRoute, setActiveRoute] = useState('home');
  const [toast, setToast] = useState(null);

  useEffect(() => {
    defaultStorage.save(state);
  }, [state]);

  const notify = useCallback((message) => {
    setToast({ id: Date.now(), message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const activeMember = useMemo(
    () => state.members.find((m) => m.id === state.activeMemberId) || state.members[0],
    [state.members, state.activeMemberId]
  );

  const memberById = useCallback(
    (id) => state.members.find((m) => m.id === id) || null,
    [state.members]
  );

  const updateState = useCallback((updater) => {
    setState((prev) => (typeof updater === 'function' ? updater(prev) : { ...prev, ...updater }));
  }, []);

  // --- Member actions ---
  const setActiveMember = useCallback((id) => {
    updateState({ activeMemberId: id });
  }, [updateState]);

  const addMember = useCallback((member) => {
    const newMember = {
      id: uid('mem'),
      name: member.name.trim(),
      role: member.role || 'child',
      avatar: member.avatar || '🙂',
      color: member.color || '#245947',
      tint: member.tint || '#E7F2ED',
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
      const next = prev.members.filter((m) => m.id !== id);
      return {
        ...prev,
        members: next,
        activeMemberId: prev.activeMemberId === id ? next[0].id : prev.activeMemberId,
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
      authorId: post.authorId || state.activeMemberId,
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
  }, [state.activeMemberId, updateState, notify]);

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
      createdBy: state.activeMemberId,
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
  }, [state.activeMemberId, updateState, notify]);

  const deleteServiceRecord = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      serviceRecords: prev.serviceRecords.filter((r) => r.id !== id),
    }));
    notify('Riwayat service dihapus');
  }, [updateState, notify]);

  // --- Shopping & Shared Checklist ---
  const addChecklistItem = useCallback((item) => {
    const entry = {
      id: uid('chk'),
      name: item.name.trim(),
      qty: (item.qty || '1').trim(),
      category: item.category || 'Dapur',
      estPrice: Number(item.estPrice) || 0,
      addedBy: item.addedBy || state.activeMemberId,
      checked: false,
    };
    updateState((prev) => ({
      ...prev,
      shoppingChecklist: [entry, ...prev.shoppingChecklist],
    }));
    notify(`"${entry.name}" masuk daftar belanja`);
  }, [state.activeMemberId, updateState, notify]);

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
    const entry = {
      id: uid('shop'),
      date: log.date || todayISO(),
      store: (log.store || 'Belanja Harian').trim(),
      category: log.category || 'Belanja Harian',
      itemsSummary: (log.itemsSummary || '').trim(),
      total: Number(log.total) || 0,
      buyerId: log.buyerId || state.activeMemberId,
    };
    updateState((prev) => ({
      ...prev,
      shoppingLogs: [entry, ...prev.shoppingLogs],
      shoppingChecklist: clearChecked
        ? prev.shoppingChecklist.filter((c) => !c.checked)
        : prev.shoppingChecklist,
    }));
    notify('Catatan belanja tersimpan');
  }, [state.activeMemberId, updateState, notify]);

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
      requestedBy: meal.requestedBy || state.activeMemberId || 'all',
      ingredients: (meal.ingredients || '').trim(),
      note: (meal.note || '').trim(),
    };
    updateState((prev) => ({
      ...prev,
      mealPlans: [...(prev.mealPlans || []), entry],
    }));
    notify(`Menu "${entry.name}" ditambahkan`);
  }, [state.activeMemberId, updateState, notify]);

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
      requestedBy: idea.requestedBy || state.activeMemberId || 'all',
      ingredients: (idea.ingredients || '').trim(),
      note: (idea.note || '').trim(),
    };
    updateState((prev) => ({
      ...prev,
      mealIdeas: [entry, ...(prev.mealIdeas || [])],
    }));
    notify(`Ide menu "${entry.name}" tersimpan`);
  }, [state.activeMemberId, updateState, notify]);

  const deleteMealIdea = useCallback((id) => {
    updateState((prev) => ({
      ...prev,
      mealIdeas: (prev.mealIdeas || []).filter((i) => i.id !== id),
    }));
    notify('Ide menu dihapus');
  }, [updateState, notify]);

  const sendIngredientsToShopping = useCallback((ingredientsText, mealName) => {
    const parts = (ingredientsText || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    let addedCount = 0;
    updateState((prev) => {
      const existingNames = new Set(
        (prev.shoppingChecklist || [])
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
            addedBy: state.activeMemberId,
            checked: false,
          });
        }
      });
      addedCount = newItems.length;
      if (newItems.length === 0) return prev;
      return {
        ...prev,
        shoppingChecklist: [...newItems, ...(prev.shoppingChecklist || [])],
      };
    });

    if (addedCount > 0) {
      notify(`${addedCount} bahan "${mealName}" masuk Checklist Belanja`);
    } else {
      notify('Semua bahan sudah ada di Checklist Belanja');
    }
  }, [state.activeMemberId, updateState, notify]);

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
      memberId: item.memberId || state.activeMemberId,
      done: false,
    };
    updateState((prev) => ({
      ...prev,
      customModules: (prev.customModules || []).map((m) =>
        m.id === customId ? { ...m, items: [entry, ...(m.items || [])] } : m
      ),
    }));
    notify('Catatan tersimpan');
  }, [state.activeMemberId, updateState, notify]);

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
    const seed = createSeedState();
    setState({
      ...seed,
      ...nextData,
      enabledModules: { ...seed.enabledModules, ...(nextData.enabledModules || {}) },
      customModules: Array.isArray(nextData.customModules) ? nextData.customModules : [],
    });
    notify('Data cadangan berhasil dipulihkan');
  }, [notify]);

  const resetDemoData = useCallback(() => {
    setState(createSeedState());
    setActiveRoute('home');
    notify('Data contoh keluarga dimuat ulang');
  }, [notify]);

  // --- Cross-module Aggregations ---
  const urgentAlerts = useMemo(() => {
    const alerts = [];

    // 1) Board reminders due within 3 days or overdue
    if (state.enabledModules?.board !== false) {
      state.boardPosts
        .filter((p) => !p.done && (p.pinned || (p.dueDate && daysUntil(p.dueDate) <= 3)))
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

    // 2) Vehicle service alerts (<= 14 days OR <= 500 km left)
    if (state.enabledModules?.vehicle !== false) {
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

    // 3) Custom module items with upcoming dueDate
    (state.customModules || [])
      .filter((m) => m.enabled !== false && m.hasDueDate)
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
  }, [state]);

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
      memberById,
      toast,
      notify,
      urgentAlerts,
      getMonthlyExpenseSummary,
      setActiveMember,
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
      sendIngredientsToShopping,
      toggleModuleEnabled,
      createCustomModule,
      toggleCustomModuleEnabled,
      deleteCustomModule,
      addCustomModuleItem,
      toggleCustomItemDone,
      deleteCustomItem,
      updateFamilySettings,
      importFullState,
      resetDemoData,
    }),
    [
      state,
      activeRoute,
      activeMember,
      memberById,
      toast,
      notify,
      urgentAlerts,
      getMonthlyExpenseSummary,
      setActiveMember,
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
      sendIngredientsToShopping,
      toggleModuleEnabled,
      createCustomModule,
      toggleCustomModuleEnabled,
      deleteCustomModule,
      addCustomModuleItem,
      toggleCustomItemDone,
      deleteCustomItem,
      updateFamilySettings,
      importFullState,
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
