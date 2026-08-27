# Panduan Deployment — Oracle Cloud VM (Ubuntu) + Nginx + PM2

**Nama:** Wawan Saputra — **NIM:** 105841100124

Arsitektur:

```
GitHub → GitHub Actions → Oracle Cloud VM → Nginx (port 80/443) → PM2 → Node.js (port 3000)
```

---

## 1. Persiapan Server Ubuntu (Oracle Cloud)

Login ke VM lewat SSH:

```bash
ssh ubuntu@PUBLIC_IP_SERVER
```

Update sistem dan install Nginx + Git:

```bash
sudo apt update
sudo apt install -y nginx git
```

### Install Node.js LTS (v20)

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # pastikan v20.x
npm -v
```

### Install PM2

```bash
sudo npm install -g pm2
```

---

## 2. Clone & Jalankan Aplikasi

```bash
git clone https://github.com/wawansaputra0508/manajemen-state-sql-nosql.git
cd manajemen-state-sql-nosql
npm install
```

Jalankan dengan PM2:

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

> `pm2 startup` akan menampilkan satu perintah `sudo env ...` — salin dan
> jalankan perintah tersebut agar PM2 otomatis start saat server reboot.

Verifikasi aplikasi berjalan di port 3000:

```bash
pm2 status
curl http://127.0.0.1:3000/api/health
# → {"status":"ok"}
```

---

## 3. Konfigurasi Nginx (Reverse Proxy 80 → 3000)

```bash
sudo cp deploy/nginx/manajemen-state-sql-nosql.conf /etc/nginx/sites-available/manajemen-state-sql-nosql
sudo ln -s /etc/nginx/sites-available/manajemen-state-sql-nosql /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
```

Edit `server_name` jika sudah punya domain:

```bash
sudo nano /etc/nginx/sites-available/manajemen-state-sql-nosql
# ganti: server_name _;
# jadi : server_name domain-kamu.com www.domain-kamu.com;
```

Tes dan reload:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

Cek dari luar: `http://PUBLIC_IP_SERVER` harus menampilkan aplikasi.

---

## 4. Firewall Oracle Cloud

### a. Security List / NSG di Oracle Cloud Console

Buka **Networking → Virtual Cloud Networks → (VCN kamu) → Security Lists → Ingress Rules**, tambahkan:

| Port | Protokol | Source | Keterangan |
| --- | --- | --- | --- |
| 22 | TCP | 0.0.0.0/0 (atau IP kamu saja) | SSH |
| 80 | TCP | 0.0.0.0/0 | HTTP |
| 443 | TCP | 0.0.0.0/0 | HTTPS |

> **Jangan buka port 3000 ke publik.** Nginx sudah menjadi reverse proxy;
> aplikasi Node.js cukup diakses dari dalam server (127.0.0.1).

### b. Firewall di dalam VM (iptables/ufw)

Ubuntu di Oracle Cloud biasanya memakai iptables bawaan:

```bash
sudo iptables -I INPUT -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

Atau jika memakai ufw:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
```

---

## 5. Domain (DNS A Record)

Di dashboard penyedia domain (Cloudflare, Niagahoster, dsb.), tambahkan record:

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | `PUBLIC_IP_SERVER` |
| A | `www` | `PUBLIC_IP_SERVER` |

Tunggu propagasi DNS (beberapa menit–jam), lalu cek:

```bash
nslookup domain-kamu.com
```

---

## 6. HTTPS / SSL (Let's Encrypt + Certbot)

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d domain-kamu.com -d www.domain-kamu.com
```

Certbot akan otomatis:

- menerbitkan sertifikat,
- mengubah konfigurasi Nginx (menambah blok `listen 443 ssl`),
- membuat redirect HTTP → HTTPS (pilih opsi redirect saat ditanya).

Perpanjangan otomatis sudah terpasang; tes dengan:

```bash
sudo certbot renew --dry-run
```

Hasil akhir: `https://domain-kamu.com`

---

## 7. CI/CD (GitHub Actions)

Workflow: [.github/workflows/deploy.yml](../.github/workflows/deploy.yml)

Setiap `git push origin main` → GitHub Actions SSH ke VM → pull → install → restart PM2 → health check.

### GitHub Secrets yang wajib diisi

Buka **repo GitHub → Settings → Secrets and variables → Actions → New repository secret**:

| Secret | Isi |
| --- | --- |
| `SERVER_HOST` | Public IP Oracle Cloud VM |
| `SERVER_USER` | `ubuntu` (user SSH VM) |
| `SERVER_SSH_KEY` | Isi lengkap private key SSH (format OpenSSH, termasuk baris `-----BEGIN ... KEY-----`) |

> Disarankan membuat key pair khusus deployment:
>
> ```bash
> ssh-keygen -t ed25519 -f ~/.ssh/deploy_key -C "github-actions-deploy"
> # public key → tambahkan ke ~/.ssh/authorized_keys di VM
> # private key → isi secret SERVER_SSH_KEY
> ```
>
> **Jangan pernah commit private key ke repository.**

---

## 8. Monitoring

```bash
pm2 status      # status proses
pm2 logs        # log realtime
pm2 monit       # monitor CPU/memori interaktif
```

Restart otomatis saat crash sudah dikonfigurasi di
[ecosystem.config.js](../ecosystem.config.js):
`autorestart: true`, `max_restarts`, `restart_delay`, dan
`max_memory_restart: '300M'`. `pm2 startup` + `pm2 save` memastikan aplikasi
hidup kembali setelah server reboot.

Health check:

```bash
curl https://domain-kamu.com/api/health
# → {"status":"ok"}
```

---

## 9. Troubleshooting

| Masalah | Solusi |
| --- | --- |
| `502 Bad Gateway` | Aplikasi mati — cek `pm2 status` dan `pm2 logs` |
| Port 80 tidak bisa diakses | Cek Security List Oracle + iptables di VM |
| GitHub Actions gagal SSH | Cek secret `SERVER_HOST`/`SERVER_USER`/`SERVER_SSH_KEY`, dan public key ada di `authorized_keys` |
| `npm ci` gagal di server | Pastikan `package-lock.json` ikut ter-commit |
| Data hilang setelah deploy | Normal jika `tasks.db` dihapus — file DB ada di `database/` dan di-ignore git, jangan dihapus manual |
