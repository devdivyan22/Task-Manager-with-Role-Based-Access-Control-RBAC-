// Global State
let state = {
  currentUser: null,
  token: null,
  tasks: [],
  users: [],
  auditLogs: [],
  currentView: 'tasks',
  selectedEndpoint: 'GET_tasks'
};

// Mock Auth Credentials Mapping
const userCredentials = {
  admin: { email: 'admin@rbac.com', password: 'admin123' },
  manager: { email: 'manager@rbac.com', password: 'manager123' },
  user: { email: 'user@rbac.com', password: 'user123' },
  user2: { email: 'user2@rbac.com', password: 'user123' },
  guest: { email: 'guest@rbac.com', password: 'guest123' }
};

// API Endpoint Specs for Explorer
const endpointSpecs = {
  GET_tasks: {
    method: 'GET',
    url: '/api/tasks',
    requiresBody: false,
    bodyTemplate: ''
  },
  POST_tasks: {
    method: 'POST',
    url: '/api/tasks',
    requiresBody: true,
    bodyTemplate: JSON.stringify({
      title: "Deploy Auth System",
      description: "Setup JWT signature validation and user scope verification middleware.",
      assigneeId: "3"
    }, null, 2)
  },
  PUT_task: {
    method: 'PUT',
    url: '/api/tasks/103', // default ID to test
    requiresBody: true,
    bodyTemplate: JSON.stringify({
      status: "in-progress"
    }, null, 2)
  },
  DELETE_task: {
    method: 'DELETE',
    url: '/api/tasks/104', // default ID to test
    requiresBody: false,
    bodyTemplate: ''
  },
  GET_users: {
    method: 'GET',
    url: '/api/users',
    requiresBody: false,
    bodyTemplate: ''
  },
  PUT_role: {
    method: 'PUT',
    url: '/api/users/3/role', // Charlie
    requiresBody: true,
    bodyTemplate: JSON.stringify({
      role: "manager"
    }, null, 2)
  }
};

// Show login wrapper
function showLogin() {
  document.getElementById('login-container').classList.remove('hidden');
  document.getElementById('workspace-container').classList.add('hidden');
}

// Show workspace
function showWorkspace() {
  document.getElementById('login-container').classList.add('hidden');
  document.getElementById('workspace-container').classList.remove('hidden');
}

// Token validation upon page reload or login
async function validateTokenAndLoad(token) {
  try {
    const response = await fetch('/api/auth/me', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    if (response.ok) {
      const user = await response.json();
      state.token = token;
      state.currentUser = user;
      
      // Update sidebar indicator profiles
      const activeProfile = Object.keys(userCredentials).find(k => userCredentials[k].email === user.email) || 'admin';
      document.querySelectorAll('.user-profile-btn').forEach(btn => btn.classList.remove('active'));
      const activeBtn = document.querySelector(`.user-profile-btn[data-user="${activeProfile}"]`);
      if (activeBtn) activeBtn.classList.add('active');

      // Update headers visualizer in API Explorer
      document.getElementById('api-header-token').textContent = `Bearer ${state.token}`;
      
      // Update JWT visualizer in sidebar
      const decoded = parseJwt(state.token);
      document.getElementById('jwt-payload').textContent = JSON.stringify(decoded, null, 2);
      
      // Update header badges
      const roleBadge = document.getElementById('active-role-badge');
      roleBadge.textContent = state.currentUser.role;
      roleBadge.className = `badge badge-${state.currentUser.role}`;
      
      renderPermissionsBadges();
      adaptUiControls();
      showWorkspace();
      
      // Load current view context
      if (state.currentView === 'tasks') {
        fetchTasks();
      } else if (state.currentView === 'admin') {
        fetchUsers();
      } else if (state.currentView === 'api') {
        fetchAuditLogs();
      }
    } else {
      localStorage.removeItem('rbac_token');
      showLogin();
    }
  } catch (err) {
    console.error('Token validation failed', err);
    showLogin();
  }
}

// Login form submit handler
async function handleLogin(event) {
  event.preventDefault();
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  const errorDiv = document.getElementById('login-error');
  
  errorDiv.classList.add('hidden');
  errorDiv.textContent = '';
  
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    
    const data = await response.json();
    if (!response.ok) {
      errorDiv.textContent = data.error || 'Authentication failed';
      errorDiv.classList.remove('hidden');
      return;
    }
    
    localStorage.setItem('rbac_token', data.token);
    validateTokenAndLoad(data.token);
  } catch (err) {
    errorDiv.textContent = 'Server connection error.';
    errorDiv.classList.remove('hidden');
  }
}

