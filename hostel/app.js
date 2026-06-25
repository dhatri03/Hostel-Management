/**
 * NestiFy - Core Application Logic
 * Handles authentication, view routing, localStorage database operations,
 * base64 image compression/scanning animation, and dashboard updates.
 */

// ================= GLOBAL STATE =================
const state = {
  students: JSON.parse(localStorage.getItem('nestify_students')) || [],
  admins: JSON.parse(localStorage.getItem('nestify_admins')) || [],
  complaints: JSON.parse(localStorage.getItem('nestify_complaints')) || [],
  currentUser: JSON.parse(localStorage.getItem('nestify_current_user')) || null,
  activePhotoData: null,
  isScanning: false,
};

// ================= UTILITIES & TOASTS =================
function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let iconClass = 'fa-circle-info';
  if (type === 'success') iconClass = 'fa-circle-check';
  if (type === 'error') iconClass = 'fa-triangle-exclamation';

  toast.innerHTML = `
    <i class="fa-solid ${iconClass} toast-icon"></i>
    <div class="toast-content">${message}</div>
  `;
  
  container.appendChild(toast);
  
  // Trigger transition
  setTimeout(() => toast.classList.add('show'), 50);
  
  // Remove after 4 seconds
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}

// Generate unique ID for complaints (integer)
function generateUniqueId() {
  return Date.now() + Math.floor(Math.random() * 1000);
}

// Compression function for uploaded images to fit inside localStorage
function compressImage(file, callback) {
  const reader = new FileReader();
  reader.readAsDataURL(file);
  reader.onload = function (event) {
    const img = new Image();
    img.src = event.target.result;
    img.onload = function () {
      const canvas = document.createElement('canvas');
      const maxW = 600;
      const maxH = 450;
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxW) {
          height *= maxW / width;
          width = maxW;
        }
      } else {
        if (height > maxH) {
          width *= maxH / height;
          height = maxH;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
      callback(dataUrl);
    };
  };
}

// ================= DOM ELEMENTS =================
const elements = {
  // Navigation & Branding
  logoContainer: document.getElementById('logoContainer'),
  headerActions: document.getElementById('headerActions'),
  userNameText: document.getElementById('userNameText'),
  logoutBtn: document.getElementById('logoutBtn'),
  
  // Sections
  portalSelectorSection: document.getElementById('portalSelectorSection'),
  studentAuthSection: document.getElementById('studentAuthSection'),
  adminAuthSection: document.getElementById('adminAuthSection'),
  studentDashboardSection: document.getElementById('studentDashboardSection'),
  adminDashboardSection: document.getElementById('adminDashboardSection'),
  
  // Select buttons
  selectStudentBtn: document.getElementById('selectStudentBtn'),
  selectAdminBtn: document.getElementById('selectAdminBtn'),
  
  // Tabs Student Auth
  studentLoginTab: document.getElementById('studentLoginTab'),
  studentRegisterTab: document.getElementById('studentRegisterTab'),
  studentLoginForm: document.getElementById('studentLoginForm'),
  studentRegisterForm: document.getElementById('studentRegisterForm'),
  
  // Tabs Admin Auth
  adminLoginTab: document.getElementById('adminLoginTab'),
  adminRegisterTab: document.getElementById('adminRegisterTab'),
  adminLoginForm: document.getElementById('adminLoginForm'),
  adminRegisterForm: document.getElementById('adminRegisterForm'),
  
  // Student Dashboard tabs
  studentNewComplaintTab: document.getElementById('studentNewComplaintTab'),
  studentMyComplaintsTab: document.getElementById('studentMyComplaintsTab'),
  newComplaintView: document.getElementById('newComplaintView'),
  myComplaintsView: document.getElementById('myComplaintsView'),
  myComplaintsCount: document.getElementById('myComplaintsCount'),
  
  // Forms & inputs
  complaintForm: document.getElementById('complaintForm'),
  studentLoginRegNo: document.getElementById('studentLoginRegNo'),
  studentLoginPassword: document.getElementById('studentLoginPassword'),
  studentRegNo: document.getElementById('studentRegNo'),
  studentRegPassword: document.getElementById('studentRegPassword'),
  studentRegConfirmPassword: document.getElementById('studentRegConfirmPassword'),
  
  adminLoginRegNo: document.getElementById('adminLoginRegNo'),
  adminLoginPassword: document.getElementById('adminLoginPassword'),
  adminRegName: document.getElementById('adminRegName'),
  adminRegNo: document.getElementById('adminRegNo'),
  adminRegPassword: document.getElementById('adminRegPassword'),
  adminRegConfirmPassword: document.getElementById('adminRegConfirmPassword'),
  
  // File Dropzone elements
  photoDropzone: document.getElementById('photoDropzone'),
  complaintPhoto: document.getElementById('complaintPhoto'),
  dropzoneText: document.getElementById('dropzoneText'),
  scanningWrapper: document.getElementById('scanningWrapper'),
  scanningPreview: document.getElementById('scanningPreview'),
  scanProgress: document.getElementById('scanProgress'),
  scanStatusMsg: document.getElementById('scanStatusMsg'),
  submitComplaintBtn: document.getElementById('submitComplaintBtn'),
  
  // Student Complaints display
  studentComplaintsContainer: document.getElementById('studentComplaintsContainer'),
  
  // Admin stats
  statTotal: document.getElementById('statTotal'),
  statPending: document.getElementById('statPending'),
  statResolved: document.getElementById('statResolved'),
  
  // Admin filters
  adminSearchInput: document.getElementById('adminSearchInput'),
  adminCategoryFilter: document.getElementById('adminCategoryFilter'),
  adminStatusFilter: document.getElementById('adminStatusFilter'),
  adminPriorityFilter: document.getElementById('adminPriorityFilter'),
  adminComplaintsTableBody: document.getElementById('adminComplaintsTableBody'),
};

