# PRD-001: Patient Billing Account Ledger (Buku Besar Tagihan Pasien)
**Sistem:** Sistem Informasi Klinik & Billing Terpadu (CakraMedika)  
**Status:** Final Draft  
**Owner:** Tim Sistem Informasi Klinik  

---

## 1. Latar Belakang & Masalah
Dalam operasional rawat jalan klinik, satu kunjungan pasien (`visit_id`) sering mengalami perubahan tindakan medis atau revisi resep obat sebelum pasien pulang. Pada sistem lama, setiap revisi membuat tagihan terpisah tanpa riwayat saldo berjalan yang jelas, sehingga menyulitkan kasir melacak deposit pasien, pengembalian dana (*refund*), maupun koreksi selisih klaim asuransi/BPJS.

## 2. Tujuan Produk
1. Menyatukan seluruh riwayat tagihan, pembatalan, pembayaran, dan penyesuaian manual ke dalam **satu buku besar tagihan (*ledger*) per kunjungan pasien (`visit_id`)**.
2. Menjamin integritas akuntansi: saldo akhir pada layar kasir harus selalu cocok 100% dengan selisih debit dan kredit pada tabel jurnal.
3. Menyediakan mekanisme **Catatan Penyesuaian Manual** yang teraudit (*immutable*) untuk kasus *refund* atau selisih klaim pasca-kunjungan selesai (`DISCHARGED`).

## 3. Aturan Bisnis Kunci (Business Rules)
* **BR-01 (Satu Akun per Kunjungan):** Setiap `visit_id` memiliki tepat satu tampilan neraca berjalan.
* **BR-02 (Immutability Jurnal):** Baris jurnal akuntansi tidak boleh diubah (`UPDATE`) atau dihapus (`DELETE`). Pembatalan wajib dicatat melalui jurnal balik (*reversal entry*).
* **BR-03 (Syarat Pembatalan Tagihan):** Tagihan aktif hanya dapat dibatalkan jika status kunjungan masih `OPEN` (pasien belum pulang) dan belum ada proses klaim asuransi yang dikunci.
* **BR-04 (Otomatisasi Saldo Lebih):** Jika tagihan yang dibatalkan sudah memiliki pembayaran/deposit, dana tersebut otomatis menjadi saldo kredit yang memotong tagihan pengganti (`#2`, `#3`, dst.).
* **BR-05 (Aturan Catatan Manual):**
  * Digunakan untuk koreksi saldo setelah kunjungan `DISCHARGED` atau pengembalian dana (*refund*).
  * Tipe `REFUND` (uang keluar) **wajib** menyertakan alasan tertulis dan unggahan bukti transfer/kuitansi (`proof_url`).
  * Catatan manual tidak dapat diedit; jika salah input, petugas harus membatalkannya melalui aksi `Cancel` yang menghasilkan baris pembatalan baru.
* **BR-06 (Idempotensi Pembayaran):** Setiap transaksi pembayaran wajib menyertakan `request_id` unik untuk mencegah pencatatan ganda akibat klik berulang atau gangguan jaringan.

## 4. Spesifikasi API Contract

| Method | Endpoint | Hak Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/billing/accounts/:visitId` | `kasir`, `finance` | Mengambil ringkasan profil pasien, status kunjungan, dan posisi saldo akhir. |
| `GET` | `/api/v1/billing/accounts/:visitId/ledger` | `kasir`, `finance` | Mengambil daftar kronologis mutasi tagihan, pembayaran, dan catatan manual beserta saldo berjalan. |
| `POST` | `/api/v1/billing/bills/:billId/cancel-replace` | `kasir`, `finance` | Membatalkan tagihan aktif secara atomik, membuat jurnal balik, dan menerbitkan tagihan pengganti. |
| `POST` | `/api/v1/billing/accounts/:visitId/adjustments` | `finance_lead` | Membuat Catatan Penyesuaian Manual (`REFUND`, `BPJS_DISCREPANCY`, `CORRECTION`). |
| `POST` | `/api/v1/billing/adjustments/:id/cancel` | `finance_lead` | Membatalkan catatan manual aktif dengan membuat jurnal pembalik. |

## 5. Kriteria Penerimaan (Acceptance Criteria)
1. **AC-01:** Saat tagihan `#1` senilai Rp150.000 dibayar lunas lalu dibatalkan dan diganti tagihan `#2` senilai Rp120.000, sistem menampilkan saldo lebih (*overpayment*) sebesar Rp30.000 tanpa menghapus riwayat tagihan `#1`.
2. **AC-02:** Sistem menolak pembuatan Catatan Manual bertipe `REFUND` (HTTP `400 Bad Request`) apabila kolom `reason` kosong atau `proof_url` tidak dilampirkan.
3. **AC-03:** Pengiriman dua request pembayaran dengan `request_id` yang sama dalam waktu bersamaan hanya memproses satu transaksi dan mengembalikan respons idempoten untuk request kedua.


