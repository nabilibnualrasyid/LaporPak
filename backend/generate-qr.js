/**
 * generate-qr.js
 * Script untuk membuat file QR Code Universal LaporPak.
 *
 * Cara menjalankan:
 *   node generate-qr.js
 *
 * Output:
 *   backend/generated/qr-universal.png
 *
 * Token diambil dari QR_UNIVERSAL_TOKEN di file .env.
 * Jalankan ulang script ini setiap kali token berubah.
 */

import QRCode from "qrcode";
import dotenv from "dotenv";
import { join, dirname } from "path";
import { existsSync, mkdirSync } from "fs";
import { fileURLToPath } from "url";

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));

// ── Validasi token ─────────────────────────────────────────
const token = process.env.QR_UNIVERSAL_TOKEN;

if (!token || token.trim() === "") {
  console.error("ERROR: QR_UNIVERSAL_TOKEN tidak ditemukan di file .env");
  process.exit(1);
}

// ── Siapkan folder output ─────────────────────────────────
const outputDir = join(__dirname, "generated");
if (!existsSync(outputDir)) {
  mkdirSync(outputDir, { recursive: true });
}

const outputPath = join(outputDir, "qr-universal.png");

// ── Opsi QR Code ──────────────────────────────────────────
const options = {
  type: "png",
  width: 800,          // resolusi tinggi untuk cetak
  margin: 4,           // margin putih yang cukup agar scanner mudah membaca
  errorCorrectionLevel: "H", // Level H = tahan 30% kerusakan, cocok untuk cetak
  color: {
    dark: "#000000",   // modul QR hitam
    light: "#FFFFFF",  // latar belakang putih
  },
};

// ── Generate QR ke file PNG ───────────────────────────────
console.log("Membuat QR Code Universal LaporPak...");

QRCode.toFile(outputPath, token, options, (err) => {
  if (err) {
    console.error("Gagal membuat QR Code:", err.message);
    process.exit(1);
  }

  // Tampilkan path tanpa menampilkan isi token
  console.log("QR Code berhasil dibuat.");
  console.log("Lokasi file:", outputPath);
  console.log("Resolusi  : 800 x 800 px");
  console.log("Format    : PNG");
  console.log("Siap untuk dicetak dan ditempel di area kampus.");
});
