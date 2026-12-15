# Analisis Alur HRIS (referensi: hr.altius.id) — bahan rancangan sistem PAP

> Disusun dari: daftar rute aplikasi (189 halaman), template halaman (label form, kolom,
> tombol), dan **penelusuran langsung akun PAP** (menu aktif, kolom tabel, nilai kategori,
> pengaturan). **Tidak ada data pribadi karyawan, nominal gaji, atau token yang disalin** —
> hanya struktur dan konfigurasi. Konfigurasi aktual ada di **bagian 7**.

---

## 1. Gambaran besar

Aplikasi HRIS berbasis web (AngularJS) untuk 1 perusahaan dengan banyak cabang.
Inti alurnya selalu sama:

```
DATA MASTER (organisasi, jam kerja, aturan)  ──┐
                                               ▼
PEGAWAI (profil lengkap + penempatan)  ──►  TRANSAKSI / PENGAJUAN  ──►  APPROVAL BERJENJANG
                                               │                           │
ABSENSI (fingerprint / mobile / upload) ───────┤                           ▼
                                               └────────────►  PAYROLL & REMUNERASI  ──►  LAPORAN
```

Dashboard akun PAP: Pegawai Aktif, Pegawai Pria, Pegawai Wanita, Pegawai Kontrak,
Total Jam Kerja, plus katalog kursus (modul Pembelajaran).

Menu yang aktif untuk akun PAP (sidebar): Dashboard · HRIS · Rekrutmen · Transaksi ·
Remunerasi · Pinjaman Pegawai · Management Assets · Roster · Kantin · Driver ·
Pembelajaran · Kunjungan · Monitoring · Laporan · (dan seterusnya, terpotong di layar).

---

## 2. Katalog modul (189 halaman)

| Modul | Halaman utama |
|---|---|
| **Data Master (28)** | Struktur Organisasi, Kantor/Cabang, Data Master (lookup), **Data Master Approval**, Data Master Jam Kerja, Master Setup Cuti, Master Setup Klaim, Master Setup Estimasi Dinas, Master Denda Absensi, Data Master Kompensasi, Data Master Pengajuan Lembur, Master WFO, Mapping Area Payroll, Data Master Role, Proses Approval Tertunda, Pengumuman, Email Template, Email Blast, Template, Master Setup Aplikasi, Chat BOT |
| **Pegawai / Rekrutmen (12)** | List Karyawan, Tambah Data Pegawai, Update Data Pegawai (form, import, batch), List Perubahan Data Karyawan, Request Permintaan Tenaga Kerja (PTK), Realisasi PTK, Data Calon Karyawan, Hasil Interview |
| **Transaksi / Pengajuan (29)** | Pengajuan Absensi (koreksi), Permohonan Cuti, Permohonan Izin, Izin Keluar, Pengajuan Lembur (+ Eskalasi, Surat Perintah Lembur), Pengajuan Shift, Pengajuan Roster, Penugasan Sementara, Permohonan Dinas + Estimasi + Realisasi Biaya, Pengajuan Reimburse, Pengunduran Diri, Perubahan Status, Promosi/Demosi, Rekomendasi Mutasi, Surat Peringatan, Request Man Power, Surat Jalan, Daftar Tugas, Upload (resign, mutasi, lembur, dokumen) |
| **Remunerasi (16)** | Salary Karyawan, Proses Payroll, Proses PPh21, Proses BPJS, Proses THR, Proses Bonus, Pendapatan & Potongan, Pendapatan Lain, Request Lock/Open Lock Salary, Lock Transaksi |
| **Absensi & Fingerprint** | Master Mesin Finger, Data Fingerprint, Monitoring Absensi Fingerspot, Upload Data Absensi / Scan / Shift / Koreksi, Laporan Absensi, Keterlambatan, Shift |
| **Pinjaman & EWA** | Pengajuan Pinjaman, Setup Formula, Monitoring Pinjaman & Tagihan, Salary On Demand (Employer), integrasi Xendit (tagihan/VA) |
| **Aset** | Daftar Assets, Pengajuan Assets, Terima Assets |
| **Lain-lain** | Kunjungan (lokasi & daftar kunjungan), Kantin, Driver (uang jalan), Pembelajaran (QuBisa), Asesmen, E-sign dokumen, Integrasi Accurate |
| **Laporan (29)** | Absensi, Keterlambatan, Shift, Cuti, Izin, Izin Keluar Kantor, Klaim, Surat Peringatan, Pendapatan, Potongan, Lembur, Perubahan Status, Pengunduran Diri, Blacklist, Kunjungan, Dinas, Rekap Payroll, Fingerprint ZKTeco |

