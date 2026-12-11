import { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import AdminLayout from './AdminLayout'
import Dashboard from '../../pages/admin/Dashboard'
import LaporanKerusakan from '../../pages/admin/LaporanKerusakan'
import PrioritasDampak from '../../pages/admin/PrioritasDampak'
import PenugasanTeknisi from '../../pages/admin/PenugasanTeknisi'
import ProgresPerbaikan from '../../pages/admin/ProgresPerbaikan'
import Rekapitulasi from '../../pages/admin/Rekapitulasi'

function AdminRoutes({ onLogout, laporan, setLaporan }) {

  const [daftarTeknisi, setDaftarTeknisi] = useState([])

useEffect(() => {
  async function ambilTeknisi() {
    try {
      const response = await fetch('http://localhost:5000/api/pengguna')
      const data = await response.json()

      if (!response.ok) {
        throw new Error('Gagal mengambil data teknisi')
      }

      setDaftarTeknisi(data.filter((item) => item.role === 'teknisi'))
    } catch (error) {
      console.error('Gagal mengambil teknisi:', error)
    }
  }

  ambilTeknisi()
}, [])
  const profilAdmin = {
    nama: 'Admin',
    jabatan: 'Pengelola fasilitas',
  }

  const [pilihanLaporan, setPilihanLaporan] = useState(null)
  const [form, setForm] = useState({
    verifikasi: 'Menunggu verifikasi',
    alasanPenolakan: '',
    statusPenanganan: 'Menunggu verifikasi',
    kerusakan: 'Sedang',
    dampak: 'Kegiatan belajar',
    prioritas: 'Menengah',
    teknisi: '',
  })
  const [errors, setErrors] = useState({})

  function bukaLaporan(item) {
    setErrors({})
    setPilihanLaporan(item)
    setForm({
      // Pertahankan verifikasi & status yang sudah tersimpan di item, atau default
      verifikasi: item.verifikasi || 'Menunggu verifikasi',
      alasanPenolakan: item.alasanPenolakan || '',
      statusPenanganan: item.status || 'Menunggu verifikasi',
      kerusakan: item.kerusakan,
      dampak: item.dampak,
      prioritas: item.prioritas,
      teknisi: item.usernameTeknisi || '',
    })
  }

  function validasiForm() {
    const hasil = {}

    // Validasi alasan penolakan — wajib jika status Ditolak
    if (form.verifikasi === 'Ditolak' && !form.alasanPenolakan.trim()) {
      hasil.alasanPenolakan = 'Alasan penolakan wajib diisi.'
    }

    // Validasi status penanganan tidak boleh maju jika belum terverifikasi
    const statusMaju = ['Menunggu Penanganan', 'Dalam Penanganan', 'Selesai']
    if (form.verifikasi !== 'Terverifikasi' && statusMaju.includes(form.statusPenanganan)) {
      hasil.statusPenanganan = 'Laporan harus terverifikasi terlebih dahulu.'
    }

    // Validasi status tidak boleh dilanjutkan jika laporan ditolak
    if (form.verifikasi === 'Ditolak' && form.statusPenanganan !== 'Menunggu verifikasi') {
      hasil.statusPenanganan = 'Laporan yang ditolak tidak dapat dilanjutkan penanganannya.'
    }

    // Validasi nama teknisi (sama seperti existing)
    const nama = form.teknisi.trim()
    if (nama !== '') {
      if (nama.length < 3) {
        hasil.teknisi = 'Nama petugas minimal 3 karakter.'
      } else if (!isNaN(Number(nama))) {
        hasil.teknisi = 'Nama petugas tidak boleh berupa angka saja.'
      }
    }

    return hasil
  }

  
async function simpanPenilaian(e) {
  e.preventDefault()

  const hasil = validasiForm()
  setErrors(hasil)

  if (Object.keys(hasil).length > 0) return

  let statusDatabase = 'Menunggu verifikasi'

  if (form.verifikasi === 'Ditolak') {
    statusDatabase = 'Ditolak'
  } else if (form.verifikasi === 'Terverifikasi') {
    if (form.statusPenanganan === 'Dalam Penanganan') {
      statusDatabase = 'Dalam Proses'
    } else if (form.statusPenanganan === 'Selesai') {
      statusDatabase = 'Selesai'
    } else {
      statusDatabase = 'Diverifikasi'
    }
  }

  try {
    const response = await fetch(
      `http://localhost:5000/api/laporan/${pilihanLaporan.id_laporan}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tingkat_kerusakan: form.kerusakan,
          dampak: form.dampak,
          prioritas: form.prioritas,
          status: statusDatabase,
          alasan_penolakan:
            form.verifikasi === 'Ditolak'
              ? form.alasanPenolakan.trim()
              : null,
        }),
      }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || data.message)
    }

    const teknisiDipilih = daftarTeknisi.find(
  (item) => item.username === form.teknisi
);

if (teknisiDipilih) {
  const responsePenugasan = await fetch(
    "http://localhost:5000/api/penugasan",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id_laporan: pilihanLaporan.id_laporan,
        id_teknisi: teknisiDipilih.id_pengguna,
      }),
    }
  );

  if (!responsePenugasan.ok) {
    throw new Error("Gagal menyimpan penugasan teknisi");
  }
}

    setLaporan((sebelumnya) =>
      sebelumnya.map((item) =>
        item.id_laporan === pilihanLaporan.id_laporan
          ? {
              ...item,
              verifikasi: form.verifikasi,
              alasanPenolakan: form.alasanPenolakan,
              status:
                form.verifikasi === 'Ditolak'
                  ? 'Ditolak'
                  : statusDatabase === 'Diverifikasi'
                    ? 'Menunggu Penanganan'
                    : form.statusPenanganan,
              kerusakan: form.kerusakan,
              dampak: form.dampak,
              prioritas: form.prioritas,
            }
          : item
      )
    )

    setPilihanLaporan(null)
    alert('Perubahan laporan berhasil disimpan!')
  } catch (error) {
    console.error('Gagal menyimpan laporan:', error)
    alert('Gagal menyimpan perubahan: ' + error.message)
  }
}


  function tutupModal() {
    setErrors({})
    setPilihanLaporan(null)
  }

  return (
    <Routes>
      <Route
        path="/admin"
        element={
          <AdminLayout
            onLogout={onLogout}
            daftarTeknisi={daftarTeknisi}
            profil={profilAdmin}
            pilihanLaporan={pilihanLaporan}
            form={form}
            setForm={setForm}
            errors={errors}
            onSimpan={simpanPenilaian}
            onTutup={tutupModal}
          />
        }
      >
        <Route
          index
          element={
            <Dashboard
              laporan={laporan}
              onSelect={bukaLaporan}
              nama={profilAdmin.nama}
            />
          }
        />

        <Route
          path="laporan"
          element={
            <LaporanKerusakan
              laporan={laporan}
              onSelect={bukaLaporan}
            />
          }
        />

        <Route
          path="prioritas"
          element={
            <PrioritasDampak
              laporan={laporan}
              onSelect={bukaLaporan}
            />
          }
        />

        <Route
          path="penugasan"
          element={
            <PenugasanTeknisi
              laporan={laporan}
              onSelect={bukaLaporan}
            />
          }
        />

        <Route
          path="progres"
          element={
            <ProgresPerbaikan
              laporan={laporan}
              onSelect={bukaLaporan}
            />
          }
        />

        <Route
          path="rekapitulasi"
          element={<Rekapitulasi laporan={laporan} />}
        />
      </Route>

      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  )
}



export default AdminRoutes
