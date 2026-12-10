import express from "express";
import db from "../config/database.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM progres"
    );

    res.json(rows);
  } catch (error) {
    res.status(500).json({
      message: "Gagal mengambil data progres",
      error: error.message,
    });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      id_laporan,
      id_teknisi,
      keterangan,
      status,
    } = req.body;

    const [result] = await db.query(
      `INSERT INTO progres
      (id_laporan, id_teknisi, keterangan, status)
      VALUES (?, ?, ?, ?)`,
      [id_laporan, id_teknisi, keterangan, status]
    );

    res.status(201).json({
      message: "Progres berhasil ditambahkan!",
      id_progres: result.insertId,
    });
  } catch (error) {
    res.status(500).json({
      message: "Gagal menambahkan progres",
      error: error.message,
    });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { keterangan, status } = req.body;

    await db.query(
      `UPDATE progres
       SET keterangan = ?, status = ?
       WHERE id_progres = ?`,
      [keterangan, status, req.params.id]
    );

    res.json({
      message: "Progres berhasil diperbarui!",
    });
  } catch (error) {
    res.status(500).json({
      message: "Gagal memperbarui progres",
      error: error.sqlMessage || error.message,
    });
  }
});

export default router;