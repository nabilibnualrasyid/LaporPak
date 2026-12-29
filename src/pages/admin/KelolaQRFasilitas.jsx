import { useCallback, useEffect, useState } from 'react'
import API_URL from '../../config/api'
import './KelolaQRFasilitas.css'

async function ambilDaftarQr(authToken, signal) {
  const response = await fetch(`${API_URL}/api/qr-fasilitas`, {
    headers: { Authorization: `Bearer ${authToken}` },
    signal,
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.message || 'Gagal memuat QR fasilitas.')
  return data.data || []
}

function KelolaQRFasilitas({ authToken }) {
  const [items, setItems] = useState([])
  const [qrTerpilih, setQrTerpilih] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sedangMemproses, setSedangMemproses] = useState(false)
  const [error, setError] = useState('')
  const [pesan, setPesan] = useState('')

  const muatDaftar = useCallback(async () => {
    try {
      const data = await ambilDaftarQr(authToken)
      setError('')
      setItems(data)
    } catch (loadError) {
      setError(loadError.message || 'Tidak dapat terhubung ke server.')
    } finally {
      setLoading(false)
    }
  }, [authToken])

  useEffect(() => {
    const controller = new AbortController()
    ambilDaftarQr(authToken, controller.signal).then(
      (data) => {
        setError('')
        setItems(data)
        setLoading(false)
      },
      (loadError) => {
        if (loadError.name === 'AbortError') return
        setError(loadError.message || 'Tidak dapat terhubung ke server.')
        setLoading(false)
      },
    )
    return () => controller.abort()
  }, [authToken])

  function muatUlang() {
    setLoading(true)
    muatDaftar()
  }

  async function buatQr(idFasilitas) {
    setSedangMemproses(true)
    setError('')
    setPesan('')
    try {
      const response = await fetch(`${API_URL}/api/qr-fasilitas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ id_fasilitas: idFasilitas }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Gagal membuat QR.')
      setQrTerpilih(data.data)
      setPesan(data.message)
      await muatDaftar()
    } catch (createError) {
      setError(createError.message || 'Tidak dapat terhubung ke server.')
    } finally {
      setSedangMemproses(false)
    }
  }

  async function ubahStatus(qr, status) {
    setSedangMemproses(true)
    setError('')
    setPesan('')
    try {
      const response = await fetch(`${API_URL}/api/qr-fasilitas/${qr.id_qr}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Gagal mengubah status QR.')
      if (qrTerpilih?.id_qr === qr.id_qr && status === 'Nonaktif') setQrTerpilih(null)
      setPesan(data.message)
      await muatDaftar()
    } catch (statusError) {
      setError(statusError.message || 'Tidak dapat terhubung ke server.')
    } finally {
      setSedangMemproses(false)
    }
  }

  return (
    <div className="qr-admin-page">
      <div className="qr-admin-heading">
        <div>
          <h2>Pengelolaan QR Fasilitas</h2>
          <p>Buat QR unik untuk fasilitas. QR baru akan menonaktifkan QR aktif sebelumnya pada fasilitas yang sama.</p>
        </div>
        <button type="button" className="qr-admin-refresh" onClick={muatUlang} disabled={loading}>
          Muat ulang
        </button>
      </div>

      {error && <p className="qr-admin-alert qr-admin-alert--error" role="alert">{error}</p>}
      {pesan && <p className="qr-admin-alert qr-admin-alert--success" role="status">{pesan}</p>}

      {qrTerpilih && (
        <section className="qr-admin-print-panel">
          <div className="qr-admin-print-content">
            <h3>QR siap dicetak</h3>
            <p>Buka atau cetak QR ini dan tempelkan pada fasilitas yang sesuai.</p>
            <img src={qrTerpilih.qr_data_url} alt="QR Code untuk fasilitas" />
            <code>{qrTerpilih.qr_url}</code>
            <div className="qr-admin-actions">
              <a
                className="qr-admin-button"
                href={qrTerpilih.qr_data_url}
                download={`laporpak-qr-${qrTerpilih.id_fasilitas}.png`}
              >
                Unduh PNG
              </a>
              <button type="button" className="qr-admin-button qr-admin-button--secondary" onClick={() => window.print()}>
                Cetak QR
              </button>
              <button type="button" className="qr-admin-button qr-admin-button--secondary" onClick={() => setQrTerpilih(null)}>
                Tutup
              </button>
            </div>
          </div>
        </section>
      )}

      <div className="qr-admin-table-wrap">
        {loading ? (
          <p className="qr-admin-empty">Memuat daftar fasilitas...</p>
        ) : items.length === 0 ? (
          <p className="qr-admin-empty">Belum ada data fasilitas.</p>
        ) : (
          <table className="qr-admin-table">
            <thead>
              <tr>
                <th>Fasilitas</th>
                <th>Lokasi</th>
                <th>Status QR</th>
                <th>Dibuat</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={item.id_qr || `fasilitas-${item.id_fasilitas}-${index}`}>
                  <td>
                    <strong>{item.nama_fasilitas}</strong>
                    <small>{item.jenis || 'Jenis tidak dicantumkan'}</small>
                  </td>
                  <td>
                    {[item.gedung, item.lokasi, item.ruangan].filter(Boolean).join(' · ') || 'Lokasi tidak dicantumkan'}
                  </td>
                  <td>
                    {item.id_qr
                      ? <span className={`qr-admin-badge ${item.status === 'Aktif' ? 'is-active' : 'is-inactive'}`}>{item.status}</span>
                      : <span className="qr-admin-badge is-inactive">Belum dibuat</span>}
                  </td>
                  <td>{item.created_at ? new Date(item.created_at).toLocaleDateString('id-ID') : '—'}</td>
                  <td className="qr-admin-row-actions">
                    <button
                      type="button"
                      className="qr-admin-link-button"
                      onClick={() => buatQr(item.id_fasilitas)}
                      disabled={sedangMemproses}
                    >
                      {item.id_qr && item.status === 'Aktif' ? 'Perbarui QR' : 'Buat QR'}
                    </button>
                    {item.id_qr && item.status === 'Aktif' && (
                      <button
                        type="button"
                        className="qr-admin-link-button is-danger"
                        onClick={() => ubahStatus(item, 'Nonaktif')}
                        disabled={sedangMemproses}
                      >
                        Nonaktifkan
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

export default KelolaQRFasilitas
