import express from "express";
import db from "../config/database.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT 
        pn.*,
        p.nama AS nama_teknisi,
        l.kode_laporan
      FROM penugasan pn
      JOIN pengguna p ON pn.id_teknisi = p.id_pengguna
      JOIN laporan l ON pn.id_laporan = l.id_laporan`
    );

    res.json(rows);
  } catch (error) {
    res.status(500).json({
      message: "Gagal mengambil data penugasan",
      error: error.message,
    });
  }
});


router.post("/", async (req, res) => {
  try {
    const { id_laporan, id_teknisi, id_admin } = req.body;

    const [result] = await db.query(
      `INSERT INTO penugasan (id_laporan, id_teknisi, id_admin)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE
       id_teknisi = VALUES(id_teknisi),
       id_admin = VALUES(id_admin)`,
      [id_laporan, id_teknisi, id_admin || null]
    );

    res.status(201).json({
      message: "Penugasan berhasil disimpan!"
    });
  } catch (error) {
    res.status(500).json({
      message: "Gagal menyimpan penugasan",
      error: error.message
    });
  }
});


export default router;