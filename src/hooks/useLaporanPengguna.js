/**
 * useLaporanPengguna.js
 * Custom hook untuk mengambil laporan milik pelapor dari backend MySQL.
 * Dibaca berdasarkan nomor_induk yang tersimpan di sessionStorage.
 *
 * Keamanan: setiap laporan memiliki token akses acak yang diberikan
 * sekali saat laporan dibuat. Token disimpan di sessionStorage dan
 * dikirim ke backend untuk membatasi akses hanya pada laporan milik
 * perangkat/sesi tersebut.
 *
 * Digunakan oleh: Dashboard, RiwayatLaporan, StatusLaporan
 */

import { useState, useEffect, useCallback } from 'react'

const API = 'https://laporpak-production-071be219.up.railway.app/api'
const KUNCI_TOKEN = 'laporpak_akses_laporan'

// ── Penyimpanan token akses per laporan (sessionStorage) ──
function bacaSemuaToken() {
  try {
    return JSON.parse(sessionStorage.getItem(KUNCI_TOKEN) || '{}')
  } catch {
    return {}
  }
}

export function simpanTokenAkses(idLaporan, token) {
  if (!idLaporan || !token) return
  const peta = bacaSemuaToken()
  peta[String(idLaporan)] = token
  sessionStorage.setItem(KUNCI_TOKEN, JSON.stringify(peta))
}

export function hapusSemuaToken() {
  sessionStorage.removeItem(KUNCI_TOKEN)
}

function headerTokenList() {
  const peta = bacaSemuaToken()
  const tokens = Object.values(peta).filter(Boolean)
  return tokens.length ? { 'x-akses-tokens': tokens.join(',') } : {}
}

// Identitas pelapor (nama + kategori) diverifikasi backend —
// nomor induk saja tidak cukup untuk mengakses laporan pribadi.
function headerIdentitas() {
  const nama     = sessionStorage.getItem('pelapor_nama')     || ''
  const kategori = sessionStorage.getItem('pelapor_kategori') || ''
  if (!nama || !kategori) return null
  return {
    'x-pelapor-nama':     encodeURIComponent(nama),
    'x-pelapor-kategori': encodeURIComponent(kategori),
  }
}

export function useLaporanPengguna({ status = '', search = '', page = 1, limit = 50 } = {}) {
  const [data, setData]       = useState([])
  const [total, setTotal]     = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')

  const nomorInduk = sessionStorage.getItem('pelapor_nomor_induk') || ''

  const ambilData = useCallback(async () => {
    const identitas = headerIdentitas()
    if (!nomorInduk || !identitas) {
      setData([])
      setTotal(0)
      return
    }

    setLoading(true)
    setError('')

    const params = new URLSearchParams({ page, limit })
    if (status && status !== 'Semua') params.set('status', status)
    if (search) params.set('search', search)

    try {
      const res  = await fetch(`${API}/laporan/milik/${encodeURIComponent(nomorInduk)}?${params}`, {
        headers: { ...headerTokenList(), ...identitas },
      })
      const json = await res.json()

      if (!res.ok) {
        setError(json.message || 'Gagal mengambil laporan.')
        setData([])
        return
      }

      setData(json.data || [])
      setTotal(json.total ?? 0)
    } catch {
      setError('Tidak dapat terhubung ke server.')
      setData([])
    } finally {
      setLoading(false)
    }
  }, [nomorInduk, status, search, page, limit])

  useEffect(() => {
    ambilData()
  }, [ambilData])

  return { data, total, loading, error, refetch: ambilData, nomorInduk }
}

export async function ambilDetailLaporan(nomorInduk, idLaporan, kodeLaporan) {
  const peta = bacaSemuaToken()
  const token = peta[String(idLaporan)]
  // Fallback kode: laporan lama tanpa kode_laporan memakai id_laporan
  const kode = kodeLaporan ?? String(idLaporan)

  const headers = { ...headerIdentitas() }
  if (token) headers['x-akses-token'] = token

  const res  = await fetch(
    `${API}/laporan/milik/${encodeURIComponent(nomorInduk)}/${idLaporan}?kode=${encodeURIComponent(kode)}`,
    { headers }
  )
  const json = await res.json()
  if (!res.ok) throw new Error(json.message || 'Gagal mengambil detail.')
  return json // { data, fotos, progres }
}
