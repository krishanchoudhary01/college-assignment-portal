let _allAssignments = [];

function initStudentDashboard() {
  const u = window._currentUser;
  document.getElementById('sidebar-name').textContent = u.name;
  document.getElementById('sidebar-avatar').textContent = u.name.charAt(0).toUpperCase();
  document.getElementById('dept-badge').textContent = u.department;
  document.getElementById('sem-badge').textContent = `Sem ${u.semester}`;

  document.getElementById('profile-name').textContent = u.name;
  document.getElementById('profile-email').textContent = u.email;
  document.getElementById('profile-dept').textContent = u.department;
  document.getElementById('profile-sem').textContent = `Semester ${u.semester}`;
  document.getElementById('profile-avatar').textContent = u.name.charAt(0).toUpperCase();
  document.getElementById('profile-since').textContent = new Date(u.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });

  document.getElementById('page-loader').classList.add('hidden');
  document.getElementById('app').style.display = 'flex';
  loadAssignments();
}

function showPage(page) {
  document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`page-${page}`).classList.add('active');
  document.querySelector(`[onclick="showPage('${page}')"]`).classList.add('active');
  const titles = {
    dashboard: ['Dashboard', 'Your latest assignments'],
    assignments: ['All Assignments', `${window._currentUser?.department} · Semester ${window._currentUser?.semester}`],
    profile: ['Profile', 'Your account details']
  };
  document.getElementById('page-title').textContent = titles[page][0];
  document.getElementById('page-sub').textContent = titles[page][1];
}

async function loadAssignments() {
  const { collection, query, where, orderBy, getDocs } = window._fb;
  const u = window._currentUser;

  const q = query(
    collection(window._db, 'assignments'),
    where('department', '==', u.department),
    where('semester', '==', u.semester),
    orderBy('createdAt', 'desc')
  );
  const snap = await getDocs(q);
  _allAssignments = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  renderStats();
  populateSubjectFilter();
  renderAssignments(_allAssignments);
  renderRecentRows(_allAssignments.slice(0, 5));
}

function renderStats() {
  const total = _allAssignments.length;
  const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
  const newCount = _allAssignments.filter(a => new Date(a.createdAt) > weekAgo).length;
  const subjects = new Set(_allAssignments.map(a => a.subject)).size;
  const withDue = _allAssignments.filter(a => a.dueDate).length;

  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-new').textContent = newCount;
  document.getElementById('stat-subjects').textContent = subjects;
  document.getElementById('stat-due').textContent = withDue;
}

function populateSubjectFilter() {
  const subjects = [...new Set(_allAssignments.map(a => a.subject))].sort();
  const sel = document.getElementById('filter-subject');
  sel.innerHTML = '<option value="">All Subjects</option>' +
    subjects.map(s => `<option value="${escHtml(s)}">${escHtml(s)}</option>`).join('');
}

function renderAssignments(data) {
  const container = document.getElementById('assignment-rows');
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
      <div class="cell-text">${escHtml(a.facultyName || '—')}</div>
      <div class="cell-date">${formatDate(a.createdAt)}</div>
      <div>
        <a href="${a.downloadURL}" target="_blank" download class="btn-accent" style="padding:7px 14px;font-size:0.8rem;text-decoration:none">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          Download
        </a>
      </div>
    </div>
  `).join('');
}

function renderRecentRows(data) {
  const container = document.getElementById('recent-rows');
  if (!data.length) {
    container.innerHTML = `<div class="empty-state">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
      <h4>No assignments yet</h4><p>Your faculty hasn't uploaded anything yet.</p></div>`;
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
      <div class="cell-text">${escHtml(a.facultyName || '—')}</div>
      <div class="cell-date">${a.dueDate ? `<span class="badge badge-yellow">Due ${a.dueDate}</span>` : '—'}</div>
      <div>
        <a href="${a.downloadURL}" target="_blank" class="icon-btn success" title="Download" style="display:inline-flex">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        </a>
      </div>
    </div>
  `).join('');
}

function filterAssignments() {
  const search = document.getElementById('search-input').value.toLowerCase();
  const subject = document.getElementById('filter-subject').value;
  const type = document.getElementById('filter-type').value;

  const filtered = _allAssignments.filter(a => {
    const matchSearch = !search || a.subject.toLowerCase().includes(search) || a.fileName.toLowerCase().includes(search);
    const matchSubject = !subject || a.subject === subject;
    const matchType = !type || a.fileType === type;
    return matchSearch && matchSubject && matchType;
  });
  renderAssignments(filtered);
}

async function handleLogout() {
  await window._fb.signOut(window._auth);
  window.location.href = 'index.html';
}

// Helpers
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
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${msg}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}