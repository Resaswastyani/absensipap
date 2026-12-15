// Definisi jenis pengajuan HRIS — dipakai bersama oleh server (validasi, efek)
// dan klien (form dinamis, detail, laporan). Menambah jenis baru cukup di sini.
import type { HrMenu } from './menus'

export type FieldSource = 'shift' | 'employee' | 'department' | 'branch' | 'asset' | 'lookup'
export type RequestField = {
  name: string
  label: string
  type: 'text' | 'textarea' | 'date' | 'time' | 'month' | 'number' | 'money' | 'select'
  required?: boolean
  lookup?: string // kategori hr_lookups
  source?: Exclude<FieldSource, 'lookup'>
  options?: string[]
  hint?: string
  adminOnly?: boolean
}

export type RequestType = {
  key: string
  label: string
  group: 'Kehadiran' | 'Cuti & Izin' | 'Keuangan' | 'Kepegawaian' | 'Aset'
  icon: string
  description: string
  dates: 'single' | 'range' | 'none'
  dateLabels?: [string, string?]
  fields: RequestField[]
  amount?: string // nama field yang disimpan sebagai amount
  adminOnly?: boolean // hanya admin/HR yang dapat membuat
  menu?: HrMenu // hanya pemegang menu HR ini yang dapat membuat
}

