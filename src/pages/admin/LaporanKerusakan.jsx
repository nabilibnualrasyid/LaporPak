import ReportTable from '../../components/admin/ReportTable'

function LaporanKerusakan({ laporan, onSelect }) {
  return (
    <ReportTable
      laporan={laporan}
      onSelect={onSelect}
      kolom={['id', 'fasilitas', 'kerusakan', 'dampak', 'prioritas', 'teknisi', 'status']}
      judul="Laporan"
      deskripsi="Semua laporan yang masuk. Halaman ini hanya untuk melihat. Untuk memproses, buka menu Kelola Laporan."
    />
  )
}

export default LaporanKerusakan