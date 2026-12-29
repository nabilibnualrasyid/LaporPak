import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import API_URL from '../../config/api'
import { simpanTokenAkses } from '../../hooks/useLaporanPengguna'
import './AksesQR.css'

const KATEGORI_PELAPOR = [
  'Mahasiswa',
  'Dosen',
  'Tenaga Kependidikan (Tendik)',
]

function AksesQR({ onReportSuccess }) {
  const location = useLocation()
  const navigate = useNavigate()
  const token = new URLSearchParams(location.search).get('token') || ''
  const [status, setStatus] = useState('loading')
  const [fasilitas, setFasilitas] = useState(null)
  const [form, setForm] = useState({
    kategori_pelapor: '',
    nama_pelapor: '',
    nomor_induk: '',
    deskripsi: '',
  })
  const [fotos, setFotos] = useState([])
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [laporanBaru, setLaporanBaru] = useState(null)

  useEffect(() => {
    if (!token) return undefined

    const controller = new AbortController()
    async function validasiQr() {
      try {
        const response = await fetch(`${API_URL}/api/qr-fasilitas/validasi`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token }),
          signal: controller.signal,
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.message || 'QR Code tidak dapat digunakan.')
        setFasilitas(data.fasilitas)
        setStatus('ready')
      } catch (validationError) {
        if (validationError.name === 'AbortError') return
        setError(validationError.message || 'Tidak dapat terhubung ke server.')
        setStatus('invalid')
      }
    }

    validasiQr()
    return () => controller.abort()
  }, [token])

  const qrStatus = token ? status : 'invalid'
  const qrError = token ? error : 'Token QR tidak ditemukan pada tautan ini.'

  function ubahForm(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function pilihFoto(event) {
    const selected = Array.from(event.target.files || [])
    event.target.value = ''
    if (selected.length > 5) {
      setError('Maksimal 5 foto dapat diunggah.')
      return
    }
    if (selected.some((file) => !['image/jpeg', 'image/png'].includes(file.type))) {
      setError('Format foto harus JPG atau PNG.')
      return
    }
    if (selected.some((file) => file.size > 5 * 1024 * 1024)) {
      setError('Ukuran setiap foto maksimal 5 MB.')
      return
    }
    setError('')
    setFotos(selected)
  }

  async function kirimLaporan(event) {
    event.preventDefault()
    setError('')
    if (!form.kategori_pelapor || !form.nama_pelapor.trim() || !form.nomor_induk.trim()) {
      setError('Lengkapi kategori dan identitas pelapor.')
      return
    }
    if (!form.deskripsi.trim()) {
      setError('Deskripsi kerusakan wajib diisi.')
      return
    }
    if (fotos.length === 0) {
      setError('Unggah minimal satu foto kerusakan.')
      return
    }

    const formData = new FormData()
    formData.append('token_qr', token)
    formData.append('nama_pelapor', form.nama_pelapor.trim())
    formData.append('kategori_pelapor', form.kategori_pelapor)
    formData.append('nomor_induk', form.nomor_induk.trim())
    formData.append('deskripsi', form.deskripsi.trim())
    fotos.forEach((foto) => formData.append('foto', foto))

    setSubmitting(true)
    try {
      const response = await fetch(`${API_URL}/api/laporan`, {
        method: 'POST',
        body: formData,
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Gagal mengirim laporan.')

      sessionStorage.setItem('pelapor_nomor_induk', form.nomor_induk.trim())
      sessionStorage.setItem('pelapor_nama', form.nama_pelapor.trim())
      sessionStorage.setItem('pelapor_kategori', form.kategori_pelapor)
      if (data.token_akses) simpanTokenAkses(data.id_laporan, data.token_akses)
      setLaporanBaru(data)
    } catch (submitError) {
      setError(submitError.message || 'Tidak dapat terhubung ke server.')
    } finally {
      setSubmitting(false)
    }
  }

  function pantauLaporan() {
    onReportSuccess()
    navigate('/pengguna/status', { replace: true })
  }

  const detailLokasi = fasilitas
    ? [fasilitas.lokasi, fasilitas.ruangan].filter(Boolean).join(', ')
    : ''

  return (
    <main className="akses-qr-page">
      <header className="akses-qr-header">
        <span className="akses-qr-brand-icon">LP</span>
        <strong>LaporPak</strong>
      </header>

      <section className="akses-qr-card">
        <h1>Laporkan Kerusakan Fasilitas</h1>
        {qrStatus === 'loading' && <p className="akses-qr-muted">Memvalidasi QR Code...</p>}
        {qrStatus === 'invalid' && (
          <div className="akses-qr-error" role="alert">
            <strong>QR tidak dapat digunakan</strong>
            <p>{qrError}</p>
          </div>
        )}

        {qrStatus === 'ready' && !laporanBaru && (
          <>
            <p className="akses-qr-muted">Informasi fasilitas terisi otomatis dari QR yang dipindai.</p>
            <div className="akses-qr-facility">
              <div><span>Fasilitas</span><strong>{fasilitas.nama_fasilitas}</strong></div>
              <div><span>Jenis</span><strong>{fasilitas.jenis || 'Tidak dicantumkan'}</strong></div>
              <div><span>Gedung</span><strong>{fasilitas.gedung || 'Tidak dicantumkan'}</strong></div>
              <div><span>Lokasi</span><strong>{detailLokasi || 'Tidak dicantumkan'}</strong></div>
            </div>

            <form className="akses-qr-form" onSubmit={kirimLaporan}>
              <h2>Identitas pelapor</h2>
              <label>
                Kategori pelapor
                <select name="kategori_pelapor" value={form.kategori_pelapor} onChange={ubahForm} required>
                  <option value="">Pilih kategori</option>
                  {KATEGORI_PELAPOR.map((kategori) => <option key={kategori} value={kategori}>{kategori}</option>)}
                </select>
              </label>
              <label>
                Nama lengkap
                <input name="nama_pelapor" value={form.nama_pelapor} onChange={ubahForm} autoComplete="name" required />
              </label>
              <label>
                NIM / NIP / Nomor induk
                <input name="nomor_induk" value={form.nomor_induk} onChange={ubahForm} required />
              </label>
              <h2>Detail kerusakan</h2>
              <label>
                Deskripsi kerusakan
                <textarea
                  name="deskripsi"
                  value={form.deskripsi}
                  onChange={ubahForm}
                  rows={5}
                  maxLength={500}
                  required
                />
              </label>
              <label>
                Foto kerusakan (maksimal 5 foto, 5 MB per foto)
                <input type="file" accept="image/jpeg,image/png" multiple onChange={pilihFoto} />
              </label>
              {fotos.length > 0 && (
                <ul className="akses-qr-file-list">
                  {fotos.map((foto) => <li key={`${foto.name}-${foto.lastModified}`}>{foto.name}</li>)}
                </ul>
              )}
              {error && <p className="akses-qr-error" role="alert">{error}</p>}
              <button className="akses-qr-submit" type="submit" disabled={submitting}>
                {submitting ? 'Mengirim laporan...' : 'Kirim laporan'}
              </button>
            </form>
          </>
        )}

        {laporanBaru && (
          <div className="akses-qr-success" role="status">
            <span aria-hidden="true">✓</span>
            <h2>Laporan berhasil dikirim</h2>
            <p>Simpan kode laporan berikut untuk memantau status dan riwayat penanganan.</p>
            <code>{laporanBaru.kode_laporan}</code>
            <button type="button" className="akses-qr-submit" onClick={pantauLaporan}>
              Pantau status laporan
            </button>
          </div>
        )}
      </section>
    </main>
  )
}

export default AksesQR
