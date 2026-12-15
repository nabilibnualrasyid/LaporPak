import { useNavigate } from 'react-router-dom'
import { useLaporanPengguna } from '../../hooks/useLaporanPengguna'

function IconPlusCircle() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="16" />
      <line x1="8" y1="12" x2="16" y2="12" />
    </svg>
  )
}

function IconActivity() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  )
}

function IconHistory() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="12 8 12 12 14 14" />
      <path d="M3.05 11a9 9 0 1 0 .5-4.5L1 4v6h6" />
    </svg>
  )
}

function formatTanggal(iso) {
  if (!iso) return '-'
  return new Date(iso).toLocaleDateString('id-ID', {
    day: '2-digit', month: 'long', year: 'numeric',
  })
}

function labelStatus(status) {
  const s = status?.toLowerCase() || ''
  if (s.includes('selesai')) return 'selesai'
  if (s.includes('proses') || s.includes('diperbaiki') || s.includes('penanganan') || s.includes('dalam')) return 'proses'
  return 'menunggu'
}

function PenggunaDashboard() {
  const navigate = useNavigate()

  const nama      = sessionStorage.getItem('pelapor_nama')      || 'Pengguna'
  const kategori  = sessionStorage.getItem('pelapor_kategori')  || ''

  // Ambil max 5 laporan terbaru untuk tabel, dan total untuk statistik
  const { data: semuaLaporan, loading, error } = useLaporanPengguna({ limit: 100 })

  const total    = semuaLaporan.length
  const diproses = semuaLaporan.filter(l => {
    const s = l.status?.toLowerCase() || ''
    return s.includes('penanganan') || s.includes('diperbaiki') || s.includes('dalam')
  }).length
  const selesai  = semuaLaporan.filter(l => l.status?.toLowerCase().includes('selesai')).length

  const aksesMenu = [
    { icon: <IconPlusCircle />, label: 'Buat Laporan',    to: '/pengguna/laporan',  warna: '#1F6678' },
    { icon: <IconActivity />,   label: 'Status Laporan',  to: '/pengguna/status',   warna: '#287C91' },
    { icon: <IconHistory />,    label: 'Riwayat Laporan', to: '/pengguna/riwayat',  warna: '#1F6678' },
  ]

  return (
    <div className="pg-content">
      {/* Hero card */}
      <div className="pg-welcome">
        <div className="pg-welcome-text">
          <p className="pg-welcome-label">SELAMAT DATANG{kategori ? ` · ${kategori.toUpperCase()}` : ''}</p>
          <h2>Halo, {nama}!</h2>
          <span>
            Selamat datang di LaporPak. Laporkan kerusakan fasilitas kampus
            dan pantau proses penanganannya.
          </span>
        </div>
        <div className="pg-welcome-icon">▤</div>
      </div>

      {/* Statistik — dari MySQL */}
      <div className="pg-stat-grid">
        <div className="pg-stat-card">
          <div className="pg-stat-top">
            <span>Total Laporan</span>
            <span className="pg-stat-icon">▤</span>
          </div>
          <strong>{loading ? '…' : total}</strong>
          <small>Semua laporan Anda</small>
        </div>
        <div className="pg-stat-card">
          <div className="pg-stat-top">
            <span>Sedang Diproses</span>
            <span className="pg-stat-icon">↗</span>
          </div>
          <strong>{loading ? '…' : diproses}</strong>
          <small>Dalam penanganan</small>
        </div>
        <div className="pg-stat-card">
          <div className="pg-stat-top">
            <span>Selesai</span>
            <span className="pg-stat-icon">✓</span>
          </div>
          <strong>{loading ? '…' : selesai}</strong>
          <small>Perbaikan selesai</small>
        </div>
      </div>

      {/* Hero CTA */}
      <div className="pg-cta-card">
        <div>
          <h3>Menemukan Fasilitas yang Rusak?</h3>
          <p>Bantu menjaga fasilitas kampus dengan melaporkan kerusakan yang Anda temukan.</p>
        </div>
        <button className="pg-btn-primary" onClick={() => navigate('/pengguna/laporan')}>
          <IconPlusCircle /> Buat Laporan
        </button>
      </div>

      {/* Akses cepat */}
      <div className="pg-panel">
        <div className="pg-panel-heading">
          <h2>Akses Cepat</h2>
        </div>
        <div className="pg-akses-grid">
          {aksesMenu.map((item) => (
            <button
              key={item.label}
              className="pg-akses-card"
              onClick={() => navigate(item.to)}
            >
              <span className="pg-akses-icon" style={{ background: item.warna + '18', color: item.warna }}>
                {item.icon}
              </span>
              <span className="pg-akses-label">{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Laporan terbaru — dari MySQL */}
      <div className="pg-panel">
        <div className="pg-panel-heading">
          <h2>Laporan Terbaru</h2>
          {semuaLaporan.length > 0 && (
            <button className="pg-btn-link" onClick={() => navigate('/pengguna/riwayat')}>
              Lihat semua →
            </button>
          )}
        </div>

        {error && (
          <p style={{ color: '#B91C1C', fontSize: 13, margin: 0 }}>{error}</p>
        )}

        {!loading && !error && semuaLaporan.length === 0 && (
          <div className="pg-empty">
            <p>Belum ada laporan yang dibuat.</p>
            <button className="pg-btn-primary pg-btn-sm" onClick={() => navigate('/pengguna/laporan')}>
              <IconPlusCircle /> Buat Laporan Pertama
            </button>
          </div>
        )}

        {!error && semuaLaporan.length > 0 && (
          <div className="pg-table-wrap">
            <table className="pg-table">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Fasilitas</th>
                  <th>Lokasi</th>
                  <th>Tanggal</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {semuaLaporan.slice(0, 5).map((lap) => (
                  <tr key={lap.id_laporan}>
                    <td><code>{lap.kode_laporan || '-'}</code></td>
                    <td><strong>{lap.nama_fasilitas}</strong></td>
                    <td><small>{lap.lokasi_gedung} – {lap.detail_lokasi}</small></td>
                    <td><small>{formatTanggal(lap.created_at)}</small></td>
                    <td>
                      <span className={`pg-badge pg-badge--${labelStatus(lap.status)}`}>
                        {lap.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default PenggunaDashboard
