import express from "express";
import db from "../config/database.js";
import QRCode from "qrcode";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";

dotenv.config();

export function createPenggunaRouter({
  database = db,
  jwtLibrary = jwt,
  jwtSecret = () => process.env.JWT_SECRET,
} = {}) {
const router = express.Router();

// ── GET semua pengguna (Admin) ──────────────────────────────
router.get("/", async (req, res) => {
  try {
    const [rows] = await database.query(
      `SELECT id_pengguna, nama, username, email,
       nomor_induk, role, kategori_pelapor
       FROM pengguna`
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: "Gagal mengambil data pengguna", error: error.message });
  }
});

// ── POST tambah pengguna ────────────────────────────────────
router.post("/", async (req, res) => {
  try {
    const { nama, username, email, password, nomor_induk, role, kategori_pelapor } = req.body;

    const [result] = await database.query(
      `INSERT INTO pengguna (nama, username, email, password, nomor_induk, role, kategori_pelapor)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [nama, username, email || null, password, nomor_induk || null, role, kategori_pelapor || null]
    );

    res.status(201).json({ message: "Pengguna berhasil ditambahkan!", id_pengguna: result.insertId });
  } catch (error) {
    res.status(500).json({ message: "Gagal menambahkan pengguna", error: error.message });
  }
});

// ── POST login Admin / Teknisi ──────────────────────────────
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    const [rows] = await database.query(
      `SELECT id_pengguna, nama, username, role
       FROM pengguna
       WHERE username = ? AND password = ? AND role IN ('admin', 'teknisi')`,
      [username, password]
    );

    if (rows.length === 0) {
      return res.status(401).json({ message: "Username atau password salah!" });
    }

    const secret = jwtSecret();
    const token = typeof secret === "string" && secret.trim() !== ""
      ? jwtLibrary.sign(
          { role: rows[0].role },
          secret,
          { subject: String(rows[0].id_pengguna), expiresIn: "8h" }
        )
      : undefined;

    res.json({ message: "Login berhasil!", user: rows[0], ...(token ? { token } : {}) });
  } catch (error) {
    res.status(500).json({ message: "Login gagal", error: error.message });
  }
});

// ── GET QR Code universal sebagai gambar PNG (data URL) ────
// Endpoint ini diakses frontend untuk menampilkan QR di halaman scanner
// atau untuk mengambil data URL QR yang bisa dicetak.
router.get("/qr-universal", async (req, res) => {
  try {
    const token = process.env.QR_UNIVERSAL_TOKEN;
    if (!token) {
      return res.status(500).json({ message: "QR_UNIVERSAL_TOKEN belum dikonfigurasi." });
    }

    // Buat QR Code berisi token universal
    const dataUrl = await QRCode.toDataURL(token, {
      width: 300,
      margin: 2,
      color: { dark: "#1D4ED8", light: "#FFFFFF" },
    });

    res.json({
      success: true,
      qr_data_url: dataUrl,
      message: "QR Code universal berhasil dibuat.",
    });
  } catch (error) {
    res.status(500).json({ message: "Gagal membuat QR Code", error: error.message });
  }
});

// ── POST validasi QR Code universal ────────────────────────
// Frontend mengirim token yang dibaca dari QR Code,
// backend memvalidasi apakah token sesuai dengan QR_UNIVERSAL_TOKEN.
router.post("/qr-login", async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ success: false, message: "Token wajib dikirim." });
    }

    const tokenValid = process.env.QR_UNIVERSAL_TOKEN;

    if (!tokenValid || token.trim() !== tokenValid.trim()) {
      return res.status(401).json({ success: false, message: "QR Code tidak valid." });
    }

    // QR valid — beri tanda akses berhasil (tanpa JWT, karena akses universal)
    res.json({
      success: true,
      message: "QR Code berhasil diverifikasi. Akses diberikan.",
    });
  } catch (error) {
    res.status(500).json({ message: "Validasi QR gagal", error: error.message });
  }
});

return router;
}

export default createPenggunaRouter();
