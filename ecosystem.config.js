module.exports = {
  apps: [
    {
      name: 'manajemen-state-sql-nosql',
      script: 'server.js',
      // fork mode (1 instance) karena SQLite (better-sqlite3) menulis ke satu file
      instances: 1,
      exec_mode: 'fork',
      // restart otomatis apabila aplikasi crash
      autorestart: true,
      max_restarts: 10,
      min_uptime: '10s',
      restart_delay: 5000,
      max_memory_restart: '300M',
      env: {
        NODE_ENV: 'production',
        HOST: '0.0.0.0',
        PORT: 3000,
      },
      time: true,
      error_file: 'logs/pm2-error.log',
      out_file: 'logs/pm2-out.log',
      merge_logs: true,
    },
  ],
};
