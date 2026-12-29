import express from "express";
import db from "../config/database.js";
import multer from "multer";
import crypto from "crypto";
import { extname } from "path";
import { existsSync, unlinkSync } from "fs";

// ── Helper token akses pelapor ─────────────────────────────
// Token acak dibuat sekali saat laporan dikirim, hash SHA-256
// disimpan di DB. Plaintext token hanya ada di sisi klien.
function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function generateTokenAkses() {
  return crypto.randomBytes(32).toString("hex");
}

// Ambil daftar hash token dari header x-akses-tokens (dipisah koma)
function hashDariHeader(req) {
  const header = req.headers["x-akses-tokens"];
  if (!header) return [];
  return String(header)
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .map(hashToken);
}

// Identitas pelapor dari header (di-encodeURIComponent oleh klien)
function identitasDariHeader(req) {
  const nama = req.headers["x-pelapor-nama"];
  const kategori = req.headers["x-pelapor-kategori"];
  if (!nama || !kategori) return null;
  try {
    return { nama: decodeURIComponent(nama), kategori: decodeURIComponent(kategori) };
  } catch {
    return null;
  }
}

// ── Multer setup (5 MB, gambar saja) ──────────────────────
const storage = multer.diskStorage({
  destination: "uploads/",
  filename: (req, file, cb) => {
    cb(null, `laporan_${Date.now()}_${crypto.randomBytes(8).toString("hex")}${extname(file.originalname)}`);
  },
});

const ALLOWED_MIME = ["image/jpeg", "image/jpg", "image/png"];

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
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

function hapusFilesJikaAda(files = []) {
  for (const file of files) hapusFileJikaAda(file.filename);
}

