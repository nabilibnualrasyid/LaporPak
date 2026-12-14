import express from "express";
import db from "../config/database.js";
import multer from "multer";
import { extname } from "path";
import { existsSync, unlinkSync } from "fs";

const router = express.Router();

// ── Multer setup (5 MB, gambar saja) ──────────────────────
const storage = multer.diskStorage({
  destination: "uploads/",
  filename: (req, file, cb) => {
    cb(null, `laporan_${Date.now()}${extname(file.originalname)}`);
  },
});

const ALLOWED_MIME = ["image/jpeg", "image/jpg", "image/png"];

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME.includes(file.mimetype)) {
      cb(null, true);
    } else {
      // Gunakan MulterError agar bisa dibedakan dari error lain
      cb(new multer.MulterError(
        "LIMIT_UNEXPECTED_FILE",
        file.fieldname
      ));
    }
  },
});

// ── Helper: hapus file upload yang gagal ───────────────────
function hapusFileJikaAda(filename) {
  if (!filename) return;
  const path = `uploads/${filename}`;
  if (existsSync(path)) {
    try { unlinkSync(path); } catch {}
  }
}

// ── Helper: Multer error handler (middleware) ──────────────
// Dipasang setelah setiap route yang menggunakan upload.*
// Mengubah error Multer dan error format file menjadi respons JSON.
function multerErrorHandler(err, req, res, next) {
  if (!err) return next();

  // Bersihkan file yang sudah sempat terupload jika ada error
  hapusFileJikaAda(req.file?.filename);

  if (err instanceof multer.MulterError) {
    // Error dari library Multer sendiri
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        success: false,
        message: "Ukuran file terlalu besar. Maksimal 5 MB.",
        code: err.code,
      });
    }
    if (err.code === "LIMIT_UNEXPECTED_FILE") {
      return res.status(415).json({
        success: false,
        message: "Format file tidak diizinkan. Gunakan JPG, JPEG, atau PNG.",
        code: err.code,
      });
    }
    // MulterError lainnya
    return res.status(400).json({
      success: false,
      message: `Error upload: ${err.message}`,
      code: err.code,
    });
  }

  // Error lain yang bukan dari Multer — teruskan ke Express error handler
  next(err);
}

// ── Helper: generate kode_laporan unik ─────────────────────
async function generateKodeLaporan(conn) {
  const tahun = new Date().getFullYear();
  const prefix = `SFR-${tahun}-`;

  // Ambil nomor urut tertinggi hari ini
  const [rows] = await conn.query(
    `SELECT kode_laporan FROM laporan
     WHERE kode_laporan LIKE ? ORDER BY id_laporan DESC LIMIT 1`,
    [`${prefix}%`]
  );

  let nomor = 1;
  if (rows.length > 0) {
    const bagian = rows[0].kode_laporan.split("-");
    const nomorLama = parseInt(bagian[bagian.length - 1], 10);
    if (!isNaN(nomorLama)) nomor = nomorLama + 1;
  }

  return `${prefix}${String(nomor).padStart(5, "0")}`;
}

// ── GET semua laporan (Admin / Teknisi) ────────────────────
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
    res.status(500).json({ message: "Gagal mengambil data laporan", error: error.message });
  }
});