---

## 3. Struktur data inti

### 3.1 Organisasi (master)
- **Struktur Organisasi**: kode, nama, induk organisasi (hierarki/tree), divisi, pejabat, keterangan.
- **Kantor/Cabang**: kode, nama, kantor induk, **jam kerja kantor**, alamat, telepon, email,
  **latitude, longitude, jarak absensi (meter)** → geofence per cabang.
- Hierarki penempatan pegawai: **Cabang → Departemen → Divisi → Sub Divisi → Jabatan → Level/Grade**.

### 3.2 Pegawai (form berjenjang per tab)
| Tab | Field |
|---|---|
| Data Diri | NIP, **Nomor ID Finger**, nama depan/belakang, email, HP, tempat & tanggal lahir, golongan darah, tipe & no identitas + masa berlaku, jenis kelamin, status menikah, agama, nama ibu kandung, jumlah anak, kontak darurat (nama, HP), pendidikan (jenjang, tempat, jurusan), sumber kandidat, kategori disabilitas, kewarganegaraan, kode pos, alamat identitas & tinggal |
| Pekerjaan | cabang, tanggal bergabung, tanggal karyawan tetap, departemen, divisi, sub divisi, jabatan, level pekerjaan, penempatan, atasan |
| Perlengkapan | aset yang dipegang |
| Payroll | gaji, bank & rekening, komponen tunjangan |
| Pengaturan | akses/role |

Fitur pendukung: daftar aktif/non-aktif, **Sesuaikan Atasan Pegawai** (dipakai approval),
unduh data, import & update massal, riwayat **perubahan data karyawan** (perlu persetujuan).

### 3.3 Jam kerja, shift, roster
- **Master Jam Kerja**: tipe jam kerja, jam masuk/keluar, jam istirahat (mulai/selesai/total),
  **flexitime**, **toleransi telat**, berlaku per hari (Senin–Minggu).
- **Shift**: jenis shift per tanggal per pegawai (input & upload massal).
- **Roster**: pola kerja per periode (mis. 2 minggu kerja – 1 minggu off), terkait saldo cuti roster.
- **Master Denda Absensi**: denda telat masuk / pulang cepat berdasarkan rentang waktu, per cabang/departemen/jabatan.

---

## 4. Alur utama

### 4.1 Mesin pengajuan + approval (pola dipakai semua transaksi)
Setiap pengajuan punya: **Tgl. Pengajuan, Atas Nama Pegawai, detail khusus, Keterangan,
Lampiran (bisa banyak), Status Pengajuan**. Aksi: Tambah, Simpan, Ubah Data, Upload (massal).

**Data Master Approval** menentukan siapa yang menyetujui:
- dibedakan per **Cabang, Lokasi, Level approval (berjenjang)**
- "Approval berdasarkan" **Divisi / Departemen / Jabatan / Level Jabatan / Grade**
- penerima: **jabatan penerima** atau **pegawai tertentu**, plus **pengecualian pegawai**.

**Proses Approval Tertunda** = kotak masuk approver untuk *semua* jenis:
Kehadiran, Cuti, Izin, Klaim, Surat Peringatan, Perubahan Status, Estimasi Dinas, Dinas,
Pengunduran Diri, Lembur (+ eskalasi), Telat, Man Power, Settlement biaya dinas,
Kunci/Buka Kunci Payroll, Roster, Pinjaman, Serah Aset, Shift/OFF/WFH, Kehadiran luar kantor,
Penugasan sementara, upload massal. Aksi: **Setuju / Tolak / Ubah Data**.

```
Pegawai/Admin ajukan ─► status MENUNGGU ─► Approver level 1 ─► (level 2 ...) ─► DISETUJUI ─► dampak otomatis
                                              └─► DITOLAK (alasan)              (absensi, saldo, payroll)
```

