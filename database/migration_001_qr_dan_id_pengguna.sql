-- ============================================================
-- Migration 001: Tambah kolom id_pengguna di tabel laporan,
--                dan buat tabel qr_pengguna
-- 
-- AMAN: Tidak menghapus tabel, kolom, atau data yang sudah ada.
-- Gunakan ALTER TABLE ... IF NOT EXISTS / ADD COLUMN jika
-- kolom belum ada. Jalankan dengan hati-hati di production.
-- ============================================================

USE laporpak;

-- ------------------------------------------------------------
-- 1. Tambah kolom id_pengguna di tabel laporan
--    (nullable agar laporan lama tidak error)
-- ------------------------------------------------------------
ALTER TABLE `laporan`
  ADD COLUMN IF NOT EXISTS `id_pengguna` int(11) DEFAULT NULL
    COMMENT 'FK ke tabel pengguna, nullable untuk laporan lama'
    AFTER `nomor_induk`;

-- Tambah index dan foreign key hanya jika belum ada
-- (MariaDB 10.4+ mendukung IF NOT EXISTS untuk index)
ALTER TABLE `laporan`
  ADD INDEX IF NOT EXISTS `idx_laporan_id_pengguna` (`id_pengguna`);

-- Tambah foreign key (jalankan manual jika sudah ada)
-- ALTER TABLE `laporan`
--   ADD CONSTRAINT `fk_laporan_pengguna`
--   FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id_pengguna`)
--   ON DELETE SET NULL ON UPDATE CASCADE;

-- ------------------------------------------------------------
-- 2. Buat tabel qr_pengguna (jika belum ada)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `qr_pengguna` (
  `id_qr`        int(11)      NOT NULL AUTO_INCREMENT,
  `id_pengguna`  int(11)      NOT NULL,
  `token_hash`   varchar(255) NOT NULL COMMENT 'SHA-256 hash dari token QR acak',
  `status`       enum('aktif','nonaktif','kedaluwarsa') NOT NULL DEFAULT 'aktif',
  `created_at`   timestamp    NOT NULL DEFAULT current_timestamp(),
  `expires_at`   timestamp    NULL     DEFAULT NULL COMMENT 'NULL = tidak ada masa berlaku',
  `updated_at`   timestamp    NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id_qr`),
  UNIQUE KEY `uq_token_hash` (`token_hash`),
  KEY `idx_qr_id_pengguna` (`id_pengguna`),
  KEY `idx_qr_status` (`status`),
  CONSTRAINT `fk_qr_pengguna`
    FOREIGN KEY (`id_pengguna`) REFERENCES `pengguna` (`id_pengguna`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
  COMMENT='Tabel token QR Code untuk login pengguna (pelapor)';

-- ------------------------------------------------------------
-- 3. Buat tabel riwayat_status_laporan (jika belum ada)
--    Untuk timeline progress di halaman detail laporan
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `riwayat_status_laporan` (
  `id_riwayat`        int(11)      NOT NULL AUTO_INCREMENT,
  `id_laporan`        int(11)      NOT NULL,
  `status`            varchar(50)  NOT NULL,
  `keterangan`        text         DEFAULT NULL,
  `id_pengguna_pelaku` int(11)     DEFAULT NULL COMMENT 'Admin atau teknisi yang melakukan perubahan',
  `created_at`        timestamp    NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id_riwayat`),
  KEY `idx_riwayat_id_laporan` (`id_laporan`),
  KEY `idx_riwayat_id_pelaku`  (`id_pengguna_pelaku`),
  CONSTRAINT `fk_riwayat_laporan`
    FOREIGN KEY (`id_laporan`) REFERENCES `laporan` (`id_laporan`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_riwayat_pelaku`
    FOREIGN KEY (`id_pengguna_pelaku`) REFERENCES `pengguna` (`id_pengguna`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
  COMMENT='Riwayat perubahan status laporan untuk timeline';

-- ------------------------------------------------------------
-- 4. Tambahkan kolom JWT_SECRET hint ke .env (hanya komentar)
--    Pastikan .env sudah berisi: JWT_SECRET=<string-panjang-acak>
-- ------------------------------------------------------------

-- ============================================================
-- Selesai. Verifikasi dengan:
--   SHOW COLUMNS FROM laporan LIKE 'id_pengguna';
--   SHOW TABLES LIKE 'qr_pengguna';
--   SHOW TABLES LIKE 'riwayat_status_laporan';
-- ============================================================
