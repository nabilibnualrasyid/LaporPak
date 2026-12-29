
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import './App.css'
import API_URL from './config/api'
import LandingPage from './components/LandingPage'
import AdminRoutes from './components/admin/AdminRoutes'
import PetugasRoutes from './components/petugas/PetugasRoutes'
import PenggunaRoutes from './components/pengguna/PenggunaRoutes'
import Login from './components/Login'
import ScanQR from './pages/pengguna/ScanQR'
import AksesQR from './pages/pengguna/AksesQR'


function ubahDataLaporan(data) {
  return data.map((item) => {
    let status = item.status
    let verifikasi = 'Menunggu verifikasi'

    if (item.status === 'Diverifikasi') {
      status = 'Menunggu Penanganan'
      verifikasi = 'Terverifikasi'
    } else if (item.status === 'Dalam Proses') {
      status = 'Dalam penanganan'
      verifikasi = 'Terverifikasi'
    } else if (item.status === 'Selesai') {
      verifikasi = 'Terverifikasi'
    } else if (item.status === 'Ditolak') {
      verifikasi = 'Ditolak'
    }

    return {
      id: item.kode_laporan || `LP-${String(item.id_laporan).padStart(3, '0')}`,
      id_laporan: item.id_laporan,
      fasilitas: item.nama_fasilitas,
      lokasi: `${item.lokasi_gedung} - ${item.detail_lokasi}`,
      kerusakan: item.tingkat_kerusakan || 'Sedang',
      dampak: item.dampak || '-',
      prioritas: item.prioritas || 'Menengah',
      status,
      verifikasi,
      alasanPenolakan: item.alasan_penolakan || '',
      namaPelapor: item.nama_pelapor,
      kategoriPelapor: item.kategori_pelapor,
      nomorIndukPelapor: item.nomor_induk,
      usernameTeknisi: item.username_teknisi || '',
    }
  })
}


function App() {
  const location = useLocation()
  const [view, setView] = useState('landing')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState(null)
  const [authToken, setAuthToken] = useState('')
  const [error, setError] = useState('')

  // Satu sumber data laporan untuk admin dan petugas.
 const [laporan, setLaporan] = useState([])

  function handleLogoutPengguna() {
    setView('landing')
  }

  // Simpan perubahan laporan ke localStorage.
  useEffect(() => {
  async function ambilLaporan() {
    try {
      const response = await fetch(`${API_URL}/api/laporan`)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message)
      }

      setLaporan(ubahDataLaporan(data))
    } catch (error) {
      console.error('Gagal mengambil laporan:', error)
    }
  }

  ambilLaporan()
}, [])

  
async function handleLogin(event) {
  event.preventDefault()
  setError('')

  try {
    const response = await fetch(`${API_URL}/api/pengguna/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ username, password }),
    })

    const data = await response.json()

    if (!response.ok) {
      setError(data.message || 'Username atau password salah.')
      return
    }

    setUser(data.user)
    setAuthToken(data.token || '')
    setView('dashboard')
  } catch (error) {
    setError('Tidak dapat terhubung ke server.')
  }
}

  function handleLogout() {
    setUser(null)
    setAuthToken('')
    setUsername('')
    setPassword('')
    setError('')
    setView('landing')
  }

  if (location.pathname === '/akses-qr') {
    return <AksesQR onReportSuccess={() => setView('user-dashboard')} />
  }

  if (location.pathname.startsWith('/pengguna')) {
    return <PenggunaRoutes onLogout={handleLogoutPengguna} />
  }
  
  if (view === 'dashboard' && user) {
    if (user.role === 'admin') {
      return (
        <AdminRoutes
          onLogout={handleLogout}
          laporan={laporan}
          setLaporan={setLaporan}
          authToken={authToken}
        />
      )
    }

    return (
      <PetugasRoutes
  onLogout={handleLogout}
  laporan={laporan}
  setLaporan={setLaporan}
  user={user}
/>
    )
  }

  if (view === 'login') {
  return (
    <Login
      username={username}
      setUsername={setUsername}
      password={password}
      setPassword={setPassword}
      error={error}
      onSubmit={handleLogin}
      onBack={() => {
        setError('')
        setView('landing')
      }}
    />
  )
} 

  if (view === 'scan-qr') {
    return (
      <ScanQR
        onBack={() => setView('landing')}
        onScanSuccess={() => setView('user-dashboard')}
      />
    )
  }

  if (view === 'user-dashboard') {
    return <PenggunaRoutes onLogout={handleLogoutPengguna} />
  }

  return <LandingPage onGoToLogin={() => setView('login')} onGoToUser={() => setView('scan-qr')} />
}

export default App
