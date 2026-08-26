# Proyek Manajemen State dengan SQL dan NoSQL

**Nama:** Wawan Saputra
**NIM:** 105841100124

## Deskripsi Proyek

Aplikasi web **Manajemen Tugas Mahasiswa** yang mendemonstrasikan manajemen state
dengan menggabungkan database **SQL** di sisi server dan penyimpanan **NoSQL**
di sisi client, lengkap dengan mekanisme sinkronisasi data.

## Tujuan

1. Menerapkan database SQL (SQLite) sebagai sumber data utama di server.
2. Menerapkan database NoSQL client-side (IndexedDB) sebagai cache.
3. Menerapkan operasi CRUD lengkap (Create, Read, Update, Delete).
4. Menerapkan manajemen state di client-side tanpa refresh halaman.
5. Menerapkan sinkronisasi data antara client dan server.
6. Menyediakan tampilan web sederhana, rapi, dan mudah digunakan.

## Teknologi

| Komponen | Teknologi |
| --- | --- |
| Backend | Node.js + Express.js |
| Database SQL | SQLite (better-sqlite3) |
| Database NoSQL client-side | IndexedDB |
| State/preferensi client | LocalStorage |
| Frontend | HTML, CSS, JavaScript Vanilla |

## SQL (SQLite)

Tabel `tasks` dibuat otomatis saat aplikasi pertama kali dijalankan
(file `database/tasks.db`):

| Field | Tipe | Keterangan |
| --- | --- | --- |
| id | INTEGER | Primary key, auto increment |
| title | TEXT | Judul tugas (wajib) |
| description | TEXT | Deskripsi tugas (wajib) |
| status | TEXT | `Belum Selesai` / `Selesai` |
| priority | TEXT | `Rendah` / `Sedang` / `Tinggi` |
| created_at | TEXT | Waktu dibuat |
| updated_at | TEXT | Waktu terakhir diubah |

## IndexedDB (NoSQL Client-Side)

- Nama database: `manajemen_state_db`
- Object store: `tasks`
- Digunakan untuk:
  - menyimpan cache seluruh tugas dari server,
  - menampilkan data ketika server tidak tersedia (mode offline),
  - diperbarui setiap kali sinkronisasi berhasil (cache dibersihkan lalu
    diisi data terbaru, sehingga data yang dihapus di server juga hilang dari cache).

## LocalStorage

Digunakan untuk menyimpan state/preferensi client:

- `theme` — mode tampilan (`light` / `dark`), diubah lewat tombol di header.
- `lastSync` — waktu sinkronisasi terakhir, ditampilkan di dashboard.

## CRUD

Semua operasi CRUD tersimpan langsung ke SQLite melalui API:

- Tambah tugas melalui form.
- Daftar tugas ditampilkan dalam bentuk card berlabel prioritas dan status.
- Edit tugas (tombol **Edit**).
- Hapus tugas (tombol **Hapus**).
- Ubah status cepat (tombol **Tandai Selesai / Tandai Belum Selesai**).

Validasi diterapkan di client dan server: judul wajib diisi, deskripsi tidak
boleh kosong, status dan prioritas harus bernilai valid.

## Sinkronisasi (`syncData()`)

Alur ketika server tersedia:

1. Ambil data tugas dari SQLite melalui `GET /api/tasks`.
2. Bersihkan cache IndexedDB.
3. Simpan data terbaru ke IndexedDB.
4. Perbarui waktu sinkronisasi di LocalStorage.
5. Tampilkan pesan **"Sinkronisasi berhasil"**.

Ketika server gagal diakses:

1. Ambil data dari IndexedDB.
2. Tampilkan data cache.
3. Tampilkan pesan **"Mode offline"** beserta indikator koneksi merah.

State aplikasi (daftar tugas, indikator koneksi, waktu sinkronisasi) diperbarui
otomatis setelah tambah/edit/hapus/ubah status/sinkronisasi tanpa refresh manual.

## Cara Install

```bash
npm install
```

## Cara Menjalankan

```bash
npm start
```

Buka di browser:

```
http://localhost:3000
```

## Endpoint API

| Method | Endpoint | Keterangan |
| --- | --- | --- |
| GET | `/api/tasks` | Ambil semua tugas |
| GET | `/api/tasks/:id` | Ambil satu tugas |
| POST | `/api/tasks` | Tambah tugas baru |
| PUT | `/api/tasks/:id` | Ubah tugas |
| DELETE | `/api/tasks/:id` | Hapus tugas |

Contoh body JSON untuk POST/PUT:

```json
{
  "title": "Tugas Basis Data",
  "description": "Membuat ERD dan implementasi SQL",
  "status": "Belum Selesai",
  "priority": "Tinggi"
}
```

## Struktur Folder

```
manajemen-state-sql-nosql/
├── package.json
├── server.js
├── database/
│   ├── database.js      # koneksi + pembuatan tabel SQLite
│   └── tasks.db         # dibuat otomatis saat server dijalankan
├── public/
│   ├── index.html       # dashboard
│   ├── style.css        # tampilan (light/dark)
│   └── app.js           # state, IndexedDB, LocalStorage, syncData()
├── .gitignore
└── README.md
```
