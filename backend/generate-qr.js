import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import process from "node:process";
import QRCode from "qrcode";

const scriptPath = fileURLToPath(import.meta.url);
const outputPath = join(dirname(scriptPath), "generated", "qr-universal.png");
const destinationUrl = "https://laporpak-three.vercel.app/pengguna/laporan";

export async function generateQrUniversal({
  qrCode = QRCode,
  outputFile = outputPath,
} = {}) {
  const png = await qrCode.toBuffer(destinationUrl, {
    type: "png",
    width: 800,
    margin: 4,
    errorCorrectionLevel: "H",
    color: { dark: "#000000", light: "#FFFFFF" },
  });

  await mkdir(dirname(outputFile), { recursive: true });
  await writeFile(outputFile, png);
  return outputFile;
}

async function main() {
  const generatedPath = await generateQrUniversal();
  console.log(`QR universal berhasil dibuat: ${generatedPath}`);
  console.log(`URL tujuan: ${destinationUrl}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error("Gagal membuat QR universal:", error.message);
    process.exitCode = 1;
  });
}
