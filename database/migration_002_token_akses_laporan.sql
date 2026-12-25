-- ============================================================
-- Migration 002: Token akses laporan untuk pelapor
--
-- Menambahkan kolom token_akses_hash pada tabel laporan.
-- Hash SHA-256 dari token acak yang hanya diberikan sekali
-- kepada pelapor saat laporan berhasil dibuat.
--
-- AMAN: Non-destruktif. Hanya menambah kolom dan index.
-- Laporan lama bernilai NULL dan tetap dapat diakses melalui
-- verifikasi identitas pelapor (nama + nomor induk + kategori)
-- ditambah kode laporan.
--
-- Catatan: jalankan SEKALI. MySQL tidak mendukung
-- "IF NOT EXISTS" untuk ADD COLUMN/INDEX.
-- ============================================================

USE laporpak;

ALTER TABLE `laporan`
  ADD COLUMN `token_akses_hash` char(64) DEFAULT NULL
    COMMENT 'SHA-256 hash token akses laporan milik pelapor'
    AFTER `kode_laporan`;

ALTER TABLE `laporan`
  ADD INDEX `idx_laporan_token_akses` (`token_akses_hash`);

-- ============================================================
-- Verifikasi:
--   SHOW COLUMNS FROM laporan LIKE 'token_akses_hash';
--   SHOW INDEX FROM laporan WHERE Key_name = 'idx_laporan_token_akses';
-- ============================================================
