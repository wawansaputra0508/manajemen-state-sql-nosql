// ===== Manajemen Tugas Mahasiswa =====
// SQL (SQLite via API) + NoSQL (IndexedDB) + LocalStorage

const $ = (id) => document.getElementById(id);

const VALID_STATUS = ['Belum Selesai', 'Selesai'];
const VALID_PRIORITY = ['Rendah', 'Sedang', 'Tinggi'];

// ---------- State aplikasi (client-side) ----------
const state = {
  tasks: [],
  online: false,
  lastSync: localStorage.getItem('lastSync') || null,
};

let idb = null;

// ---------- IndexedDB (NoSQL client-side) ----------
function openIndexedDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('manajemen_state_db', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('tasks')) {
        db.createObjectStore('tasks', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => { idb = req.result; resolve(idb); };
    req.onerror = () => reject(req.error);
  });
}

// Bersihkan cache lalu simpan data terbaru (termasuk menghapus data yang sudah dihapus di server)
function cacheTasks(tasks) {
  return new Promise((resolve, reject) => {
    const tx = idb.transaction('tasks', 'readwrite');
    const store = tx.objectStore('tasks');
    store.clear();
    tasks.forEach((t) => store.put(t));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function readCache() {
  return new Promise((resolve, reject) => {
    const tx = idb.transaction('tasks', 'readonly');
    const req = tx.objectStore('tasks').getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

// ---------- LocalStorage (state/preferensi client) ----------
function applyTheme(theme) {
  document.body.classList.toggle('dark', theme === 'dark');
  $('themeBtn').textContent = theme === 'dark' ? 'Mode Terang' : 'Mode Gelap';
}

function loadPreferences() {
  const theme = localStorage.getItem('theme') || 'light';
  applyTheme(theme);
}

function toggleTheme() {
  const next = document.body.classList.contains('dark') ? 'light' : 'dark';
  localStorage.setItem('theme', next);
  applyTheme(next);
  showToast(`Mode tampilan: ${next === 'dark' ? 'Dark' : 'Light'}`);
}

// ---------- Indikator koneksi & waktu sinkronisasi ----------
function setConnection(online) {
  state.online = online;
  $('connDot').className = `dot ${online ? 'online' : 'offline'}`;
  $('connText').textContent = online ? 'Server terhubung' : 'Server tidak tersedia';
}

function renderLastSync() {
  const el = $('lastSyncText');
  if (state.lastSync) {
    el.textContent = `Sinkronisasi terakhir: ${new Date(state.lastSync).toLocaleString('id-ID')}`;
  } else {
    el.textContent = 'Sinkronisasi terakhir: belum pernah';
  }
}

// ---------- Notifikasi ----------
let toastTimer = null;
function showToast(message, type = 'info') {
  const toast = $('toast');
  toast.textContent = message;
  toast.className = `toast ${type}`;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3000);
}

// ---------- Render daftar tugas ----------
function escapeHtml(s) {
  return String(s).replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
}

function render() {
  const tasks = state.tasks;
  $('taskCount').textContent = `${tasks.length} tugas`;
  if (!tasks.length) {
    $('taskList').innerHTML = '<p class="meta empty">Belum ada tugas. Tambahkan tugas melalui form.</p>';
    return;
  }
  $('taskList').innerHTML = tasks.map((t) => `
    <article class="task ${t.status === 'Selesai' ? 'done' : ''}">
      <div class="task-top">
        <h3>${escapeHtml(t.title)}</h3>
        <div class="labels">
          <span class="label priority-${t.priority.toLowerCase()}">${t.priority}</span>
          <span class="label status-${t.status === 'Selesai' ? 'done' : 'pending'}">${t.status}</span>
        </div>
      </div>
      <p class="desc">${escapeHtml(t.description)}</p>
      <div class="meta">Dibuat: ${escapeHtml(t.created_at || '-')} · Diperbarui: ${escapeHtml(t.updated_at || '-')}</div>
      <div class="task-actions">
        <button type="button" class="small" data-action="toggle" data-id="${t.id}">
          ${t.status === 'Selesai' ? 'Tandai Belum Selesai' : 'Tandai Selesai'}
        </button>
        <button type="button" class="small secondary" data-action="edit" data-id="${t.id}">Edit</button>
        <button type="button" class="small danger" data-action="delete" data-id="${t.id}">Hapus</button>
      </div>
    </article>`).join('');
}

// ---------- Sinkronisasi (SQL server -> IndexedDB) ----------
async function syncData() {
  $('stateText').textContent = 'Mengambil data dari server (SQLite)…';
  try {
    // 1. Ambil data dari SQLite melalui API
    const res = await fetch('/api/tasks');
    if (!res.ok) throw new Error('Server error');
    const tasks = await res.json();

    // 2 & 3. Bersihkan cache IndexedDB lalu simpan data terbaru
    await cacheTasks(tasks);

    // 4. Perbarui waktu sinkronisasi di LocalStorage
    state.lastSync = new Date().toISOString();
    localStorage.setItem('lastSync', state.lastSync);

    // 5. Perbarui state & tampilan
    state.tasks = tasks;
    setConnection(true);
    renderLastSync();
    render();
    $('stateText').textContent = `${tasks.length} data dari SQLite tersimpan ke cache IndexedDB`;
    showToast('Sinkronisasi berhasil', 'success');
  } catch (err) {
    // Server gagal diakses: ambil data dari cache IndexedDB
    const cached = await readCache();
    state.tasks = cached;
    setConnection(false);
    render();
    $('stateText').textContent = `Menampilkan ${cached.length} data cache dari IndexedDB`;
    showToast('Mode offline', 'warning');
  }
}

// ---------- Validasi form ----------
function validateForm(data) {
  const errors = [];
  if (!data.title) errors.push('Judul wajib diisi.');
  if (!data.description) errors.push('Deskripsi tidak boleh kosong.');
  if (!VALID_STATUS.includes(data.status)) errors.push('Status harus valid.');
  if (!VALID_PRIORITY.includes(data.priority)) errors.push('Prioritas harus valid.');
  return errors;
}

function showFormError(messages) {
  const box = $('formError');
  if (!messages.length) { box.hidden = true; box.textContent = ''; return; }
  box.hidden = false;
  box.textContent = messages.join(' ');
}

// ---------- CRUD ----------
async function requestJSON(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    let message = 'Terjadi kesalahan pada server.';
    try { message = (await res.json()).message || message; } catch (_) { /* abaikan */ }
    throw new Error(message);
  }
  return res.status === 204 ? null : res.json();
}

async function saveTask(event) {
  event.preventDefault();
  const id = $('taskId').value;
  const data = {
    title: $('title').value.trim(),
    description: $('description').value.trim(),
    status: $('status').value,
    priority: $('priority').value,
  };

  const errors = validateForm(data);
  showFormError(errors);
  if (errors.length) return;

  try {
    if (id) {
      await requestJSON(`/api/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) });
      showToast('Tugas berhasil diperbarui', 'success');
    } else {
      await requestJSON('/api/tasks', { method: 'POST', body: JSON.stringify(data) });
      showToast('Tugas berhasil ditambahkan', 'success');
    }
    resetForm();
    await syncData(); // state diperbarui otomatis tanpa refresh
  } catch (err) {
    showToast(err.message || 'Gagal menyimpan. Server tidak tersedia.', 'error');
    setConnection(false);
  }
}

function resetForm() {
  $('taskForm').reset();
  $('taskId').value = '';
  $('formTitle').textContent = 'Tambah Tugas';
  $('submitBtn').textContent = 'Simpan';
  showFormError([]);
}

function startEdit(id) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) return;
  $('taskId').value = t.id;
  $('title').value = t.title;
  $('description').value = t.description;
  $('status').value = t.status;
  $('priority').value = t.priority;
  $('formTitle').textContent = 'Edit Tugas';
  $('submitBtn').textContent = 'Perbarui';
  showFormError([]);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function toggleStatus(id) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) return;
  const data = {
    title: t.title,
    description: t.description,
    priority: t.priority,
    status: t.status === 'Selesai' ? 'Belum Selesai' : 'Selesai',
  };
  try {
    await requestJSON(`/api/tasks/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    showToast(`Tugas ditandai "${data.status}"`, 'success');
    await syncData();
  } catch (err) {
    showToast(err.message || 'Gagal mengubah status. Server tidak tersedia.', 'error');
    setConnection(false);
  }
}

async function deleteTask(id) {
  if (!confirm('Hapus tugas ini?')) return;
  try {
    await requestJSON(`/api/tasks/${id}`, { method: 'DELETE' });
    showToast('Tugas berhasil dihapus', 'success');
    await syncData();
  } catch (err) {
    showToast(err.message || 'Gagal menghapus. Server tidak tersedia.', 'error');
    setConnection(false);
  }
}

// ---------- Event listeners ----------
$('taskForm').addEventListener('submit', saveTask);
$('resetBtn').addEventListener('click', resetForm);
$('syncBtn').addEventListener('click', syncData);
$('themeBtn').addEventListener('click', toggleTheme);

// Delegasi klik tombol pada daftar tugas
$('taskList').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const id = Number(btn.dataset.id);
  if (btn.dataset.action === 'edit') startEdit(id);
  else if (btn.dataset.action === 'delete') deleteTask(id);
  else if (btn.dataset.action === 'toggle') toggleStatus(id);
});

// Reaksi otomatis terhadap perubahan koneksi browser
window.addEventListener('online', syncData);
window.addEventListener('offline', () => {
  setConnection(false);
  showToast('Mode offline', 'warning');
});

// ---------- Inisialisasi ----------
(async function init() {
  loadPreferences();
  renderLastSync();
  await openIndexedDB();

  // Tampilkan cache dulu agar UI cepat, lalu sinkronkan dengan server
  const cached = await readCache();
  if (cached.length) {
    state.tasks = cached;
    render();
  }
  await syncData();
})();