// ================= VIEW ROUTING SYSTEM =================
function showSection(sectionElement) {
  const sections = [
    elements.portalSelectorSection,
    elements.studentAuthSection,
    elements.adminAuthSection,
    elements.studentDashboardSection,
    elements.adminDashboardSection
  ];
  
  sections.forEach(s => s.classList.remove('active-card'));
  sectionElement.classList.add('active-card');
  
  // Update header based on logged-in state
  if (state.currentUser) {
    elements.headerActions.style.display = 'flex';
    elements.userNameText.textContent = `${state.currentUser.role === 'admin' ? 'Admin: ' : 'Student: '}${state.currentUser.name || state.currentUser.regNo}`;
  } else {
    elements.headerActions.style.display = 'none';
  }
}

// Reset photo dropzone to initial state
function resetDropzone() {
  state.activePhotoData = null;
  state.isScanning = false;
  elements.complaintPhoto.value = '';
  elements.dropzoneText.style.display = 'flex';
  elements.scanningWrapper.style.display = 'none';
  elements.scanningPreview.src = '';
  elements.scanProgress.style.width = '0%';
  elements.submitComplaintBtn.disabled = false;
}

// ================= PHOTO SCANNING ANIMATION LOGIC =================
function handlePhotoUpload(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showToast('Please upload an image file.', 'error');
    return;
  }
  
  state.isScanning = true;
  elements.submitComplaintBtn.disabled = true;
  
  // Show image loading
  elements.dropzoneText.style.display = 'none';
  elements.scanningWrapper.style.display = 'flex';
  elements.scanStatusMsg.textContent = 'Analyzing Image Evidence...';
  elements.scanProgress.style.width = '0%';
  
  // Read and compress
  compressImage(file, function (dataUrl) {
    elements.scanningPreview.src = dataUrl;
    state.activePhotoData = dataUrl;
    
    // Simulate holographic AI scanning animation
    let progress = 0;
    const interval = setInterval(() => {
      progress += 4;
      elements.scanProgress.style.width = `${progress}%`;
      
      if (progress >= 100) {
        clearInterval(interval);
        
        // Finalize scan state
        state.isScanning = false;
        elements.scanStatusMsg.textContent = 'Scan Complete: Verified!';
        showToast('Image scanned successfully! Details captured.', 'success');
        
        // Remove laser scan effect or add "Verified" badge overlay
        const laser = document.getElementById('scannerLaser');
        if (laser) {
          // Remove laser scan animation after verification is done
          laser.style.animation = 'none';
          laser.style.background = '#10ac84';
          laser.style.boxShadow = '0 0 12px 3px rgba(16, 172, 132, 0.8)';
          laser.style.top = '100%';
        }
        
        // Add badge overlay to the image container
        const container = document.querySelector('.scanning-image-container');
        // Clear any old badge
        const oldBadge = container.querySelector('.scanned-badge');
        if (oldBadge) oldBadge.remove();
        
        const badge = document.createElement('div');
        badge.className = 'scanned-badge';
        badge.innerHTML = `<i class="fa-solid fa-circle-check"></i> Scanned & Verified`;
        container.appendChild(badge);
        
        elements.submitComplaintBtn.disabled = false;
      }
    }, 100);
  });
}

