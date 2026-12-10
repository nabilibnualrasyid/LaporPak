import express from "express";
import db from "../config/database.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id_pengguna, nama, username, email,
       nomor_induk, role, kategori_pelapor
       FROM pengguna`
    );

    res.json(rows);
  } catch (error) {
    res.status(500).json({
      message: "Gagal mengambil data pengguna",
      error: error.message,
    });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      nama,
      username,
      email,
      password,
      nomor_induk,
      role,
      kategori_pelapor,
    } = req.body;

    const [result] = await db.query(
      `INSERT INTO pengguna
      (nama, username, email, password, nomor_induk, role, kategori_pelapor)
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        nama,
        username,
        email || null,
        password,
        nomor_induk || null,
        role,
        kategori_pelapor || null,
      ]
    );

    res.status(201).json({
      message: "Pengguna berhasil ditambahkan!",
      id_pengguna: result.insertId,
    });
  } catch (error) {
    res.status(500).json({
      message: "Gagal menambahkan pengguna",
      error: error.message,
    });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    const [rows] = await db.query(
      `SELECT id_pengguna, nama, username, role
       FROM pengguna
       WHERE username = ?
       AND password = ?
       AND role IN ('admin', 'teknisi')`,
      [username, password]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        message: "Username atau password salah!",
      });
    }

    res.json({
      message: "Login berhasil!",
      user: rows[0],
    });
  } catch (error) {
    res.status(500).json({
      message: "Login gagal",
      error: error.message,
    });
  }
});

export default router;