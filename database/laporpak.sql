-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 10, 2026 at 02:54 PM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `laporpak`
--

-- --------------------------------------------------------

--
-- Table structure for table `fasilitas`
--

CREATE TABLE `fasilitas` (
  `id_fasilitas` int(11) NOT NULL,
  `nama_fasilitas` varchar(100) NOT NULL,
  `jenis` varchar(50) DEFAULT NULL,
  `gedung` varchar(100) DEFAULT NULL,
  `lokasi` varchar(150) DEFAULT NULL,
  `ruangan` varchar(100) DEFAULT NULL,
  `kode_qr` varchar(100) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `fasilitas`
--

INSERT INTO `fasilitas` (`id_fasilitas`, `nama_fasilitas`, `jenis`, `gedung`, `lokasi`, `ruangan`, `kode_qr`) VALUES
(1, 'Lampu Ruang Kelas', 'Elektronik', 'Gedung A', 'Lantai 2', 'A203', 'QR-GDA-A203');

-- --------------------------------------------------------

--
-- Table structure for table `foto_laporan`
--

CREATE TABLE `foto_laporan` (
  `id_foto` int(11) NOT NULL,
  `id_laporan` int(11) NOT NULL,
  `id_progres` int(11) DEFAULT NULL,
  `nama_file` varchar(255) NOT NULL,
  `jenis_foto` enum('Laporan','Progres','Selesai') NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `foto_laporan`
--

INSERT INTO `foto_laporan` (`id_foto`, `id_laporan`, `id_progres`, `nama_file`, `jenis_foto`, `created_at`) VALUES
(1, 1, 1, 'lampu-rusak.jpg', 'Laporan', '2026-12-05 08:35:30');

-- --------------------------------------------------------

--
-- Table structure for table `laporan`
--

CREATE TABLE `laporan` (
  `id_laporan` int(11) NOT NULL,
  `nama_pelapor` varchar(100) DEFAULT NULL,
  `kategori_pelapor` enum('Mahasiswa','Dosen','Tenaga Kependidikan (Tendik)') DEFAULT NULL,
  `nomor_induk` varchar(30) DEFAULT NULL,
  `kode_laporan` varchar(30) DEFAULT NULL,
  `id_fasilitas` int(11) DEFAULT NULL,
  `lokasi_gedung` varchar(100) NOT NULL,
  `detail_lokasi` varchar(150) NOT NULL,
  `jenis_fasilitas` varchar(50) NOT NULL,
  `nama_fasilitas` varchar(100) NOT NULL,
  `deskripsi` text NOT NULL,
  `tingkat_kerusakan` enum('Ringan','Sedang','Berat') DEFAULT NULL,
  `dampak` text DEFAULT NULL,
  `prioritas` enum('Rendah','Menengah','Tinggi') DEFAULT NULL,
  `status` enum('Menunggu verifikasi','Diverifikasi','Ditolak','Dalam Proses','Selesai') DEFAULT 'Menunggu verifikasi',
  `alasan_penolakan` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `laporan`
--

INSERT INTO `laporan` (`id_laporan`, `nama_pelapor`, `kategori_pelapor`, `nomor_induk`, `kode_laporan`, `id_fasilitas`, `lokasi_gedung`, `detail_lokasi`, `jenis_fasilitas`, `nama_fasilitas`, `deskripsi`, `tingkat_kerusakan`, `dampak`, `prioritas`, `status`, `alasan_penolakan`, `created_at`) VALUES
(1, NULL, NULL, NULL, NULL, 1, 'Gedung A', 'Lantai 2, Ruang A203', 'Elektronik', 'Lampu Ruang Kelas', 'Lampu ruangan tidak menyala.', 'Berat', 'Kegiatan belajar terganggu.', 'Tinggi', 'Diverifikasi', NULL, '2026-12-05 04:06:05'),
(2, 'Andi Saputra', 'Mahasiswa', '3312511002', NULL, 1, 'Gedung A', 'Lantai 2, Ruang A203', 'Elektronik', 'Lampu Ruang Kelas', 'Lampu berkedip dan tidak stabil.', 'Sedang', '-', 'Menengah', 'Diverifikasi', NULL, '2026-12-06 07:14:11');

-- --------------------------------------------------------

--
-- Table structure for table `pengguna`
--

CREATE TABLE `pengguna` (
  `id_pengguna` int(11) NOT NULL,
  `nama` varchar(100) NOT NULL,
  `username` varchar(50) DEFAULT NULL,
  `email` varchar(100) DEFAULT NULL,
  `password` varchar(255) DEFAULT NULL,
  `nomor_induk` varchar(30) DEFAULT NULL,
  `role` enum('pelapor','admin','teknisi') NOT NULL,
  `kategori_pelapor` enum('Mahasiswa','Dosen','Tenaga Kependidikan (Tendik)') DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `pengguna`
--

INSERT INTO `pengguna` (`id_pengguna`, `nama`, `username`, `email`, `password`, `nomor_induk`, `role`, `kategori_pelapor`, `created_at`) VALUES
(1, 'Budi Santoso', 'budi01', 'budi@gmail.com', '123456', '3312511001', 'pelapor', 'Mahasiswa', '2026-12-05 03:45:41'),
(2, 'Andi Teknisi', 'andi.teknisi', 'andi@gmail.com', '123', '998877', 'teknisi', NULL, '2026-12-05 04:18:52'),
(3, 'Fajar Teknisi', 'fajar.teknisi', NULL, '123456', NULL, 'teknisi', NULL, '2026-12-06 07:29:44'),
(4, 'Admin LaporPak', 'adminlaporpak', NULL, 'admin123', NULL, 'admin', NULL, '2026-12-06 07:31:55');

-- --------------------------------------------------------

--
-- Table structure for table `penugasan`
--

CREATE TABLE `penugasan` (
  `id_penugasan` int(11) NOT NULL,
  `id_laporan` int(11) NOT NULL,
  `id_teknisi` int(11) NOT NULL,
  `id_admin` int(11) DEFAULT NULL,
  `tanggal_penugasan` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `penugasan`
--

INSERT INTO `penugasan` (`id_penugasan`, `id_laporan`, `id_teknisi`, `id_admin`, `tanggal_penugasan`) VALUES
(2, 1, 2, NULL, '2026-12-05 04:30:50');

-- --------------------------------------------------------

--
-- Table structure for table `progres`
--

CREATE TABLE `progres` (
  `id_progres` int(11) NOT NULL,
  `id_laporan` int(11) NOT NULL,
  `id_teknisi` int(11) NOT NULL,
  `keterangan` text DEFAULT NULL,
  `status` varchar(50) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `progres`
--

INSERT INTO `progres` (`id_progres`, `id_laporan`, `id_teknisi`, `keterangan`, `status`, `created_at`, `updated_at`) VALUES
(1, 1, 2, 'Perbaikan lampu sedang dilakukan.', 'Dalam Proses', '2026-12-05 08:06:04', '2026-12-05 09:03:27');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `fasilitas`
--
ALTER TABLE `fasilitas`
  ADD PRIMARY KEY (`id_fasilitas`);

--
-- Indexes for table `foto_laporan`
--
ALTER TABLE `foto_laporan`
  ADD PRIMARY KEY (`id_foto`),
  ADD KEY `id_laporan` (`id_laporan`),
  ADD KEY `id_progres` (`id_progres`);

--
-- Indexes for table `laporan`
--
ALTER TABLE `laporan`
  ADD PRIMARY KEY (`id_laporan`),
  ADD UNIQUE KEY `kode_laporan` (`kode_laporan`),
  ADD KEY `id_fasilitas` (`id_fasilitas`);

--
-- Indexes for table `pengguna`
--
ALTER TABLE `pengguna`
  ADD PRIMARY KEY (`id_pengguna`),
  ADD UNIQUE KEY `email` (`email`),
  ADD UNIQUE KEY `username` (`username`);

--
-- Indexes for table `penugasan`
--
ALTER TABLE `penugasan`
  ADD PRIMARY KEY (`id_penugasan`),
  ADD UNIQUE KEY `id_laporan` (`id_laporan`),
  ADD KEY `id_teknisi` (`id_teknisi`),
  ADD KEY `fk_penugasan_admin` (`id_admin`);

--
-- Indexes for table `progres`
--
ALTER TABLE `progres`
  ADD PRIMARY KEY (`id_progres`),
  ADD KEY `id_laporan` (`id_laporan`),
  ADD KEY `id_teknisi` (`id_teknisi`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `fasilitas`
--
ALTER TABLE `fasilitas`
  MODIFY `id_fasilitas` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `foto_laporan`
--
ALTER TABLE `foto_laporan`
  MODIFY `id_foto` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `laporan`
--
ALTER TABLE `laporan`
  MODIFY `id_laporan` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `pengguna`
--
ALTER TABLE `pengguna`
  MODIFY `id_pengguna` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=5;

--
-- AUTO_INCREMENT for table `penugasan`
--
ALTER TABLE `penugasan`
  MODIFY `id_penugasan` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `progres`
--
ALTER TABLE `progres`
  MODIFY `id_progres` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `foto_laporan`
--
ALTER TABLE `foto_laporan`
  ADD CONSTRAINT `foto_laporan_ibfk_1` FOREIGN KEY (`id_laporan`) REFERENCES `laporan` (`id_laporan`),
  ADD CONSTRAINT `foto_laporan_ibfk_2` FOREIGN KEY (`id_progres`) REFERENCES `progres` (`id_progres`);

--
-- Constraints for table `laporan`
--
ALTER TABLE `laporan`
  ADD CONSTRAINT `laporan_ibfk_2` FOREIGN KEY (`id_fasilitas`) REFERENCES `fasilitas` (`id_fasilitas`);

--
-- Constraints for table `penugasan`
--
ALTER TABLE `penugasan`
  ADD CONSTRAINT `fk_penugasan_admin` FOREIGN KEY (`id_admin`) REFERENCES `pengguna` (`id_pengguna`),
  ADD CONSTRAINT `penugasan_ibfk_1` FOREIGN KEY (`id_laporan`) REFERENCES `laporan` (`id_laporan`),
  ADD CONSTRAINT `penugasan_ibfk_2` FOREIGN KEY (`id_teknisi`) REFERENCES `pengguna` (`id_pengguna`);

--
-- Constraints for table `progres`
--
ALTER TABLE `progres`
  ADD CONSTRAINT `progres_ibfk_1` FOREIGN KEY (`id_laporan`) REFERENCES `laporan` (`id_laporan`),
  ADD CONSTRAINT `progres_ibfk_2` FOREIGN KEY (`id_teknisi`) REFERENCES `pengguna` (`id_pengguna`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