### 4.2 Absensi
1. Sumber data: **mesin fingerprint (Fingerspot cloud & ZKTeco)**, absen mobile (foto masuk/keluar), upload Excel.
2. **Master Mesin Finger**: *ID Cloud / SN mesin, nama, client, webhook, token* → integrasi
   **Fingerspot cloud lewat webhook** (pola yang sama dengan rencana mesin Revo W-230N PAP).
3. **Data Fingerprint**: memetakan pegawai ↔ ID di mesin, sinkron & pindah data antar mesin.
4. Kalkulasi: **Laporan Absensi → "Kalkulasi Data Absen" & "Kalkulasi Telat"** berdasarkan jam kerja/shift + toleransi.
5. Koreksi lewat **Pengajuan Absensi**: tipe pengajuan, tipe jam kerja, jam masuk/keluar/istirahat,
   telat masuk/keluar, alasan telat, foto → approval.

### 4.3 Cuti
- **Master Setup Cuti**: saldo per cabang/jabatan/level/grade/departemen dan **masa kerja (tahun)**, termasuk cuti roster.
- **Permohonan Cuti**: jenis & tipe cuti, **sisa saldo**, nominal per hari, **delegasi**, tanggal mulai/berakhir, kontak, lampiran → approval → saldo berkurang.
- Monitoring Saldo Cuti per pegawai.

### 4.4 Lembur
**Pengajuan Lembur**: kantor, tanggal, tipe lembur, jam mulai/selesai (rencana) vs **real mulai/selesai**,
pengurangan waktu, **nilai disetujui**, foto masuk/keluar → approval (bisa eskalasi) → masuk payroll.

### 4.5 Payroll
- Periode payroll (from–to), per cabang, tanggal disburse.
- Komponen: **Gaji Pokok, Lembur, Tunjangan, Pendapatan Lain, Potongan, BPJS (JHT, JPN), PPh21**
  (Netto setahun → PTKP → PKP → PPh21/tahun & /bulan) → **THP**, bank & rekening.
- Fitur: Proses, Penyesuaian payroll, Upload payroll, **slip gaji** (cetak), **lock/unlock payroll** (pakai approval).
- Proses terpisah: THR, Bonus, BPJS, PPh21.

### 4.6 Lainnya
- **Reimburse/Klaim**: kategori klaim, kwitansi, nilai kwitansi vs disetujui, khusus medis (pasien, hubungan, diagnosa, % plafon).
- **Perjalanan Dinas**: estimasi → permohonan (tujuan, transportasi, penginapan, rencana kerja, estimasi biaya, cash advance) → realisasi/settlement (lebih/kurang bayar).
- **Pengunduran Diri**: jenis, tgl serah surat, tgl terakhir kerja, surat referensi, uang pisah, **status blacklist**.
- **Permintaan Tenaga Kerja (PTK)**: kebutuhan per jabatan/jumlah/kualifikasi/rentang gaji → realisasi → calon karyawan → hasil interview → jadi pegawai.

---

## 5. Perbandingan dengan sistem PAP Attendance saat ini

| Kemampuan | Altius | PAP Attendance (sekarang) |
|---|---|---|
| Absen mobile foto + geofence | ✔ | ✔ |
| Jam kerja / shift + toleransi | ✔ (per hari, flexitime, shift, roster) | ✔ (shift sederhana) |
| Mesin fingerprint (Fingerspot cloud) | ✔ webhook | Direncanakan (Revo W-230N) |
| Struktur organisasi bertingkat | ✔ cabang→dept→divisi→sub→jabatan→level | Divisi saja |
| Profil pegawai lengkap | ✔ (±40 field) | Dasar (NIK, nama, email, divisi, jabatan) |
| Pengajuan + approval berjenjang | ✔ (mesin approval umum) | Belum (dihapus, rencana sistem lain) |
| Cuti dengan saldo | ✔ | Belum |
| Lembur, koreksi absensi | ✔ | Koreksi oleh admin saja |
| Payroll, BPJS, PPh21, slip | ✔ | Belum |
| Laporan + ekspor | ✔ (29 laporan) | Rekap absensi + CSV |

---

## 6. Usulan urutan pembangunan untuk PAP

1. **Fondasi organisasi & pegawai** — hierarki cabang→departemen→divisi→jabatan→level, atasan langsung,
   profil pegawai lengkap (tab Data Diri / Pekerjaan / Payroll), riwayat perubahan data.
