import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { existsSync, readdirSync, unlinkSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import process from "node:process";
import { test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import { generateQrUniversal } from "../generate-qr.js";
import { createLaporanRouter } from "../routes/laporanRoutes.js";
import { createPenggunaRouter } from "../routes/penggunaRoutes.js";
import { createQrFasilitasRouter, hashTokenQr } from "../routes/qrFasilitasRoutes.js";

const JWT_SECRET = "test-only-jwt-secret";
const facility = {
  id_fasilitas: 7,
  nama_fasilitas: "Lampu Ruang Kelas",
  jenis: "Elektronik",
  gedung: "Gedung A",
  lokasi: "Lantai 2",
  ruangan: "A203",
};

test("universal QR generator creates a PNG with the public report form URL", async () => {
  const outputDir = await mkdtemp(join(tmpdir(), "laporpak-qr-test-"));
  const outputFile = join(outputDir, "qr-universal.png");
  let encodedValue;

  try {
    const generatedPath = await generateQrUniversal({
      outputFile,
      qrCode: {
        async toBuffer(value, options) {
          encodedValue = value;
          return QRCode.toBuffer(value, options);
        },
      },
    });

    assert.equal(generatedPath, outputFile);
    assert.equal(encodedValue, "https://laporpak-three.vercel.app/pengguna/laporan");
    const png = await readFile(generatedPath);
    assert.deepEqual(png.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
});

function createDatabase() {
  const qrs = [];
  const laporan = [];
  const fotos = [];
  let nextQrId = 1;
  const facilityLocks = new Map();

  function lockFasilitas(idFasilitas) {
    let lock = facilityLocks.get(idFasilitas);
    if (!lock) {
      lock = { held: false, waiting: [] };
      facilityLocks.set(idFasilitas, lock);
    }

    function createRelease() {
      return () => {
        const next = lock.waiting.shift();
        if (next) next(createRelease());
        else lock.held = false;
      };
    }

    if (!lock.held) {
      lock.held = true;
      return Promise.resolve(createRelease());
    }
    return new Promise((resolve) => lock.waiting.push(resolve));
  }

  async function query(sql, params = []) {
    if (sql.includes("FROM pengguna") && sql.includes("WHERE username = ?")) {
      const users = {
        admin: { id_pengguna: 1, nama: "Admin", username: "admin", role: "admin" },
        petugas: { id_pengguna: 2, nama: "Petugas", username: "petugas", role: "teknisi" },
      };
      const user = users[params[0]];
      return [user && params[1] === "password" ? [user] : []];
    }
    if (sql.includes("FROM fasilitas f") && sql.includes("LEFT JOIN qr_fasilitas")) {
      if (qrs.length === 0) return [[{ ...facility, id_qr: null, status: null, created_at: null }]];
      return [qrs.map((qr) => ({ ...facility, id_qr: qr.id_qr, status: qr.status, created_at: null }))];
    }
    if (sql.includes("FROM qr_fasilitas q") && sql.includes("INNER JOIN fasilitas")) {
      const qr = qrs.find((item) => item.token_hash === params[0]);
      return [qr ? [{ ...facility, id_fasilitas: qr.id_fasilitas, status: qr.status }] : []];
    }
    return [[]];
  }

  function createConnection() {
    const releaseLocks = [];
    const lockedFacilities = new Set();
    return {
    async beginTransaction() {},
    async commit() {
      while (releaseLocks.length) releaseLocks.pop()();
    },
    async rollback() {
      while (releaseLocks.length) releaseLocks.pop()();
    },
    release() {
      while (releaseLocks.length) releaseLocks.pop()();
    },
    async query(sql, params = []) {
      if (sql.includes("FROM qr_fasilitas q") && sql.includes("INNER JOIN fasilitas")) {
        return query(sql, params);
      }
      if (sql.includes("SELECT id_fasilitas FROM fasilitas")) {
        if (sql.includes("FOR UPDATE") && !lockedFacilities.has(params[0])) {
          releaseLocks.push(await lockFasilitas(params[0]));
          lockedFacilities.add(params[0]);
        }
        return [params[0] === facility.id_fasilitas ? [{ id_fasilitas: facility.id_fasilitas }] : []];
      }
      if (sql.includes("UPDATE qr_fasilitas SET status = 'Nonaktif'")) {
        const [idFasilitas, excludedId] = params;
        for (const qr of qrs) {
          if (qr.id_fasilitas === idFasilitas && (!sql.includes("id_qr <> ?") || qr.id_qr !== excludedId)) {
            qr.status = "Nonaktif";
          }
        }
        return [{ affectedRows: 1 }];
      }
      if (sql.includes("INSERT INTO qr_fasilitas")) {
        const row = { id_qr: nextQrId++, id_fasilitas: params[0], token_hash: params[1], status: "Aktif" };
        qrs.push(row);
        return [{ insertId: row.id_qr }];
      }
      if (sql.includes("SELECT id_fasilitas FROM qr_fasilitas WHERE id_qr = ?")) {
        const row = qrs.find((item) => item.id_qr === params[0]);
        return [row ? [{ id_fasilitas: row.id_fasilitas }] : []];
      }
      if (sql.includes("SELECT id_qr, id_fasilitas FROM qr_fasilitas")) {
        const row = qrs.find((item) => item.id_qr === params[0]);
        return [row ? [{ id_qr: row.id_qr, id_fasilitas: row.id_fasilitas }] : []];
      }
      if (sql.includes("UPDATE qr_fasilitas SET status = ? WHERE id_qr = ?")) {
        const row = qrs.find((item) => item.id_qr === params[1]);
        if (row) row.status = params[0];
        return [{ affectedRows: row ? 1 : 0 }];
      }
      if (sql.includes("SELECT kode_laporan FROM laporan")) return [[]];
      if (sql.includes("INSERT INTO laporan")) {
        laporan.push(params);
        return [{ insertId: laporan.length + 100 }];
      }
      if (sql.includes("INSERT INTO foto_laporan")) {
        fotos.push(params);
        return [{ insertId: fotos.length }];
      }
      return [[]];
    },
    };
  }

  return {
    qrs,
    laporan,
    fotos,
    query,
    async getConnection() {
      return createConnection();
    },
  };
}

async function startServer(database, {
  useMockUploads = true,
  qrJwtSecret = () => JWT_SECRET,
} = {}) {
  const app = express();
  app.use(express.json());
  app.use("/api/qr-fasilitas", createQrFasilitasRouter({
    database,
    jwtSecret: qrJwtSecret,
    frontendUrl: () => "https://laporpak-three.vercel.app",
  }));
  app.use("/api/pengguna", createPenggunaRouter({
    database,
    jwtSecret: () => JWT_SECRET,
  }));
  const reportRouterOptions = { database };
  if (useMockUploads) {
    reportRouterOptions.uploadMiddleware = (req, res, next) => {
      req.files = [{ filename: "foto-1.jpg" }, { filename: "foto-2.png" }];
      next();
    };
  }
  app.use("/api/laporan", createLaporanRouter(reportRouterOptions));
  const server = await new Promise((resolve) => {
    const listeningServer = app.listen(0, "127.0.0.1", () => resolve(listeningServer));
  });
  return {
    baseUrl: `http://127.0.0.1:${server.address().port}/api`,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    }),
  };
}

test("QR facilities validate, deactivate, and create reports bound to the scanned facility", async () => {
  const database = createDatabase();
  const server = await startServer(database);
  const adminToken = jwt.sign({ role: "admin" }, JWT_SECRET, { subject: "1" });
  const adminHeaders = {
    Authorization: `Bearer ${adminToken}`,
    "Content-Type": "application/json",
  };

  try {
    const denied = await fetch(`${server.baseUrl}/qr-fasilitas`, {
      headers: { Authorization: `Bearer ${jwt.sign({ role: "teknisi" }, JWT_SECRET)}` },
    });
    assert.equal(denied.status, 403);

    const createdResponse = await fetch(`${server.baseUrl}/qr-fasilitas`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ id_fasilitas: facility.id_fasilitas }),
    });
    assert.equal(createdResponse.status, 201);
    const created = await createdResponse.json();
    assert.match(created.data.qr_data_url, /^data:image\/png;base64,/);

    const url = new URL(created.data.qr_url);
    assert.equal(url.origin, "https://laporpak-three.vercel.app");
    assert.equal(url.pathname, "/akses-qr");
    const qrToken = url.searchParams.get("token");
    assert.match(qrToken, /^[a-f0-9]{64}$/);
    assert.equal(database.qrs[0].token_hash, hashTokenQr(qrToken));
    assert.equal(JSON.stringify(database.qrs).includes(qrToken), false);

    const refreshedResponse = await fetch(`${server.baseUrl}/qr-fasilitas`, {
      method: "POST",
      headers: adminHeaders,
      body: JSON.stringify({ id_fasilitas: facility.id_fasilitas }),
    });
    assert.equal(refreshedResponse.status, 201);
    const refreshed = await refreshedResponse.json();
    const refreshedToken = new URL(refreshed.data.qr_url).searchParams.get("token");
    assert.equal(database.qrs[0].status, "Nonaktif");
    assert.equal(database.qrs[1].status, "Aktif");

    const oldTokenValidation = await fetch(`${server.baseUrl}/qr-fasilitas/validasi`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: qrToken }),
    });
    assert.equal(oldTokenValidation.status, 410);

    const listResponse = await fetch(`${server.baseUrl}/qr-fasilitas`, { headers: adminHeaders });
    const listed = await listResponse.json();
    assert.equal(listResponse.status, 200);
    const activeListedQr = listed.data.find((item) => item.id_qr === refreshed.data.id_qr);
    assert.equal(activeListedQr.id_fasilitas, facility.id_fasilitas);
    assert.equal(activeListedQr.status, "Aktif");
    assert.equal(listed.data.some((item) => Object.hasOwn(item, "token_hash")), false);

    const validResponse = await fetch(`${server.baseUrl}/qr-fasilitas/validasi`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: refreshedToken }),
    });
    assert.equal(validResponse.status, 200);
    assert.deepEqual((await validResponse.json()).fasilitas, facility);

    const invalidResponse = await fetch(`${server.baseUrl}/qr-fasilitas/validasi`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: "0".repeat(64) }),
    });
    assert.equal(invalidResponse.status, 404);

    const reportResponse = await fetch(`${server.baseUrl}/laporan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token_qr: refreshedToken,
        nama_pelapor: "Test Pelapor",
        kategori_pelapor: "Mahasiswa",
        nomor_induk: "12345",
        deskripsi: "Lampu tidak menyala.",
        id_fasilitas: 999,
        lokasi_gedung: "Gedung Salah",
        detail_lokasi: "Lokasi Salah",
        jenis_fasilitas: "Salah",
        nama_fasilitas: "Fasilitas Salah",
      }),
    });
    assert.equal(reportResponse.status, 201);
    const report = await reportResponse.json();
    assert.ok(report.kode_laporan);
    assert.equal(database.laporan.length, 1);
    assert.deepEqual(database.laporan[0].slice(5, 10), [
      facility.id_fasilitas,
      facility.gedung,
      "Lantai 2, A203",
      facility.jenis,
      facility.nama_fasilitas,
    ]);
    assert.equal(database.fotos.length, 2);

    const disabledResponse = await fetch(`${server.baseUrl}/qr-fasilitas/${refreshed.data.id_qr}/status`, {
      method: "PATCH",
      headers: adminHeaders,
      body: JSON.stringify({ status: "Nonaktif" }),
    });
    assert.equal(disabledResponse.status, 200);

    const inactiveValidation = await fetch(`${server.baseUrl}/qr-fasilitas/validasi`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: refreshedToken }),
    });
    assert.equal(inactiveValidation.status, 410);

    const inactiveReport = await fetch(`${server.baseUrl}/laporan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token_qr: refreshedToken,
        deskripsi: "Laporan tidak boleh dibuat.",
      }),
    });
    assert.equal(inactiveReport.status, 410);
    assert.equal(database.laporan.length, 1);
  } finally {
    await server.close();
  }
});

