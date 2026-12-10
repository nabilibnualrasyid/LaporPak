import express from "express";
import db from "../config/database.js";

const router = express.Router();



router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT
        l.*,
        p.nama AS nama_teknisi,
        p.username AS username_teknisi
      FROM laporan l
      LEFT JOIN penugasan pn ON l.id_laporan = pn.id_laporan
      LEFT JOIN pengguna p ON pn.id_teknisi = p.id_pengguna
      ORDER BY l.created_at DESC`
    );

    res.json(rows);
  } catch (error) {
    res.status(500).json({
      message: "Gagal mengambil data laporan",
      error: error.message,
    });
  }
});



router.post("/", async (req, res) => {
  try {
    const {
      nama_pelapor,
      kategori_pelapor,
      nomor_induk,
      id_fasilitas,
      lokasi_gedung,
      detail_lokasi,
      jenis_fasilitas,
      nama_fasilitas,
      deskripsi,
    } = req.body;

    const [result] = await db.query(
      `INSERT INTO laporan
      (nama_pelapor, kategori_pelapor, nomor_induk,
      id_fasilitas, lokasi_gedung, detail_lokasi,
      jenis_fasilitas, nama_fasilitas, deskripsi)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        nama_pelapor,
        kategori_pelapor,
        nomor_induk,
        id_fasilitas || null,
        lokasi_gedung,
        detail_lokasi,
        jenis_fasilitas,
        nama_fasilitas,
        deskripsi,
      ]
    );

    res.status(201).json({
      message: "Laporan berhasil ditambahkan!",
      id_laporan: result.insertId,
    });
  } catch (error) {
    res.status(500).json({
      message: "Gagal menambahkan laporan",
      error: error.sqlMessage || error.message,
    });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const {
      tingkat_kerusakan,
      dampak,
      prioritas,
      status,
      alasan_penolakan,
    } = req.body;

    const [result] = await db.query(
      `UPDATE laporan SET
        tingkat_kerusakan = ?,
        dampak = ?,
        prioritas = ?,
        status = ?,
        alasan_penolakan = ?
      WHERE id_laporan = ?`,
      [
        tingkat_kerusakan,
        dampak,
        prioritas,
        status,
        alasan_penolakan || null,
        req.params.id,
      ]
    );

    res.json({
      message: "Laporan berhasil diperbarui!",
    });
  } catch (error) {
    res.status(500).json({
      message: "Gagal memperbarui laporan",
      error: error.sqlMessage || error.message,
    });
  }
});

// Mengubah status laporan
router.patch("/:id/status", async (req, res) => {
  try {
    const { status } = req.body;
    const { id } = req.params;

    await db.query(
      "UPDATE laporan SET status = ? WHERE id_laporan = ?",
      [status, id]
    );

    res.json({ message: "Status laporan berhasil diperbarui!" });
  } catch (error) {
    res.status(500).json({
      message: "Gagal memperbarui status laporan",
      error: error.message,
    });
  }
});


export default router;