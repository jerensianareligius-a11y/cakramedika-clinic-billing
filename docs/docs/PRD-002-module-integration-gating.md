# PRD-002: Module Integration Gating (Kendali Integrasi Lintas Modul)
**Sistem:** Sistem Informasi Klinik & Billing Terpadu (CakraMedika)  
**Status:** Final Draft  
**Owner:** Tim Arsitektur & Platform Klinik  

---

## 1. Latar Belakang & Masalah
Dalam operasional klinik, modul **Farmasi** atau **Laboratorium** sewaktu-waktu perlu dinonaktifkan sementara (misalnya saat *stok opname* obat bulanan, kalibrasi alat lab, atau pemeliharaan sistem). Tanpa mekanisme pencegahan di tingkat kode, dokter di poli masih dapat mengirim permintaan resep atau rujukan lab yang berakibat pada menggantungnya tagihan pasien dan ketidaksesuaian stok.

## 2. Tujuan Produk
1. Memberikan kendali kepada Superadmin untuk mengaktifkan atau menonaktifkan modul (`outpatient`, `pharmacy`, `laboratory`, `billing`) secara aman dengan visibilitas dampak integrasi (*blast radius*).
2. Mencegah penulisan data lintas modul secara atomik melalui **Integration Gate** sebelum transaksi database dimulai.
3. Mencatat setiap pemblokiran maupun pelewatan efek samping (*audit trail*) pada tabel `integration_outcomes`.

## 3. Kebijakan & Aturan Bisnis (Business Rules)
* **BR-01 (Fail-Closed Default):** Apabila status fitur tidak ditemukan di database atau bernilai `enabled = false`, sistem wajib menganggap fitur tidak tersedia.
* **BR-02 (Evaluasi Pra-Transaksi):** Pengecekan *Integration Gate* wajib dijalankan **sebelum** transaksi penulisan database (`$transaction`) dimulai agar tidak terjadi penyimpanan data parsial.
* **BR-03 (Kebijakan `BLOCK`):** Untuk integrasi inti (seperti Poli mengirim resep ke Farmasi atau rujukan ke Lab), jika modul tujuan nonaktif, sistem wajib membatalkan seluruh operasi dan mengembalikan HTTP **`409 Conflict`** dengan kode error `FeatureUnavailableException`.
* **BR-04 (Kebijakan `SKIP`):** Untuk efek samping non-kritis (seperti pengiriman notifikasi WhatsApp tagihan ke pasien atau pembuatan log analitik), jika modul nonaktif, transaksi utama tetap berhasil dan gate mencatat status `SKIPPED`.
* **BR-05 (Pratinjau Dampak / Blast Radius):** Sebelum Superadmin menonaktifkan suatu modul, sistem menampilkan daftar integrasi aktif yang akan terdampak beserta kebijakan masing-masing (`BLOCK` atau `SKIP`).

## 4. Matriks Integrasi Modul Klinik

| Integration ID | Modul Pemanggil | Modul Tujuan | Kebijakan | Perilaku Saat Modul Tujuan Nonaktif |
| :--- | :--- | :--- | :--- | :--- |
| `poli.create-prescription` | Poli Rawat Jalan | `pharmacy` | `BLOCK` | Tolak resep dengan HTTP `409 FeatureUnavailableException`. |
| `poli.order-lab` | Poli Rawat Jalan | `laboratory` | `BLOCK` | Tolak rujukan lab dengan HTTP `409 FeatureUnavailableException`. |
| `billing.post-journal` | Kasir / Billing | `billing` | `BLOCK` | Tolak pencatatan tagihan & adjustment dengan HTTP `409`. |
| `billing.notify-patient` | Kasir / Billing | `notification` | `SKIP` | Pembayaran tetap sukses, notifikasi dilewati (`SKIPPED`). |

## 5. Spesifikasi API Contract

| Method | Endpoint | Hak Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/features` | `superadmin` | Mengambil status seluruh *feature toggle* modul klinik. |
| `GET` | `/api/v1/admin/features/:key/impact` | `superadmin` | Menampilkan daftar integrasi yang terdampak jika modul `:key` dimatikan. |
| `PATCH` | `/api/v1/admin/features/:key` | `superadmin` | Mengubah status aktif/nonaktif modul beserta alasan perubahan. |
| `GET` | `/api/v1/admin/integration-outcomes` | `superadmin` | Mengambil riwayat audit transaksi yang diblokir (`BLOCKED`) atau dilewati (`SKIPPED`). |

## 6. Kriteria Penerimaan (Acceptance Criteria)
1. **AC-01:** Saat modul `pharmacy` dinonaktifkan (`enabled = false`), dokter yang mencoba menyimpan resep obat menerima respons HTTP `409` dengan pesan jelas bahwa modul Farmasi sedang tidak aktif, dan tidak ada data resep maupun tagihan baru yang masuk ke database.
2. **AC-02:** Setiap kejadian pemblokiran tercatat di tabel `integration_outcomes` lengkap dengan `integration_id`, `entity_id`, dan waktu kejadian.
3. **AC-03:** Saat modul `pharmacy` diaktifkan kembali, transaksi resep berjalan normal tanpa perlu me-restart server.
