import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLaporanPengguna, ambilDetailLaporan } from '../../hooks/useLaporanPengguna'

const URUTAN_STATUS = [
  'Menunggu verifikasi',
  'Diverifikasi',
  'Menunggu penanganan',
  'Sedang diperbaiki',
  'Selesai',
]

function indexStatus(status) {
  const s = status?.toLowerCase()
  if (s?.includes('selesai')) return 4
  if (s?.includes('diperbaiki') || s?.includes('penanganan') || s?.includes('dalam')) return 3
  if (s?.includes('menunggu penanganan')) return 2
  if (s?.includes('diverifikasi') || s?.includes('verifikasi') && !s?.includes('menunggu')) return 1
  return 0
}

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

function Timeline({ statusSaat }) {
  const idx = indexStatus(statusSaat)
  return (
    <div className="pg-timeline">
      {URUTAN_STATUS.map((s, i) => (
        <div key={s} className={`pg-timeline-item ${i <= idx ? 'pg-timeline-item--done' : ''} ${i === idx ? 'pg-timeline-item--active' : ''}`}>
          <div className="pg-timeline-dot">{i < idx ? '✓' : i + 1}</div>
          <div className="pg-timeline-label">{s}</div>
          {i < URUTAN_STATUS.length - 1 && <div className="pg-timeline-line" />}
        </div>
      ))}
    </div>
  )
}