2. **Mesin pengajuan + approval berjenjang** (satu engine untuk semua jenis): aturan approval per
   divisi/jabatan/level, kotak masuk approver, notifikasi, audit.
3. **Absensi lanjutan** — jam kerja per hari + flexitime, shift & roster, denda telat,
   koreksi absensi via pengajuan, **integrasi Fingerspot cloud (webhook)**.
4. **Cuti & izin** — setup saldo berdasarkan masa kerja/level, delegasi, monitoring saldo.
5. **Lembur** — rencana vs realisasi, nilai disetujui → otomatis ke payroll.
6. **Payroll** — komponen gaji, BPJS, PPh21 (PTKP/PKP), THP, slip PDF, lock periode.
7. **Modul tambahan** sesuai kebutuhan: reimburse, dinas, aset, resign/blacklist, PTK/rekrutmen, laporan.

Catatan: tidak perlu meniru nama, tampilan, atau merek Altius — cukup alur bisnisnya,
disesuaikan dengan kebutuhan PAP.

---

## 7. Konfigurasi aktual akun PAP (ditelusuri langsung, Des 2026)

### 7.1 Menu yang aktif (19 grup)
| Grup | Submenu |
|---|---|
| HRIS | Daftar Pegawai, Perubahan Data Pegawai |
| Rekrutmen | Tambah Data Pegawai, Permintaan Tenaga Kerja, Data Calon Pegawai, Proses Wawancara, Proses Permintaan Tenaga Kerja, **Hasilkan Nomor Induk Pegawai**, Upload Data Pegawai |
| Transaksi | Pengajuan Absensi, Cuti, Izin, Keluar Kantor, Lembur, Klaim, Estimasi Dinas, Dinas, Surat Peringatan, Perubahan Status Pegawai, Pengunduran Diri, Man Power, Shift, Upload SPL (surat perintah lembur), Upload Shift, Roster |
| Remunerasi | Daftar Gaji Pegawai, Pendapatan Tambahan, Potongan Tambahan, Proses Payroll, Proses PPh21, Proses BPJS, Proses THR, Proses Bonus, Kunci Proses Payroll |
| Pinjaman Pegawai | Pengajuan Pinjaman |
| Management Assets | Daftar Assets, Serah Assets, Terima Assets |
| Roster | Pengajuan Roster Pegawai |
| Kantin · Driver · Kunjungan | Kunjungan & lokasi kantin · Uang jalan · Pengajuan & lokasi kunjungan |
| Pembelajaran | Riwayat Pembelajaran, Pantau Pembelajaran Pegawai |
| Monitoring | Saldo Cuti, Saldo Klaim, Man Power |
| Laporan | Rekap Payroll, Absensi, Cuti, Izin, Izin Keluar Kantor, Klaim, Dinas, Kunjungan, Lembur, Surat Peringatan, Perubahan Status, Pengunduran Diri, Pendapatan Harian, Shift; **Upload Absensi** (Excel, Shift 1 bulan, Finger by Scan, **Fingerspot**) |
| Mesin Fingerspot | Monitoring Absensi Fingerspot, Master Fingerspot |
| Approval | **Persetujuan Tertunda** |
| Master Data | Pengumuman, Master Estimasi Dinas, Master Kantor, Master Data (lookup), Dispensasi Jam Kerja, Master Jam Kerja, **Master Hari Libur**, Master WFO, Setup User Payroll |
| Pengaturan | Payroll, **Approval**, Saldo Cuti, Saldo Klaim, Pembelajaran, Accurate, **Role Menu**, Aplikasi |
| Assessment Tes · Chat Bot | Akun & project asesmen · Daftar & dokumen chat bot |

