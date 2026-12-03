# Focus — Advanced Team Productivity

A single-page employee productivity, project, and task management prototype.

## Features

- 5-stage Kanban board with drag-and-drop and status menus
- Projects with manager, members, dates, budget, status, and progress
- Task dependencies, subtasks, start/due dates, priorities, recurrence, and attachments (filenames in this browser demo)
- Calendar and timeline/Gantt-style views
- Employee availability, workload, performance, on-time completion, and completion metrics
- Task comments, @mentions (stored as task text; use `@Name` in comments), meeting action items, and audit trail
- Approval workflow: pending, approved, rejected
- Task timer, estimated vs actual hours, and CSV reports
- Global search, notifications, dark mode, saved filters, and JSON/CSV export

## Prototype boundaries

- All records are stored in this browser's LocalStorage.
- Role switching is a UI demonstration, not authentication or secure authorization.
- Attachments save filenames only. File contents require upload storage.
- PDF and Excel/PDF generation, email reminders, real mentions, login, synchronization, and secure permissions require a backend, database, and an identity provider.
- Browser notifications only work when implemented with a notification service and permission; this prototype stores in-app notifications.

## Run

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`.
