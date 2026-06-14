// Tab switching
function switchTab(tab) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.form-panel').forEach(p => p.classList.remove('active'));
  document.querySelector(`[data-tab="${tab}"]`).classList.add('active');
  document.getElementById(`${tab}-panel`).classList.add('active');
}

document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => switchTab(tab.dataset.tab));
});

// Role change - show/hide fields
document.getElementById('reg-role').addEventListener('change', function () {
  const isStudent = this.value === 'student';
  document.getElementById('dept-group').style.display = 'block';
  document.getElementById('sem-group').style.display = isStudent ? 'block' : 'none';
});

// Password toggle
function togglePass(inputId, btn) {
  const input = document.getElementById(inputId);
  input.type = input.type === 'password' ? 'text' : 'password';
}

// Set button loading state
function setLoading(btnId, loading) {
  const btn = document.getElementById(btnId);
  const span = btn.querySelector('span');
  const spinner = btn.querySelector('.spinner');
  btn.disabled = loading;
  span.style.display = loading ? 'none' : 'inline';
  spinner.classList.toggle('hidden', !loading);
}

// Login
async function handleLogin() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');
  errEl.textContent = '';

  if (!email || !password) { errEl.textContent = 'Fill in all fields.'; return; }

  setLoading('login-btn', true);
  try {
    const cred = await window._signIn(window._auth, email, password);
    const snap = await window._getDoc(window._doc(window._db, 'users', cred.user.uid));
    if (snap.exists()) {
      const role = snap.data().role;
      window.location.href = role === 'faculty' ? 'faculty.html' : 'student.html';
    }
  } catch (e) {
    errEl.textContent = friendlyError(e.code);
    setLoading('login-btn', false);
  }
}

// Register
async function handleRegister() {
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const role = document.getElementById('reg-role').value;
  const dept = document.getElementById('reg-dept').value;
  const sem = document.getElementById('reg-sem').value;
  const password = document.getElementById('reg-password').value;
  const errEl = document.getElementById('reg-error');
  errEl.textContent = '';

  if (!name || !email || !role || !dept || !password) { errEl.textContent = 'Fill in all required fields.'; return; }
  if (role === 'student' && !sem) { errEl.textContent = 'Select your semester.'; return; }
  if (password.length < 6) { errEl.textContent = 'Password must be at least 6 characters.'; return; }

  setLoading('reg-btn', true);
  try {
    const cred = await window._createUser(window._auth, email, password);
    await window._setDoc(window._doc(window._db, 'users', cred.user.uid), {
      name, email, role, department: dept,
      semester: role === 'student' ? sem : null,
      createdAt: new Date().toISOString()
    });
    window.location.href = role === 'faculty' ? 'faculty.html' : 'student.html';
  } catch (e) {
    errEl.textContent = friendlyError(e.code);
    setLoading('reg-btn', false);
  }
}

function friendlyError(code) {
  const map = {
    'auth/user-not-found': 'No account with this email.',
    'auth/wrong-password': 'Incorrect password.',
    'auth/email-already-in-use': 'This email is already registered.',
    'auth/invalid-email': 'Invalid email address.',
    'auth/weak-password': 'Password is too weak.',
    'auth/invalid-credential': 'Invalid email or password.',
    'auth/too-many-requests': 'Too many attempts. Try again later.',
  };
  return map[code] || 'Something went wrong. Try again.';
}