import { Routes, Route, Navigate } from 'react-router-dom'
import PenggunaLayout from './PenggunaLayout'
import Dashboard from '../../pages/pengguna/Dashboard'
import BuatLaporan from '../../pages/pengguna/BuatLaporan'
import StatusLaporan from '../../pages/pengguna/StatusLaporan'
import RiwayatLaporan from '../../pages/pengguna/RiwayatLaporan'

function PenggunaRoutes({ onLogout }) {
  return (
    <Routes>
      <Route
        path="/pengguna"
        element={<PenggunaLayout onLogout={onLogout} />}
      >
        <Route index element={<Dashboard onLogout={onLogout} />} />
        <Route path="laporan" element={<BuatLaporan />} />
        <Route path="status" element={<StatusLaporan />} />
        <Route path="riwayat" element={<RiwayatLaporan />} />
        {/* /pengguna/fasilitas dihapus — redirect ke beranda pengguna */}
        <Route path="fasilitas" element={<Navigate to="/pengguna" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/pengguna" replace />} />
    </Routes>
  )
}

export default PenggunaRoutes
