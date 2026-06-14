let _allMyAssignments = [];
let _deleteTarget = null;
let _selectedFile = null;

function initDashboard() {
  const u = window._currentUser;
  // Sidebar
  document.getElementById('sidebar-name').textContent = u.name;
  document.getElementById('sidebar-avatar').textContent = u.name.charAt(0).toUpperCase();
  document.getElementById('dept-badge').textContent = u.department;
  // Profile
  document.getElementById('profile-name').textContent = u.name;
  document.getElementById('profile-email').textContent = u.email;
  document.getElementById('profile-dept').textContent = u.department;
  document.getElementById('profile-avatar').textContent = u.name.charAt(0).toUpperCase();
  document.getElementById('profile-since').textContent = new Date(u.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });

  document.getElementById('page-loader').classList.add('hidden');
  document.getElementById('app').style.display = 'flex';
  loadMyAssignments();
}

// Navigation
function showPage(page) {
  document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`page-${page}`).classList.add('active');
  document.querySelector(`[onclick="showPage('${page}')"]`).classList.add('active');

  const titles = {
    dashboard: ['Dashboard', 'Overview of your activity'],
    upload: ['Upload Assignment', 'Share files with students'],
    'my-assignments': ['My Assignments', 'All files you have uploaded'],
    profile: ['Profile', 'Your account details']
  };
  document.getElementById('page-title').textContent = titles[page][0];
  document.getElementById('page-sub').textContent = titles[page][1];
}

// File select
function handleFileSelect(input) {
  _selectedFile = input.files[0];
  if (_selectedFile) {
    document.getElementById('file-selected-name').textContent = `✓ ${_selectedFile.name} (${formatSize(_selectedFile.size)})`;
  }
}

// Drag & drop
const dropZone = document.getElementById('drop-zone');
if (dropZone) {
  dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file) {
      _selectedFile = file;
      document.getElementById('file-selected-name').textContent = `✓ ${file.name} (${formatSize(file.size)})`;
    }
  });
}

// Upload
async function handleUpload() {
  const subject = document.getElementById('up-subject').value.trim();
  const dept = document.getElementById('up-dept').value;
  const sem = document.getElementById('up-sem').value;
  const desc = document.getElementById('up-desc').value.trim();
  const due = document.getElementById('up-due').value;

  if (!subject || !dept || !sem) { showToast('Fill in subject, department, and semester.', 'error'); return; }
  if (!_selectedFile) { showToast('Select a file to upload.', 'error'); return; }

  const btn = document.getElementById('upload-btn');
  btn.disabled = true;
  btn.innerHTML = '<div class="spinner" style="width:16px;height:16px;border:2px solid rgba(255,255,255,0.3);border-top-color:white;border-radius:50%;animation:spin 0.7s linear infinite"></div> Uploading...';

  document.getElementById('progress-wrap').style.display = 'block';

  try {
    const { ref, uploadBytesResumable, getDownloadURL, collection, addDoc } = window._fb;
    const storageRef = ref(window._storage, `assignments/${window._currentUser.uid}/${Date.now()}_${_selectedFile.name}`);
    const task = uploadBytesResumable(storageRef, _selectedFile);

    task.on('state_changed',
      (snap) => {
        const pct = Math.round(snap.bytesTransferred / snap.totalBytes * 100);
        document.getElementById('progress-fill').style.width = pct + '%';
      },
      (err) => {
        showToast('Upload failed: ' + err.message, 'error');
        resetUploadBtn();
      },
      async () => {
        const url = await getDownloadURL(task.snapshot.ref);
        await addDoc(collection(window._db, 'assignments'), {
          subject, department: dept, semester: sem,
          description: desc, dueDate: due || null,
          fileName: _selectedFile.name,
          fileSize: _selectedFile.size,
          fileType: getFileExt(_selectedFile.name),
          downloadURL: url,
          storagePath: storageRef.fullPath,
          uploadedBy: window._currentUser.uid,
          facultyName: window._currentUser.name,
          createdAt: new Date().toISOString()
        });
        showToast('Assignment uploaded successfully!', 'success');
        resetUploadForm();
        resetUploadBtn();
        loadMyAssignments();
        setTimeout(() => showPage('my-assignments'), 800);
      }
    );
  } catch (e) {
    showToast('Error: ' + e.message, 'error');
    resetUploadBtn();
  }
}

function resetUploadBtn() {
  const btn = document.getElementById('upload-btn');
  btn.disabled = false;
  btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg> Upload Assignment';
  document.getElementById('progress-wrap').style.display = 'none';
  document.getElementById('progress-fill').style.width = '0%';
}

function resetUploadForm() {
  document.getElementById('up-subject').value = '';
  document.getElementById('up-dept').value = '';
  document.getElementById('up-sem').value = '';
  document.getElementById('up-desc').value = '';
  document.getElementById('up-due').value = '';
  document.getElementById('file-selected-name').textContent = '';
  document.getElementById('file-input').value = '';
  _selectedFile = null;
}

