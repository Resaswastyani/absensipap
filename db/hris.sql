-- PAP HRIS — skema tambahan (dijalankan setelah schema.sql). Aman diulang.
SET NAMES utf8mb4;

-- ---------------------------------------------------------------------------
-- Data master umum (lookup): departemen, sub divisi, jabatan, level, grade,
-- status pekerjaan, pendidikan, bank, agama, tipe cuti/izin/SP/klaim, dst.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hr_lookups (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category VARCHAR(40) NOT NULL,
  code VARCHAR(40) NULL,
  name VARCHAR(150) NOT NULL,
  parent_id INT UNSIGNED NULL,
  meta JSON NULL,
  sort INT NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_lookup (category, name),
  INDEX idx_lookup_cat (category, is_active, sort)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Kantor / cabang
CREATE TABLE IF NOT EXISTS hr_branches (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  parent_id INT UNSIGNED NULL,
  address VARCHAR(255) NULL,
  phone VARCHAR(40) NULL,
  email VARCHAR(150) NULL,
  office_location_id INT UNSIGNED NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_branch_loc FOREIGN KEY (office_location_id) REFERENCES office_locations(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Profil pegawai lengkap (1:1 dengan users)
CREATE TABLE IF NOT EXISTS employee_profiles (
  user_id INT UNSIGNED PRIMARY KEY,
  finger_id VARCHAR(30) NULL,
  gender ENUM('L','P') NULL,
  birth_place VARCHAR(80) NULL,
  birth_date DATE NULL,
  marital_status VARCHAR(30) NULL,
  ptkp_status VARCHAR(10) NULL,
  branch_id INT UNSIGNED NULL,
  departemen_id INT UNSIGNED NULL,
  sub_divisi_id INT UNSIGNED NULL,
  jabatan_id INT UNSIGNED NULL,
  level_id INT UNSIGNED NULL,
  grade_id INT UNSIGNED NULL,
  status_pekerjaan_id INT UNSIGNED NULL,
  atasan_id INT UNSIGNED NULL,
  join_date DATE NULL,
  permanent_date DATE NULL,
  contract_end DATE NULL,
  resign_date DATE NULL,
  bank_id INT UNSIGNED NULL,
  bank_account VARCHAR(40) NULL,
  bank_account_name VARCHAR(120) NULL,
  npwp VARCHAR(30) NULL,
  bpjs_kesehatan VARCHAR(30) NULL,
  bpjs_ketenagakerjaan VARCHAR(30) NULL,
  personal JSON NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_emp_atasan (atasan_id),
  INDEX idx_emp_branch (branch_id),
  CONSTRAINT fk_emp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_emp_atasan FOREIGN KEY (atasan_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_emp_branch FOREIGN KEY (branch_id) REFERENCES hr_branches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Mesin pengajuan + approval berjenjang (dipakai semua jenis pengajuan)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hr_requests (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_no VARCHAR(30) NOT NULL UNIQUE,
  type VARCHAR(40) NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  created_by INT UNSIGNED NOT NULL,
  status ENUM('menunggu','disetujui','ditolak','dibatalkan') NOT NULL DEFAULT 'menunggu',
  current_step TINYINT UNSIGNED NOT NULL DEFAULT 1,
  total_steps TINYINT UNSIGNED NOT NULL DEFAULT 1,
  start_date DATE NULL,
  end_date DATE NULL,
  amount DECIMAL(15,2) NULL,
  summary VARCHAR(255) NULL,
  payload JSON NOT NULL,
  effect_applied TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decided_at DATETIME NULL,
  INDEX idx_req_type (type, status, created_at),
  INDEX idx_req_user (user_id, created_at),
  CONSTRAINT fk_req_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS hr_request_steps (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_id INT UNSIGNED NOT NULL,
  step TINYINT UNSIGNED NOT NULL,
  approver_id INT UNSIGNED NULL,
  approver_label VARCHAR(120) NULL,
  status ENUM('menunggu','disetujui','ditolak','dilewati') NOT NULL DEFAULT 'menunggu',
  note VARCHAR(255) NULL,
  decided_by INT UNSIGNED NULL,
  decided_at DATETIME NULL,
  UNIQUE KEY uq_step (request_id, step),
  INDEX idx_step_approver (approver_id, status),
  CONSTRAINT fk_step_req FOREIGN KEY (request_id) REFERENCES hr_requests(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Aturan approval: per jenis pengajuan, berjenjang (step 1..n)
CREATE TABLE IF NOT EXISTS hr_approval_rules (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_type VARCHAR(40) NOT NULL,
  step TINYINT UNSIGNED NOT NULL,
  approver_kind ENUM('atasan','atasan2','user','admin') NOT NULL DEFAULT 'atasan',
  approver_user_id INT UNSIGNED NULL,
  branch_id INT UNSIGNED NULL,
  department_id INT UNSIGNED NULL,
  note VARCHAR(120) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_rule (request_type, step)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Cuti, hari libur, jadwal
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS leave_policies (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  branch_id INT UNSIGNED NULL,
  level_id INT UNSIGNED NULL,
  years_from TINYINT UNSIGNED NOT NULL DEFAULT 0,
  years_to TINYINT UNSIGNED NOT NULL DEFAULT 99,
  quota SMALLINT UNSIGNED NOT NULL DEFAULT 12,
  note VARCHAR(120) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS leave_balances (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  year SMALLINT UNSIGNED NOT NULL,
  quota DECIMAL(5,1) NOT NULL DEFAULT 0,
  used DECIMAL(5,1) NOT NULL DEFAULT 0,
  adjustment DECIMAL(5,1) NOT NULL DEFAULT 0,
  note VARCHAR(160) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_balance (user_id, year),
  CONSTRAINT fk_bal_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS holidays (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  date DATE NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  cuts_leave TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shift_assignments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  date DATE NOT NULL,
  shift_id INT UNSIGNED NULL,
  is_off TINYINT(1) NOT NULL DEFAULT 0,
  source VARCHAR(40) NULL,
  UNIQUE KEY uq_shift_day (user_id, date),
  CONSTRAINT fk_sa_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sa_shift FOREIGN KEY (shift_id) REFERENCES shifts(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pegawai yang hanya tercatat di HRIS (tidak ikut absensi aplikasi & tidak bisa login)
ALTER TABLE users ADD COLUMN IF NOT EXISTS hris_only TINYINT(1) NOT NULL DEFAULT 0;

ALTER TABLE shifts ADD COLUMN IF NOT EXISTS break_start TIME NULL;
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS break_end TIME NULL;
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS is_off TINYINT(1) NOT NULL DEFAULT 0;
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS work_days VARCHAR(20) NOT NULL DEFAULT '1,2,3,4,5';

-- ---------------------------------------------------------------------------
-- Payroll
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payroll_settings (
  id TINYINT UNSIGNED PRIMARY KEY,
  data JSON NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS salary_components (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  kind ENUM('pendapatan','potongan') NOT NULL,
  taxable TINYINT(1) NOT NULL DEFAULT 1,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS employee_salaries (
  user_id INT UNSIGNED PRIMARY KEY,
  base_salary DECIMAL(15,2) NOT NULL DEFAULT 0,
  overtime_rate DECIMAL(15,2) NULL,
  components JSON NULL,
  bpjs_enabled TINYINT(1) NOT NULL DEFAULT 1,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sal_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Upah dasar BPJS bila berbeda dari gaji pokok + tunjangan tetap (mis. pegawai upah harian/jam)
ALTER TABLE employee_salaries ADD COLUMN IF NOT EXISTS bpjs_kes_base DECIMAL(15,2) NULL;
ALTER TABLE employee_salaries ADD COLUMN IF NOT EXISTS bpjs_tk_base DECIMAL(15,2) NULL;
-- Ikut proses payroll bulanan (tetap muncul walau THP 0)
ALTER TABLE employee_salaries ADD COLUMN IF NOT EXISTS in_payroll TINYINT(1) NOT NULL DEFAULT 1;

-- Pendapatan / potongan tambahan per periode (sekali bayar)
CREATE TABLE IF NOT EXISTS payroll_adjustments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  period CHAR(7) NOT NULL,
  kind ENUM('pendapatan','potongan') NOT NULL,
  name VARCHAR(120) NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  taxable TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_adj (period, user_id),
  CONSTRAINT fk_adj_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payroll_runs (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  period CHAR(7) NOT NULL,
  kind ENUM('gaji','thr','bonus') NOT NULL DEFAULT 'gaji',
  status ENUM('draft','final','terkunci') NOT NULL DEFAULT 'draft',
  pay_date DATE NULL,
  totals JSON NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_run (period, kind)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payroll_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  run_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  gross DECIMAL(15,2) NOT NULL DEFAULT 0,
  deductions DECIMAL(15,2) NOT NULL DEFAULT 0,
  bpjs_employee DECIMAL(15,2) NOT NULL DEFAULT 0,
  bpjs_company DECIMAL(15,2) NOT NULL DEFAULT 0,
  pph21 DECIMAL(15,2) NOT NULL DEFAULT 0,
  thp DECIMAL(15,2) NOT NULL DEFAULT 0,
  details JSON NOT NULL,
  UNIQUE KEY uq_item (run_id, user_id),
  CONSTRAINT fk_item_run FOREIGN KEY (run_id) REFERENCES payroll_runs(id) ON DELETE CASCADE,
  CONSTRAINT fk_item_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Pinjaman, aset, rekrutmen, pengumuman, surat peringatan
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS loans (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_id INT UNSIGNED NULL,
  user_id INT UNSIGNED NOT NULL,
  principal DECIMAL(15,2) NOT NULL,
  tenor TINYINT UNSIGNED NOT NULL,
  installment DECIMAL(15,2) NOT NULL,
  start_period CHAR(7) NOT NULL,
  paid_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('berjalan','lunas','dibatalkan') NOT NULL DEFAULT 'berjalan',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_loan_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assets (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  category_id INT UNSIGNED NULL,
  serial_no VARCHAR(80) NULL,
  purchase_date DATE NULL,
  value DECIMAL(15,2) NULL,
  condition_status ENUM('baik','perlu_perbaikan','rusak','hilang') NOT NULL DEFAULT 'baik',
  holder_id INT UNSIGNED NULL,
  branch_id INT UNSIGNED NULL,
  note VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_asset_holder FOREIGN KEY (holder_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS candidates (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  requisition_id INT UNSIGNED NULL,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NULL,
  phone VARCHAR(40) NULL,
  position VARCHAR(120) NULL,
  source VARCHAR(60) NULL,
  stage ENUM('baru','seleksi','interview','tawaran','diterima','ditolak') NOT NULL DEFAULT 'baru',
  score TINYINT UNSIGNED NULL,
  notes TEXT NULL,
  hired_user_id INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS announcements (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  body TEXT NOT NULL,
  pinned TINYINT(1) NOT NULL DEFAULT 0,
  publish_from DATE NULL,
  publish_to DATE NULL,
  created_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Data awal
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO hr_lookups (category, name, sort) VALUES
  ('tipe_cuti', 'Cuti Tahunan', 1), ('tipe_cuti', 'Cuti Tidak Dibayar', 2),
  ('tipe_cuti', 'Cuti Melahirkan (Khusus)', 3), ('tipe_cuti', 'Cuti Istri Melahirkan/Keguguran (Khusus)', 4),
  ('tipe_izin', 'Izin Sakit (dengan Surat Dokter)', 1), ('tipe_izin', 'Izin Sakit (tanpa Surat Dokter)', 2),
  ('tipe_izin', 'Izin Keperluan Pribadi', 3), ('tipe_izin', 'Tidak Hadir / Alpha', 4),
  ('status_pekerjaan', 'Tetap', 1), ('status_pekerjaan', 'Kontrak', 2), ('status_pekerjaan', 'Probation', 3), ('status_pekerjaan', 'Harian', 4),
  ('agama', 'Islam', 1), ('agama', 'Kristen', 2), ('agama', 'Katolik', 3), ('agama', 'Hindu', 4), ('agama', 'Buddha', 5), ('agama', 'Konghucu', 6),
  ('pendidikan', 'SD', 1), ('pendidikan', 'SMP', 2), ('pendidikan', 'SMA/SMK', 3), ('pendidikan', 'D3', 4), ('pendidikan', 'S1', 5), ('pendidikan', 'S2', 6),
  ('tipe_sp', 'SP 1', 1), ('tipe_sp', 'SP 2', 2), ('tipe_sp', 'SP 3', 3), ('tipe_sp', 'Teguran Lisan', 0),
  ('kategori_klaim', 'Kesehatan', 1), ('kategori_klaim', 'Kacamata', 2), ('kategori_klaim', 'Transport', 3), ('kategori_klaim', 'Operasional', 4),
  ('jenis_biaya_dinas', 'Transportasi', 1), ('jenis_biaya_dinas', 'Penginapan', 2), ('jenis_biaya_dinas', 'Uang Makan', 3), ('jenis_biaya_dinas', 'Uang Saku', 4),
  ('tipe_lembur', 'Hari Kerja', 1), ('tipe_lembur', 'Hari Libur', 2),
  ('jenis_resign', 'Mengundurkan Diri', 1), ('jenis_resign', 'Habis Kontrak', 2), ('jenis_resign', 'PHK', 3), ('jenis_resign', 'Pensiun', 4),
  ('kategori_aset', 'Laptop', 1), ('kategori_aset', 'Handphone', 2), ('kategori_aset', 'Kendaraan', 3), ('kategori_aset', 'Seragam/APD', 4), ('kategori_aset', 'Lainnya', 9);

INSERT IGNORE INTO salary_components (code, name, kind, taxable, sort) VALUES
  ('TJ_JABATAN', 'Tunjangan Jabatan', 'pendapatan', 1, 1),
  ('TJ_MAKAN', 'Tunjangan Makan', 'pendapatan', 1, 2),
  ('TJ_TRANSPORT', 'Tunjangan Transport', 'pendapatan', 1, 3),
  ('TJ_KOMUNIKASI', 'Tunjangan Komunikasi', 'pendapatan', 1, 4),
  ('POT_KOPERASI', 'Potongan Koperasi', 'potongan', 0, 10);

INSERT IGNORE INTO payroll_settings (id, data) VALUES (1, JSON_OBJECT(
  'bpjs_kes_company', 4, 'bpjs_kes_employee', 1, 'bpjs_kes_max', 12000000,
  'jht_company', 3.7, 'jht_employee', 2, 'jkk_company', 0.24, 'jkm_company', 0.3,
  'jp_company', 2, 'jp_employee', 1, 'jp_max', 10547400,
  'cutoff_day', 25, 'work_days', 22, 'overtime_divisor', 173, 'umr', 0
));

INSERT IGNORE INTO leave_policies (id, years_from, years_to, quota, note) VALUES (1, 1, 99, 12, 'Cuti tahunan standar');

-- Aturan bawaan hanya untuk database baru (jangan timpa aturan yang sudah diatur)
INSERT INTO hr_approval_rules (request_type, step, approver_kind, note)
  SELECT '*', 1, 'atasan', 'Default: atasan langsung' FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM hr_approval_rules);

-- ---------------------------------------------------------------------------
-- Role & hak akses menu HRIS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS hr_roles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE,
  description VARCHAR(255) NULL,
  menus TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
ALTER TABLE users ADD COLUMN IF NOT EXISTS hr_role_id INT UNSIGNED NULL;
INSERT IGNORE INTO hr_roles (name, description, menus) VALUES
  ('Kepala Produksi', 'Seperti Altius: laporan dan kunjungan', '["laporan","kunjungan"]'),
  ('HR Rekrutmen', 'Seperti Altius: rekrutmen, transaksi, laporan, master data, pengaturan', '["rekrutmen","transaksi","laporan","master","pengaturan","kunjungan"]');

-- ---------------------------------------------------------------------------
-- Bonus per pegawai (diproses sebagai payroll jenis bonus)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payroll_bonuses (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  period CHAR(7) NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  note VARCHAR(160) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bonus (user_id, period),
  CONSTRAINT fk_bonus_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Operasional: kantin, uang jalan, kunjungan & toko
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS canteens (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  location VARCHAR(160) NULL,
  price DECIMAL(15,2) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS canteen_meals (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  canteen_id INT UNSIGNED NULL,
  date DATE NOT NULL,
  qty SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  note VARCHAR(160) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_meal_date (date),
  CONSTRAINT fk_meal_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_meal_canteen FOREIGN KEY (canteen_id) REFERENCES canteens(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS travel_allowances (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  date DATE NOT NULL,
  route VARCHAR(200) NOT NULL,
  vehicle VARCHAR(80) NULL,
  distance_km DECIMAL(10,1) NULL,
  amount DECIMAL(15,2) NOT NULL,
  status ENUM('belum_dibayar','dibayar') NOT NULL DEFAULT 'belum_dibayar',
  note VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_travel_date (date),
  CONSTRAINT fk_travel_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stores (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  address VARCHAR(255) NULL,
  owner VARCHAR(120) NULL,
  phone VARCHAR(40) NULL,
  sales_id INT UNSIGNED NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_store_sales FOREIGN KEY (sales_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS store_visits (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  store_id INT UNSIGNED NOT NULL,
  date DATE NOT NULL,
  time_in TIME NULL,
  time_out TIME NULL,
  result ENUM('kunjungan','order','penagihan','tutup','lainnya') NOT NULL DEFAULT 'kunjungan',
  note VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_visit_date (date),
  CONSTRAINT fk_visit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_visit_store FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Pembelajaran, saldo klaim, dispensasi jam kerja, WFO, mesin absensi
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS trainings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  provider VARCHAR(150) NULL,
  category VARCHAR(80) NULL,
  start_date DATE NOT NULL,
  end_date DATE NULL,
  hours DECIMAL(6,1) NULL,
  status ENUM('rencana','berjalan','selesai','batal') NOT NULL DEFAULT 'rencana',
  score DECIMAL(5,1) NULL,
  certificate_no VARCHAR(80) NULL,
  cost DECIMAL(15,2) NULL,
  note VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_training_date (start_date),
  CONSTRAINT fk_training_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS claim_quotas (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  year SMALLINT UNSIGNED NOT NULL,
  category VARCHAR(150) NOT NULL,
  level_id INT UNSIGNED NULL,
  amount DECIMAL(15,2) NOT NULL,
  note VARCHAR(160) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_quota (year, category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS work_dispensations (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  date_from DATE NOT NULL,
  date_to DATE NOT NULL,
  extra_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  user_id INT UNSIGNED NULL,
  department_id INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_disp (date_from, date_to),
  CONSTRAINT fk_disp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wfo_schedules (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  date_from DATE NOT NULL,
  date_to DATE NOT NULL,
  location_id INT UNSIGNED NULL,
  note VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_wfo (date_from, date_to),
  CONSTRAINT fk_wfo_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS attendance_devices (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  serial VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(120) NULL,
  location VARCHAR(160) NULL,
  last_ip VARCHAR(64) NULL,
  last_seen DATETIME NULL,
  last_path VARCHAR(100) NULL,
  hits INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