// Autofill demo credential chips
function fillAndLogin(userKey) {
  const credentials = userCredentials[userKey];
  if (!credentials) return;
  
  document.getElementById('login-email').value = credentials.email;
  document.getElementById('login-password').value = credentials.password;
  
  // Submit the form programmatically
  const form = document.getElementById('login-form');
  form.dispatchEvent(new Event('submit'));
}

// Log out user session
function logout() {
  state.token = null;
  state.currentUser = null;
  localStorage.removeItem('rbac_token');
  
  // Clear forms
  document.getElementById('login-email').value = '';
  document.getElementById('login-password').value = '';
  document.getElementById('login-error').classList.add('hidden');
  
  showLogin();
}

// Initialization on DOM Load
document.addEventListener('DOMContentLoaded', () => {
  // Check if token exists in localStorage
  const savedToken = localStorage.getItem('rbac_token');
  if (savedToken) {
    validateTokenAndLoad(savedToken);
  } else {
    showLogin();
  }
  
  // Set up API body content initial value
  selectEndpoint('GET_tasks');
  
  // Auto-refresh audit logs every 8 seconds
  setInterval(() => {
    if (state.token) {
      fetchAuditLogsSilent();
    }
  }, 8000);
});

// Parse JWT Payload to inspect details client-side
function parseJwt(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function(c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));

    return JSON.parse(jsonPayload);
  } catch (e) {
    return null;
  }
}

// Set active navigation tab/view
function setView(viewName) {
  // Security check: prevent non-admins from entering the admin view container
  if (viewName === 'admin' && (!state.currentUser || state.currentUser.role !== 'admin')) {
    setView('tasks');
    return;
  }

  state.currentView = viewName;
  
  // Update nav buttons UI
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById(`tab-${viewName}`).classList.add('active');
  
  // Show / Hide view sections
  document.querySelectorAll('.view-section').forEach(section => section.classList.remove('active'));
  document.getElementById(`view-${viewName}`).classList.add('active');
  
  // Perform actions on entry
  if (viewName === 'tasks') {
    fetchTasks();
  } else if (viewName === 'admin') {
    fetchUsers();
  } else if (viewName === 'api') {
    fetchAuditLogs();
  }
}

// Log in as a specific seeded user profile via Quick-Switch Sidebar
async function switchUser(userKey) {
  const credentials = userCredentials[userKey];
  if (!credentials) return;
  
  // Visual active button loading state
  document.querySelectorAll('.user-profile-btn').forEach(btn => btn.classList.remove('active'));
  const activeBtn = document.querySelector(`.user-profile-btn[data-user="${userKey}"]`);
  if (activeBtn) activeBtn.classList.add('active');
  
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials)
    });
    
    if (!response.ok) {
      throw new Error('Failed to login');
    }
    
    const data = await response.json();
    localStorage.setItem('rbac_token', data.token);
    
    validateTokenAndLoad(data.token);


    
  } catch (error) {
    console.error('Auth Switch Error:', error);
    alert('Failed authentication: Check server logs.');
  }
}

// Render permissions badges in top bar
function renderPermissionsBadges() {
  const container = document.getElementById('permissions-container');
  container.innerHTML = '';
  
  if (state.currentUser && state.currentUser.permissions) {
    state.currentUser.permissions.forEach(perm => {
      const span = document.createElement('span');
      span.className = 'perm-badge';
      span.textContent = perm;
      container.appendChild(span);
    });
  }
}

// Hide or show elements depending on client permissions (Pre-render optimization)
function adaptUiControls() {
  const createBtn = document.getElementById('create-task-btn');
  const hasCreate = state.currentUser.permissions.includes('tasks:create');
  
  if (hasCreate) {
    createBtn.classList.remove('hidden');
  } else {
    createBtn.classList.add('hidden');
  }

  // Handle Admin Panel tab visibility based on active role
  const adminTab = document.getElementById('tab-admin');
  const isAdmin = state.currentUser && state.currentUser.role === 'admin';
  
  if (isAdmin) {
    adminTab.classList.remove('hidden');
  } else {
    adminTab.classList.add('hidden');
    // If the active view is set to admin, auto-redirect to task board
    if (state.currentView === 'admin') {
      setView('tasks');
    }
  }

  // Handle Quick Switcher panel visibility - only Admins can see or use it
  const switcherPanel = document.getElementById('quick-switcher-panel');
  if (isAdmin) {
    switcherPanel.classList.remove('hidden');
  } else {
    switcherPanel.classList.add('hidden');
  }
}

