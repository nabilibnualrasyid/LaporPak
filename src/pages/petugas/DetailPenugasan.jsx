import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

function DetailPenugasan({ laporan, setLaporan, user }) {
  const { id } = useParams()

  const item = laporan.find(
    (data) => String(data.id) === decodeURIComponent(id),
  )

  const [progres, setProgres] = useState(item?.progres || '')
  const [status, setStatus] = useState(item?.status || 'Dalam penanganan')
  const [fotoBukti, setFotoBukti] = useState(item?.fotoBukti || '')
  const [daftarFoto, setDaftarFoto] = useState([])
  const [fileFoto, setFileFoto] = useState(null)
  const [pesan, setPesan] = useState('')

  useEffect(() => {
  async function ambilFoto() {
    try {
      const response = await fetch('http://localhost:5000/api/foto')
      const data = await response.json()

      if (!response.ok) {
        throw new Error('Gagal mengambil data foto')
      }

      setDaftarFoto(
        data.filter(
          (foto) =>
            String(foto.id_laporan) ===
            String(item?.id_laporan || item?.id)
        )
      )
    } catch (error) {
      console.error('Gagal mengambil foto:', error)
    }
  }

  if (item) {
    ambilFoto()
  }
}, [item])

  if (!item) {
    return (
      <section className="petugas-page">
        <h2>Laporan tidak ditemukan</h2>
        <Link to="/petugas/penugasan">Kembali ke Daftar Penugasan</Link>
      </section>
    )
  }

  function mulaiPerbaikan() {
    const statusBaru = 'Dalam perbaikan'
    setStatus(statusBaru)

    setLaporan((sebelumnya) =>
      sebelumnya.map((data) =>
        data.id === item.id
          ? { ...data, status: statusBaru }
          : data,
      ),
    )

    setPesan('Perbaikan dimulai.')
  }

  function pilihFoto(e) {
    const file = e.target.files[0]

    if (!file) return

    if (!file.type.startsWith('image/')) {
      setPesan('File harus berupa gambar.')
      e.target.value = ''
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      setPesan('Ukuran foto maksimal 2 MB.')
      e.target.value = ''
      return
    }
    setFileFoto(file)

    const reader = new FileReader()

    reader.onload = () => {
      setFotoBukti(reader.result)
      setPesan('')
    }

    reader.readAsDataURL(file)
  }

  
async function simpanPerbaikan(e) {
  e.preventDefault()

  try {
    const response = await fetch('http://localhost:5000/api/progres', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id_laporan: item.id_laporan || item.id,
        id_teknisi: user.id_pengguna,
        keterangan: progres,
        status: status,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || data.message)
    }

    const responseStatus = await fetch(
  `http://localhost:5000/api/laporan/${item.id_laporan || item.id}/status`,
  {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      status: status === 'Selesai' ? 'Selesai' : 'Dalam Proses',
    }),
  }
)

const dataStatus = await responseStatus.json()

if (!responseStatus.ok) {
  throw new Error(dataStatus.error || dataStatus.message)
}

if (fileFoto) {
  const formData = new FormData()

  formData.append('foto', fileFoto)
  formData.append('id_laporan', item.id_laporan || item.id)
  formData.append('id_progres', data.id_progres)
  formData.append(
    'jenis_foto',
    status === 'Selesai' ? 'Selesai' : 'Progres'
  )

  const responseFoto = await fetch(
    'http://localhost:5000/api/foto',
    {
      method: 'POST',
      body: formData,
    }
  )

  const dataFoto = await responseFoto.json()

  if (!responseFoto.ok) {
    throw new Error(dataFoto.error || dataFoto.message)
  }
}

    const responseLaporan = await fetch(
  `http://localhost:5000/api/laporan/${item.id_laporan || item.id}`,
  {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      status:
        status === 'Selesai'
          ? 'Selesai'
          : 'Dalam Proses',
    }),
  }
)