// Load assignments
async function loadMyAssignments() {
  const { collection, query, where, orderBy, getDocs } = window._fb;
  const q = query(
    collection(window._db, 'assignments'),
    where('uploadedBy', '==', window._currentUser.uid),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(q);
  _allMyAssignments = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  renderStats();
  renderMyAssignments(_allMyAssignments);
  renderRecentRows(_allMyAssignments.slice(0, 5));
}

function renderStats() {
  const total = _allMyAssignments.length;
  const today = new Date().toDateString();
  const todayCount = _allMyAssignments.filter(a => new Date(a.createdAt).toDateString() === today).length;
  const subjects = new Set(_allMyAssignments.map(a => a.subject)).size;
  const totalSize = _allMyAssignments.reduce((acc, a) => acc + (a.fileSize || 0), 0);

  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-today').textContent = todayCount;
  document.getElementById('stat-subjects').textContent = subjects;
  document.getElementById('stat-size').textContent = formatSize(totalSize);
}

function renderMyAssignments(data) {
  const container = document.getElementById('my-assignment-rows');
  if (!data.length) {
    container.innerHTML = `<div class="empty-state">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
      <h4>No assignments found</h4><p>Try adjusting your filters.</p></div>`;
    return;
  }
  container.innerHTML = data.map(a => `
    <div class="table-row">
      <div class="file-cell">
        <div class="file-icon ${getFileClass(a.fileType)}">${a.fileType?.toUpperCase() || 'FILE'}</div>
        <div>
          <div class="file-name">${escHtml(a.fileName)}</div>
          <div class="file-size">${formatSize(a.fileSize)}</div>
        </div>
      </div>
      <div><span class="badge badge-purple">${escHtml(a.subject)}</span></div>
      <div class="cell-text">${escHtml(a.department)} · Sem ${a.semester}</div>
      <div class="cell-date">${formatDate(a.createdAt)}</div>
      <div class="action-btns">
        <a href="${a.downloadURL}" target="_blank" class="icon-btn success" title="Download">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        </a>
        <button class="icon-btn danger" title="Delete" onclick="openDeleteModal('${a.id}', '${a.storagePath}')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
        </button>
      </div>
    </div>
  `).join('');
}

function renderRecentRows(data) {
  const container = document.getElementById('recent-rows');
  if (!data.length) {
    container.innerHTML = `<div class="empty-state">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
      <h4>No assignments yet</h4><p>Upload your first assignment to get started.</p></div>`;
    return;
  }
  container.innerHTML = data.map(a => `
    <div class="table-row">
      <div class="file-cell">
        <div class="file-icon ${getFileClass(a.fileType)}">${a.fileType?.toUpperCase() || 'FILE'}</div>
        <div>
          <div class="file-name">${escHtml(a.fileName)}</div>
          <div class="file-size">${formatSize(a.fileSize)}</div>
        </div>
      </div>
      <div><span class="badge badge-purple">${escHtml(a.subject)}</span></div>
      <div class="cell-text">${escHtml(a.department)}</div>
      <div class="cell-text">Sem ${a.semester}</div>
      <div class="action-btns">
        <a href="${a.downloadURL}" target="_blank" class="icon-btn success" title="Download">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        </a>
      </div>
    </div>
  `).join('');
}

function filterMyAssignments() {
  const search = document.getElementById('my-search').value.toLowerCase();
  const dept = document.getElementById('my-filter-dept').value;
  const sem = document.getElementById('my-filter-sem').value;
  const filtered = _allMyAssignments.filter(a => {
    const matchSearch = !search || a.subject.toLowerCase().includes(search) || a.fileName.toLowerCase().includes(search);
    const matchDept = !dept || a.department === dept;
    const matchSem = !sem || String(a.semester) === sem;
    return matchSearch && matchDept && matchSem;
  });
  renderMyAssignments(filtered);
}

// Delete
function openDeleteModal(id, path) {
  _deleteTarget = { id, path };
  document.getElementById('delete-modal').classList.add('open');
}
function closeDeleteModal() {
  _deleteTarget = null;
  document.getElementById('delete-modal').classList.remove('open');
}
async function confirmDelete() {
  if (!_deleteTarget) return;
  try {
    const { deleteDoc, doc, ref, deleteObject } = window._fb;
    await deleteDoc(doc(window._db, 'assignments', _deleteTarget.id));
    try {
      const storageRef = ref(window._storage, _deleteTarget.path);
      await deleteObject(storageRef);
    } catch {}
    showToast('Assignment deleted.', 'success');
    closeDeleteModal();
    loadMyAssignments();
  } catch (e) {
    showToast('Delete failed: ' + e.message, 'error');
  }
}

// Logout
async function handleLogout() {
  await window._fb.signOut(window._auth);
  window.location.href = 'index.html';
}

// Helpers
function getFileExt(name) {
  return name.split('.').pop().toLowerCase();
}
function getFileClass(ext) {
  if (['pdf'].includes(ext)) return 'pdf';
  if (['ppt','pptx'].includes(ext)) return 'ppt';
  if (['doc','docx'].includes(ext)) return 'doc';
  if (['xls','xlsx'].includes(ext)) return 'xls';
  if (['zip','rar','7z'].includes(ext)) return 'zip';
  return 'other';
}
function formatSize(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}
function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
function escHtml(str) {
  const d = document.createElement('div');
  d.appendChild(document.createTextNode(str || ''));
  return d.innerHTML;
}
function showToast(msg, type = 'info') {
  const container = document.getElementById('toast-container');
  const icons = {
    success: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>',
    error: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
    info: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
  };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `${icons[type]}<span>${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}