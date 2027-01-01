# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## QR universal LaporPak

QR universal mengarah langsung ke formulir pelaporan:
`https://laporpak-three.vercel.app/pengguna/laporan`.
URL ini disematkan di `backend/generate-qr.js`; jalankan `npm run generate-qr`
dari folder `backend` untuk membuat `backend/generated/qr-universal.png`.
Generator ini tidak membutuhkan database atau konfigurasi `JWT_SECRET`.

Frontend memakai `VITE_API_URL` bila diatur, atau menggunakan URL backend
Railway sebagai fallback di `src/config/api.js`. `vercel.json` mengarahkan
permintaan rute aplikasi ke `index.html` agar React Router dapat melayani
`/pengguna/laporan`.

Endpoint QR fasilitas dan dukungan database lamanya tetap tersedia untuk
kompatibilitas; halaman pengelolaan QR fasilitas tidak lagi tersedia di Admin.
Tidak ada tabel atau endpoint QR yang dihapus oleh perubahan UI ini.

Tes backend terisolasi dapat dijalankan dari folder `backend` dengan
`npm test`. Tes memakai database tiruan dan tidak mengubah data Railway.
