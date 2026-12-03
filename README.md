# Focus — Employee & Task Management Prototype

A responsive browser-based prototype for employee directory management, task assignment, team workload, and collaboration. It runs without a build step: open `index.html` or serve this folder with `python3 -m http.server 8000`.

## Included

- Employee records: employee ID, name, email, department, job title, team, role, and employment status; add, edit, remove, and view profiles.
- Task assignment: employee/team ownership, descriptions, priority, due date, status, recurring cadence, subtasks, comments, and attachment filename labels.
- Team dashboard: employee totals, open/completed/overdue tasks, per-person workload, and recent activity.
- Task list and Kanban-style status columns; employees can update their assigned task status in the demo.
- In-app activity/notification feed for task assignments, updates, comments, completion, and due/overdue tasks.
- Dark mode, JSON backup export/import, responsive interface, and automatic migration of earlier Focus personal-task records.

## Important security and functionality boundaries

This version is a **single-browser prototype**. It stores all records in LocalStorage. The “Viewing as” selector only simulates Admin, Manager, and Employee screens; it is not login or access control, and it cannot securely prevent someone using the browser from seeing/editing stored information. Changes do not sync to other people or devices, and in-app reminders only appear when the app is opened.

Attachments currently save filenames only; file contents are not uploaded or included in backups. Browser notifications/email/push delivery, real accounts, secure role permissions, shared team data, and multi-device sync require a backend API, database, authentication, and authorization. Do not use this prototype with real sensitive employee data.

## Run locally

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. Initial sample employees and tasks are added for trying out the interface. Use **Export data** to save a JSON backup; importing a backup replaces the current local workspace.