// File dropzone handlers
elements.photoDropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  elements.photoDropzone.classList.add('dragover');
});

elements.photoDropzone.addEventListener('dragleave', () => {
  elements.photoDropzone.classList.remove('dragover');
});

elements.photoDropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  elements.photoDropzone.classList.remove('dragover');
  if (e.dataTransfer.files.length > 0) {
    handlePhotoUpload(e.dataTransfer.files[0]);
  }
});

elements.complaintPhoto.addEventListener('change', (e) => {
  if (e.target.files.length > 0) {
    handlePhotoUpload(e.target.files[0]);
  }
});

// ================= AUTHENTICATION HANDLERS =================

// Student Registration
elements.studentRegisterForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const regNo = elements.studentRegNo.value.trim();
  const password = elements.studentRegPassword.value;
  const confirmPassword = elements.studentRegConfirmPassword.value;

  // Validation
  if (regNo.length > 5) {
    showToast('Student register number must be up to 5 digits.', 'error');
    return;
  }
  if (password.length < 4) {
    showToast('Password must be at least 4 characters.', 'error');
    return;
  }
  if (password !== confirmPassword) {
    showToast('Passwords do not match.', 'error');
    return;
  }

  // Check if exists
  if (state.students.some(s => s.regNo === regNo)) {
    showToast('Account already exists!', 'error');
    return;
  }

  // Register
  const newStudent = { regNo, password };
  state.students.push(newStudent);
  localStorage.setItem('nestify_students', JSON.stringify(state.students));
  
  showToast('Registration successful! Please login.', 'success');
  elements.studentRegisterForm.reset();
  
  // Switch to Login Tab
  elements.studentRegisterTab.classList.remove('active');
  elements.studentLoginTab.classList.add('active');
  elements.studentRegisterForm.classList.remove('active-form');
  elements.studentLoginForm.classList.add('active-form');
});

// Student Login
elements.studentLoginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const regNo = elements.studentLoginRegNo.value.trim();
  const password = elements.studentLoginPassword.value;

  const student = state.students.find(s => s.regNo === regNo && s.password === password);
  if (!student) {
    showToast('Invalid register number or password.', 'error');
    return;
  }

  // Log in
  state.currentUser = { regNo, name: `Student #${regNo}`, role: 'student' };
  localStorage.setItem('nestify_current_user', JSON.stringify(state.currentUser));
  
  showToast('Logged in successfully.', 'success');
  elements.studentLoginForm.reset();
  
  // Set default form name if available
  const studentNameInput = document.getElementById('complaintStudentName');
  if (studentNameInput) studentNameInput.value = `Student #${regNo}`;
  
  showSection(elements.studentDashboardSection);
  renderStudentComplaints();
});

