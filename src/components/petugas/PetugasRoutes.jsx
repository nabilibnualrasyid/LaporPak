
import { Routes, Route, Navigate } from 'react-router-dom'
import PetugasLayout from './PetugasLayout'

import Dashboard from '../../pages/petugas/Dashboard'
import DaftarPenugasan from '../../pages/petugas/DaftarPenugasan'
import DetailPenugasan from '../../pages/petugas/DetailPenugasan'
import RiwayatPenugasan from '../../pages/petugas/RiwayatPenugasan'

function PetugasRoutes({ onLogout, laporan, setLaporan, user }) {
  const laporanPetugas = laporan.filter(
    (item) => item.usernameTeknisi === user?.username
  )
  return (
    <Routes>
      <Route
        path="/petugas"
        element={<PetugasLayout onLogout={onLogout} user={user} />}
      >
        {/* Halaman Dashboard */}
        <Route
          index
          element={<Dashboard laporan={laporanPetugas} user={user} />}
        />

        {/* Halaman Daftar Penugasan */}
        <Route
          path="penugasan"
          element={<DaftarPenugasan laporan={laporanPetugas} />}
        />

        {/* Halaman Detail Penugasan */}
        <Route
          path="penugasan/:id"
          element={
            <DetailPenugasan
  laporan={laporanPetugas}
  setLaporan={setLaporan}
  user={user}
/>
          }
        />
        <Route
  path="riwayat"
  element={<RiwayatPenugasan laporan={laporanPetugas} />}
/>
      </Route>

      <Route
        path="*"
        element={<Navigate to="/petugas" replace />}
      />
    </Routes>
  )
}

export default PetugasRoutes