if (!responseLaporan.ok) {
  throw new Error('Gagal memperbarui status laporan')
}

    setLaporan((sebelumnya) =>
      sebelumnya.map((data) =>
        data.id === item.id
          ? {
              ...data,
              progres,
              status,
              fotoBukti,
            }
          : data
      )
    )

    setPesan('Progres berhasil disimpan ke database.')
  } catch (error) {
    console.error('Gagal menyimpan progres:', error)
    setPesan('Gagal menyimpan progres: ' + error.message)
  }
}

  return (
    <section className="petugas-page">
      <div className="petugas-page-heading">
        <div>
          <p className="petugas-eyebrow">DETAIL PEKERJAAN</p>
          <h1>{item.fasilitas || item.jenis || 'Detail Laporan'}</h1>
          <p>Informasi dan pembaruan penanganan kerusakan.</p>
        </div>
      </div>

      <article className="petugas-report-card">
        <div className="petugas-report-header">
          <span className="petugas-report-id">{item.id}</span>
          <span className="petugas-report-priority">
            Prioritas {item.prioritas || 'Belum ditentukan'}
          </span>
        </div>

        <div className="petugas-report-info">
          <div>
            <span>Fasilitas</span>
            <strong>{item.fasilitas || item.jenis || '-'}</strong>
          </div>
          <div>
            <span>Lokasi</span>
            <strong>{item.lokasi || '-'}</strong>
          </div>
          <div>
            <span>Kerusakan</span>
            <strong>{item.kerusakan || '-'}</strong>
          </div>
          <div>
            <span>Dampak</span>
            <strong>{item.dampak || '-'}</strong>
          </div>
          <div>
            <span>Status</span>
            <strong>{status}</strong>
          </div>
        </div>

        <h2>Deskripsi Kerusakan</h2>
        <p>{item.deskripsi || 'Deskripsi tidak tersedia.'}</p>

        {item.foto && (
          <div style={{ marginTop: 16 }}>
            <h2>Foto Kerusakan</h2>
            <img
              src={item.foto}
              alt="Foto kerusakan"
              style={{ maxWidth: '100%', maxHeight: 250, marginTop: 8 }}
            />
          </div>
        )}
      </article>

      <form
  className="petugas-report-card petugas-repair-form"
  onSubmit={simpanPerbaikan}
  style={{ marginTop: 20 }}
>
        <h2>Penanganan Perbaikan</h2>

        <button type="button" onClick={mulaiPerbaikan}>
          Mulai Perbaikan
        </button>

        <label style={{ display: 'block', marginTop: 16 }}>
          Progres Perbaikan
          <textarea
            value={progres}
            onChange={(e) => setProgres(e.target.value)}
            placeholder="Tuliskan progres perbaikan..."
            rows={4}
            style={{ display: 'block', width: '100%', marginTop: 8 }}
          />
        </label>

        <label style={{ display: 'block', marginTop: 16 }}>
          Status Penanganan
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            style={{ display: 'block', marginTop: 8 }}
          >
            <option value="Dalam penanganan">Dalam penanganan</option>
            <option value="Dalam perbaikan">Dalam perbaikan</option>
            <option value="Selesai">Selesai</option>
          </select>
        </label>

        <label style={{ display: 'block', marginTop: 16 }}>
          Foto Bukti Hasil Perbaikan (maksimal 2 MB)
          <input
            type="file"
            accept="image/*"
            onChange={pilihFoto}
            style={{ display: 'block', marginTop: 8 }}
          />
        </label>

        {fotoBukti && (
  <img
    src={fotoBukti}
    alt="Pratinjau foto bukti"
    style={{ display: 'block', maxWidth: '100%', maxHeight: 250, marginTop: 12 }}
  />
)}

{daftarFoto.map((foto) => (
  <img
    key={foto.id_foto}
    src={`http://localhost:5000/uploads/${foto.nama_file}`}
    alt="Foto bukti perbaikan"
    style={{
      display: 'block',
      maxWidth: '100%',
      maxHeight: 250,
      marginTop: 12,
    }}
  />
))}

        <button type="submit" style={{ marginTop: 20 }}>
          Simpan Perubahan
        </button>

        {pesan && <p role="status">{pesan}</p>}
      </form>

      <div style={{ marginTop: 20 }}>
        <Link to="/petugas/penugasan" className="petugas-detail-link">
          ← Kembali ke Daftar Penugasan
        </Link>
      </div>
    </section>
  )
}

export default DetailPenugasan