// Admin Registration
elements.adminRegisterForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = elements.adminRegName.value.trim();
  const regNo = elements.adminRegNo.value.trim(); // e.g. abcd
  const password = elements.adminRegPassword.value;
  const confirmPassword = elements.adminRegConfirmPassword.value;

  if (password.length < 4) {
    showToast('Password must be at least 4 characters.', 'error');
    return;
  }
  if (password !== confirmPassword) {
    showToast('Passwords do not match.', 'error');
    return;
  }

  // Check if exists
  if (state.admins.some(a => a.regNo.toLowerCase() === regNo.toLowerCase())) {
    showToast('Admin ID is already in use.', 'error');
    return;
  }

  // Register
  const newAdmin = { name, regNo: regNo.toLowerCase(), password };
  state.admins.push(newAdmin);
  localStorage.setItem('nestify_admins', JSON.stringify(state.admins));
  
  showToast('Admin registration successful! Please login.', 'success');
  elements.adminRegisterForm.reset();
  
  // Switch to Login Tab
  elements.adminRegisterTab.classList.remove('active');
  elements.adminLoginTab.classList.add('active');
  elements.adminRegisterForm.classList.remove('active-form');
  elements.adminLoginForm.classList.add('active-form');
});

// Admin Login
elements.adminLoginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const regNo = elements.adminLoginRegNo.value.trim().toLowerCase();
  const password = elements.adminLoginPassword.value;

  const admin = state.admins.find(a => a.regNo === regNo && a.password === password);
  if (!admin) {
    showToast('Invalid Admin ID or password.', 'error');
    return;
  }

  // Log in
  state.currentUser = { regNo, name: admin.name, role: 'admin' };
  localStorage.setItem('nestify_current_user', JSON.stringify(state.currentUser));
  
  showToast(`Welcome Warden ${admin.name}!`, 'success');
  elements.adminLoginForm.reset();
  
  showSection(elements.adminDashboardSection);
  renderAdminComplaints();
});

// ================= LOGOUT ACTION =================
elements.logoutBtn.addEventListener('click', () => {
  state.currentUser = null;
  localStorage.removeItem('nestify_current_user');
  showToast('Logged out successfully.', 'info');
  showSection(elements.portalSelectorSection);
});

// ================= LANDING PAGE ACTIONS =================
elements.selectStudentBtn.addEventListener('click', () => {
  showSection(elements.studentAuthSection);
});
elements.selectAdminBtn.addEventListener('click', () => {
  showSection(elements.adminAuthSection);
});

// Back buttons
document.querySelectorAll('.back-to-landing').forEach(btn => {
  btn.addEventListener('click', () => {
    showSection(elements.portalSelectorSection);
  });
});

// Auth tabs toggle (Student)
elements.studentLoginTab.addEventListener('click', () => {
  elements.studentRegisterTab.classList.remove('active');
  elements.studentLoginTab.classList.add('active');
  elements.studentRegisterForm.classList.remove('active-form');
  elements.studentLoginForm.classList.add('active-form');
});
elements.studentRegisterTab.addEventListener('click', () => {
  elements.studentLoginTab.classList.remove('active');
  elements.studentRegisterTab.classList.add('active');
  elements.studentLoginForm.classList.remove('active-form');
  elements.studentRegisterForm.classList.add('active-form');
});

// Auth tabs toggle (Admin)
elements.adminLoginTab.addEventListener('click', () => {
  elements.adminRegisterTab.classList.remove('active');
  elements.adminLoginTab.classList.add('active');
  elements.adminRegisterForm.classList.remove('active-form');
  elements.adminLoginForm.classList.add('active-form');
});
elements.adminRegisterTab.addEventListener('click', () => {
  elements.adminLoginTab.classList.remove('active');
  elements.adminRegisterTab.classList.add('active');
  elements.adminLoginForm.classList.remove('active-form');
  elements.adminRegisterForm.classList.add('active-form');
});

