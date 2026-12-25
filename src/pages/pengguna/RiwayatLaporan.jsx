import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLaporanPengguna } from '../../hooks/useLaporanPengguna'

function badgeKelas(status) {
  const s = status?.toLowerCase()
  if (s?.includes('selesai')) return 'pg-badge--selesai'
  if (s?.includes('diperbaiki') || s?.includes('penanganan') || s?.includes('dalam') || s?.includes('proses')) return 'pg-badge--proses'
  if (s?.includes('ditolak')) return 'pg-badge--ditolak'
  return 'pg-badge--menunggu'
}

function formatTanggal(iso) {
  if (!iso) return '-'
  return new Date(iso).toLocaleDateString('id-ID', {
    day: '2-digit', month: 'long', year: 'numeric',
  })
}

const STATUS_LIST = ['Semua', 'Menunggu verifikasi', 'Diverifikasi', 'Dalam Proses', 'Selesai', 'Ditolak']

function RiwayatLaporan() {
  const navigate = useNavigate()
  const [cari, setCari] = useState('')
  const [filterStatus, setFilterStatus] = useState('Semua')

  const { data, loading, error } = useLaporanPengguna({ limit: 100 })

  const filtered = data.filter(lap => {
    const cocokStatus = filterStatus === 'Semua' || lap.status === filterStatus
    const cocokCari =
      (lap.kode_laporan || '').toLowerCase().includes(cari.toLowerCase()) ||
      (lap.nama_fasilitas || '').toLowerCase().includes(cari.toLowerCase()) ||
      (lap.lokasi_gedung || '').toLowerCase().includes(cari.toLowerCase()) ||
      (lap.detail_lokasi || '').toLowerCase().includes(cari.toLowerCase())
    return cocokStatus && cocokCari
  })

  if (error) {
    return (
      <div className="pg-content">
        <div className="pg-panel">
          <div className="pg-empty"><p style={{ color: '#B91C1C' }}>{error}</p></div>
        </div>
      </div>
    )
  }

  if (!loading && data.length === 0) {
    return (
      <div className="pg-content">
        <div className="pg-panel">
          <div className="pg-empty">
            <p style={{ fontSize: 16, fontWeight: 600, color: '#0F172A', marginBottom: 6 }}>Belum ada laporan yang dibuat.</p>
            <p style={{ fontSize: 13 }}>Mulai laporkan kerusakan fasilitas kampus yang Anda temukan.</p>
            <button className="pg-btn-dark" style={{ marginTop: 8 }} onClick={() => navigate('/pengguna/laporan')}>
              Buat Laporan Pertama
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="pg-content">
      <div className="pg-panel-heading" style={{ marginBottom: 0 }}>
        <div>
          <h2 style={{ margin: '0 0 4px', fontSize: 20, fontWeight: 700, color: '#0F172A' }}>Riwayat Laporan</h2>
          <p style={{ margin: 0, fontSize: 13, color: '#64748B' }}>Semua laporan yang pernah Anda buat</p>
        </div>
        <button className="pg-btn-dark pg-btn-sm" onClick={() => navigate('/pengguna/laporan')}>
          + Buat Laporan
        </button>
      </div>

      {/* Filter */}
      <div className="pg-filter-bar">
        <input
          type="text"
          className="pg-input-search"
          placeholder="Cari ID, nama fasilitas, atau lokasi..."
          value={cari}
          onChange={e => setCari(e.target.value)}
        />
        <select
          className="pg-input-select"
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
        >
          {STATUS_LIST.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <p style={{ margin: '-4px 0 4px', fontSize: 12, color: '#64748B' }}>
        {filtered.length} laporan ditemukan
      </p>

      {filtered.length === 0 ? (
        <div className="pg-panel">
          <div className="pg-empty"><p>Tidak ada laporan yang cocok dengan filter Anda.</p></div>
        </div>
      ) : (
        <div className="pg-panel" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="pg-table-wrap">
            <table className="pg-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Fasilitas</th>
                  <th>Lokasi</th>
                  <th>Tanggal</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(lap => (
                  <tr key={lap.id_laporan}>
                    <td><code>{lap.kode_laporan || `LP-${String(lap.id_laporan).padStart(3, '0')}`}</code></td>
                    <td><strong>{lap.nama_fasilitas}</strong></td>
                    <td><small>{lap.lokasi_gedung} – {lap.detail_lokasi}</small></td>
                    <td><small>{formatTanggal(lap.created_at)}</small></td>
                    <td><span className={`pg-badge ${badgeKelas(lap.status)}`}>{lap.status}</span></td>
                    <td>
                      <button
                        className="pg-btn-outline-sm"
                        onClick={() => navigate('/pengguna/status')}
                      >
                        Lihat Detail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

export default RiwayatLaporan
