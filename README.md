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
| GET | `/api/health` | Health check (`{"status":"ok"}`) |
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
├── ecosystem.config.js  # konfigurasi PM2 (production)
├── database/
│   ├── database.js      # koneksi + pembuatan tabel SQLite
│   └── tasks.db         # dibuat otomatis saat server dijalankan
├── public/
│   ├── index.html       # dashboard
│   ├── style.css        # tampilan (light/dark)
│   └── app.js           # state, IndexedDB, LocalStorage, syncData()
├── deploy/
│   ├── DEPLOYMENT.md    # panduan deployment lengkap
│   └── nginx/           # konfigurasi reverse proxy Nginx
├── .github/workflows/
│   └── deploy.yml       # CI/CD GitHub Actions
├── .gitignore
└── README.md
```

# Deployment

**Nama:** Wawan Saputra
**NIM:** 105841100124

Aplikasi di-deploy ke cloud dengan arsitektur:

```
GitHub → GitHub Actions → Oracle Cloud VM → Nginx → PM2 → Node.js → Aplikasi
```

| Komponen | Detail |
| --- | --- |
| Cloud provider | Oracle Cloud Infrastructure (Compute VM) |
| OS server | Ubuntu (LTS) |
| Runtime | Node.js LTS (v20) |
| Process manager | PM2 — [ecosystem.config.js](ecosystem.config.js), autorestart saat crash, `pm2 startup` untuk boot otomatis |
| Web server | Nginx sebagai reverse proxy port 80/443 → 127.0.0.1:3000 — [deploy/nginx/manajemen-state-sql-nosql.conf](deploy/nginx/manajemen-state-sql-nosql.conf) |
| Domain | DNS A record (`@` dan `www`) menunjuk ke public IP VM |
| HTTPS | Let's Encrypt + Certbot (`certbot --nginx`), auto-renewal |
| CI/CD | GitHub Actions — [.github/workflows/deploy.yml](.github/workflows/deploy.yml), deploy otomatis via SSH setiap push ke `main` |
| Monitoring | `pm2 status`, `pm2 logs`, `pm2 monit`, health check `GET /api/health` |

Panduan langkah demi langkah: **[deploy/DEPLOYMENT.md](deploy/DEPLOYMENT.md)**

## Checklist Deployment

- [ ] VM Oracle Cloud (Ubuntu) dibuat dan bisa diakses via SSH
- [ ] `sudo apt update && sudo apt install -y nginx git`
- [ ] Node.js LTS v20 terinstall (`node -v`)
- [ ] PM2 terinstall global (`sudo npm install -g pm2`)
- [ ] Repository di-clone ke `~/manajemen-state-sql-nosql`
- [ ] `npm install` berhasil
- [ ] `pm2 start ecosystem.config.js && pm2 save && pm2 startup`
- [ ] `curl http://127.0.0.1:3000/api/health` → `{"status":"ok"}`
- [ ] Nginx reverse proxy aktif (port 80 → 3000), `sudo nginx -t` lolos
- [ ] Security List Oracle: port 22, 80, 443 terbuka (port 3000 TIDAK dibuka publik)
- [ ] Firewall VM (iptables/ufw) mengizinkan 80 & 443
- [ ] DNS A record `@` dan `www` menunjuk ke public IP
- [ ] HTTPS aktif via Certbot (`https://domain-kamu.com`)
- [ ] GitHub Secrets terisi: `SERVER_HOST`, `SERVER_USER`, `SERVER_SSH_KEY`
- [ ] Push ke `main` → GitHub Actions hijau → aplikasi ter-update otomatis
- [ ] CRUD, sinkronisasi IndexedDB, dan LocalStorage berfungsi lewat domain
