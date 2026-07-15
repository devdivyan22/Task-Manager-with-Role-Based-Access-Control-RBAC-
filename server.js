const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'super-secret-key-for-rbac-demo';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// In-Memory Database
const users = [
  { id: '1', name: 'Alice Smith', email: 'admin@rbac.com', password: 'admin123', role: 'admin' },
  { id: '2', name: 'Bob Jones', email: 'manager@rbac.com', password: 'manager123', role: 'manager' },
  { id: '3', name: 'Charlie Doe', email: 'user@rbac.com', password: 'user123', role: 'user' },
  { id: '4', name: 'Diana Prince', email: 'user2@rbac.com', password: 'user123', role: 'user' },
  { id: '5', name: 'Guest Viewer', email: 'guest@rbac.com', password: 'guest123', role: 'guest' }
];

const rolePermissions = {
  admin: ['tasks:read', 'tasks:create', 'tasks:update', 'tasks:delete', 'users:read', 'users:update-role'],
  manager: ['tasks:read', 'tasks:create', 'tasks:update', 'tasks:delete', 'users:read'],
  user: ['tasks:read', 'tasks:update-status', 'users:read'],
  guest: ['tasks:read']
};

let tasks = [
  {
    id: '101',
    title: 'Design Database Schema',
    description: 'Create the initial database schema for the task manager and user management.',
    status: 'done',
    assigneeId: '1',
    assigneeName: 'Alice Smith',
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString() // 3 days ago
  },
  {
    id: '102',
    title: 'Implement JWT Auth',
    description: 'Set up JWT authentication, signup, login, and authorization middleware on the backend.',
    status: 'in-progress',
    assigneeId: '2',
    assigneeName: 'Bob Jones',
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString() // 2 days ago
  },
  {
    id: '103',
    title: 'Build UI Layout',
    description: 'Create a beautiful glassmorphic dark-theme user interface with clean responsiveness.',
    status: 'todo',
    assigneeId: '3',
    assigneeName: 'Charlie Doe',
    createdAt: new Date(Date.now() - 86400000).toISOString() // 1 day ago
  },
  {
    id: '104',
    title: 'Write API Documentation',
    description: 'Draft the API endpoint documentation and build the interactive API Explorer.',
    status: 'todo',
    assigneeId: '4',
    assigneeName: 'Diana Prince',
    createdAt: new Date().toISOString()
  }
];

let auditLogs = [
  {
    id: '1',
    timestamp: new Date(Date.now() - 1000 * 60 * 15).toISOString(), // 15 mins ago
    method: 'POST',
    url: '/api/auth/login',
    userEmail: 'admin@rbac.com',
    userRole: 'admin',
    statusCode: 200,
    statusText: 'OK'
  },
  {
    id: '2',
    timestamp: new Date(Date.now() - 1000 * 60 * 14).toISOString(), // 14 mins ago
    method: 'GET',
    url: '/api/tasks',
    userEmail: 'admin@rbac.com',
    userRole: 'admin',
    statusCode: 200,
    statusText: 'OK'
  }
];

// Helper to log requests to Audit Log
function logRequest(req, statusCode, statusText) {
  const email = req.user ? req.user.email : 'anonymous';
  const role = req.user ? req.user.role : 'none';
  const logEntry = {
    id: String(auditLogs.length + 1),
    timestamp: new Date().toISOString(),
    method: req.method,
    url: req.originalUrl,
    userEmail: email,
    userRole: role,
    statusCode,
    statusText
  };
  auditLogs.unshift(logEntry); // Add to beginning
  // Keep logs at a reasonable size
  if (auditLogs.length > 100) {
    auditLogs.pop();
  }
}

// Authentication Middleware
const authenticateJWT = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    jwt.verify(token, JWT_SECRET, (err, user) => {
      if (err) {
        logRequest(req, 403, 'Forbidden (Invalid Token)');
        return res.status(403).json({ error: 'Invalid token' });
      }
      req.user = user;
      next();
    });
  } else {
    logRequest(req, 401, 'Unauthorized (No Token)');
    res.status(401).json({ error: 'Authentication token required' });
  }
};

// RBAC Middleware - check if user has permission
const authorize = (permission) => {
  return (req, res, next) => {
    const userRole = req.user.role;
    const permissions = rolePermissions[userRole] || [];
    
    if (permissions.includes(permission)) {
      next();
    } else {
      logRequest(req, 403, `Forbidden (Missing permission: ${permission})`);
      res.status(403).json({ 
        error: 'Forbidden: You do not have permission to perform this action.',
        requiredPermission: permission,
        yourRole: userRole 
      });
    }
  };
};

// API Endpoints

// Authentication
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email && u.password === password);
  
  if (user) {
    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name, role: user.role },
      JWT_SECRET,
      { expiresIn: '2h' }
    );
    // Temporarily attach user to req for logging
    req.user = { email: user.email, role: user.role };
    logRequest(req, 200, 'OK');
    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } else {
    req.user = null;
    logRequest(req, 401, 'Unauthorized (Invalid Credentials)');
    res.status(401).json({ error: 'Invalid email or password' });
  }
});

app.get('/api/auth/me', authenticateJWT, (req, res) => {
  const user = users.find(u => u.id === req.user.id);
  if (user) {
    logRequest(req, 200, 'OK');
    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      permissions: rolePermissions[user.role]
    });
  } else {
    logRequest(req, 404, 'User Not Found');
    res.status(404).json({ error: 'User not found' });
  }
});

// Tasks CRUD
app.get('/api/tasks', authenticateJWT, authorize('tasks:read'), (req, res) => {
  logRequest(req, 200, 'OK');
  res.json(tasks);
});