// ── GET laporan milik satu pelapor (by nomor_induk) ────────
// Digunakan oleh halaman Status dan Riwayat Laporan pelapor.
// Pelapor hanya bisa melihat laporan dengan nomor_induk-nya sendiri.
router.get("/milik/:nomor_induk", async (req, res) => {
  try {
    const { nomor_induk } = req.params;
    const { status, search, page = 1, limit = 20 } = req.query;

    let where = "l.nomor_induk = ?";
    const filterParams = [nomor_induk]; // parameter khusus kondisi WHERE

    if (status && status !== "Semua") {
      where += " AND l.status = ?";
      filterParams.push(status);
    }

    if (search) {
      where += " AND (l.kode_laporan LIKE ? OR l.nama_fasilitas LIKE ?)";
      filterParams.push(`%${search}%`, `%${search}%`);
    }

    // Hitung total SEBELUM menambahkan LIMIT/OFFSET ke params
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM laporan l WHERE ${where}`,
      filterParams
    );

    const offset = (Number(page) - 1) * Number(limit);

    // Query data: gunakan spread filterParams + tambahkan pagination di sini saja
    const [rows] = await db.query(
      `SELECT
        l.id_laporan, l.kode_laporan, l.nama_fasilitas,
        l.lokasi_gedung, l.detail_lokasi, l.jenis_fasilitas,
        l.deskripsi, l.status, l.prioritas, l.tingkat_kerusakan,
        l.dampak, l.alasan_penolakan, l.created_at,
        l.nama_pelapor, l.kategori_pelapor, l.nomor_induk,
        p.nama AS nama_teknisi
       FROM laporan l
       LEFT JOIN penugasan pn ON l.id_laporan = pn.id_laporan
       LEFT JOIN pengguna p ON pn.id_teknisi = p.id_pengguna
       WHERE ${where}
       ORDER BY l.created_at DESC
       LIMIT ? OFFSET ?`,
      [...filterParams, Number(limit), offset]
    );

    res.json({ success: true, data: rows, total, page: Number(page), limit: Number(limit) });
  } catch (error) {
    res.status(500).json({ message: "Gagal mengambil laporan pelapor", error: error.message });
  }
});

// ── GET detail laporan (pelapor hanya bisa akses miliknya) ─
router.get("/milik/:nomor_induk/:id_laporan", async (req, res) => {
  try {
    const { nomor_induk, id_laporan } = req.params;
    const { kode } = req.query;

    // kode_laporan wajib disertakan agar tidak bisa ditebak dari id numerik saja
    if (!kode) {
      return res.status(400).json({ message: "Parameter kode_laporan wajib disertakan." });
    }

    const [rows] = await db.query(
      `SELECT
        l.*,
        p.nama AS nama_teknisi,
        p.username AS username_teknisi
       FROM laporan l
       LEFT JOIN penugasan pn ON l.id_laporan = pn.id_laporan
       LEFT JOIN pengguna p ON pn.id_teknisi = p.id_pengguna
       WHERE l.id_laporan = ? AND l.nomor_induk = ? AND l.kode_laporan = ?`,
      [id_laporan, nomor_induk, kode]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Laporan tidak ditemukan atau bukan milik Anda." });
    }

    // Ambil foto laporan
    const [fotos] = await db.query(
      `SELECT nama_file, jenis_foto, created_at FROM foto_laporan WHERE id_laporan = ?`,
      [id_laporan]
    );

    // Ambil progres / timeline
    const [progres] = await db.query(
      `SELECT pr.keterangan, pr.status, pr.created_at,
              pg.nama AS nama_teknisi
       FROM progres pr
       LEFT JOIN pengguna pg ON pr.id_teknisi = pg.id_pengguna
       WHERE pr.id_laporan = ?
       ORDER BY pr.created_at ASC`,
      [id_laporan]
    );

    res.json({ success: true, data: rows[0], fotos, progres });
  } catch (error) {
    res.status(500).json({ message: "Gagal mengambil detail laporan", error: error.message });
  }
});

// ── POST buat laporan baru + upload foto (transaksi) ──────
router.post("/", upload.single("foto"), async (req, res) => {
  const conn = await db.getConnection();
  const uploadedFile = req.file?.filename || null;

  try {
    await conn.beginTransaction();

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

    // Validasi field wajib di backend
    if (!lokasi_gedung || !detail_lokasi || !jenis_fasilitas || !nama_fasilitas || !deskripsi) {
      await conn.rollback();
      hapusFileJikaAda(uploadedFile);
      return res.status(400).json({ success: false, message: "Semua field wajib diisi." });
    }

    if (!req.file) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: "Foto kerusakan wajib diunggah." });
    }

    // Generate kode laporan unik
    const kode_laporan = await generateKodeLaporan(conn);

    // Insert laporan
    const [resultLaporan] = await conn.query(
      `INSERT INTO laporan
       (kode_laporan, nama_pelapor, kategori_pelapor, nomor_induk,
        id_fasilitas, lokasi_gedung, detail_lokasi,
        jenis_fasilitas, nama_fasilitas, deskripsi)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        kode_laporan,
        nama_pelapor || null,
        kategori_pelapor || null,
        nomor_induk || null,
        id_fasilitas || null,
        lokasi_gedung,
        detail_lokasi,
        jenis_fasilitas,
        nama_fasilitas,
        deskripsi,
      ]
    );

    const id_laporan = resultLaporan.insertId;

    // Insert foto
    await conn.query(
      `INSERT INTO foto_laporan (id_laporan, nama_file, jenis_foto)
       VALUES (?, ?, 'Laporan')`,
      [id_laporan, req.file.filename]
    );

    await conn.commit();

    res.status(201).json({
      success: true,
      message: "Laporan berhasil dikirim!",
      id_laporan,
      kode_laporan,
      status: "Menunggu verifikasi",
    });
  } catch (error) {
    await conn.rollback();
    hapusFileJikaAda(req.file?.filename);
    res.status(500).json({ success: false, message: "Gagal mengirim laporan", error: error.sqlMessage || error.message });
  } finally {
    conn.release();
  }
});

// Error handler Multer — WAJIB dipasang tepat setelah route POST
// Express mengenali error middleware dari 4 parameter (err, req, res, next)
router.use(multerErrorHandler);

// ── PUT update laporan (Admin) ──────────────────────────────
router.put("/:id", async (req, res) => {
  try {
    const { tingkat_kerusakan, dampak, prioritas, status, alasan_penolakan } = req.body;

    await db.query(
      `UPDATE laporan SET
        tingkat_kerusakan = ?, dampak = ?, prioritas = ?,
        status = ?, alasan_penolakan = ?
       WHERE id_laporan = ?`,
      [tingkat_kerusakan, dampak, prioritas, status, alasan_penolakan || null, req.params.id]
    );

    res.json({ message: "Laporan berhasil diperbarui!" });
  } catch (error) {
    res.status(500).json({ message: "Gagal memperbarui laporan", error: error.sqlMessage || error.message });
  }
});

// ── PATCH ubah status laporan ───────────────────────────────
router.patch("/:id/status", async (req, res) => {
  try {
    const { status } = req.body;
    await db.query("UPDATE laporan SET status = ? WHERE id_laporan = ?", [status, req.params.id]);
    res.json({ message: "Status laporan berhasil diperbarui!" });
  } catch (error) {
    res.status(500).json({ message: "Gagal memperbarui status laporan", error: error.message });
  }
});

export default router;