function StatusLaporan() {
  const navigate = useNavigate()
  const { data, loading, error, nomorInduk } = useLaporanPengguna({ limit: 100 })
  const [dipilih, setDipilih] = useState(null) // id_laporan yang sedang dibuka
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')

  async function bukaDetail(lap) {
    setDipilih(lap.id_laporan)
    setDetail(null)
    setDetailError('')
    setDetailLoading(true)
    try {
      const hasil = await ambilDetailLaporan(nomorInduk, lap.id_laporan, lap.kode_laporan)
      setDetail(hasil)
    } catch (err) {
      setDetailError(err.message || 'Gagal memuat detail laporan.')
    } finally {
      setDetailLoading(false)
    }
  }

  // ── Tampilan detail satu laporan ──
  if (dipilih) {
    const lap = data.find(l => l.id_laporan === dipilih)
    const d = detail?.data

    return (
      <div className="pg-content">
        <button className="pg-btn-link" style={{ marginBottom: 8 }} onClick={() => { setDipilih(null); setDetail(null) }}>
          ← Kembali ke daftar
        </button>
        <div className="pg-panel">
          {detailLoading && <p style={{ color: '#64748B', fontSize: 13 }}>Memuat detail laporan...</p>}
          {detailError && <p style={{ color: '#B91C1C', fontSize: 13 }}>{detailError}</p>}

          {d && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
                <div>
                  <p style={{ margin: '0 0 4px', fontSize: 12, color: '#64748B' }}>ID Laporan</p>
                  <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0F172A', fontFamily: 'monospace' }}>{d.kode_laporan || `LP-${String(d.id_laporan).padStart(3, '0')}`}</h2>
                </div>
                <span className={`pg-badge ${badgeKelas(d.status)}`}>{d.status}</span>
              </div>

              <div className="pg-konfirmasi-grid" style={{ marginBottom: 24 }}>
                <div className="pg-konfirmasi-row"><span>Fasilitas</span><strong>{d.nama_fasilitas}</strong></div>
                <div className="pg-konfirmasi-row"><span>Lokasi</span><strong>{d.lokasi_gedung} – {d.detail_lokasi}</strong></div>
                <div className="pg-konfirmasi-row"><span>Tanggal Laporan</span><strong>{formatTanggal(d.created_at)}</strong></div>
                {d.deskripsi && <div className="pg-konfirmasi-row"><span>Deskripsi</span><strong>{d.deskripsi}</strong></div>}
                {d.alasan_penolakan && <div className="pg-konfirmasi-row"><span>Alasan Penolakan</span><strong>{d.alasan_penolakan}</strong></div>}
                {d.nama_teknisi && <div className="pg-konfirmasi-row"><span>Teknisi Penanggung Jawab</span><strong>{d.nama_teknisi}</strong></div>}
              </div>

              <h3 style={{ margin: '0 0 16px', fontSize: 15, fontWeight: 700, color: '#0F172A' }}>Progress Penanganan</h3>
              {detail?.progres?.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
                  {detail.progres.map((p, i) => (
                    <div key={i} style={{ borderLeft: '3px solid #2563EB', paddingLeft: 12 }}>
                      <strong style={{ fontSize: 13, color: '#0F172A' }}>{p.status}</strong>
                      {p.keterangan && <p style={{ margin: '2px 0 0', fontSize: 13, color: '#64748B' }}>{p.keterangan}</p>}
                      <small style={{ color: '#94A3B8' }}>
                        {formatTanggal(p.created_at)}{p.nama_teknisi ? ` · ${p.nama_teknisi}` : ''}
                      </small>
                    </div>
                  ))}
                </div>
              ) : (
                <Timeline statusSaat={d.status} />
              )}

              {detail?.fotos?.length > 0 && (
                <div style={{ marginTop: 20 }}>
                  <p style={{ margin: '0 0 8px', fontSize: 13, fontWeight: 600, color: '#64748B' }}>Foto</p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    {detail.fotos.map((f, i) => (
                      <figure key={i} style={{ margin: 0 }}>
                        <img
                          src={`https://laporpak-production-071be219.up.railway.app/uploads/${f.nama_file}`}
                          alt={`Foto ${f.jenis_foto}`}
                          style={{ maxWidth: 220, borderRadius: 10, border: '1px solid #E2E8F0', display: 'block' }}
                        />
                        <figcaption style={{ fontSize: 11, color: '#64748B', marginTop: 4 }}>{f.jenis_foto}</figcaption>
                      </figure>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {!detailLoading && !d && !detailError && lap && (
            <p style={{ color: '#64748B', fontSize: 13 }}>Data laporan tidak ditemukan.</p>
          )}
        </div>
      </div>
    )
  }

  // ── Tampilan daftar ──
  return (
    <div className="pg-content">
      <div className="pg-panel-heading" style={{ marginBottom: 0 }}>
        <div>
          <h2 style={{ margin: '0 0 4px', fontSize: 20, fontWeight: 700, color: '#0F172A' }}>Status Laporan</h2>
          <p style={{ margin: 0, fontSize: 13, color: '#64748B' }}>Pantau perkembangan laporan yang Anda kirim</p>
        </div>
      </div>

      {error && (
        <div className="pg-panel"><p style={{ color: '#B91C1C', fontSize: 13, margin: 0 }}>{error}</p></div>
      )}

      {!error && data.length === 0 && !loading && (
        <div className="pg-panel">
          <div className="pg-empty">
            <p>Belum ada laporan yang dibuat.</p>
            <button className="pg-btn-dark pg-btn-sm" onClick={() => navigate('/pengguna/laporan')}>
              Buat Laporan Pertama
            </button>
          </div>
        </div>
      )}

      {data.length > 0 && (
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
                {data.map(lap => (
                  <tr key={lap.id_laporan}>
                    <td><code>{lap.kode_laporan || `LP-${String(lap.id_laporan).padStart(3, '0')}`}</code></td>
                    <td><strong>{lap.nama_fasilitas}</strong></td>
                    <td><small>{lap.lokasi_gedung} – {lap.detail_lokasi}</small></td>
                    <td><small>{formatTanggal(lap.created_at)}</small></td>
                    <td><span className={`pg-badge ${badgeKelas(lap.status)}`}>{lap.status}</span></td>
                    <td>
                      <button className="pg-btn-outline-sm" onClick={() => bukaDetail(lap)}>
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

export default StatusLaporan