test("QR management routes require a valid admin JWT, and existing Admin/Petugas login still succeeds", async () => {
  const database = createDatabase();
  const server = await startServer(database);
  const managementRoutes = [
    { method: "GET", path: "/qr-fasilitas" },
    { method: "POST", path: "/qr-fasilitas", body: { id_fasilitas: facility.id_fasilitas } },
    { method: "PATCH", path: "/qr-fasilitas/1/status", body: { status: "Aktif" } },
  ];

  async function requestRoute(route, authorization, routeServer = server) {
    const headers = {};
    if (authorization) headers.Authorization = authorization;
    if (route.body) headers["Content-Type"] = "application/json";
    return fetch(`${routeServer.baseUrl}${route.path}`, {
      method: route.method,
      headers,
      ...(route.body ? { body: JSON.stringify(route.body) } : {}),
    });
  }

  try {
    const invalidSignatureToken = jwt.sign({ role: "admin" }, "different-test-secret");
    const nonAdminToken = jwt.sign({ role: "teknisi" }, JWT_SECRET);

    for (const route of managementRoutes) {
      assert.equal((await requestRoute(route)).status, 401, `${route.method} without JWT`);
      assert.equal(
        (await requestRoute(route, `Bearer ${invalidSignatureToken}`)).status,
        401,
        `${route.method} with invalid signature`,
      );
      assert.equal(
        (await requestRoute(route, `Bearer ${nonAdminToken}`)).status,
        403,
        `${route.method} with non-admin role`,
      );
    }

    const noSecretServer = await startServer(database, {
      qrJwtSecret: () => "",
    });
    try {
      const validAdminToken = jwt.sign({ role: "admin" }, JWT_SECRET);
      for (const route of managementRoutes) {
        assert.equal(
          (await requestRoute(route, `Bearer ${validAdminToken}`, noSecretServer)).status,
          503,
          `${route.method} with empty JWT_SECRET`,
        );
      }
    } finally {
      await noSecretServer.close();
    }

    for (const username of ["admin", "petugas"]) {
      const response = await fetch(`${server.baseUrl}/pengguna/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password: "password" }),
      });
      const data = await response.json();
      assert.equal(response.status, 200);
      assert.equal(data.message, "Login berhasil!");
      assert.equal(data.user.username, username);
      assert.equal(jwt.verify(data.token, JWT_SECRET).role, data.user.role);
    }
  } finally {
    await server.close();
  }
});

test("concurrent QR creation and reactivation leave only one active QR per facility", async () => {
  const database = createDatabase();
  const server = await startServer(database);
  const adminToken = jwt.sign({ role: "admin" }, JWT_SECRET);
  const headers = {
    Authorization: `Bearer ${adminToken}`,
    "Content-Type": "application/json",
  };

  try {
    const createQr = () => fetch(`${server.baseUrl}/qr-fasilitas`, {
      method: "POST",
      headers,
      body: JSON.stringify({ id_fasilitas: facility.id_fasilitas }),
    });
    const createResponses = await Promise.all([createQr(), createQr()]);
    assert.deepEqual(createResponses.map((response) => response.status), [201, 201]);
    assert.equal(database.qrs.filter((qr) => qr.status === "Aktif").length, 1);
    assert.equal(database.qrs.filter((qr) => qr.status === "Nonaktif").length, 1);

    const qrIds = database.qrs.map((qr) => qr.id_qr);
    const activateQr = (idQr) => fetch(`${server.baseUrl}/qr-fasilitas/${idQr}/status`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ status: "Aktif" }),
    });
    const activationResponses = await Promise.all(qrIds.map(activateQr));
    assert.deepEqual(activationResponses.map((response) => response.status), [200, 200]);
    assert.equal(database.qrs.filter((qr) => qr.status === "Aktif").length, 1);
  } finally {
    await server.close();
  }
});

test("the public report endpoint accepts multiple multipart photos", async () => {
  const database = createDatabase();
  const token = "a".repeat(64);
  database.qrs.push({
    id_qr: 1,
    id_fasilitas: facility.id_fasilitas,
    token_hash: hashTokenQr(token),
    status: "Aktif",
  });
  const server = await startServer(database, { useMockUploads: false });

  try {
    const formData = new FormData();
    formData.append("token_qr", token);
    formData.append("nama_pelapor", "Test Pelapor");
    formData.append("kategori_pelapor", "Mahasiswa");
    formData.append("nomor_induk", "12345");
    formData.append("deskripsi", "Dua foto bukti kerusakan.");
    formData.append("foto", new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }), "satu.png");
    formData.append("foto", new Blob([new Uint8Array([4, 5, 6])], { type: "image/jpeg" }), "dua.jpg");

    const response = await fetch(`${server.baseUrl}/laporan`, { method: "POST", body: formData });
    assert.equal(response.status, 201);
    assert.equal(database.fotos.length, 2);
    assert.deepEqual(database.fotos.map((foto) => foto[1].split(".").pop()), ["png", "jpg"]);
  } finally {
    for (const [, filename] of database.fotos) {
      const filePath = join(process.cwd(), "uploads", filename);
      if (existsSync(filePath)) unlinkSync(filePath);
    }
    await server.close();
  }
});

test("the public report endpoint rejects six uploaded photos", async () => {
  const database = createDatabase();
  const token = "b".repeat(64);
  database.qrs.push({
    id_qr: 1,
    id_fasilitas: facility.id_fasilitas,
    token_hash: hashTokenQr(token),
    status: "Aktif",
  });
  const server = await startServer(database, { useMockUploads: false });
  const uploadsDir = join(process.cwd(), "uploads");
  const filesBefore = new Set(readdirSync(uploadsDir));

  try {
    const formData = new FormData();
    formData.append("token_qr", token);
    formData.append("nama_pelapor", "Test Pelapor");
    formData.append("kategori_pelapor", "Mahasiswa");
    formData.append("nomor_induk", "12345");
    formData.append("deskripsi", "Pengujian batas jumlah foto.");
    for (let index = 0; index < 6; index += 1) {
      formData.append(
        "foto",
        new Blob([new Uint8Array([index])], { type: "image/png" }),
        `foto-${index}.png`,
      );
    }

    const response = await fetch(`${server.baseUrl}/laporan`, { method: "POST", body: formData });
    assert.equal(response.status, 400);
    assert.equal(database.laporan.length, 0);
    assert.equal(database.fotos.length, 0);
    const unexpectedUploads = readdirSync(uploadsDir).filter(
      (filename) => !filesBefore.has(filename) && filename.startsWith("laporan_"),
    );
    assert.deepEqual(unexpectedUploads, [], "partial files from rejected upload should be removed");
  } finally {
    for (const filename of readdirSync(uploadsDir)) {
      if (!filesBefore.has(filename) && filename.startsWith("laporan_")) {
        const filePath = join(uploadsDir, filename);
        if (existsSync(filePath)) unlinkSync(filePath);
      }
    }
    await server.close();
  }
});