### 7.2 Tampilan tabel utama (kolom)
| Halaman | Kolom |
|---|---|
| Daftar Pegawai | Foto, NIP, Nama, Divisi, Sub Divisi, Departemen, Tanggal Bergabung, aksi · tombol: Unduh, Aktif/Non Aktif, **Sesuaikan Atasan** |
| Pengajuan Absensi | NIP, Nama, Tanggal, Jam Masuk, Jam Keluar, Total Jam, Tipe · filter Periode |
| Pengajuan Cuti | NIP, Nama, **Delegasi**, Mulai, Berakhir, Tipe Cuti, Status |
| Pengajuan Izin | NIP, Nama, Tipe Izin, Tanggal Izin, Izin Selesai, Status |
| Pengajuan Lembur | NIP, Nama, Tgl Lembur, Mulai, Selesai, Status |
| Persetujuan Tertunda | Kantor/Cabang, NIP, Nama, Tanggal, Keterangan, Status — dipilah per kategori (Kehadiran, Cuti, Izin, Klaim, SP, Perubahan Status, Estimasi Dinas, Dinas, Pengunduran Diri, Lembur, Telat, OGP, Man Power, Settlement Dinas, Kunci Payroll, Roster, Pinjaman, Serah Aset, Shift/OFF/WFH, Luar Kantor) |
| Laporan Absensi | ST (status), NIP, Nama, Tanggal, Jam Masuk, Jam Keluar · filter tanggal, cabang, status, departemen, divisi, pegawai · tombol **Kalkulasi Data Absen**, **Kalkulasi Telat**, Export |
| Monitoring Fingerspot | NIP, Nama, Tanggal, Jam Absen, **Jenis Absen**, Tanggal Upload |

### 7.3 Nilai/konfigurasi yang dipakai PAP
- **Status pengajuan**: `Tunda` (menunggu) → `Terima` (disetujui) [/ ditolak].
- **Jenis approval yang dikonfigurasi (10)**: Absensi, Keterlambatan Hadir, Cuti, Perjalanan Dinas,
  Estimasi Perjalanan Dinas, Izin, Izin Keluar Kantor, Klaim, Lembur, Lembur Eskalasi.
  Aturan per baris: Cabang, Level (berjenjang), Divisi, Departemen, Jabatan, Level Jabatan, Grade.
- **Tipe cuti**: Cuti Tahunan, Cuti Tidak Dibayar, Cuti Istri Melahirkan/Keguguran (khusus), Cuti Melahirkan (khusus).
- **Tipe izin**: Izin Sakit (tanpa surat dokter), Izin Sakit (dengan surat dokter), Tidak Hadir/Alpha.
- **Saldo cuti**: **12 hari/tahun**, berlaku semua level (aturan bisa dibedakan per cabang/departemen/jabatan/grade & masa kerja).
- **Tipe jam kerja**: Normal, Normal/Kantor, Shift 1, Shift 2, Shift 3, Driver 1, Driver 2, OFF/Libur.
- **Master Kantor**: 3 kantor/cabang (kode, nama, kantor induk, alamat).
- **Hari libur**: tanggal + flag **Potong Cuti** (cuti bersama) + keterangan.
- **Role akses (4)**: Administrator, Kepala Produksi, Rekrutmen, Karyawan — menu diatur per role (Pengaturan Role Menu).
- **Lookup master**: Departemen, Jabatan, Level Jabatan, Pendidikan, Status Pekerjaan, Bank, Tipe Cuti, Tipe Izin, Tipe Surat Peringatan, Progress Task.
- **Pengaturan payroll** (per kantor): BPJS Kesehatan %, JHT %, JKK %, JKM %, JPN %, usia pensiun,
  maksimum dasar BPJS Kesehatan & JPN, UMR minimum, tanggal cut-off bulanan, hari cut-off mingguan,
  tipe prorata, hari kerja fix per bulan, metode perhitungan (PPh21).

### 7.4 ⚠️ Fingerspot sudah terhubung ke Altius
**Master Fingerspot** berisi **1 mesin** (Nomor ID Cloud + Token Fingerspot.io) dan ada menu
**Monitoring Absensi Fingerspot**. Artinya mesin Revo W-230N saat ini mengirim data ke Altius
melalui Fingerspot.io. Implikasi untuk integrasi ke sistem PAP sendiri:
- Di Fingerspot.io, **satu mesin hanya punya satu webhook URL**. Jika webhook diarahkan ke sistem PAP,
  Altius bisa berhenti menerima data realtime.
- Opsi aman selama masa transisi: sistem PAP **menarik data lewat API `get_attlog`** (token yang sama
  atau token baru dari akun Fingerspot.io PAP) secara berkala, tanpa mengubah webhook Altius.
  Setelah Altius tidak dipakai lagi, barulah webhook dipindah ke sistem PAP untuk data realtime.