// Fetch Tasks from API
async function fetchTasks() {
  try {
    const response = await fetch('/api/tasks', {
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    
    if (response.status === 403 || response.status === 401) {
      state.tasks = [];
      renderTasks();
      return;
    }
    
    const tasks = await response.json();
    state.tasks = tasks;
    renderTasks();
  } catch (err) {
    console.error('Fetch tasks failed', err);
  }
}

// Render tasks to Kanban Columns
function renderTasks() {
  const todoList = document.getElementById('list-todo');
  const inprogressList = document.getElementById('list-inprogress');
  const doneList = document.getElementById('list-done');
  
  // Clear lists
  todoList.innerHTML = '';
  inprogressList.innerHTML = '';
  doneList.innerHTML = '';
  
  let counts = { todo: 0, 'in-progress': 0, done: 0 };
  
  const permissions = state.currentUser.permissions;
  const canDelete = permissions.includes('tasks:delete');
  const canUpdateDetails = permissions.includes('tasks:update');
  const canUpdateStatus = permissions.includes('tasks:update-status');
  
  state.tasks.forEach(task => {
    counts[task.status]++;
    
    const card = document.createElement('div');
    card.className = 'task-card';
    card.dataset.id = task.id;
    
    // Check if current user is the assignee
    const isAssignee = task.assigneeId === state.currentUser.id;
    
    // Determine action buttons visibility
    let actionButtonsHtml = '';
    
    // Admin/Manager can edit details
    if (canUpdateDetails) {
      actionButtonsHtml += `
        <button class="task-action-btn" onclick="openEditModal('${task.id}')" title="Edit Task">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
        </button>
      `;
    }
    
    // Admin/Manager can delete
    if (canDelete) {
      actionButtonsHtml += `
        <button class="task-action-btn delete-btn" onclick="deleteTask('${task.id}')" title="Delete Task">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
        </button>
      `;
    }

    // Status moving buttons (shifting column)
    let moveButtonsHtml = '';
    const hasStatusPermission = canUpdateDetails || (canUpdateStatus && isAssignee);
    const disableBtn = !hasStatusPermission ? 'disabled' : '';
    
    let leftBtn = '';
    let rightBtn = '';
    
    if (task.status === 'in-progress') {
      leftBtn = `<button ${disableBtn} class="task-action-btn" onclick="shiftStatus('${task.id}', 'todo')" title="Move to Todo">←</button>`;
      rightBtn = `<button ${disableBtn} class="task-action-btn" onclick="shiftStatus('${task.id}', 'done')" title="Move to Done">→</button>`;
    } else if (task.status === 'todo') {
      rightBtn = `<button ${disableBtn} class="task-action-btn" onclick="shiftStatus('${task.id}', 'in-progress')" title="Move to In Progress">→</button>`;
    } else if (task.status === 'done') {
      leftBtn = `<button ${disableBtn} class="task-action-btn" onclick="shiftStatus('${task.id}', 'in-progress')" title="Move to In Progress">←</button>`;
    }
    
    moveButtonsHtml = `<div class="status-shift-controls">${leftBtn}${rightBtn}</div>`;
    
    card.innerHTML = `
      <div class="task-card-header">
        <h4 class="task-card-title">${escapeHtml(task.title)}</h4>
        <div class="task-actions">
          ${actionButtonsHtml}
        </div>
      </div>
      <p class="task-card-desc">${escapeHtml(task.description || 'No description provided.')}</p>
      <div class="task-card-footer">
        <div class="assignee-info">
          <span class="assignee-icon">User</span>
          <span class="assignee-name" title="${escapeHtml(task.assigneeName)}">${escapeHtml(task.assigneeName)}</span>
        </div>
        ${moveButtonsHtml}
      </div>
    `;
    
    if (task.status === 'todo') {
      todoList.appendChild(card);
    } else if (task.status === 'in-progress') {
      inprogressList.appendChild(card);
    } else if (task.status === 'done') {
      doneList.appendChild(card);
    }
  });
  
  // Update counts
  document.getElementById('count-todo').textContent = counts.todo;
  document.getElementById('count-inprogress').textContent = counts['in-progress'];
  document.getElementById('count-done').textContent = counts.done;
}

// Fetch Users for Admin Table & Modal assignee dropdowns
async function fetchUsers() {
  const panelContent = document.getElementById('admin-panel-content');
  const deniedScreen = document.getElementById('admin-denied-screen');
  
  try {
    const response = await fetch('/api/users', {
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    
    if (response.status === 403 || response.status === 401) {
      panelContent.classList.add('hidden');
      deniedScreen.classList.remove('hidden');
      document.getElementById('denied-message').textContent = `Your role (${state.currentUser.role}) does not have permission to view users list (missing users:read).`;
      return;
    }
    
    panelContent.classList.remove('hidden');
    deniedScreen.classList.add('hidden');
    
    const users = await response.json();
    state.users = users;
    
    renderUsersTable();
    populateAssigneeSelect();
  } catch (err) {
    console.error('Fetch users error', err);
  }
}

// Render users in Admin View table
function renderUsersTable() {
  const tbody = document.getElementById('users-table-body');
  tbody.innerHTML = '';
  
  const canUpdateRole = state.currentUser.permissions.includes('users:update-role');
  
  state.users.forEach(user => {
    const tr = document.createElement('tr');
    
    // Dropdown to change role
    let selectHtml = '';
    if (canUpdateRole) {
      // Prevent downgrade of yourself to prevent lockout
      const isSelf = user.id === state.currentUser.id;
      selectHtml = `
        <select onchange="updateUserRole('${user.id}', this.value)" ${isSelf ? 'disabled title="You cannot change your own admin role"' : ''}>
          <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
          <option value="manager" ${user.role === 'manager' ? 'selected' : ''}>Manager</option>
          <option value="user" ${user.role === 'user' ? 'selected' : ''}>User</option>
          <option value="guest" ${user.role === 'guest' ? 'selected' : ''}>Guest</option>
        </select>
      `;
    } else {
      selectHtml = `<span class="badge badge-normal">Admin Actions Disabled</span>`;
    }
    
    tr.innerHTML = `
      <td>
        <div style="font-weight: 600;">${escapeHtml(user.name)}</div>
        <div style="font-size: 0.75rem; color: var(--text-muted);">UID: ${user.id}</div>
      </td>
      <td>${escapeHtml(user.email)}</td>
      <td><span class="badge badge-${user.role}">${user.role}</span></td>
      <td>${selectHtml}</td>
    `;
    
    tbody.appendChild(tr);
  });
}

// Populate assignees select options in Modal
function populateAssigneeSelect() {
  const select = document.getElementById('task-assignee');
  select.innerHTML = '<option value="">Unassigned</option>';
  
  state.users.forEach(user => {
    const opt = document.createElement('option');
    opt.value = user.id;
    opt.textContent = `${user.name} (${user.role})`;
    select.appendChild(opt);
  });
}

// Modify user role API Call
async function updateUserRole(userId, newRole) {
  try {
    const response = await fetch(`/api/users/${userId}/role`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.token}`
      },
      body: JSON.stringify({ role: newRole })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      alert(`Error updating role: ${data.error || response.statusText}`);
      fetchUsers(); // reset visual
      return;
    }
    
    alert(`Success: User ${data.name} role updated to ${data.role}`);
    fetchUsers();
  } catch (err) {
    console.error('Update role error', err);
  }
}

// API Audit Log Fetch (With active visual loading)
async function fetchAuditLogs() {
  try {
    const response = await fetch('/api/audit-logs', {
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    
    if (!response.ok) {
      document.getElementById('audit-log-body').innerHTML = `
        <div style="padding: 20px; text-align: center; color: var(--danger);">
          Failed to fetch audit logs: ${response.status} ${response.statusText}
        </div>
      `;
      return;
    }
    
    const logs = await response.json();
    state.auditLogs = logs;
    renderAuditLogs();
  } catch (err) {
    console.error('Fetch logs error', err);
  }
}

// Silent fetch for background reload
async function fetchAuditLogsSilent() {
  try {
    const response = await fetch('/api/audit-logs', {
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    if (response.ok) {
      state.auditLogs = await response.json();
      if (state.currentView === 'api') {
        renderAuditLogs();
      }
    }
  } catch (err) {
    // ignore background errors
  }
}

// Render logs to visual terminal list
function renderAuditLogs() {
  const body = document.getElementById('audit-log-body');
  body.innerHTML = '';
  
  if (state.auditLogs.length === 0) {
    body.innerHTML = '<div style="padding: 20px; text-align: center; color: var(--text-dim);">No audit logs recorded yet.</div>';
    return;
  }
  
  state.auditLogs.forEach(log => {
    const row = document.createElement('div');
    row.className = 'terminal-row';
    
    const statusClass = log.statusCode >= 200 && log.statusCode < 300 
      ? 'status-2xx' 
      : log.statusCode >= 400 
      ? 'status-4xx' 
      : 'status-3xx';
      
    const date = new Date(log.timestamp);
    const timeStr = date.toLocaleTimeString();
    
    row.innerHTML = `
      <div class="time">${timeStr}</div>
      <div><span class="method ${log.method.toLowerCase()}">${log.method}</span></div>
      <div class="endpoint">${escapeHtml(log.url)}</div>
      <div class="user" title="${escapeHtml(log.userEmail)}">${escapeHtml(log.userEmail)}</div>
      <div class="role-cell"><span class="badge badge-${log.userRole}">${log.userRole}</span></div>
      <div class="status-cell ${statusClass}">
        <span>${log.statusCode}</span>
        <span style="font-size: 0.65rem; color: var(--text-dim);">${escapeHtml(log.statusText)}</span>
      </div>
    `;
    body.appendChild(row);
  });
}

// Clear Audit Logs API Call
async function clearAuditLogs() {
  try {
    const response = await fetch('/api/audit-logs', {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    
    const data = await response.json();
    if (!response.ok) {
      alert(`Access Denied: ${data.error || response.statusText}`);
      return;
    }
    
    fetchAuditLogs();
  } catch (err) {
    console.error('Clear logs error', err);
  }
}

// Shift column status on Kanban cards directly
async function shiftStatus(taskId, newStatus) {
  try {
    const response = await fetch(`/api/tasks/${taskId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.token}`
      },
      body: JSON.stringify({ status: newStatus })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      alert(`API Authorization Denied: ${data.error || response.statusText}`);
      return;
    }
    
    fetchTasks();
  } catch (err) {
    console.error(err);
  }
}

// DELETE a task
async function deleteTask(taskId) {
  if (!confirm('Are you sure you want to delete this task?')) return;
  
  try {
    const response = await fetch(`/api/tasks/${taskId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${state.token}` }
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      alert(`API Authorization Denied: ${data.error || response.statusText}`);
      return;
    }
    
    fetchTasks();
  } catch (err) {
    console.error(err);
  }
}

// Modals Setup
function openCreateModal() {
  // Check client permission first
  if (!state.currentUser.permissions.includes('tasks:create')) {
    alert('Forbidden: Your role does not allow task creation.');
    return;
  }
  
  // Set default modal parameters
  document.getElementById('modal-title').textContent = 'Create Task';
  document.getElementById('task-id').value = '';
  document.getElementById('task-title').value = '';
  document.getElementById('task-desc').value = '';
  document.getElementById('task-assignee').value = '';
  
  // Hide status field for new tasks (defaults to todo)
  document.getElementById('task-status-group').style.display = 'none';
  
  // Ensure assignees dropdown is populated
  if (state.users.length === 0) {
    // Try to load silently
    fetchUsers();
  }
  
  document.getElementById('task-modal').classList.add('active');
}

function openEditModal(taskId) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;
  
  document.getElementById('modal-title').textContent = 'Edit Task Details';
  document.getElementById('task-id').value = task.id;
  document.getElementById('task-title').value = task.title;
  document.getElementById('task-desc').value = task.description;
  
  // Populate users list if not already
  if (state.users.length === 0) {
    fetchUsers().then(() => {
      document.getElementById('task-assignee').value = task.assigneeId || '';
    });
  } else {
    document.getElementById('task-assignee').value = task.assigneeId || '';
  }
  
  // Show status field
  document.getElementById('task-status-group').style.display = 'flex';
  document.getElementById('task-status').value = task.status;
  
  document.getElementById('task-modal').classList.add('active');
}

function closeModal() {
  document.getElementById('task-modal').classList.remove('active');
}

// Form Submit (Create or Update Task)
async function handleTaskSubmit(event) {
  event.preventDefault();
  
  const id = document.getElementById('task-id').value;
  const title = document.getElementById('task-title').value;
  const description = document.getElementById('task-desc').value;
  const assigneeId = document.getElementById('task-assignee').value;
  
  const isEdit = !!id;
  const url = isEdit ? `/api/tasks/${id}` : '/api/tasks';
  const method = isEdit ? 'PUT' : 'POST';
  
  const bodyData = { title, description, assigneeId };
  if (isEdit) {
    bodyData.status = document.getElementById('task-status').value;
  }
  
  try {
    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.token}`
      },
      body: JSON.stringify(bodyData)
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      alert(`Authorization Error: ${data.error || response.statusText}`);
      return;
    }
    
    closeModal();
    fetchTasks();
  } catch (err) {
    console.error('Task submit failed', err);
  }
}

// API Explorer - Selection of endpoint
function selectEndpoint(key) {
  state.selectedEndpoint = key;
  
  // Highlight select button
  document.querySelectorAll('.endpoint-btn').forEach(btn => btn.classList.remove('active'));
  const activeBtn = document.querySelector(`.endpoint-btn[onclick="selectEndpoint('${key}')"]`);
  if (activeBtn) activeBtn.classList.add('active');
  
  const spec = endpointSpecs[key];
  if (!spec) return;
  
  // Show requested path
  document.getElementById('api-request-info').textContent = `${spec.method} ${spec.url}`;
  
  // Set text body
  const bodyTextarea = document.getElementById('api-request-body');
  if (spec.requiresBody) {
    bodyTextarea.value = spec.bodyTemplate;
    bodyTextarea.disabled = false;
  } else {
    bodyTextarea.value = '';
    bodyTextarea.disabled = true;
    bodyTextarea.placeholder = '// No payload required for this query';
  }
}

// Execute Raw Fetch in Sandbox and Display Response
async function executeApiTest() {
  const spec = endpointSpecs[state.selectedEndpoint];
  if (!spec) return;
  
  const responseBodyBox = document.getElementById('api-response-body');
  const responseHeadersBox = document.getElementById('api-response-headers');
  const statusBadge = document.getElementById('response-status-badge');
  
  responseBodyBox.textContent = 'Sending request to API...';
  responseHeadersBox.textContent = '';
  
  statusBadge.className = 'badge badge-normal';
  statusBadge.textContent = 'Loading...';
  
  // Construct dynamic path (resolving :id templates)
  let resolvedUrl = spec.url;
  
  // If task endpoint requires ID: pick first task from state if available
  if (resolvedUrl.includes('/:id') || resolvedUrl === '/api/tasks/103' || resolvedUrl === '/api/tasks/104') {
    const testId = state.tasks.length > 0 ? state.tasks[0].id : '101';
    resolvedUrl = resolvedUrl.replace('/:id', testId).replace('103', testId).replace('104', testId);
  }
  
  // User ID replacement for user list updates
  if (resolvedUrl.includes('/users/3/role')) {
    const testUserId = state.users.length > 0 ? state.users.find(u => u.role !== 'admin')?.id || '3' : '3';
    resolvedUrl = resolvedUrl.replace('3', testUserId);
  }
  
  const requestOptions = {
    method: spec.method,
    headers: {
      'Authorization': `Bearer ${state.token}`,
      'Content-Type': 'application/json'
    }
  };
  
  if (spec.requiresBody) {
    try {
      const editorVal = document.getElementById('api-request-body').value;
      // validate JSON
      if (editorVal.trim()) {
        JSON.parse(editorVal);
        requestOptions.body = editorVal;
      }
    } catch (e) {
      responseBodyBox.textContent = 'JSON Syntax Error: Please check your Request Body JSON formatting.';
      statusBadge.className = 'badge badge-danger';
      statusBadge.textContent = 'Client Err';
      return;
    }
  }
  
  try {
    const response = await fetch(resolvedUrl, requestOptions);
    
    // Status Code Display
    statusBadge.textContent = `${response.status} ${response.statusText}`;
    if (response.status >= 200 && response.status < 300) {
      statusBadge.className = 'badge badge-success';
    } else {
      statusBadge.className = 'badge badge-danger';
    }
    
    // Headers parsing
    let headersText = '';
    response.headers.forEach((val, key) => {
      headersText += `${key}: ${val}\n`;
    });
    responseHeadersBox.textContent = headersText || 'No headers returned';
    
    // Body parsing
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      const data = await response.json();
      responseBodyBox.textContent = JSON.stringify(data, null, 2);
    } else {
      const text = await response.text();
      responseBodyBox.textContent = text || '// Empty body returned';
    }
    
    // Reload state caches
    if (response.ok) {
      if (resolvedUrl.includes('/api/tasks')) fetchTasks();
      if (resolvedUrl.includes('/api/users')) fetchUsers();
    }
    
    // Force audit log reload to show the event
    fetchAuditLogs();
    
  } catch (err) {
    statusBadge.className = 'badge badge-danger';
    statusBadge.textContent = 'Failed';
    responseBodyBox.textContent = `Fetch Exception: ${err.message}`;
  }
}

// XSS Escaper Helper
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
