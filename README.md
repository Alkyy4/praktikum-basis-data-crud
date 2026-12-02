# Praktikum Basis Data — Sistem Informasi Perpustakaan (CRUD Multi-Stack)

**Identitas Mahasiswa:**
- **Nama:** [Isi Nama Lengkap Kamu]
- **NIM:** [Isi NIM Kamu]
- **Kelas:** [Isi Kelas Kamu]

---

## Deskripsi Proyek
Repositori ini berisi implementasi aplikasi web **Sistem Informasi Perpustakaan** (CRUD Data Buku serta Transaksi Peminjaman & Pengembalian Buku berbasis transaksi ACID) menggunakan database MySQL (`db_perpustakaan`) yang dibangun dengan 3 *tech stack* berbeda:
1. **PHP Native** (`perpus-php/`) — menggunakan PDO & Bootstrap 5.
2. **Python Flask** (`perpus-flask/`) — menggunakan `mysql-connector-python`, Jinja2, & Bootstrap 5.
3. **Node.js / Express** (`perpus-js/`) — menggunakan `mysql2/promise`, EJS, & Bootstrap 5.

---

## Struktur Repositori
```text
praktikum-basis-data-crud/
├── perpus-php/          # Implementasi PHP Native
├── perpus-flask/        # Implementasi Python Flask
├── perpus-js/           # Implementasi Node.js / Express
├── screenshot/
│   ├── php/             # 14 screenshot bukti pengujian PHP
│   ├── flask/           # 14 screenshot bukti pengujian Flask
│   └── js/              # 14 screenshot bukti pengujian Node.js
├── db_perpustakaan.sql  # Skema & data awal database MySQL
├── .gitignore
└── README.md