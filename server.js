const express = require('express');
const path = require('path');
const db = require('./database/database');

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Health check untuk verifikasi deployment (dipakai CI/CD & monitoring)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

const VALID_STATUS = ['Belum Selesai', 'Selesai'];
const VALID_PRIORITY = ['Rendah', 'Sedang', 'Tinggi'];

// Validasi input di sisi server
function validateTask(body) {
  const errors = [];
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const status = body.status;
  const priority = body.priority;

  if (!title) errors.push('Judul wajib diisi.');
  if (!description) errors.push('Deskripsi tidak boleh kosong.');
  if (!VALID_STATUS.includes(status)) errors.push('Status harus "Belum Selesai" atau "Selesai".');
  if (!VALID_PRIORITY.includes(priority)) errors.push('Prioritas harus "Rendah", "Sedang", atau "Tinggi".');

  return { errors, data: { title, description, status, priority } };
}

// GET semua tugas
app.get('/api/tasks', (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM tasks ORDER BY id DESC').all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: 'Gagal mengambil data tugas.', error: err.message });
  }
});

// GET satu tugas berdasarkan id
app.get('/api/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ message: 'ID tidak valid.' });
  const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ message: 'Tugas tidak ditemukan.' });
  res.json(row);
});

// POST tambah tugas baru
app.post('/api/tasks', (req, res) => {
  const { errors, data } = validateTask(req.body || {});
  if (errors.length) return res.status(400).json({ message: errors.join(' '), errors });

  try {
    const result = db
      .prepare(`INSERT INTO tasks (title, description, status, priority) VALUES (?, ?, ?, ?)`)
      .run(data.title, data.description, data.status, data.priority);
    const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(row);
  } catch (err) {
    res.status(500).json({ message: 'Gagal menyimpan tugas.', error: err.message });
  }
});

// PUT ubah tugas
app.put('/api/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ message: 'ID tidak valid.' });

  const exists = db.prepare('SELECT id FROM tasks WHERE id = ?').get(id);
  if (!exists) return res.status(404).json({ message: 'Tugas tidak ditemukan.' });

  const { errors, data } = validateTask(req.body || {});
  if (errors.length) return res.status(400).json({ message: errors.join(' '), errors });

  try {
    db.prepare(
      `UPDATE tasks
       SET title = ?, description = ?, status = ?, priority = ?, updated_at = datetime('now', 'localtime')
       WHERE id = ?`
    ).run(data.title, data.description, data.status, data.priority, id);
    res.json(db.prepare('SELECT * FROM tasks WHERE id = ?').get(id));
  } catch (err) {
    res.status(500).json({ message: 'Gagal memperbarui tugas.', error: err.message });
  }
});

// DELETE hapus tugas
app.delete('/api/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ message: 'ID tidak valid.' });

  const result = db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  if (!result.changes) return res.status(404).json({ message: 'Tugas tidak ditemukan.' });
  res.json({ message: 'Tugas berhasil dihapus.', id });
});

app.listen(PORT, HOST, () => {
  console.log(`Server berjalan di http://${HOST}:${PORT}`);
});
