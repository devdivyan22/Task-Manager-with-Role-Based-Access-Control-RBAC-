# RBAC Shield - Task Manager API & Portal

A beautiful, full-stack demonstration application for **Role-Based Access Control (RBAC)**. Built using a Node.js + Express backend API and a premium glassmorphic dark-theme SPA frontend.

Developed by **Divyanshu Verma**.

---

## 🚀 Features

1. **Authentication & Session Persistence**:
   - Backend JWT-token signing (`jsonwebtoken`) and verification.
   - Session persistence via client-side `localStorage`.
   - Dynamic validation check against `/api/auth/me` on page reloads.
   - Clean logout workflow to revoke session credentials.

2. **Role-Based Dashboards & Controls**:
   - **Admin**: Full access. Can modify user roles, perform task CRUD, and view audit logs. Can see and access the **Admin Panel** navigation tab and the **Quick-Switch** testing sidebar.
   - **Manager**: Can create, edit, assign, and delete tasks. Cannot access the Admin Panel or change user roles.
   - **Employee (User)**: Can view tasks and shift the status of tasks *assigned to them*. Cannot create or delete tasks, nor view the Admin Panel.
   - **Guest**: Read-only view of tasks. All editing and updating tools are hidden or disabled.

3. **Admin Dashboard Visibility Restriction**:
   - The **Admin Panel** tab in the main navigation header is hidden entirely for non-admin accounts to prevent privilege leaks.
   - An auto-redirect safeguard ensures that if an Admin switches roles or logs out while viewing the Admin Panel, they are immediately redirected back to the **Task Board** view.

4. **Demo Account Switcher (Admin Only)**:
   - Floating panel in the sidebar to switch logged-in identities in one click for instant demonstration of RBAC changes. Hidden from non-admin users.

5. **Live API Explorer**:
   - Visual dashboard playground to run raw request queries (GET/POST/PUT/DELETE) to the REST API endpoints using the active account's Bearer JWT and inspect response headers and JSON responses.

6. **Live Security Audit Logs**:
   - Scrolling terminal log showing incoming API calls, user scopes, response status codes (`200 OK`, `403 Forbidden`, etc.), and security status in real-time.

---

## 🛠️ Tech Stack
- **Backend**: Node.js, Express, JWT, CORS
- **Frontend**: HTML5, Vanilla CSS3 (glassmorphic layout), Vanilla JavaScript

---

## 📂 Project Structure
```text
task-manager-rbac/
├── server.js              # Node.js + Express REST API server
├── package.json           # Dependencies and startup scripts
└── public/
    ├── index.html         # Glassmorphic SPA dashboard layout
    ├── css/
    │   └── styles.css     # UI styles (translucency, colors, badges)
    └── js/
        └── app.js         # State management, auth triggers, Kanban renderer
```

---

## 🔑 Pre-seeded Testing Accounts
You can manually log in using these credentials, or click a quick chip on the login portal:

| Name | Email | Password | Active Role | Key Limits |
| :--- | :--- | :--- | :--- | :--- |
| **Alice Smith** | `admin@rbac.com` | `admin123` | **Admin** | Full system capabilities |
| **Bob Jones** | `manager@rbac.com` | `manager123` | **Manager** | CRUD tasks, cannot view Admin Panel |
| **Charlie Doe** | `user@rbac.com` | `user123` | **User** | Update status of assigned tasks |
| **Diana Prince** | `user2@rbac.com` | `user123` | **User** | Update status of assigned tasks |
| **Guest Viewer** | `guest@rbac.com` | `guest123` | **Guest** | Read-only access |

---

## 💻 How to Get Started

### 1. Install Dependencies
Make sure you are in the project folder and run:
```bash
npm install
```

### 2. Start the Server
Start the local server:
```bash
npm start
```

### 3. Open the App
Go to **[http://localhost:3000](http://localhost:3000)** in your web browser. 

---

*© 2026 All Rights Reserved Divyanshu Verma*
