import ReportTable from '../../components/admin/ReportTable'

function KelolaLaporan({ laporan, onSelect }) {
  return (
    <ReportTable
      laporan={laporan}
      onSelect={onSelect}
      kolom={['id', 'fasilitas', 'kerusakan', 'prioritas', 'teknisi', 'status']}
      judul="Kelola Laporan"
      deskripsi="Verifikasi laporan, nilai kerusakan, lalu tugaskan teknisi lewat tombol Detail."
    />
  )
}

export default KelolaLaporan