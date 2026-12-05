import { useMemo, useState } from 'react';
import { Icon } from '../components/Icons';
import { Modal } from '../components/Modal';
import {
  daysUntil,
  formatDate,
  formatKm,
  formatRupiah,
  offsetDaysISO,
  relativeDueLabel,
  todayISO,
} from '../core/format';
import { useFamily } from '../core/store';

export function VehicleModule() {
  const {
    state,
    addVehicle,
    updateVehicleKm,
    addServiceRecord,
    deleteServiceRecord,
  } = useFamily();

  const [selectedVehId, setSelectedVehId] = useState(state.vehicles[0]?.id || '');
  const [serviceModalOpen, setServiceModalOpen] = useState(false);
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

  const totalCost = records.reduce((sum, r) => sum + (Number(r.cost) || 0), 0);

  function openServiceModal() {
    if (selectedVehicle) {
      setOdometer(String(selectedVehicle.currentKm || ''));
      setNextKm(String((Number(selectedVehicle.currentKm) || 0) + 5000));
    }
    setServiceModalOpen(true);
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
        <div style={{ maxWidth: 560 }}>
          <h1 className="page-title">Service Mobil & Kendaraan</h1>
          <p className="page-desc">
            Catat odometer, riwayat bengkel, dan pengingat otomatis service maupun pajak STNK.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flexShrink: 0 }}>
          <button
            id="btn-add-vehicle"
            type="button"
            className="btn btn-secondary"
            onClick={() => setVehicleModalOpen(true)}
          >
            + Tambah Kendaraan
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

            <div className="stat-card">
              <span className="stat-label">Total Biaya Service</span>
              <span className="stat-value num">{formatRupiah(totalCost)}</span>
              <span className="stat-hint">{records.length} kali service tercatat</span>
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

          {/* Service History */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Riwayat Service — {selectedVehicle.name}</h2>
                <p className="card-subtitle">Semua catatan ganti oli, suku cadang, bengkel, dan biaya</p>
              </div>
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
        </>
      )}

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
