# UI Design & Wireframe: Sistem Klinik & Billing (CakraMedika)

## 1. Halaman Buku Besar Tagihan Pasien (`/billing/accounts/[visitId]`)
Digunakan oleh **Kasir / Finance Klinik** untuk memantau saldo berjalan satu kunjungan pasien, melakukan pembatalan & penggantian tagihan, serta mencatat penyesuaian manual.

```text
+-----------------------------------------------------------------------------------+

|  CAKRAMEDIKA CLINIC & BILLING                         Kasir: Rensiana Reli [Logout] |
+-----------------------------------------------------------------------------------+

|  < Kembali ke Daftar Kunjungan                                                    |
|                                                                                   |
|  PASIEN: Budi Santoso (No. RM: RM-2026-0041)          STATUS KUNJUNGAN: [ OPEN ]  |
|  Poli: Poli Umum   |   Penjamin: UMUM                 ID Kunjungan: VIS-8821      |
|                                                                                   |
|  +-----------------------+  +-----------------------+  +-----------------------+  |
|  | TOTAL TAGIHAN AKTIF   |  | TOTAL DIBAYAR         |  | SISA TAGIHAN / SALDO  |  |
|  | Rp 250.000            |  | Rp 150.000            |  | Rp 100.000 (Kurang)   |  |
|  +-----------------------+  +-----------------------+  +-----------------------+  |
|                                                                                   |
|  [ + Catat Pembayaran ]   [ Batalkan & Ganti Tagihan ]   [ + Catatan Manual ]     |
|                                                                                   |
|  RIWAYAT BUKU BESAR (LEDGER MUTATION)                                             |
|  +------------+------------------+------------------------------+---------------+ |
|  | Tanggal    | Referensi        | Kejadian / Keterangan        | Nilai (Rp)    | |
|  +------------+------------------+------------------------------+---------------+ |
|  | 10/12 09:15| Tagihan #1       | Konsultasi + Obat Awal       | + 150.000     | |
|  | 10/12 09:20| Bayar #PAY-01    | Pembayaran Tunai             | - 150.000     | |
|  | 10/12 09:35| Batal #1         | Jurnal Balik (Revisi Resep)  | - 150.000     | |
|  | 10/12 09:36| Tagihan #2       | Konsultasi + Obat Pengganti  | + 250.000     | |
|  +------------+------------------+------------------------------+---------------+ |
+-----------------------------------------------------------------------------------+
```

## 2. Halaman Manajemen Fitur & Integration Gating (`/admin/features`)
Digunakan oleh **Superadmin** untuk mematikan/menyalakan modul klinik dengan peringatan *blast radius*.

```text
+-----------------------------------------------------------------------------------+

|  MANAJEMEN MODUL & INTEGRATION GATE                                               |
+-----------------------------------------------------------------------------------+

|  Modul                | Status     | Dampak Integrasi (Jika Dimatikan)   | Aksi   |
|  ---------------------+------------+-------------------------------------+--------|
|  Poli Rawat Jalan     | [ AKTIF ]  | -                                   | [Off]  |
|  Farmasi & Apotek     | [ AKTIF ]  | Memblokir (409) Resep dari Poli     | [Off]  |
|  Laboratorium         | [ NONAKTIF]| Memblokir (409) Rujukan Lab Poli    | [On]   |
|  Billing & Kasir      | [ AKTIF ]  | Memblokir Tagihan & Catatan Manual  | [Off]  |
+-----------------------------------------------------------------------------------+
```

## 3. Komponen Error State: Unavailable Dependency (HTTP 409)
Muncul otomatis di layar Dokter/Kasir apabila modul tujuan sedang dinonaktifkan oleh Superadmin.

```text
+-------------------------------------------------------------------+

|  [!] LAYANAN MODUL SEDANG TIDAK AKTIF (HTTP 409)                  |
|                                                                   |
|  Fitur 'Farmasi & Apotek' sedang dinonaktifkan sementara oleh     |
|  Administrator (Stok Opname / Pemeliharaan).                      |
|  Transaksi Anda dibatalkan secara aman dan tidak tersimpan.       |
|                                                                   |
|  Kode Error : FeatureUnavailableException                         |
|  ID Audit   : OUT-20261210-9912                                   |
|                                                                   |
|  [ Kembali ]                                    [ Coba Lagi ]     |
+-------------------------------------------------------------------+
```
