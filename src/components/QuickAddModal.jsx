import { useState } from 'react';
import { todayISO } from '../core/format';
import { useFamily } from '../core/store';
import { Modal } from './Modal';

export function QuickAddModal({ open, onClose, initialTab = 'reminder' }) {
  const {
    state,
    activeMember,
    isChild,
    addBoardPost,
    addChecklistItem,
    addSnackLog,
    addServiceRecord,
    addFuelRecord,
  } = useFamily();

  const safeInitialTab = isChild && initialTab === 'service' ? 'reminder' : initialTab;
  const [tab, setTab] = useState(safeInitialTab);

  // Reminder form
  const [remTitle, setRemTitle] = useState('');
  const [remTarget, setRemTarget] = useState('all');
  const [remDue, setRemDue] = useState(todayISO());
  const [remPinned, setRemPinned] = useState(true);

  // Shopping checklist form
  const [shopName, setShopName] = useState('');
  const [shopQty, setShopQty] = useState('1');
  const [shopCat, setShopCat] = useState('Dapur');
  const [shopEst, setShopEst] = useState('');

  // Snack form
  const children = state.members.filter((m) => m.role === 'child');
  const defaultChildId =
    activeMember?.role === 'child' ? activeMember.id : children[0]?.id || state.members[0]?.id;
  const [snackChild, setSnackChild] = useState(defaultChildId);
  const [snackItem, setSnackItem] = useState('');
  const [snackAmount, setSnackAmount] = useState('');

  // Vehicle (Fuel / Service) form
  const [vehMode, setVehMode] = useState('fuel');
  const [vehId, setVehId] = useState(state.vehicles[0]?.id || '');
  const [fuelType, setFuelType] = useState('Pertamax');
  const [fuelLiters, setFuelLiters] = useState('');
  const [srvItems, setSrvItems] = useState('');
  const [srvKm, setSrvKm] = useState('');
  const [srvCost, setSrvCost] = useState('');

  function resetAndClose() {
    setRemTitle('');
    setShopName('');
    setShopEst('');
    setSnackItem('');
    setSnackAmount('');
    setFuelLiters('');
    setSrvItems('');
    setSrvKm('');
    setSrvCost('');
    onClose();
  }

  function handleReminderSubmit(e) {
    e.preventDefault();
    if (!remTitle.trim()) return;
    addBoardPost({
      type: 'reminder',
      title: remTitle,
      targetId: remTarget,
      dueDate: remDue,
      pinned: remPinned,
      category: 'Pengingat',
    });
    resetAndClose();
  }

  function handleShopSubmit(e) {
    e.preventDefault();
    if (!shopName.trim()) return;
    addChecklistItem({
      name: shopName,
      qty: shopQty,
      category: shopCat,
      estPrice: Number(shopEst) || 0,
    });
    resetAndClose();
  }

  function handleSnackSubmit(e) {
    e.preventDefault();
    if (!snackItem.trim() || !snackAmount) return;
    addSnackLog({
      memberId: isChild ? activeMember.id : snackChild || defaultChildId,
      item: snackItem,
      amount: Number(snackAmount) || 0,
      category: 'Camilan',
    });
    resetAndClose();
  }

  function handleServiceSubmit(e) {
    e.preventDefault();
    const targetVeh = vehId || state.vehicles[0]?.id;
    if (!targetVeh) return;
    if (vehMode === 'fuel') {
      if (!srvCost) return;
      addFuelRecord({
        vehicleId: targetVeh,
        fuelType,
        liters: Number(fuelLiters) || 0,
        odometer: Number(srvKm) || 0,
        cost: Number(srvCost) || 0,
        date: todayISO(),
      });
    } else {
      if (!srvItems.trim()) return;
      addServiceRecord({
        vehicleId: targetVeh,
        items: srvItems,
        odometer: Number(srvKm) || 0,
        cost: Number(srvCost) || 0,
        date: todayISO(),
      });
    }
    resetAndClose();
  }

  return (
    <Modal open={open} title="Catat Cepat Keluarga" onClose={onClose}>
      <div className="form-stack">
        <div className="tabs" role="tablist" aria-label="Pilih jenis catatan cepat" style={{ width: '100%', justifyContent: 'space-between' }}>
          <button
            type="button"
            className={`tab-btn ${tab === 'reminder' ? 'is-active' : ''}`}
            onClick={() => setTab('reminder')}
          >
            Pengingat
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'shopping' ? 'is-active' : ''}`}
            onClick={() => setTab('shopping')}
          >
            Titip Belanja
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'snack' ? 'is-active' : ''}`}
            onClick={() => setTab('snack')}
          >
            Jajan Anak
          </button>
          {!isChild && (
            <button
              type="button"
              className={`tab-btn ${tab === 'service' ? 'is-active' : ''}`}
              onClick={() => setTab('service')}
            >
              Kendaraan
            </button>
          )}
        </div>

        {tab === 'reminder' && (
          <form className="form-stack" onSubmit={handleReminderSubmit}>
            <div className="field">
              <label htmlFor="qa-rem-title">Apa yang perlu diingatkan?</label>
              <input
                id="qa-rem-title"
                className="input"
                placeholder="Contoh: Bawa payung, beli galon, bayar WiFi..."
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                required
              />
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="qa-rem-target">Untuk siapa?</label>
                <select
                  id="qa-rem-target"
                  className="select"
                  value={remTarget}
                  onChange={(e) => setRemTarget(e.target.value)}
                >
                  <option value="all">Semua Keluarga</option>
                  {state.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.avatar} {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="qa-rem-due">Tanggal</label>
                <input
                  id="qa-rem-due"
                  type="date"
                  className="input"
                  value={remDue}
                  onChange={(e) => setRemDue(e.target.value)}
                />
              </div>
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={remPinned}
                onChange={(e) => setRemPinned(e.target.checked)}
              />
              Sematkan di Beranda biar nggak lupa
            </label>
            <button type="submit" className="btn btn-primary">
              Simpan Pengingat
            </button>
          </form>
        )}

        {tab === 'shopping' && (
          <form className="form-stack" onSubmit={handleShopSubmit}>
            <div className="field">
              <label htmlFor="qa-shop-name">Nama barang yang dibutuhkan</label>
              <input
                id="qa-shop-name"
                className="input"
                placeholder="Contoh: Susu UHT, minyak goreng, buah apel..."
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                required
              />
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="qa-shop-qty">Jumlah</label>
                <input
                  id="qa-shop-qty"
                  className="input"
                  placeholder="1 kg / 2 pcs"
                  value={shopQty}
                  onChange={(e) => setShopQty(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="qa-shop-cat">Kategori</label>
                <select
                  id="qa-shop-cat"
                  className="select"
                  value={shopCat}
                  onChange={(e) => setShopCat(e.target.value)}
                >
                  <option>Dapur</option>
                  <option>Sayur & Buah</option>
                  <option>Minuman</option>
                  <option>Rumah Tangga</option>
                  <option>Lainnya</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="qa-shop-est">Perkiraan harga (opsional, Rp)</label>
              <input
                id="qa-shop-est"
                type="number"
                min="0"
                className="input"
                placeholder="25000"
                value={shopEst}
                onChange={(e) => setShopEst(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Masukkan ke Checklist Belanja
            </button>
          </form>
        )}

        {tab === 'snack' && (
          <form className="form-stack" onSubmit={handleSnackSubmit}>
            <div className="field">
              <label htmlFor="qa-snack-child">Siapa yang jajan?</label>
              <select
                id="qa-snack-child"
                className="select"
                value={snackChild || defaultChildId}
                onChange={(e) => setSnackChild(e.target.value)}
              >
                {(children.length > 0 ? children : state.members).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.avatar} {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="qa-snack-item">Jajan apa?</label>
                <input
                  id="qa-snack-item"
                  className="input"
                  placeholder="Es krim, cilok, bakso..."
                  value={snackItem}
                  onChange={(e) => setSnackItem(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="qa-snack-amt">Nominal (Rp)</label>
                <input
                  id="qa-snack-amt"
                  type="number"
                  min="0"
                  className="input"
                  placeholder="10000"
                  value={snackAmount}
                  onChange={(e) => setSnackAmount(e.target.value)}
                  required
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary">
              Simpan Catatan Jajan
            </button>
          </form>
        )}

        {tab === 'service' && (
          <form className="form-stack" onSubmit={handleServiceSubmit}>
            <div className="chip-row">
              <button
                type="button"
                className={`chip ${vehMode === 'fuel' ? 'is-active' : ''}`}
                onClick={() => setVehMode('fuel')}
              >
                Isi Bensin
              </button>
              <button
                type="button"
                className={`chip ${vehMode === 'service' ? 'is-active' : ''}`}
                onClick={() => setVehMode('service')}
              >
                Service Bengkel
              </button>
            </div>

            <div className="field">
              <label htmlFor="qa-srv-veh">Kendaraan</label>
              {state.vehicles.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--ink-secondary)', padding: '8px 12px', background: 'var(--bg-canvas)', borderRadius: 10 }}>
                  Belum ada kendaraan. Tambahkan mobil/motor dulu di menu <strong>Kendaraan & Bensin</strong>.
                </div>
              ) : (
                <select
                  id="qa-srv-veh"
                  className="select"
                  value={vehId || state.vehicles[0]?.id || ''}
                  onChange={(e) => setVehId(e.target.value)}
                >
                  {state.vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.plate})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {vehMode === 'fuel' ? (
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="qa-fuel-type">Jenis BBM</label>
                  <select
                    id="qa-fuel-type"
                    className="select"
                    value={fuelType}
                    onChange={(e) => setFuelType(e.target.value)}
                  >
                    <option>Pertalite</option>
                    <option>Pertamax</option>
                    <option>Pertamax Turbo</option>
                    <option>Dexlite</option>
                    <option>Shell Super</option>
                    <option>Listrik / SPKLU</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="qa-fuel-liters">Liter (opsional)</label>
                  <input
                    id="qa-fuel-liters"
                    type="number"
                    min="0"
                    step="0.1"
                    className="input num"
                    placeholder="25"
                    value={fuelLiters}
                    onChange={(e) => setFuelLiters(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="field">
                <label htmlFor="qa-srv-items">Apa yang diservice?</label>
                <input
                  id="qa-srv-items"
                  className="input"
                  placeholder="Ganti oli, tune up, cek rem..."
                  value={srvItems}
                  onChange={(e) => setSrvItems(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="form-grid">
              <div className="field">
                <label htmlFor="qa-srv-km">Odometer (km)</label>
                <input
                  id="qa-srv-km"
                  type="number"
                  min="0"
                  className="input num"
                  placeholder="45000"
                  value={srvKm}
                  onChange={(e) => setSrvKm(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="qa-srv-cost">Biaya (Rp)</label>
                <input
                  id="qa-srv-cost"
                  type="number"
                  min="0"
                  className="input num"
                  placeholder={vehMode === 'fuel' ? '300000' : '650000'}
                  value={srvCost}
                  onChange={(e) => setSrvCost(e.target.value)}
                  required={vehMode === 'fuel'}
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary">
              {vehMode === 'fuel' ? 'Simpan Pengeluaran Bensin' : 'Simpan Service'}
            </button>
          </form>
        )}
      </div>
    </Modal>
  );
}
