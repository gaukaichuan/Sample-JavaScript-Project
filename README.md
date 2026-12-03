# Focus — Team Productivity

A browser-based team productivity prototype for projects, employees, tasks, approvals, calendars, timelines, meetings, and reporting.

## Run locally

```bash
npm start
```

Open `http://localhost:3000`.

## Railway deployment

The repository includes a Node.js static server and `npm start` script. Railway should use:

- Build command: (none, or `npm install`)
- Start command: `npm start`
- Port: automatically provided through the `PORT` environment variable

## Data note

Task and employee data is stored in browser LocalStorage. It is not synchronized across devices or secure user accounts.