export const REQUEST_TYPES: RequestType[] = [
  {
    key: 'koreksi_absensi', label: 'Koreksi Absensi', group: 'Kehadiran', icon: 'clock-alert',
    description: 'Lupa absen, kendala mesin, atau tugas luar kantor.', dates: 'single', dateLabels: ['Tanggal absensi'],
    fields: [
      { name: 'tipe', label: 'Jenis koreksi', type: 'select', required: true, options: ['Lupa absen masuk', 'Lupa absen pulang', 'Lupa absen masuk & pulang', 'Tugas luar kantor', 'Kendala mesin/aplikasi'] },
      { name: 'jam_masuk', label: 'Jam masuk', type: 'time' },
      { name: 'jam_keluar', label: 'Jam pulang', type: 'time' },
      { name: 'alasan', label: 'Alasan', type: 'textarea', required: true },
    ],
  },
  {
    key: 'izin_keluar', label: 'Izin Keluar Kantor', group: 'Kehadiran', icon: 'door-open',
    description: 'Keluar kantor sementara di jam kerja.', dates: 'single', dateLabels: ['Tanggal'],
    fields: [
      { name: 'jam_keluar', label: 'Jam keluar', type: 'time', required: true },
      { name: 'jam_kembali', label: 'Jam kembali', type: 'time' },
      { name: 'keperluan', label: 'Keperluan', type: 'textarea', required: true },
    ],
  },
  {
    key: 'lembur', label: 'Lembur', group: 'Kehadiran', icon: 'timer',
    description: 'Pengajuan lembur; jam yang disetujui masuk ke payroll.', dates: 'single', dateLabels: ['Tanggal lembur'],
    amount: 'jam',
    fields: [
      { name: 'tipe_lembur', label: 'Tipe lembur', type: 'select', lookup: 'tipe_lembur', required: true },
      { name: 'mulai', label: 'Mulai', type: 'time', required: true },
      { name: 'selesai', label: 'Selesai', type: 'time', required: true },
      { name: 'uraian', label: 'Uraian pekerjaan', type: 'textarea', required: true },
    ],
  },
  {
    key: 'sp_lembur', label: 'Surat Perintah Lembur', group: 'Kehadiran', icon: 'clipboard-clock',
    description: 'Perintah lembur dari atasan untuk tim; tiap pegawai tetap mengajukan lembur sendiri.', dates: 'single', dateLabels: ['Tanggal lembur'],
    amount: 'jumlah_orang',
    fields: [
      { name: 'department_id', label: 'Divisi', type: 'select', source: 'department', required: true },
      { name: 'mulai', label: 'Mulai', type: 'time', required: true },
      { name: 'selesai', label: 'Selesai', type: 'time', required: true },
      { name: 'jumlah_orang', label: 'Jumlah orang', type: 'number', required: true },
      { name: 'pegawai', label: 'Nama pegawai yang diperintahkan', type: 'textarea', required: true },
      { name: 'pekerjaan', label: 'Pekerjaan / target', type: 'textarea', required: true },
    ],
  },
  {
    key: 'shift', label: 'Tukar / Pengajuan Shift', group: 'Kehadiran', icon: 'repeat',
    description: 'Ganti jadwal shift pada rentang tanggal.', dates: 'range', dateLabels: ['Dari', 'Sampai'],
    fields: [
      { name: 'shift_id', label: 'Shift', type: 'select', source: 'shift', required: true },
      { name: 'alasan', label: 'Alasan', type: 'textarea', required: true },
    ],
  },
  {
    key: 'roster', label: 'Roster / WFH / OFF', group: 'Kehadiran', icon: 'calendar-range',
    description: 'Jadwal kerja dari rumah atau libur.', dates: 'range', dateLabels: ['Dari', 'Sampai'],
    fields: [
      { name: 'jenis', label: 'Jenis', type: 'select', options: ['WFH', 'OFF'], required: true },
      { name: 'keterangan', label: 'Keterangan', type: 'textarea', required: true },
    ],
  },
  {
    key: 'cuti', label: 'Cuti', group: 'Cuti & Izin', icon: 'palmtree',
    description: 'Cuti tahunan memotong saldo; cuti khusus tidak.', dates: 'range', dateLabels: ['Mulai cuti', 'Selesai cuti'],
    fields: [
      { name: 'tipe_cuti', label: 'Tipe cuti', type: 'select', lookup: 'tipe_cuti', required: true },
      { name: 'delegasi_id', label: 'Delegasi pekerjaan', type: 'select', source: 'employee' },
      { name: 'kontak', label: 'Kontak selama cuti', type: 'text' },
      { name: 'alasan', label: 'Keterangan', type: 'textarea', required: true },
    ],
  },
  {
    key: 'izin', label: 'Izin / Sakit', group: 'Cuti & Izin', icon: 'stethoscope',
    description: 'Izin tidak masuk kerja atau sakit.', dates: 'range', dateLabels: ['Dari', 'Sampai'],
    fields: [
      { name: 'tipe_izin', label: 'Tipe izin', type: 'select', lookup: 'tipe_izin', required: true },
      { name: 'alasan', label: 'Keterangan', type: 'textarea', required: true },
    ],
  },
  {
    key: 'klaim', label: 'Klaim / Reimburse', group: 'Keuangan', icon: 'receipt',
    description: 'Penggantian biaya dengan kwitansi.', dates: 'single', dateLabels: ['Tanggal kwitansi'],
    amount: 'nominal',
    fields: [
      { name: 'kategori', label: 'Kategori', type: 'select', lookup: 'kategori_klaim', required: true },
      { name: 'nominal', label: 'Nominal (Rp)', type: 'money', required: true },
      { name: 'keterangan', label: 'Keterangan', type: 'textarea', required: true },
    ],
  },
  {
    key: 'estimasi_dinas', label: 'Rencana Perjalanan Dinas', group: 'Keuangan', icon: 'plane',
    description: 'Rencana dinas dan estimasi biaya / uang muka.', dates: 'range', dateLabels: ['Berangkat', 'Kembali'],
    amount: 'estimasi_biaya',
    fields: [
      { name: 'tujuan', label: 'Kota / lokasi tujuan', type: 'text', required: true },
      { name: 'keperluan', label: 'Keperluan', type: 'textarea', required: true },
      { name: 'transportasi', label: 'Transportasi', type: 'select', options: ['Kendaraan kantor', 'Kendaraan pribadi', 'Pesawat', 'Kereta', 'Bus', 'Lainnya'], required: true },
      { name: 'estimasi_biaya', label: 'Estimasi biaya (Rp)', type: 'money', required: true },
      { name: 'uang_muka', label: 'Uang muka diminta (Rp)', type: 'money' },
    ],
  },
  {
    key: 'dinas', label: 'Realisasi Perjalanan Dinas', group: 'Keuangan', icon: 'briefcase',
    description: 'Laporan biaya setelah dinas (settlement).', dates: 'range', dateLabels: ['Berangkat', 'Kembali'],
    amount: 'total_biaya',
    fields: [
      { name: 'tujuan', label: 'Tujuan', type: 'text', required: true },
      { name: 'total_biaya', label: 'Total biaya (Rp)', type: 'money', required: true },
      { name: 'uang_muka', label: 'Uang muka diterima (Rp)', type: 'money' },
      { name: 'laporan', label: 'Ringkasan hasil dinas', type: 'textarea', required: true },
    ],
  },
  {
    key: 'pinjaman', label: 'Pinjaman Pegawai', group: 'Keuangan', icon: 'hand-coins',
    description: 'Dicicil otomatis lewat potongan gaji.', dates: 'none', amount: 'nominal',
    fields: [
      { name: 'nominal', label: 'Nominal pinjaman (Rp)', type: 'money', required: true },
      { name: 'tenor', label: 'Tenor (bulan)', type: 'number', required: true, hint: 'Maksimal 24 bulan.' },
      { name: 'keperluan', label: 'Keperluan', type: 'textarea', required: true },
    ],
  },
  {
    key: 'kunci_payroll', label: 'Kunci Payroll', group: 'Keuangan', icon: 'lock',
    description: 'Kunci slip gaji periode tertentu setelah disetujui; tidak bisa dihitung ulang.', dates: 'none', menu: 'payroll',
    fields: [
      { name: 'periode', label: 'Periode', type: 'month', required: true },
      { name: 'jenis', label: 'Jenis payroll', type: 'select', options: ['Gaji bulanan', 'THR', 'Bonus'], required: true },
      { name: 'alasan', label: 'Keterangan', type: 'textarea', required: true },
    ],
  },
  {
    key: 'buka_kunci_payroll', label: 'Buka Kunci Payroll', group: 'Keuangan', icon: 'lock-open',
    description: 'Buka kembali payroll yang terkunci (menjadi final) setelah disetujui.', dates: 'none', menu: 'payroll',
    fields: [
      { name: 'periode', label: 'Periode', type: 'month', required: true },
      { name: 'jenis', label: 'Jenis payroll', type: 'select', options: ['Gaji bulanan', 'THR', 'Bonus'], required: true },
      { name: 'alasan', label: 'Alasan dibuka', type: 'textarea', required: true },
    ],
  },
  {
    key: 'perubahan_data', label: 'Perubahan Data Pribadi', group: 'Kepegawaian', icon: 'user-pen',
    description: 'Ubah alamat, rekening, status menikah, dll.', dates: 'none',
    fields: [
      { name: 'data', label: 'Data yang diubah', type: 'select', required: true, options: ['Alamat tinggal', 'Nomor HP', 'Email', 'Status menikah', 'Jumlah anak', 'Rekening bank', 'Kontak darurat', 'Pendidikan', 'Lainnya'] },
      { name: 'nilai_baru', label: 'Data baru', type: 'textarea', required: true },
      { name: 'keterangan', label: 'Keterangan', type: 'text' },
    ],
  },
  {
    key: 'resign', label: 'Pengunduran Diri', group: 'Kepegawaian', icon: 'log-out',
    description: 'Akun nonaktif setelah tanggal terakhir bekerja.', dates: 'single', dateLabels: ['Tanggal terakhir bekerja'],
    fields: [
      { name: 'jenis', label: 'Jenis', type: 'select', lookup: 'jenis_resign', required: true },
      { name: 'alasan', label: 'Alasan', type: 'textarea', required: true },
      { name: 'blacklist', label: 'Status blacklist', type: 'select', options: ['Tidak', 'Ya'], adminOnly: true },
    ],
  },
  {
    key: 'perubahan_status', label: 'Mutasi / Promosi / Status', group: 'Kepegawaian', icon: 'arrow-up-down',
    description: 'Ubah jabatan, level, divisi, cabang, atau status kerja.', dates: 'single', dateLabels: ['Tanggal efektif'],
    adminOnly: true,
    fields: [
      { name: 'jenis', label: 'Jenis perubahan', type: 'select', options: ['Promosi', 'Demosi', 'Mutasi', 'Perubahan Status Kerja', 'Pengangkatan Tetap'], required: true },
      { name: 'jabatan_id', label: 'Jabatan baru', type: 'select', lookup: 'jabatan' },
      { name: 'level_id', label: 'Level baru', type: 'select', lookup: 'level' },
      { name: 'department_id', label: 'Divisi baru', type: 'select', source: 'department' },
      { name: 'branch_id', label: 'Cabang baru', type: 'select', source: 'branch' },
      { name: 'status_pekerjaan_id', label: 'Status kerja baru', type: 'select', lookup: 'status_pekerjaan' },
      { name: 'keterangan', label: 'Keterangan', type: 'textarea', required: true },
    ],
  },
  {
    key: 'sp', label: 'Surat Peringatan', group: 'Kepegawaian', icon: 'triangle-alert',
    description: 'Teguran / SP 1–3 dengan masa berlaku.', dates: 'range', dateLabels: ['Berlaku dari', 'Berlaku sampai'],
    adminOnly: true,
    fields: [
      { name: 'tipe_sp', label: 'Tingkat', type: 'select', lookup: 'tipe_sp', required: true },
      { name: 'pelanggaran', label: 'Pelanggaran', type: 'textarea', required: true },
    ],
  },
  {
    key: 'ptk', label: 'Permintaan Tenaga Kerja', group: 'Kepegawaian', icon: 'user-plus',
    description: 'Kebutuhan karyawan baru (lanjut ke rekrutmen).', dates: 'single', dateLabels: ['Target bergabung'],
    amount: 'jumlah',
    fields: [
      { name: 'posisi', label: 'Posisi / jabatan', type: 'text', required: true },
      { name: 'department_id', label: 'Divisi', type: 'select', source: 'department', required: true },
      { name: 'jumlah', label: 'Jumlah orang', type: 'number', required: true },
      { name: 'status_pekerjaan_id', label: 'Status kerja', type: 'select', lookup: 'status_pekerjaan', required: true },
      { name: 'kualifikasi', label: 'Kualifikasi & alasan kebutuhan', type: 'textarea', required: true },
    ],
  },
  {
    key: 'mainpower', label: 'Permintaan Mainpower', group: 'Kepegawaian', icon: 'users-round',
    description: 'Tambahan tenaga kerja sementara (harian/borongan) untuk periode tertentu.', dates: 'range', dateLabels: ['Mulai dibutuhkan', 'Sampai'],
    amount: 'jumlah',
    fields: [
      { name: 'department_id', label: 'Divisi', type: 'select', source: 'department', required: true },
      { name: 'posisi', label: 'Posisi / pekerjaan', type: 'text', required: true },
      { name: 'jumlah', label: 'Jumlah orang', type: 'number', required: true },
      { name: 'shift_id', label: 'Shift', type: 'select', source: 'shift' },
      { name: 'jenis', label: 'Jenis tenaga', type: 'select', options: ['Harian', 'Borongan', 'Outsourcing', 'Magang'], required: true },
      { name: 'alasan', label: 'Alasan kebutuhan', type: 'textarea', required: true },
    ],
  },
  {
    key: 'aset', label: 'Permintaan / Pengembalian Aset', group: 'Aset', icon: 'package',
    description: 'Serah terima aset perusahaan.', dates: 'none',
    fields: [
      { name: 'jenis', label: 'Jenis', type: 'select', options: ['Permintaan', 'Pengembalian'], required: true },
      { name: 'asset_id', label: 'Aset (jika sudah ada)', type: 'select', source: 'asset' },
      { name: 'kebutuhan', label: 'Kebutuhan / keterangan', type: 'textarea', required: true },
    ],
  },
]

