import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Html5Qrcode } from 'html5-qrcode'
import './ScanQR.css'

// ─── Icons (tidak diubah dari existing) ───────────────────
function IconQR() {
  return (
    <svg width="64" height="64" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="4.5" y="4.5" width="4" height="4" fill="currentColor" stroke="none" rx="0.5" />
      <rect x="15.5" y="4.5" width="4" height="4" fill="currentColor" stroke="none" rx="0.5" />
      <rect x="4.5" y="15.5" width="4" height="4" fill="currentColor" stroke="none" rx="0.5" />
      <line x1="14" y1="14" x2="14" y2="14" strokeWidth="2.5" />
      <line x1="17" y1="14" x2="17" y2="14" strokeWidth="2.5" />
      <line x1="20" y1="14" x2="20" y2="14" strokeWidth="2.5" />
      <line x1="14" y1="17" x2="14" y2="17" strokeWidth="2.5" />
      <line x1="17" y1="17" x2="20" y2="17" strokeWidth="2.5" />
      <line x1="20" y1="20" x2="14" y2="20" strokeWidth="2.5" />
      <line x1="14" y1="20" x2="14" y2="17" strokeWidth="2.5" />
    </svg>
  )
}

function IconCheck() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

function IconArrowLeft() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
    </svg>
  )
}

function IconX() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

// ID elemen DOM yang digunakan html5-qrcode
const SCANNER_ELEMENT_ID = 'scanqr-camera-region'

