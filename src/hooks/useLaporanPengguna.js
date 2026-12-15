/**
 * useLaporanPengguna.js
 * Custom hook untuk mengambil laporan milik pelapor dari backend MySQL.
 * Dibaca berdasarkan nomor_induk yang tersimpan di sessionStorage.
 *
 * Digunakan oleh: Dashboard, RiwayatLaporan, StatusLaporan
 */

import { useState, useEffect, useCallback } from 'react'

const API = 'http://localhost:5000/api'

export function useLaporanPengguna({ status = '', search = '', page = 1, limit = 50 } = {}) {
  const [data, setData]       = useState([])
  const [total, setTotal]     = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')

  const nomorInduk = sessionStorage.getItem('pelapor_nomor_induk') || ''

  const ambilData = useCallback(async () => {
    if (!nomorInduk) {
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
      const res  = await fetch(`${API}/laporan/milik/${encodeURIComponent(nomorInduk)}?${params}`)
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
  const res  = await fetch(
    `${API}/laporan/milik/${encodeURIComponent(nomorInduk)}/${idLaporan}?kode=${encodeURIComponent(kodeLaporan)}`
  )
  const json = await res.json()
  if (!res.ok) throw new Error(json.message || 'Gagal mengambil detail.')
  return json // { data, fotos, progres }
}
