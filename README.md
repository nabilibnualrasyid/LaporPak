# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## QR fasilitas LaporPak

QR fasilitas memakai tabel `qr_fasilitas` yang sudah ada (`id_fasilitas`,
`token_hash`, `status`, dan `created_at`); tidak memerlukan tabel atau migration
baru. Backend hanya menyimpan hash SHA-256 token, sedangkan token plaintext
hanya dikirim saat QR dibuat dan tertanam pada URL QR.

Konfigurasi backend:

- `JWT_SECRET` wajib diatur di Railway agar login Admin/Petugas menerbitkan JWT
  dan endpoint pengelolaan QR dapat memverifikasi Admin.
- `FRONTEND_URL` opsional; default QR mengarah ke
  `https://laporpak-three.vercel.app`.
- Frontend menggunakan `VITE_API_URL` jika tersedia, atau URL Railway bawaan
  pada `src/config/api.js`.

Endpoint:

- `GET /api/qr-fasilitas` — daftar fasilitas dan status QR (Bearer JWT Admin).
- `POST /api/qr-fasilitas` dengan `{ "id_fasilitas": 1 }` — membuat QR baru,
  menonaktifkan QR aktif sebelumnya pada fasilitas yang sama, lalu mengirim QR
  PNG untuk diunduh/dicetak.
- `PATCH /api/qr-fasilitas/:id/status` dengan `{ "status": "Aktif" }` atau
  `{ "status": "Nonaktif" }` — mengubah status (Bearer JWT Admin).
- `POST /api/qr-fasilitas/validasi` dengan `{ "token": "..." }` — validasi
  publik untuk halaman `/akses-qr`.
- `POST /api/laporan` tetap digunakan untuk laporan biasa dan QR; laporan QR
  menyertakan `token_qr` dan satu sampai lima file bernama `foto`.

Tes workflow terisolasi dapat dijalankan dari folder `backend` menggunakan
`npm test`. Tes memakai DB tiruan dan tidak mengubah data Railway.