// Status: 'idle' | 'active' | 'verifying' | 'success' | 'error'
function ScanQR({ onBack, onScanSuccess }) {
  const [status, setStatus] = useState('idle')
  const [errorMsg, setErrorMsg] = useState('')
  const navigate = useNavigate()

  // Ref untuk instance scanner dan flag anti-duplikat
  const scannerRef = useRef(null)
  const isProcessingRef = useRef(false)

  // Hentikan kamera secara aman
  async function stopScanner() {
    const scanner = scannerRef.current
    if (!scanner) return
    try {
      const state = scanner.getState()
      // State 2 = SCANNING, State 3 = PAUSED
      if (state === 2 || state === 3) {
        await scanner.stop()
      }
    } catch {
      // Abaikan error saat stop (kadang race condition)
    }
    scannerRef.current = null
  }

  // Cleanup otomatis saat komponen unmount (pindah halaman)
  useEffect(() => {
    return () => {
      stopScanner()
    }
  }, [])

  // Validasi token ke backend — token berasal dari QR yang dipindai kamera
  async function validasiToken(tokenDariQr) {
    try {
      const response = await fetch('https://laporpak-production-071be219.up.railway.app/api/pengguna/qr-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: tokenDariQr }),
      })
      const data = await response.json()
      return data
    } catch {
      return { success: false, message: 'Tidak dapat terhubung ke server.' }
    }
  }

  // Mulai kamera dan scanning
  async function mulaiScan() {
    setStatus('active')
    setErrorMsg('')
    isProcessingRef.current = false

    // Pastikan elemen DOM sudah ada sebelum inisialisasi
    await new Promise(resolve => setTimeout(resolve, 100))

    const scanner = new Html5Qrcode(SCANNER_ELEMENT_ID)
    scannerRef.current = scanner

    try {
      await scanner.start(
        // Gunakan kamera belakang jika tersedia, fallback ke kamera manapun
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 200, height: 200 },
          // Nonaktifkan beep bawaan
          disableFlip: false,
        },
        // Callback: QR berhasil terbaca
        async (decodedText) => {
          // Cegah pemrosesan berulang
          if (isProcessingRef.current) return
          isProcessingRef.current = true

          setStatus('verifying')

          // Hentikan kamera dulu agar tidak terus membaca
          await stopScanner()

          const hasil = await validasiToken(decodedText)

          if (hasil.success) {
            setStatus('success')
            setTimeout(() => {
              onScanSuccess()
              navigate('/pengguna', { replace: true })
            }, 1200)
          } else {
            setStatus('error')
            setErrorMsg(hasil.message || 'QR Code tidak valid.')
            isProcessingRef.current = false
          }
        },
        // Callback: frame tidak berhasil decode (normal, abaikan)
        () => {}
      )
    } catch (err) {
      scannerRef.current = null
      // Pesan error izin kamera berbeda antar browser
      const pesanErr = err?.message || ''
      if (
        pesanErr.includes('Permission') ||
        pesanErr.includes('NotAllowed') ||
        pesanErr.includes('denied')
      ) {
        setErrorMsg('Izin kamera ditolak. Aktifkan akses kamera di pengaturan browser.')
      } else if (pesanErr.includes('NotFound') || pesanErr.includes('device')) {
        setErrorMsg('Kamera tidak ditemukan pada perangkat ini.')
      } else {
        setErrorMsg('Gagal mengaktifkan kamera. Coba lagi atau gunakan browser lain.')
      }
      setStatus('error')
    }
  }

  // Batalkan scan dan kembali ke idle
  async function batalScan() {
    await stopScanner()
    isProcessingRef.current = false
    setStatus('idle')
    setErrorMsg('')
  }

  // Kembali ke beranda — pastikan kamera dimatikan dulu
  async function handleBack() {
    await stopScanner()
    onBack()
  }

  return (
    <div className="scanqr-page">
      {/* Header — tidak diubah */}
      <header className="scanqr-header">
        <div className="scanqr-brand">
          <span className="scanqr-brand-icon">LP</span>
          <span className="scanqr-brand-name">LaporPak</span>
        </div>
      </header>

      {/* Card utama */}
      <main className="scanqr-main">
        <div className="scanqr-card">
          {/* Title */}
          <div className="scanqr-title-block">
            <h1 className="scanqr-title">Masuk sebagai Pengguna</h1>
            <p className="scanqr-subtitle">
              Pindai QR Code untuk mengakses layanan pelaporan fasilitas kampus.
            </p>
          </div>

          {/* Area kamera atau status */}
          {status === 'active' || status === 'verifying' ? (
            // Viewport kamera — elemen ini diisi html5-qrcode secara dinamis
            <div className="scanqr-camera-wrap">
              <div id={SCANNER_ELEMENT_ID} className="scanqr-camera-region" />
              {status === 'verifying' && (
                <div className="scanqr-camera-overlay">
                  <div className="scanqr-spinner" />
                  <p className="scanqr-status-text">Memverifikasi QR Code...</p>
                </div>
              )}
            </div>
          ) : (
            // Viewport status (idle / success / error)
            <div className={[
              'scanqr-viewport',
              status === 'success' ? 'scanqr-viewport--success' : '',
              status === 'error'   ? 'scanqr-viewport--error'   : '',
            ].join(' ').trim()}>

              {status === 'idle' && (
                <div className="scanqr-idle">
                  <div className="scanqr-icon-wrap"><IconQR /></div>
                  <div className="scanqr-corner scanqr-corner--tl" />
                  <div className="scanqr-corner scanqr-corner--tr" />
                  <div className="scanqr-corner scanqr-corner--bl" />
                  <div className="scanqr-corner scanqr-corner--br" />
                </div>
              )}

              {status === 'success' && (
                <div className="scanqr-success">
                  <div className="scanqr-check"><IconCheck /></div>
                  <p className="scanqr-status-text">QR Code berhasil diverifikasi</p>
                </div>
              )}

              {status === 'error' && (
                <div className="scanqr-error">
                  <div className="scanqr-x"><IconX /></div>
                  <p className="scanqr-status-text scanqr-status-text--error">{errorMsg}</p>
                </div>
              )}
            </div>
          )}

          {/* Petunjuk */}
          {status === 'idle' && (
            <p className="scanqr-hint">
              Tekan tombol di bawah lalu arahkan kamera ke QR Code yang tertempel di area kampus.
            </p>
          )}

          {status === 'active' && (
            <p className="scanqr-hint">
              Arahkan kamera ke QR Code LaporPak...
            </p>
          )}

          {/* Tombol aksi */}
          {status === 'idle' && (
            <button className="scanqr-btn-primary" onClick={mulaiScan}>
              Scan QR Code
            </button>
          )}

          {status === 'active' && (
            <button
              className="scanqr-btn-primary"
              style={{ background: '#64748B' }}
              onClick={batalScan}
            >
              Batalkan Scan
            </button>
          )}

          {status === 'verifying' && (
            <button className="scanqr-btn-primary" disabled>
              Memverifikasi...
            </button>
          )}

          {status === 'error' && (
            <button className="scanqr-btn-primary" onClick={() => { setStatus('idle'); setErrorMsg('') }}>
              Coba Lagi
            </button>
          )}

          {/* Kembali — sembunyikan saat verifying dan success */}
          {(status === 'idle' || status === 'active' || status === 'error') && (
            <button className="scanqr-btn-back" onClick={handleBack}>
              <IconArrowLeft /> Kembali ke Beranda
            </button>
          )}
        </div>
      </main>
    </div>
  )
}

export default ScanQR