export const PAYROLL_KIND_OF: Record<string, 'gaji' | 'thr' | 'bonus'> = { 'Gaji bulanan': 'gaji', THR: 'thr', Bonus: 'bonus' }

export const REQUEST_TYPE_MAP = Object.fromEntries(REQUEST_TYPES.map((t) => [t.key, t])) as Record<string, RequestType>
export const REQUEST_GROUPS = ['Kehadiran', 'Cuti & Izin', 'Keuangan', 'Kepegawaian', 'Aset'] as const

export const LOOKUP_CATEGORIES: { key: string; label: string; hint?: string }[] = [
  { key: 'departemen', label: 'Departemen' },
  { key: 'sub_divisi', label: 'Sub Divisi' },
  { key: 'jabatan', label: 'Jabatan' },
  { key: 'level', label: 'Level Jabatan' },
  { key: 'grade', label: 'Grade' },
  { key: 'status_pekerjaan', label: 'Status Pekerjaan' },
  { key: 'pendidikan', label: 'Pendidikan' },
  { key: 'agama', label: 'Agama' },
  { key: 'bank', label: 'Bank' },
  { key: 'tipe_cuti', label: 'Tipe Cuti', hint: 'Nama mengandung "Tahunan" memotong saldo cuti.' },
  { key: 'tipe_izin', label: 'Tipe Izin', hint: 'Nama mengandung "Sakit" dicatat sakit, "Alpha" dicatat alpha.' },
  { key: 'tipe_lembur', label: 'Tipe Lembur', hint: 'Nama mengandung "Libur" dihitung tarif hari libur.' },
  { key: 'tipe_sp', label: 'Tingkat Surat Peringatan' },
  { key: 'kategori_klaim', label: 'Kategori Klaim' },
  { key: 'jenis_biaya_dinas', label: 'Jenis Biaya Dinas' },
  { key: 'jenis_resign', label: 'Jenis Pengunduran Diri' },
  { key: 'kategori_aset', label: 'Kategori Aset' },
]