// ── Helper: Multer error handler (middleware) ──────────────
// Dipasang setelah setiap route yang menggunakan upload.*
// Mengubah error Multer dan error format file menjadi respons JSON.
function multerErrorHandler(err, req, res, next) {
  if (!err) return next();

  // Bersihkan file yang sudah sempat terupload jika ada error
  hapusFileJikaAda(req.file?.filename);
  hapusFilesJikaAda(req.files);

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
export function createLaporanRouter({
  database = db,
  uploadMiddleware = upload.array("foto", 5),
} = {}) {
const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const [rows] = await database.query(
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

    // Verifikasi identitas pelapor — nomor induk saja tidak cukup
    const identitas = identitasDariHeader(req);
    if (!identitas) {
      return res.status(400).json({
        success: false,
        message: "Identitas pelapor tidak lengkap. Nomor induk saja tidak cukup untuk mengakses laporan.",
      });
    }

    let where = "l.nomor_induk = ? AND l.nama_pelapor = ? AND l.kategori_pelapor = ?";
    const filterParams = [nomor_induk, identitas.nama, identitas.kategori]; // parameter khusus kondisi WHERE

    if (status && status !== "Semua") {
      where += " AND l.status = ?";
      filterParams.push(status);
    }

    if (search) {
      where += " AND (l.kode_laporan LIKE ? OR l.nama_fasilitas LIKE ?)";
      filterParams.push(`%${search}%`, `%${search}%`);
    }

    // Keamanan: laporan baru wajib cocok dengan salah satu token
    // akses yang dimiliki klien. Laporan lama (token NULL) tetap
    // mengikuti mekanisme nomor_induk agar data existing tidak hilang.
    const hashes = hashDariHeader(req);
    if (hashes.length > 0) {
      where += ` AND (l.token_akses_hash IS NULL OR l.token_akses_hash IN (${hashes.map(() => "?").join(",")}))`;
      filterParams.push(...hashes);
    } else {
      where += " AND l.token_akses_hash IS NULL";
    }

    // Hitung total SEBELUM menambahkan LIMIT/OFFSET ke params
    const [[{ total }]] = await database.query(
      `SELECT COUNT(*) AS total FROM laporan l WHERE ${where}`,
      filterParams
    );

    const offset = (Number(page) - 1) * Number(limit);

    // Query data: gunakan spread filterParams + tambahkan pagination di sini saja
    const [rows] = await database.query(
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

    // Verifikasi identitas pelapor — nomor induk saja tidak cukup
    const identitas = identitasDariHeader(req);
    if (!identitas) {
      return res.status(400).json({
        success: false,
        message: "Identitas pelapor tidak lengkap. Nomor induk saja tidak cukup untuk mengakses laporan.",
      });
    }

    const [rows] = await database.query(
      `SELECT
        l.*,
        p.nama AS nama_teknisi,
        p.username AS username_teknisi
       FROM laporan l
       LEFT JOIN penugasan pn ON l.id_laporan = pn.id_laporan
       LEFT JOIN pengguna p ON pn.id_teknisi = p.id_pengguna
       WHERE l.id_laporan = ? AND l.nomor_induk = ?
         AND l.nama_pelapor = ? AND l.kategori_pelapor = ?`,
      [id_laporan, nomor_induk, identitas.nama, identitas.kategori]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Laporan tidak ditemukan atau bukan milik Anda." });
    }

    const laporan = rows[0];

    // Laporan baru (punya token_akses_hash) wajib token yang cocok.
    // Laporan lama (token NULL) tetap wajib kode_laporan.
    if (laporan.token_akses_hash) {
      const token = req.headers["x-akses-token"];
      if (!token || hashToken(token) !== laporan.token_akses_hash) {
        return res.status(403).json({ message: "Token akses laporan tidak valid." });
      }
    } else {
      // Laporan lama: wajib kode_laporan. Bila kode_laporan NULL
      // (data lama), fallback ke id_laporan sebagai identitas.
      if (!kode) {
        return res.status(400).json({ message: "Parameter kode_laporan wajib disertakan." });
      }
      const kodeExpected = laporan.kode_laporan ?? String(laporan.id_laporan);
      if (String(kode) !== String(kodeExpected)) {
        return res.status(404).json({ message: "Laporan tidak ditemukan atau bukan milik Anda." });
      }
    }

    // Jangan kirim hash token ke klien
    delete laporan.token_akses_hash;

    // Ambil foto laporan
    const [fotos] = await database.query(
      `SELECT nama_file, jenis_foto, created_at FROM foto_laporan WHERE id_laporan = ?`,
      [id_laporan]
    );

    // Ambil progres / timeline
    const [progres] = await database.query(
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
router.post("/", uploadMiddleware, async (req, res) => {
  let conn;
  const uploadedFiles = req.files || [];
  try {
    conn = await database.getConnection();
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
      token_qr,
    } = req.body;

    if (!deskripsi) {
      await conn.rollback();
      hapusFilesJikaAda(uploadedFiles);
      return res.status(400).json({ success: false, message: "Deskripsi kerusakan wajib diisi." });
    }

    if (uploadedFiles.length === 0) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: "Foto kerusakan wajib diunggah." });
    }

    let fasilitasLaporan = {
      id_fasilitas: id_fasilitas || null,
      lokasi_gedung,
      detail_lokasi,
      jenis_fasilitas,
      nama_fasilitas,
    };

    if (token_qr) {
      if (typeof token_qr !== "string" || !/^[a-f0-9]{64}$/.test(token_qr)) {
        await conn.rollback();
        hapusFilesJikaAda(uploadedFiles);
        return res.status(400).json({ success: false, message: "Token QR tidak valid." });
      }

      const tokenHash = crypto.createHash("sha256").update(token_qr).digest("hex");
      const [fasilitas] = await conn.query(
        `SELECT
          q.id_fasilitas, q.status, f.nama_fasilitas, f.jenis,
          f.gedung, f.lokasi, f.ruangan
         FROM qr_fasilitas q
         INNER JOIN fasilitas f ON f.id_fasilitas = q.id_fasilitas
         WHERE q.token_hash = ?
         LIMIT 1
         FOR UPDATE`,
        [tokenHash]
      );

      if (fasilitas.length === 0) {
        await conn.rollback();
        hapusFilesJikaAda(uploadedFiles);
        return res.status(404).json({ success: false, message: "QR Code tidak ditemukan." });
      }
      if (fasilitas[0].status !== "Aktif") {
        await conn.rollback();
        hapusFilesJikaAda(uploadedFiles);
        return res.status(410).json({ success: false, message: "QR Code ini sudah tidak aktif." });
      }

      const qrFasilitas = fasilitas[0];
      fasilitasLaporan = {
        id_fasilitas: qrFasilitas.id_fasilitas,
        lokasi_gedung: qrFasilitas.gedung || "Gedung tidak dicantumkan",
        detail_lokasi: [qrFasilitas.lokasi, qrFasilitas.ruangan].filter(Boolean).join(", ")
          || qrFasilitas.nama_fasilitas,
        jenis_fasilitas: qrFasilitas.jenis || "Lainnya",
        nama_fasilitas: qrFasilitas.nama_fasilitas,
      };
    }

    if (
      !fasilitasLaporan.lokasi_gedung
      || !fasilitasLaporan.detail_lokasi
      || !fasilitasLaporan.jenis_fasilitas
      || !fasilitasLaporan.nama_fasilitas
    ) {
      await conn.rollback();
      hapusFilesJikaAda(uploadedFiles);
      return res.status(400).json({ success: false, message: "Data fasilitas laporan belum lengkap." });
    }

    // Generate kode laporan unik
    const kode_laporan = await generateKodeLaporan(conn);

    // Token akses acak — plaintext hanya dikembalikan sekali ke klien,
    // yang disimpan adalah hash SHA-256-nya.
    const tokenAkses = generateTokenAkses();
    const tokenAksesHash = hashToken(tokenAkses);

    // Insert laporan
    const [resultLaporan] = await conn.query(
      `INSERT INTO laporan
       (kode_laporan, token_akses_hash, nama_pelapor, kategori_pelapor, nomor_induk,
        id_fasilitas, lokasi_gedung, detail_lokasi,
        jenis_fasilitas, nama_fasilitas, deskripsi)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        kode_laporan,
        tokenAksesHash,
        nama_pelapor || null,
        kategori_pelapor || null,
        nomor_induk || null,
        fasilitasLaporan.id_fasilitas,
        fasilitasLaporan.lokasi_gedung,
        fasilitasLaporan.detail_lokasi,
        fasilitasLaporan.jenis_fasilitas,
        fasilitasLaporan.nama_fasilitas,
        deskripsi,
      ]
    );

    const id_laporan = resultLaporan.insertId;

    for (const file of uploadedFiles) {
      await conn.query(
        `INSERT INTO foto_laporan (id_laporan, nama_file, jenis_foto)
         VALUES (?, ?, 'Laporan')`,
        [id_laporan, file.filename]
      );
    }

    await conn.commit();

    res.status(201).json({
      success: true,
      message: "Laporan berhasil dikirim!",
      id_laporan,
      kode_laporan,
      token_akses: tokenAkses,
      status: "Menunggu verifikasi",
    });
  } catch (error) {
    if (conn) await conn.rollback();
    hapusFilesJikaAda(uploadedFiles);
    res.status(500).json({ success: false, message: "Gagal mengirim laporan", error: error.sqlMessage || error.message });
  } finally {
    conn?.release();
  }
});

// Error handler Multer — WAJIB dipasang tepat setelah route POST
// Express mengenali error middleware dari 4 parameter (err, req, res, next)
router.use(multerErrorHandler);

// ── PUT update laporan (Admin) ──────────────────────────────
// Hanya mengubah field yang dikirim — field yang tidak ada di
// body tidak disentuh (mencegah tertimpanya nilai menjadi NULL).
const FIELD_LAPORAN_BISA_DIUBAH = [
  "tingkat_kerusakan",
  "dampak",
  "prioritas",
  "status",
  "alasan_penolakan",
];

router.put("/:id", async (req, res) => {
  try {
    const setClauses = [];
    const params = [];

    for (const field of FIELD_LAPORAN_BISA_DIUBAH) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        setClauses.push(`${field} = ?`);
        params.push(field === "alasan_penolakan" ? (req.body[field] || null) : req.body[field]);
      }
    }

    if (setClauses.length === 0) {
      return res.status(400).json({ message: "Tidak ada field yang diperbarui." });
    }

    params.push(req.params.id);
    await database.query(
      `UPDATE laporan SET ${setClauses.join(", ")} WHERE id_laporan = ?`,
      params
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
    await database.query("UPDATE laporan SET status = ? WHERE id_laporan = ?", [status, req.params.id]);
    res.json({ message: "Status laporan berhasil diperbarui!" });
  } catch (error) {
    res.status(500).json({ message: "Gagal memperbarui status laporan", error: error.message });
  }
});

return router;
}

export default createLaporanRouter();
