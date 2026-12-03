# Focus — Personal Productivity

A responsive personal task manager built with vanilla HTML, CSS, and JavaScript. Tasks stay in the current browser using LocalStorage; no account or backend is required.

## Features

- Add and edit task title, notes, category, priority, and due date
- Mark complete, delete, and undo the most recent deletion
- Dashboard totals, overdue count, completion percentage, and progress bar
- Dashboard, all tasks, today, upcoming, completed, and category views
- Search plus status, priority, and due-date filters
- Automatic overdue highlighting and Today/Tomorrow date labels
- Dark mode preference saved locally
- Export and import task data as JSON
- Responsive layout and accessible labels/keyboard controls

## Run locally

Open `index.html` directly or run a static web server:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Data and privacy

Task data is stored in this browser's LocalStorage. It is not synced across browsers or devices. Use Export to make a JSON backup before clearing browser data. Import adds tasks from a JSON array to the current list.
