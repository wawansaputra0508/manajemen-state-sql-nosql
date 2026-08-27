#!/usr/bin/env bash
# Setup production server (Ubuntu 24.04 Oracle Cloud) untuk manajemen-state-sql-nosql
# Jalankan di VM sebagai user ubuntu:
#   curl -fsSL https://raw.githubusercontent.com/wawansaputra0508/manajemen-state-sql-nosql/main/deploy/setup-server.sh -o setup-server.sh
#   bash setup-server.sh
set -euo pipefail

APP_DIR=/home/ubuntu/manajemen-state-sql-nosql
REPO_URL=https://github.com/wawansaputra0508/manajemen-state-sql-nosql.git

# Public key deployment (aman dipublikasikan; private key TIDAK pernah ada di repo)
DEPLOY_PUBKEY="ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIEo2ciqDDZ0QvbDnXrqYn/w0Z4cIoipb1gZvS5qy8bsn oracle-vm-deploy"

echo "== [0/8] Authorize deploy key =="
mkdir -p ~/.ssh && chmod 700 ~/.ssh
touch ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys
grep -qF "$DEPLOY_PUBKEY" ~/.ssh/authorized_keys || echo "$DEPLOY_PUBKEY" >> ~/.ssh/authorized_keys

export DEBIAN_FRONTEND=noninteractive
export NEEDRESTART_MODE=a

echo "== [1/8] Update sistem =="
sudo -E apt-get update -y
sudo -E apt-get -o Dpkg::Options::="--force-confdef" -o Dpkg::Options::="--force-confold" upgrade -y

echo "== [2/8] Install git, curl, nginx =="
sudo -E apt-get install -y git curl nginx

echo "== [3/8] Install Node.js 20 LTS =="
if ! command -v node >/dev/null 2>&1 || [[ "$(node -v)" != v20* ]]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo -E apt-get install -y nodejs
fi
node -v && npm -v

echo "== [4/8] Install PM2 =="
command -v pm2 >/dev/null 2>&1 || sudo npm install -g pm2
pm2 -v

echo "== [5/8] Clone / update repository =="
if [ -d "$APP_DIR/.git" ]; then
  cd "$APP_DIR"
  git fetch origin main
  git reset --hard origin/main
else
  git clone "$REPO_URL" "$APP_DIR"
  cd "$APP_DIR"
fi
npm ci --omit=dev

echo "== [6/8] Jalankan aplikasi dengan PM2 =="
pm2 startOrReload ecosystem.config.js --env production
pm2 save
# daftarkan PM2 sebagai service systemd agar auto-start saat reboot
sudo env PATH="$PATH" "$(command -v pm2)" startup systemd -u ubuntu --hp /home/ubuntu >/dev/null
pm2 save

sleep 3
echo -n "Health check (port 3000): "
curl -fsS http://127.0.0.1:3000/api/health && echo

echo "== [7/8] Konfigurasi Nginx reverse proxy =="
sudo cp "$APP_DIR/deploy/nginx/manajemen-state-sql-nosql.conf" /etc/nginx/sites-available/manajemen-state-sql-nosql
sudo ln -sf /etc/nginx/sites-available/manajemen-state-sql-nosql /etc/nginx/sites-enabled/manajemen-state-sql-nosql
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl enable nginx
sudo systemctl restart nginx

echo -n "Health check (port 80 via Nginx): "
curl -fsS http://127.0.0.1/api/health && echo

echo "== [8/8] Firewall VM: buka 80 & 443 (port 3000 TIDAK dibuka publik) =="
for port in 80 443; do
  sudo iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null || \
    sudo iptables -I INPUT -p tcp --dport "$port" -j ACCEPT
done
sudo netfilter-persistent save 2>/dev/null || echo "(netfilter-persistent tidak tersedia — aturan iptables tidak persist otomatis)"

echo
echo "==== SETUP SELESAI ===="
echo "Node : $(node -v)"
echo "npm  : $(npm -v)"
echo "PM2  : $(pm2 -v)"
pm2 status
echo "URL  : http://168.110.214.227"
