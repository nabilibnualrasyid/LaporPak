
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import db from "./config/database.js";
import penggunaRoutes from "./routes/penggunaRoutes.js";
import fasilitasRoutes from "./routes/fasilitasRoutes.js";
import laporanRoutes from "./routes/laporanRoutes.js";
import penugasanRoutes from "./routes/penugasanRoutes.js";
import progresRoutes from "./routes/progresRoutes.js";
import fotoRoutes from "./routes/fotoRoutes.js";
import qrFasilitasRoutes from "./routes/qrFasilitasRoutes.js";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static("uploads"));

app.get("/", (req, res) => {
  res.send("Backend LaporPak berhasil berjalan!");
});

app.get("/test-db", async (req, res) => {
  try {
    const [rows] = await db.query("SELECT 1 AS hasil");

    res.json({
      message: "Database LaporPak berhasil terhubung!",
      data: rows,
    });
  } catch (error) {
    res.status(500).json({
      message: "Koneksi database gagal!",
      error: error.message,
    });
  }
});

app.use("/api/pengguna", penggunaRoutes);

app.use("/api/fasilitas", fasilitasRoutes);

app.use("/api/laporan", laporanRoutes);

app.use("/api/penugasan", penugasanRoutes);

app.use("/api/progres", progresRoutes);

app.use("/api/foto", fotoRoutes);

app.use("/api/qr-fasilitas", qrFasilitasRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server LaporPak berjalan pada port ${PORT}`);
});