// ================= STUDENT COMPLAINT FORM Lodge =================
elements.complaintForm.addEventListener('submit', (e) => {
  e.preventDefault();
  
  if (state.isScanning) {
    showToast('Please wait for image scan verification to complete.', 'warning');
    return;
  }

  const name = document.getElementById('complaintStudentName').value.trim();
  const room = document.getElementById('complaintRoomNo').value.trim();
  const category = document.getElementById('complaintCategory').value;
  const priority = document.getElementById('complaintPriority').value;
  const description = document.getElementById('complaintDesc').value.trim();
  
  // Construct new complaint following table schema
  const newComplaint = {
    id: generateUniqueId(), // Integer ID
    studentName: name, // text
    studentRegNo: parseInt(state.currentUser.regNo, 10), // Integer student register ID
    roomNumber: room, // text
    category: category, // text
    priority: priority, // text
    description: description, // text
    status: 'Pending', // text (Pending / Resolved)
    photo: state.activePhotoData, // base64 photo
    createdAt: new Date().toISOString()
  };

  // Add and save
  state.complaints.push(newComplaint);
  localStorage.setItem('nestify_complaints', JSON.stringify(state.complaints));

  showToast('Complaint submitted successfully!', 'success');
  
  // Reset form and UI
  elements.complaintForm.reset();
  resetDropzone();
  
  // Switch to my complaints tab
  elements.studentNewComplaintTab.classList.remove('active');
  elements.studentMyComplaintsTab.classList.add('active');
  elements.newComplaintView.classList.remove('active-view');
  elements.myComplaintsView.classList.add('active-view');
  
  renderStudentComplaints();
});

// Student Dashboard tab toggles
elements.studentNewComplaintTab.addEventListener('click', () => {
  elements.studentMyComplaintsTab.classList.remove('active');
  elements.studentNewComplaintTab.classList.add('active');
  elements.myComplaintsView.classList.remove('active-view');
  elements.newComplaintView.classList.add('active-view');
});
elements.studentMyComplaintsTab.addEventListener('click', () => {
  elements.studentNewComplaintTab.classList.remove('active');
  elements.studentMyComplaintsTab.classList.add('active');
  elements.newComplaintView.classList.remove('active-view');
  elements.myComplaintsView.classList.add('active-view');
  renderStudentComplaints();
});

