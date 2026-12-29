import express from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import db from "../config/database.js";

export function hashTokenQr(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function createQrFasilitasRouter({
  database = db,
  jwtLibrary = jwt,
  qrCode = QRCode,
  jwtSecret = () => process.env.JWT_SECRET,
  frontendUrl = () => process.env.FRONTEND_URL || "https://laporpak-three.vercel.app",
} = {}) {
  const router = express.Router();

  function requireAdmin(req, res, next) {
    const secret = jwtSecret();
    if (typeof secret !== "string" || secret.trim() === "") {
      return res.status(503).json({
        success: false,
        message: "JWT_SECRET belum dikonfigurasi pada backend.",
      });
    }

    const authorization = req.headers.authorization || "";
    const [scheme, token] = authorization.split(" ");
    if (scheme !== "Bearer" || !token) {
      return res.status(401).json({ success: false, message: "Autentikasi Admin diperlukan." });
    }

    try {
      const payload = jwtLibrary.verify(token, secret);
      if (payload.role !== "admin") {
        return res.status(403).json({ success: false, message: "Akses hanya untuk Admin." });
      }
      next();
    } catch {
      return res.status(401).json({ success: false, message: "Token Admin tidak valid atau kedaluwarsa." });
    }
  }

  router.get("/", requireAdmin, async (req, res) => {
    try {
      const [rows] = await database.query(
        `SELECT
          f.id_fasilitas, f.nama_fasilitas, f.jenis, f.gedung, f.lokasi, f.ruangan,
          q.id_qr, q.status, q.created_at
         FROM fasilitas f
         LEFT JOIN qr_fasilitas q ON q.id_fasilitas = f.id_fasilitas
         ORDER BY f.nama_fasilitas ASC, q.created_at DESC`
      );
      res.json({ success: true, data: rows });
    } catch (error) {
      console.error("Gagal mengambil daftar QR fasilitas:", error);
      res.status(500).json({ success: false, message: "Gagal mengambil daftar QR fasilitas." });
    }
  });

  router.post("/validasi", async (req, res) => {
    const { token } = req.body || {};
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
      return res.status(400).json({ success: false, message: "Token QR tidak valid." });
    }

    try {
      const [rows] = await database.query(
        `SELECT
          q.status, f.id_fasilitas, f.nama_fasilitas, f.jenis,
          f.gedung, f.lokasi, f.ruangan
         FROM qr_fasilitas q
         INNER JOIN fasilitas f ON f.id_fasilitas = q.id_fasilitas
         WHERE q.token_hash = ?
         LIMIT 1`,
        [hashTokenQr(token)]
      );

      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: "QR Code tidak ditemukan." });
      }
      if (rows[0].status !== "Aktif") {
        return res.status(410).json({ success: false, message: "QR Code ini sudah tidak aktif." });
      }

      const { id_fasilitas, nama_fasilitas, jenis, gedung, lokasi, ruangan } = rows[0];
      res.json({
        success: true,
        fasilitas: { id_fasilitas, nama_fasilitas, jenis, gedung, lokasi, ruangan },
      });
    } catch (error) {
      console.error("Gagal memvalidasi QR fasilitas:", error);
      res.status(500).json({ success: false, message: "Gagal memvalidasi QR Code." });
    }
  });

  router.post("/", requireAdmin, async (req, res) => {
    const idFasilitas = Number(req.body?.id_fasilitas);
    if (!Number.isSafeInteger(idFasilitas) || idFasilitas < 1) {
      return res.status(400).json({ success: false, message: "ID fasilitas tidak valid." });
    }

    let connection;
    try {
      connection = await database.getConnection();
      await connection.beginTransaction();

      const [fasilitas] = await connection.query(
        `SELECT id_fasilitas FROM fasilitas WHERE id_fasilitas = ? FOR UPDATE`,
        [idFasilitas]
      );
      if (fasilitas.length === 0) {
        await connection.rollback();
        return res.status(404).json({ success: false, message: "Fasilitas tidak ditemukan." });
      }

      await connection.query(
        `UPDATE qr_fasilitas SET status = 'Nonaktif'
         WHERE id_fasilitas = ? AND status = 'Aktif'`,
        [idFasilitas]
      );

      const token = crypto.randomBytes(32).toString("hex");
      const [result] = await connection.query(
        `INSERT INTO qr_fasilitas (id_fasilitas, token_hash, status)
         VALUES (?, ?, 'Aktif')`,
        [idFasilitas, hashTokenQr(token)]
      );

      const url = new URL("/akses-qr", frontendUrl());
      url.searchParams.set("token", token);
      const qrDataUrl = await qrCode.toDataURL(url.toString(), {
        width: 400,
        margin: 3,
        errorCorrectionLevel: "H",
      });

      await connection.commit();
      res.status(201).json({
        success: true,
        message: "QR fasilitas berhasil dibuat.",
        data: {
          id_qr: result.insertId,
          id_fasilitas: idFasilitas,
          status: "Aktif",
          qr_url: url.toString(),
          qr_data_url: qrDataUrl,
        },
      });
    } catch (error) {
      if (connection) await connection.rollback();
      console.error("Gagal membuat QR fasilitas:", error);
      res.status(500).json({ success: false, message: "Gagal membuat QR fasilitas." });
    } finally {
      connection?.release();
    }
  });

  router.patch("/:id/status", requireAdmin, async (req, res) => {
    const idQr = Number(req.params.id);
    const { status } = req.body || {};
    if (!Number.isSafeInteger(idQr) || idQr < 1 || !["Aktif", "Nonaktif"].includes(status)) {
      return res.status(400).json({ success: false, message: "ID QR atau status tidak valid." });
    }

    let connection;
    try {
      connection = await database.getConnection();
      await connection.beginTransaction();

      const [qrRows] = await connection.query(
        `SELECT id_fasilitas FROM qr_fasilitas WHERE id_qr = ?`,
        [idQr]
      );
      if (qrRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ success: false, message: "QR Code tidak ditemukan." });
      }

      const idFasilitas = qrRows[0].id_fasilitas;
      const [fasilitas] = await connection.query(
        `SELECT id_fasilitas FROM fasilitas WHERE id_fasilitas = ? FOR UPDATE`,
        [idFasilitas]
      );
      if (fasilitas.length === 0) {
        await connection.rollback();
        return res.status(404).json({ success: false, message: "Fasilitas QR tidak ditemukan." });
      }

      const [lockedQrRows] = await connection.query(
        `SELECT id_qr, id_fasilitas FROM qr_fasilitas WHERE id_qr = ? FOR UPDATE`,
        [idQr]
      );
      if (lockedQrRows.length === 0 || lockedQrRows[0].id_fasilitas !== idFasilitas) {
        await connection.rollback();
        return res.status(404).json({ success: false, message: "QR Code tidak ditemukan." });
      }

      if (status === "Aktif") {
        await connection.query(
          `UPDATE qr_fasilitas SET status = 'Nonaktif'
           WHERE id_fasilitas = ? AND id_qr <> ? AND status = 'Aktif'`,
          [idFasilitas, idQr]
        );
      }
      await connection.query(`UPDATE qr_fasilitas SET status = ? WHERE id_qr = ?`, [status, idQr]);
      await connection.commit();
      res.json({ success: true, message: `Status QR berhasil diubah menjadi ${status}.` });
    } catch (error) {
      if (connection) await connection.rollback();
      console.error("Gagal memperbarui status QR fasilitas:", error);
      res.status(500).json({ success: false, message: "Gagal memperbarui status QR fasilitas." });
    } finally {
      connection?.release();
    }
  });

  return router;
}

export default createQrFasilitasRouter();