export const PTKP_STATUSES = ['TK/0', 'TK/1', 'TK/2', 'TK/3', 'K/0', 'K/1', 'K/2', 'K/3']

/** Field profil pribadi (disimpan di kolom JSON `personal`). */
export const PERSONAL_FIELDS: { name: string; label: string; type?: 'text' | 'date' | 'number' | 'textarea' | 'select'; lookup?: string; options?: string[] }[] = [
  { name: 'nama_panggilan', label: 'Nama panggilan' },
  { name: 'agama', label: 'Agama', type: 'select', lookup: 'agama' },
  { name: 'golongan_darah', label: 'Golongan darah', type: 'select', options: ['A', 'B', 'AB', 'O', '-'] },
  { name: 'tipe_identitas', label: 'Tipe identitas', type: 'select', options: ['KTP', 'Paspor', 'SIM'] },
  { name: 'no_identitas', label: 'Nomor identitas' },
  { name: 'identitas_berakhir', label: 'Identitas berlaku sampai', type: 'date' },
  { name: 'kewarganegaraan', label: 'Kewarganegaraan' },
  { name: 'nama_ibu', label: 'Nama ibu kandung' },
  { name: 'jumlah_anak', label: 'Jumlah anak', type: 'number' },
  { name: 'pendidikan', label: 'Pendidikan terakhir', type: 'select', lookup: 'pendidikan' },
  { name: 'institusi', label: 'Institusi pendidikan' },
  { name: 'jurusan', label: 'Jurusan' },
  { name: 'alamat_identitas', label: 'Alamat sesuai identitas', type: 'textarea' },
  { name: 'alamat_tinggal', label: 'Alamat tinggal', type: 'textarea' },
  { name: 'kode_pos', label: 'Kode pos' },
  { name: 'darurat_nama', label: 'Kontak darurat — nama' },
  { name: 'darurat_hubungan', label: 'Kontak darurat — hubungan' },
  { name: 'darurat_hp', label: 'Kontak darurat — nomor HP' },
  { name: 'sumber_kandidat', label: 'Sumber kandidat' },
  { name: 'disabilitas', label: 'Kategori disabilitas' },
]