// Render list of student's own complaints
function renderStudentComplaints() {
  const userRegNo = parseInt(state.currentUser.regNo, 10);
  const userComplaints = state.complaints.filter(c => c.studentRegNo === userRegNo);
  
  // Update badge count
  elements.myComplaintsCount.textContent = userComplaints.length;
  
  if (userComplaints.length === 0) {
    elements.studentComplaintsContainer.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-clipboard-list empty-icon"></i>
        <p>No complaints submitted yet.</p>
      </div>
    `;
    return;
  }

  // Sort complaints by newest first
  const sorted = [...userComplaints].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  
  elements.studentComplaintsContainer.innerHTML = sorted.map(comp => {
    const statusClass = comp.status === 'Resolved' ? 'status-resolved' : 'status-pending';
    const statusIcon = comp.status === 'Resolved' ? '<i class="fa-solid fa-circle-check"></i>' : '<i class="fa-solid fa-clock-rotate-left"></i>';
    
    return `
      <div class="complaint-card" id="student-complaint-${comp.id}">
        <div class="complaint-card-header">
          <div class="complaint-meta">
            <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 4px;">
              <span class="complaint-category-badge">${comp.category}</span>
              <span class="priority-badge priority-${(comp.priority || 'Medium').toLowerCase()}">${comp.priority || 'Medium'} Priority</span>
            </div>
            <span class="complaint-room"><i class="fa-solid fa-door-open"></i> Room ${comp.roomNumber}</span>
          </div>
          <span class="status-badge ${statusClass}">${statusIcon} ${comp.status}</span>
        </div>
        <div class="complaint-card-body">
          <p>${comp.description}</p>
        </div>
        ${comp.photo ? `
          <div class="complaint-card-media">
            <img src="${comp.photo}" alt="Scanned Evidence">
            <div class="scanned-badge"><i class="fa-solid fa-circle-check"></i> Scanned</div>
          </div>
        ` : ''}
        <div class="field-hint" style="text-align: right;">Complaint ID: #${comp.id} | Date: ${new Date(comp.createdAt).toLocaleDateString()}</div>
      </div>
    `;
  }).join('');
}

// ================= ADMIN DASHBOARD FUNCTIONS =================

// Toggle complaint status
window.toggleComplaintStatus = function (id) {
  const compIndex = state.complaints.findIndex(c => c.id === id);
  if (compIndex === -1) return;

  const currentStatus = state.complaints[compIndex].status;
  const nextStatus = currentStatus === 'Resolved' ? 'Pending' : 'Resolved';
  state.complaints[compIndex].status = nextStatus;

  localStorage.setItem('nestify_complaints', JSON.stringify(state.complaints));
  showToast(`Complaint #${id} marked as ${nextStatus}!`, 'success');
  
  // Re-render
  renderAdminComplaints();
};

// Expand/Collapse Photo Section below the row
window.toggleAdminPhotoView = function (id) {
  const detailRow = document.getElementById(`detail-row-${id}`);
  if (!detailRow) return;

  const isCollapsed = detailRow.style.display === 'none';
  detailRow.style.display = isCollapsed ? 'table-row' : 'none';
  
  const icon = document.getElementById(`photo-icon-${id}`);
  if (icon) {
    icon.className = isCollapsed ? 'fa-solid fa-eye-slash' : 'fa-solid fa-image';
  }
};

// Render Admin Database Table and Statistics
function renderAdminComplaints() {
  const searchQuery = elements.adminSearchInput.value.trim().toLowerCase();
  const categoryFilter = elements.adminCategoryFilter.value;
  const statusFilter = elements.adminStatusFilter.value;
  const priorityFilter = elements.adminPriorityFilter.value;

  // Filter complaints list
  const filtered = state.complaints.filter(comp => {
    const matchesSearch = comp.studentName.toLowerCase().includes(searchQuery) || 
                          comp.roomNumber.toLowerCase().includes(searchQuery) ||
                          String(comp.id).includes(searchQuery);
    const matchesCategory = categoryFilter === 'All' || comp.category === categoryFilter;
    const matchesStatus = statusFilter === 'All' || comp.status === statusFilter;
    const matchesPriority = priorityFilter === 'All' || (comp.priority || 'Medium') === priorityFilter;
    return matchesSearch && matchesCategory && matchesStatus && matchesPriority;
  });

  // Calculate statistics from all complaints
  const total = state.complaints.length;
  const pending = state.complaints.filter(c => c.status === 'Pending').length;
  const resolved = state.complaints.filter(c => c.status === 'Resolved').length;

  elements.statTotal.textContent = total;
  elements.statPending.textContent = pending;
  elements.statResolved.textContent = resolved;

  if (filtered.length === 0) {
    elements.adminComplaintsTableBody.innerHTML = `
      <tr>
        <td colspan="8" class="table-empty">
          <i class="fa-solid fa-database table-empty-icon"></i>
          <p>No complaints matching filter criteria.</p>
        </td>
      </tr>
    `;
    return;
  }

  // Sort complaints by newest first
  const sorted = [...filtered].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  elements.adminComplaintsTableBody.innerHTML = sorted.map(comp => {
    const statusClass = comp.status === 'Resolved' ? 'status-resolved' : 'status-pending';
    const statusIcon = comp.status === 'Resolved' ? '<i class="fa-solid fa-circle-check"></i>' : '<i class="fa-solid fa-clock-rotate-left"></i>';
    
    // Action button text and type
    const actionBtnText = comp.status === 'Resolved' ? 'Mark Pending' : 'Mark Resolved';
    const actionBtnClass = comp.status === 'Resolved' ? 'btn-pending' : 'btn-resolve';
    const actionBtnIcon = comp.status === 'Resolved' ? '<i class="fa-solid fa-clock"></i>' : '<i class="fa-solid fa-check"></i>';

    return `
      <!-- Standard row -->
      <tr id="complaint-row-${comp.id}">
        <td><strong>#${comp.studentRegNo}</strong></td>
        <td>${comp.studentName}</td>
        <td><i class="fa-solid fa-door-open text-muted"></i> ${comp.roomNumber}</td>
        <td><span class="complaint-category-badge">${comp.category}</span></td>
        <td><span class="priority-badge priority-${(comp.priority || 'Medium').toLowerCase()}">${comp.priority || 'Medium'}</span></td>
        <td><div class="table-desc-cell">${comp.description}</div></td>
        <td><span class="status-badge ${statusClass}">${statusIcon} ${comp.status}</span></td>
        <td>
          <div class="table-action-group">
            ${comp.photo ? `
              <button onclick="toggleAdminPhotoView(${comp.id})" class="btn-table-action btn-toggle-photo" title="View Evidence Photo">
                <i id="photo-icon-${comp.id}" class="fa-solid fa-image"></i>
              </button>
            ` : ''}
            <button onclick="toggleComplaintStatus(${comp.id})" class="btn-table-action ${actionBtnClass}">
              ${actionBtnIcon} ${actionBtnText}
            </button>
          </div>
        </td>
      </tr>
      <!-- Detailed photo scan row (collapsed by default) -->
      ${comp.photo ? `
        <tr id="detail-row-${comp.id}" class="detail-row" style="display: none;">
          <td colspan="8">
            <div class="detail-container">
              <div class="detail-photo-section">
                <div class="detail-photo-title">
                  <i class="fa-solid fa-microscope"></i> Image Analysis Findings
                </div>
                <div class="scanned-photo-viewer">
                  <img src="${comp.photo}" alt="Complaint image detail for complaint #${comp.id}">
                  <div class="scanner-laser" style="animation: laserScan 4s linear infinite;"></div>
                </div>
              </div>
              <div class="field-hint">
                Complaint Reference: ID #${comp.id} | Timestamp: ${new Date(comp.createdAt).toLocaleString()}
              </div>
            </div>
          </td>
        </tr>
      ` : ''}
    `;
  }).join('');
}

// Add event listeners for filters
elements.adminSearchInput.addEventListener('input', renderAdminComplaints);
elements.adminCategoryFilter.addEventListener('change', renderAdminComplaints);
elements.adminStatusFilter.addEventListener('change', renderAdminComplaints);
elements.adminPriorityFilter.addEventListener('change', renderAdminComplaints);

// ================= INITIAL LOAD & SEED DATA =================
function seedInitialData() {
  // If no students/admins exist, seed a demo account to make manual testing easy
  if (state.students.length === 0) {
    state.students = [
      { regNo: '12345', password: 'password' },
      { regNo: '11111', password: 'user' }
    ];
    localStorage.setItem('nestify_students', JSON.stringify(state.students));
  }
  
  if (state.admins.length === 0) {
    state.admins = [
      { name: 'Dhatri Vardhan', regNo: 'abcd', password: 'admin' }
    ];
    localStorage.setItem('nestify_admins', JSON.stringify(state.admins));
  }

  // Remove pre-seeded mock complaints from state and localStorage to ensure only student-registered complaints are displayed
  state.complaints = state.complaints.filter(c => c.id !== 10001 && c.id !== 10002);
  localStorage.setItem('nestify_complaints', JSON.stringify(state.complaints));
}

// Page entry point
window.addEventListener('DOMContentLoaded', () => {
  // Seed demo data
  seedInitialData();
  
  // Check if user has active session
  if (state.currentUser) {
    if (state.currentUser.role === 'admin') {
      showSection(elements.adminDashboardSection);
      renderAdminComplaints();
    } else {
      showSection(elements.studentDashboardSection);
      renderStudentComplaints();
    }
  } else {
    // Show Selector screen
    showSection(elements.portalSelectorSection);
  }
});
