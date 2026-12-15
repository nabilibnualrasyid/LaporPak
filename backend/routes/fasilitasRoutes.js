import express from "express";
import db from "../config/database.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const { search, jenis, gedung } = req.query;

    let where = "1=1";
    const params = [];

    if (search) {
      where += " AND (nama_fasilitas LIKE ? OR jenis LIKE ? OR gedung LIKE ? OR ruangan LIKE ?)";
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }

    if (jenis) {
      where += " AND jenis = ?";
      params.push(jenis);
    }

    if (gedung) {
      where += " AND gedung = ?";
      params.push(gedung);
    }

    const [rows] = await db.query(
      `SELECT * FROM fasilitas WHERE ${where} ORDER BY nama_fasilitas ASC`,
      params
    );

    res.json(rows);
  } catch (error) {
    res.status(500).json({
      message: "Gagal mengambil data fasilitas",
      error: error.message,
    });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      nama_fasilitas,
      jenis,
      gedung,
      lokasi,
      ruangan,
      kode_qr,
    } = req.body;

    const [result] = await db.query(
      `INSERT INTO fasilitas
      (nama_fasilitas, jenis, gedung, lokasi, ruangan, kode_qr)
      VALUES (?, ?, ?, ?, ?, ?)`,
      [
        nama_fasilitas,
        jenis || null,
        gedung || null,
        lokasi || null,
        ruangan || null,
        kode_qr || null,
      ]
    );

    res.status(201).json({
      message: "Fasilitas berhasil ditambahkan!",
      id_fasilitas: result.insertId,
    });
  } catch (error) {
    res.status(500).json({
      message: "Gagal menambahkan fasilitas",
      error: error.message,
    });
  }
});

export default router;