app.post('/api/tasks', authenticateJWT, authorize('tasks:create'), (req, res) => {
  const { title, description, assigneeId } = req.body;
  
  if (!title) {
    logRequest(req, 400, 'Bad Request (Title Required)');
    return res.status(400).json({ error: 'Title is required' });
  }

  const assignee = users.find(u => u.id === assigneeId) || null;
  const newTask = {
    id: String(Date.now()),
    title,
    description: description || '',
    status: 'todo',
    assigneeId: assignee ? assignee.id : null,
    assigneeName: assignee ? assignee.name : 'Unassigned',
    createdAt: new Date().toISOString()
  };

  tasks.push(newTask);
  logRequest(req, 201, 'Created');
  res.status(201).json(newTask);
});

app.put('/api/tasks/:id', authenticateJWT, (req, res) => {
  const taskId = req.params.id;
  const taskIndex = tasks.findIndex(t => t.id === taskId);

  if (taskIndex === -1) {
    logRequest(req, 404, 'Not Found');
    return res.status(404).json({ error: 'Task not found' });
  }

  const task = tasks[taskIndex];
  const userRole = req.user.role;
  const permissions = rolePermissions[userRole] || [];

  // Check permissions
  const hasFullUpdate = permissions.includes('tasks:update');
  const hasStatusUpdateOnly = permissions.includes('tasks:update-status');

  if (!hasFullUpdate && !hasStatusUpdateOnly) {
    logRequest(req, 403, 'Forbidden (Cannot update tasks)');
    return res.status(403).json({ error: 'Forbidden: You do not have permission to update tasks.' });
  }

  if (hasFullUpdate) {
    // Admins and Managers can update anything
    const { title, description, status, assigneeId } = req.body;
    
    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (status !== undefined) {
      if (!['todo', 'in-progress', 'done'].includes(status)) {
        logRequest(req, 400, 'Bad Request (Invalid Status)');
        return res.status(400).json({ error: 'Invalid status value. Must be todo, in-progress, or done.' });
      }
      task.status = status;
    }
    if (assigneeId !== undefined) {
      const assignee = users.find(u => u.id === assigneeId);
      task.assigneeId = assignee ? assignee.id : null;
      task.assigneeName = assignee ? assignee.name : 'Unassigned';
    }

    logRequest(req, 200, 'OK');
    return res.json(task);
  }

  if (hasStatusUpdateOnly) {
    // Normal users can ONLY update status AND only if assigned to them
    const { status, title, description, assigneeId } = req.body;

    // Check if trying to edit fields other than status
    if (title !== undefined || description !== undefined || assigneeId !== undefined) {
      logRequest(req, 403, 'Forbidden (User trying to edit non-status field)');
      return res.status(403).json({ error: 'Forbidden: Users can only update task status.' });
    }

    // Check assignment
    if (task.assigneeId !== req.user.id) {
      logRequest(req, 403, 'Forbidden (User trying to update unassigned task)');
      return res.status(403).json({ error: 'Forbidden: You can only update the status of tasks assigned to you.' });
    }

    if (status !== undefined) {
      if (!['todo', 'in-progress', 'done'].includes(status)) {
        logRequest(req, 400, 'Bad Request (Invalid Status)');
        return res.status(400).json({ error: 'Invalid status value.' });
      }
      task.status = status;
      logRequest(req, 200, 'OK');
      return res.json(task);
    }

    logRequest(req, 400, 'Bad Request (Status Missing)');
    return res.status(400).json({ error: 'Status is required for status-only update.' });
  }
});

app.delete('/api/tasks/:id', authenticateJWT, authorize('tasks:delete'), (req, res) => {
  const taskId = req.params.id;
  const taskIndex = tasks.findIndex(t => t.id === taskId);

  if (taskIndex === -1) {
    logRequest(req, 404, 'Not Found');
    return res.status(404).json({ error: 'Task not found' });
  }

  tasks.splice(taskIndex, 1);
  logRequest(req, 200, 'OK');
  res.json({ message: 'Task deleted successfully', id: taskId });
});

// Users Management (Admin Only, or Managers read-only)
app.get('/api/users', authenticateJWT, authorize('users:read'), (req, res) => {
  logRequest(req, 200, 'OK');
  // Return user info (sanitize password)
  const sanitizedUsers = users.map(({ id, name, email, role }) => ({ id, name, email, role }));
  res.json(sanitizedUsers);
});

app.put('/api/users/:id/role', authenticateJWT, authorize('users:update-role'), (req, res) => {
  const userId = req.params.id;
  const { role } = req.body;

  if (!role || !rolePermissions[role]) {
    logRequest(req, 400, 'Bad Request (Invalid Role)');
    return res.status(400).json({ error: 'Invalid role' });
  }

  const user = users.find(u => u.id === userId);
  if (!user) {
    logRequest(req, 404, 'Not Found');
    return res.status(404).json({ error: 'User not found' });
  }

  // Prevent self-role-downgrade to keep admin access
  if (user.id === req.user.id && role !== 'admin') {
    logRequest(req, 400, 'Bad Request (Self Downgrade)');
    return res.status(400).json({ error: 'Cannot change your own admin role to prevent lockout.' });
  }

  user.role = role;
  logRequest(req, 200, 'OK');
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
});

// Audit Logs
app.get('/api/audit-logs', authenticateJWT, (req, res) => {
  // Let's make audit logs viewable by anyone who is authenticated, for educational purposes
  logRequest(req, 200, 'OK');
  res.json(auditLogs);
});

app.delete('/api/audit-logs', authenticateJWT, authorize('users:update-role'), (req, res) => {
  // Only Admin can clear audit logs
  auditLogs = [];
  logRequest(req, 200, 'OK');
  res.json({ message: 'Audit logs cleared' });
});

// Fallback for SPA routing: serve index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}
module.exports = app;
