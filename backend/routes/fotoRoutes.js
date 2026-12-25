import express from "express";
import db from "../config/database.js";
import multer from "multer";
import { extname } from "path";

const router = express.Router();

const penyimpanan = multer.diskStorage({
  destination: "uploads/",
  filename: (req, file, cb) => {
    cb(null, Date.now() + extname(file.originalname));
  },
});

const upload = multer({
  storage: penyimpanan,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("File harus berupa gambar."));
    }
  },
});

// GET semua foto — dipakai admin & petugas untuk menampilkan
// foto laporan dan bukti perbaikan (difilter per id_laporan di klien)
router.get("/", async (req, res) => {
  try {
    const { id_laporan } = req.query;
    const sql = id_laporan
      ? "SELECT * FROM foto_laporan WHERE id_laporan = ? ORDER BY created_at ASC"
      : "SELECT * FROM foto_laporan ORDER BY created_at DESC";
    const params = id_laporan ? [id_laporan] : [];
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (error) {
    res.status(500).json({
      message: "Gagal mengambil data foto",
      error: error.sqlMessage || error.message,
    });
  }
});


router.post("/", upload.single("foto"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Foto wajib diunggah!",
      });
    }

    const { id_laporan, id_progres, jenis_foto } = req.body;

    if (!id_laporan || !jenis_foto) {
      return res.status(400).json({
        message: "ID laporan dan jenis foto wajib diisi!",
      });
    }

    const [result] = await db.query(
      `INSERT INTO foto_laporan
      (id_laporan, id_progres, nama_file, jenis_foto)
      VALUES (?, ?, ?, ?)`,
      [
        id_laporan,
        id_progres || null,
        req.file.filename,
        jenis_foto,
      ]
    );

    res.status(201).json({
      message: "Foto berhasil disimpan!",
      id_foto: result.insertId,
      nama_file: req.file.filename,
    });
  } catch (error) {
    res.status(500).json({
      message: "Gagal menyimpan foto",
      error: error.sqlMessage || error.message,
    });
  }
});


export default router;