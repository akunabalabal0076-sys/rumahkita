import { useMemo, useState } from 'react';
import { Icon } from '../components/Icons';
import { Modal } from '../components/Modal';
import {
  currentMonthISO,
  daysUntil,
  formatDate,
  formatKm,
  formatRupiah,
  offsetDaysISO,
  relativeDueLabel,
  todayISO,
} from '../core/format';
import { useFamily } from '../core/store';

const FUEL_TYPES = [
  'Pertalite',
  'Pertamax',
  'Pertamax Green 95',
  'Pertamax Turbo',
  'Dexlite',
  'Pertamina Dex',
  'Shell Super',
  'Shell V-Power',
  'BP Ultimate',
  'Listrik / SPKLU',
];

export function VehicleModule() {
  const {
    state,
    addVehicle,
    updateVehicleKm,
    addServiceRecord,
    deleteServiceRecord,
    addFuelRecord,
    deleteFuelRecord,
  } = useFamily();

  const [selectedVehId, setSelectedVehId] = useState(state.vehicles[0]?.id || '');
  const [activeTab, setActiveTab] = useState('fuel');
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [fuelModalOpen, setFuelModalOpen] = useState(false);
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [kmDraft, setKmDraft] = useState('');

  // Service form state
  const [date, setDate] = useState(todayISO());
  const [odometer, setOdometer] = useState('');
  const [workshop, setWorkshop] = useState('');
  const [items, setItems] = useState('');
  const [cost, setCost] = useState('');
  const [nextKm, setNextKm] = useState('');
  const [nextDate, setNextDate] = useState(offsetDaysISO(180));
  const [notes, setNotes] = useState('');

  // Fuel form state
  const [fuelDate, setFuelDate] = useState(todayISO());
  const [fuelType, setFuelType] = useState('Pertamax');
  const [fuelLiters, setFuelLiters] = useState('');
  const [fuelCost, setFuelCost] = useState('');
  const [fuelOdo, setFuelOdo] = useState('');
  const [fuelStation, setFuelStation] = useState('SPBU Pertamina');
  const [fuelNotes, setFuelNotes] = useState('');

  // New vehicle form
  const [vehName, setVehName] = useState('');
  const [vehPlate, setVehPlate] = useState('');
  const [vehKm, setVehKm] = useState('');
  const [vehNextKm, setVehNextKm] = useState('');
  const [vehNextDate, setVehNextDate] = useState(offsetDaysISO(120));
  const [vehTaxDate, setVehTaxDate] = useState('');

  const selectedVehicle =
    state.vehicles.find((v) => v.id === selectedVehId) || state.vehicles[0] || null;

  const records = useMemo(() => {
    if (!selectedVehicle) return [];
    return state.serviceRecords
      .filter((r) => r.vehicleId === selectedVehicle.id)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [state.serviceRecords, selectedVehicle]);

  const fuelLogs = useMemo(() => {
    if (!selectedVehicle) return [];
    return (state.fuelRecords || [])
      .filter((r) => r.vehicleId === selectedVehicle.id)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [state.fuelRecords, selectedVehicle]);

  const monthIso = currentMonthISO();
  const monthFuelLogs = fuelLogs.filter((f) => (f.date || '').startsWith(monthIso));
  const monthFuelCost = monthFuelLogs.reduce((sum, f) => sum + (Number(f.cost) || 0), 0);
  const monthFuelLiters = monthFuelLogs.reduce((sum, f) => sum + (Number(f.liters) || 0), 0);
  const totalFuelCost = fuelLogs.reduce((sum, f) => sum + (Number(f.cost) || 0), 0);
  const totalServiceCost = records.reduce((sum, r) => sum + (Number(r.cost) || 0), 0);

  function openServiceModal() {
    if (selectedVehicle) {
      setOdometer(String(selectedVehicle.currentKm || ''));
      setNextKm(String((Number(selectedVehicle.currentKm) || 0) + 5000));
    }
    setServiceModalOpen(true);
  }

  function openFuelModal() {
    if (selectedVehicle) {
      setFuelOdo(String(selectedVehicle.currentKm || ''));
    }
    setFuelDate(todayISO());
    setFuelCost('');
    setFuelLiters('');
    setFuelNotes('');
    setFuelModalOpen(true);
  }

  function handleSaveService(e) {
    e.preventDefault();
    if (!selectedVehicle || !items.trim()) return;
    addServiceRecord({
      vehicleId: selectedVehicle.id,
      date,
      odometer: Number(odometer) || selectedVehicle.currentKm,
      workshop,
      items,
      cost: Number(cost) || 0,
      nextKm: Number(nextKm) || 0,
      nextDate,
      notes,
    });
    setWorkshop('');
    setItems('');
    setCost('');
    setNotes('');
    setServiceModalOpen(false);
    setActiveTab('service');
  }

  function handleSaveFuel(e) {
    e.preventDefault();
    if (!selectedVehicle || !fuelCost) return;
    addFuelRecord({
      vehicleId: selectedVehicle.id,
      date: fuelDate,
      fuelType,
      liters: Number(fuelLiters) || 0,
      cost: Number(fuelCost) || 0,
      odometer: Number(fuelOdo) || 0,
      station: fuelStation,
      notes: fuelNotes,
    });
    setFuelModalOpen(false);
    setActiveTab('fuel');
  }

  function handleSaveVehicle(e) {
    e.preventDefault();
    if (!vehName.trim()) return;
    addVehicle({
      name: vehName,
      plate: vehPlate,
      currentKm: Number(vehKm) || 0,
      nextServiceKm: Number(vehNextKm) || 0,
      nextServiceDate: vehNextDate,
      taxDueDate: vehTaxDate,
    });
    setVehName('');
    setVehPlate('');
    setVehKm('');
    setVehNextKm('');
    setVehTaxDate('');
    setVehicleModalOpen(false);
  }

  function handleUpdateKm(e) {
    e.preventDefault();
    if (!selectedVehicle || !kmDraft) return;
    updateVehicleKm(selectedVehicle.id, Number(kmDraft));
    setKmDraft('');
  }

  const kmRemaining =
    selectedVehicle && selectedVehicle.nextServiceKm
      ? Number(selectedVehicle.nextServiceKm) - Number(selectedVehicle.currentKm || 0)
      : null;
  const serviceDays = selectedVehicle?.nextServiceDate
    ? daysUntil(selectedVehicle.nextServiceDate)
    : null;
  const needsAttention =
    (kmRemaining !== null && kmRemaining <= 500) || (serviceDays !== null && serviceDays <= 14);

  return (
    <>
      <div className="page-head">
        <div style={{ maxWidth: 540 }}>
          <h1 className="page-title">Kendaraan, Bensin & Service</h1>
          <p className="page-desc">
            Catat pengeluaran bensin, odometer, riwayat service bengkel, dan pengingat otomatis pajak STNK.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flexShrink: 0 }}>
          <button
            id="btn-add-vehicle"
            type="button"
            className="btn btn-secondary"
            onClick={() => setVehicleModalOpen(true)}
          >
            + Kendaraan
          </button>
          <button
            id="btn-add-fuel"
            type="button"
            className="btn btn-secondary"
            onClick={openFuelModal}
            disabled={!selectedVehicle}
          >
            <Icon name="fuel" size={15} />
            Catat Bensin
          </button>
          <button
            id="btn-add-service"
            type="button"
            className="btn btn-primary"
            onClick={openServiceModal}
            disabled={!selectedVehicle}
          >
            <Icon name="wrench" size={15} />
            Catat Service
          </button>
        </div>
      </div>

      {/* Vehicle Selector Strip */}
      {state.vehicles.length > 0 && (
        <div className="chip-row" role="tablist" aria-label="Pilih kendaraan">
          {state.vehicles.map((v) => {
            const isActive = v.id === selectedVehicle?.id;
            return (
              <button
                key={v.id}
                type="button"
                className={`chip ${isActive ? 'is-active' : ''}`}
                onClick={() => setSelectedVehId(v.id)}
              >
                <Icon name="car" size={15} />
                <span>{v.name}</span>
                {v.plate && (
                  <span style={{ opacity: 0.78, fontSize: 12 }}>({v.plate})</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {!selectedVehicle && (
        <section className="card empty-state">
          <div className="empty-state-title">Belum ada kendaraan keluarga</div>
          <p className="empty-state-desc">
            Tambahkan mobil atau motor keluargamu dulu untuk mulai mencatat pengeluaran bensin, odometer KM, service bengkel, dan pengingat pajak STNK.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setVehicleModalOpen(true)}
          >
            <Icon name="plus" size={15} />
            Tambah Kendaraan Pertama
          </button>
        </section>
      )}

      {selectedVehicle && (
        <>
          {needsAttention && (
            <div className="reminder-strip">
              <Icon name="bell" size={18} />
              <span>
                <strong>{selectedVehicle.name}</strong> sudah dekat jadwal service!{' '}
                {kmRemaining !== null && (
                  <>
                    Target KM: <strong>{formatKm(selectedVehicle.nextServiceKm)}</strong> (
                    {kmRemaining <= 0
                      ? `lewat ${formatKm(Math.abs(kmRemaining))}`
                      : `sisa ${formatKm(kmRemaining)}`}
                    ).{' '}
                  </>
                )}
                {selectedVehicle.nextServiceDate && (
                  <>Jadwal tanggal: <strong>{relativeDueLabel(selectedVehicle.nextServiceDate)}</strong>.</>
                )}
              </span>
            </div>
          )}

          {/* Vehicle Key Metrics */}
          <div className="grid-4">
            <div className="stat-card">
              <span className="stat-label">Kilometer Saat Ini</span>
              <span className="stat-value num">{formatKm(selectedVehicle.currentKm)}</span>
              <span className="stat-hint">{selectedVehicle.plate || 'Kendaraan keluarga'}</span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Bensin Bulan Ini</span>
              <span className="stat-value num">{formatRupiah(monthFuelCost)}</span>
              <span className="stat-hint num">
                {monthFuelLogs.length}x isi
                {monthFuelLiters > 0 ? ` • ${Number(monthFuelLiters.toFixed(1))} L` : ''}
              </span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Target Service Berikutnya</span>
              <span className="stat-value num">
                {selectedVehicle.nextServiceKm ? formatKm(selectedVehicle.nextServiceKm) : '-'}
              </span>
              <span className="stat-hint">
                {selectedVehicle.nextServiceDate
                  ? relativeDueLabel(selectedVehicle.nextServiceDate)
                  : 'Belum dijadwalkan'}
              </span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Jatuh Tempo Pajak STNK</span>
              <span className="stat-value num" style={{ fontSize: 19 }}>
                {selectedVehicle.taxDueDate ? formatDate(selectedVehicle.taxDueDate) : '-'}
              </span>
              <span className="stat-hint num">
                {selectedVehicle.taxDueDate
                  ? (() => {
                      const d = daysUntil(selectedVehicle.taxDueDate);
                      if (d < 0) return `Terlewat ${Math.abs(d)} hari`;
                      if (d === 0) return 'Jatuh tempo hari ini';
                      return `${d} hari lagi`;
                    })()
                  : 'Belum diisi'}
              </span>
            </div>
          </div>

          {/* Quick Update Odometer */}
          <form
            className="card card-compact"
            onSubmit={handleUpdateKm}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Perbarui Odometer Cepat</div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                Masukkan angka KM terbaru supaya pengingat service otomatis tetap akurat.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                id="input-update-km"
                type="number"
                min="0"
                className="input num"
                style={{ width: 150 }}
                placeholder={String(selectedVehicle.currentKm)}
                value={kmDraft}
                onChange={(e) => setKmDraft(e.target.value)}
              />
              <button type="submit" className="btn btn-secondary btn-sm">
                Simpan KM
              </button>
            </div>
          </form>

          {/* Tabs: Riwayat Bensin vs Riwayat Service */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div className="tabs" role="tablist">
              <button
                id="tab-vehicle-fuel"
                type="button"
                className={`tab-btn ${activeTab === 'fuel' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('fuel')}
              >
                Pengeluaran Bensin ({fuelLogs.length})
              </button>
              <button
                id="tab-vehicle-service"
                type="button"
                className={`tab-btn ${activeTab === 'service' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('service')}
              >
                Riwayat Service ({records.length})
              </button>
            </div>
            <span className="num" style={{ fontSize: 13, color: 'var(--ink-secondary)', fontWeight: 600 }}>
              {activeTab === 'fuel'
                ? `Total bensin tercatat: ${formatRupiah(totalFuelCost)}`
                : `Total service tercatat: ${formatRupiah(totalServiceCost)}`}
            </span>
          </div>

          {activeTab === 'fuel' && (
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Pengeluaran Bensin — {selectedVehicle.name}</h2>
                  <p className="card-subtitle">
                    Setiap pengisian BBM otomatis masuk ke Ringkasan Pengeluaran Bulanan
                  </p>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={openFuelModal}>
                  <Icon name="fuel" size={14} />
                  + Isi Bensin
                </button>
              </div>

              {fuelLogs.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-title">Belum ada catatan bensin</div>
                  <p className="empty-state-desc">
                    Catat setiap isi BBM agar biaya bahan bakar bulanan kendaraan keluarga terpantau jelas.
                  </p>
                  <button type="button" className="btn btn-primary btn-sm" onClick={openFuelModal}>
                    Catat Isi Bensin Pertama
                  </button>
                </div>
              ) : (
                <div className="item-list">
                  {fuelLogs.map((log) => {
                    const pricePerLiter =
                      Number(log.liters) > 0 && Number(log.cost) > 0
                        ? Math.round(Number(log.cost) / Number(log.liters))
                        : 0;
                    return (
                      <article key={log.id} className="list-row">
                        <div className="row-main">
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <span className="badge badge-teal">{log.fuelType}</span>
                            <span className="row-title">
                              {log.station || 'Isi BBM'}
                              {Number(log.liters) > 0 ? ` • ${log.liters} liter` : ''}
                            </span>
                          </div>
                          <div className="row-meta">
                            <span className="num">{formatDate(log.date)}</span>
                            {log.odometer > 0 && <span className="num">• {formatKm(log.odometer)}</span>}
                            {pricePerLiter > 0 && (
                              <span className="num">• ~{formatRupiah(pricePerLiter)}/L</span>
                            )}
                          </div>
                          {log.notes && (
                            <p style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 4 }}>
                              {log.notes}
                            </p>
                          )}
                        </div>
                        <div className="row-end" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <span className="row-amount num">{formatRupiah(log.cost)}</span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon"
                            onClick={() => deleteFuelRecord(log.id)}
                            title="Hapus catatan bensin"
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

          {activeTab === 'service' && (
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Riwayat Service — {selectedVehicle.name}</h2>
                  <p className="card-subtitle">Semua catatan ganti oli, suku cadang, bengkel, dan biaya</p>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={openServiceModal}>
                  <Icon name="wrench" size={14} />
                  + Catat Service
                </button>
              </div>

              {records.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-title">Belum ada riwayat service</div>
                  <p className="empty-state-desc">
                    Catat service pertama agar keluarga tahu kapan terakhir ganti oli dan cek rem.
                  </p>
                  <button type="button" className="btn btn-primary btn-sm" onClick={openServiceModal}>
                    Catat Service Pertama
                  </button>
                </div>
              ) : (
                <div className="item-list">
                  {records.map((rec) => (
                    <article key={rec.id} className="list-row">
                      <div className="row-main">
                        <div className="row-title">{rec.items}</div>
                        <div className="row-meta">
                          <span className="badge badge-teal num">{formatDate(rec.date)}</span>
                          {rec.odometer > 0 && <span className="num">{formatKm(rec.odometer)}</span>}
                          {rec.workshop && <span>• {rec.workshop}</span>}
                        </div>
                        {rec.notes && (
                          <p style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 6 }}>
                            Catatan: {rec.notes}
                          </p>
                        )}
                        {(rec.nextKm > 0 || rec.nextDate) && (
                          <div className="row-meta" style={{ marginTop: 6 }}>
                            <span className="badge badge-amber num">
                              Service berikutnya: {rec.nextKm ? formatKm(rec.nextKm) : ''}{' '}
                              {rec.nextDate ? `(${formatDate(rec.nextDate)})` : ''}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="row-end">
                        <span className="row-amount num">{formatRupiah(rec.cost)}</span>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => deleteServiceRecord(rec.id)}
                          title="Hapus catatan service"
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}

      {/* Modal Catat Bensin */}
      <Modal
        open={fuelModalOpen}
        title={`Catat Pengeluaran Bensin — ${selectedVehicle?.name || ''}`}
        onClose={() => setFuelModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleSaveFuel}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="fuel-date">Tanggal isi</label>
              <input
                id="fuel-date"
                type="date"
                className="input"
                value={fuelDate}
                onChange={(e) => setFuelDate(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="fuel-type">Jenis BBM</label>
              <select
                id="fuel-type"
                className="select"
                value={fuelType}
                onChange={(e) => setFuelType(e.target.value)}
              >
                {FUEL_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="fuel-cost">Total biaya (Rp)</label>
              <input
                id="fuel-cost"
                type="number"
                min="0"
                className="input num"
                placeholder="300000"
                value={fuelCost}
                onChange={(e) => setFuelCost(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="fuel-liters">Jumlah liter (opsional)</label>
              <input
                id="fuel-liters"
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

          <div className="form-grid">
            <div className="field">
              <label htmlFor="fuel-odo">Odometer saat isi (km, opsional)</label>
              <input
                id="fuel-odo"
                type="number"
                min="0"
                className="input num"
                placeholder="45000"
                value={fuelOdo}
                onChange={(e) => setFuelOdo(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="fuel-station">SPBU / Lokasi</label>
              <input
                id="fuel-station"
                className="input"
                placeholder="SPBU Pertamina / Shell..."
                value={fuelStation}
                onChange={(e) => setFuelStation(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="fuel-notes">Catatan (opsional)</label>
            <input
              id="fuel-notes"
              className="input"
              placeholder="Misal: Full tank sebelum ke luar kota"
              value={fuelNotes}
              onChange={(e) => setFuelNotes(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary">
            Simpan Pengeluaran Bensin
          </button>
        </form>
      </Modal>

      {/* Modal Catat Service */}
      <Modal
        open={serviceModalOpen}
        title={`Catat Service — ${selectedVehicle?.name || ''}`}
        onClose={() => setServiceModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleSaveService}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="srv-date">Tanggal service</label>
              <input
                id="srv-date"
                type="date"
                className="input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="srv-odo">Odometer saat service (km)</label>
              <input
                id="srv-odo"
                type="number"
                min="0"
                className="input num"
                placeholder="45000"
                value={odometer}
                onChange={(e) => setOdometer(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="srv-workshop">Nama bengkel</label>
              <input
                id="srv-workshop"
                className="input"
                placeholder="Auto2000 / Bengkel langganan"
                value={workshop}
                onChange={(e) => setWorkshop(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="srv-cost">Total biaya (Rp)</label>
              <input
                id="srv-cost"
                type="number"
                min="0"
                className="input num"
                placeholder="850000"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="srv-items">Pekerjaan / komponen yang diganti</label>
            <textarea
              id="srv-items"
              className="textarea"
              placeholder="Ganti oli mesin, filter oli, balancing spooring, cek AC..."
              value={items}
              onChange={(e) => setItems(e.target.value)}
              required
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="srv-next-km">Pengingat KM berikutnya</label>
              <input
                id="srv-next-km"
                type="number"
                min="0"
                className="input num"
                placeholder="50000"
                value={nextKm}
                onChange={(e) => setNextKm(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="srv-next-date">Pengingat tanggal berikutnya</label>
              <input
                id="srv-next-date"
                type="date"
                className="input"
                value={nextDate}
                onChange={(e) => setNextDate(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="srv-notes">Catatan mekanik (opsional)</label>
            <input
              id="srv-notes"
              className="input"
              placeholder="Misal: aki mulai lemah, cek lagi bulan depan"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary">
            Simpan Riwayat Service
          </button>
        </form>
      </Modal>

      {/* Modal Tambah Kendaraan */}
      <Modal
        open={vehicleModalOpen}
        title="Tambah Kendaraan Keluarga"
        onClose={() => setVehicleModalOpen(false)}
      >
        <form className="form-stack" onSubmit={handleSaveVehicle}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="veh-name">Nama kendaraan</label>
              <input
                id="veh-name"
                className="input"
                placeholder="Contoh: Honda Brio / Yamaha NMAX"
                value={vehName}
                onChange={(e) => setVehName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="veh-plate">Plat nomor</label>
              <input
                id="veh-plate"
                className="input"
                placeholder="B 1234 XYZ"
                value={vehPlate}
                onChange={(e) => setVehPlate(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="veh-km">Kilometer sekarang</label>
              <input
                id="veh-km"
                type="number"
                min="0"
                className="input num"
                placeholder="15000"
                value={vehKm}
                onChange={(e) => setVehKm(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="veh-next-km">Target KM service berikutnya</label>
              <input
                id="veh-next-km"
                type="number"
                min="0"
                className="input num"
                placeholder="20000"
                value={vehNextKm}
                onChange={(e) => setVehNextKm(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="veh-next-date">Tanggal service berikutnya</label>
              <input
                id="veh-next-date"
                type="date"
                className="input"
                value={vehNextDate}
                onChange={(e) => setVehNextDate(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="veh-tax-date">Jatuh tempo pajak STNK</label>
              <input
                id="veh-tax-date"
                type="date"
                className="input"
                value={vehTaxDate}
                onChange={(e) => setVehTaxDate(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary">
            Simpan Kendaraan
          </button>
        </form>
      </Modal>
    </>
  );
}
