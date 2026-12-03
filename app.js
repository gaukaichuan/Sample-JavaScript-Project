(() => {
  "use strict";

  const KEY = "focus-advanced-v1";
  const LEGACY_KEY = "focus-team-management-v1";
  const STATUSES = ["backlog", "todo", "progress", "review", "completed"];
  const $ = (selector, root = document) => root.querySelector(selector);
  const uid = () => globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  let currentView = "dashboard";
  let calendarDate = new Date();
  let toastTimer;
  let state = loadState();

  function today() {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  function dateAfter(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  function makeSeed() {
    const jordan = { id: uid(), code: "EMP-001", name: "Jordan Lee", email: "jordan@example.com", department: "People", title: "HR Specialist", team: "People Ops", role: "Manager", availability: "Working" };
    const sam = { id: uid(), code: "EMP-002", name: "Sam Rivera", email: "sam@example.com", department: "Engineering", title: "Developer", team: "Product", role: "Employee", availability: "Remote" };
    const taylor = { id: uid(), code: "EMP-003", name: "Taylor Chen", email: "taylor@example.com", department: "Design", title: "Designer", team: "Product", role: "Employee", availability: "Working" };
    const projectA = { id: uid(), name: "HRMS System Development", description: "Build the internal employee management system.", manager: jordan.id, members: [jordan.id, sam.id, taylor.id], status: "Active", start: today(), end: dateAfter(45), budget: 25000 };
    const projectB = { id: uid(), name: "Employee Onboarding", description: "Improve onboarding from offer to first 30 days.", manager: jordan.id, members: [jordan.id, taylor.id], status: "Active", start: today(), end: dateAfter(30), budget: 8000 };
    const first = { id: uid(), title: "Prepare monthly HR report", description: "Compile the monthly attendance and leave report.", project: projectA.id, assignee: jordan.id, status: "progress", priority: "High", start: today(), due: dateAfter(2), estimate: 6, actual: 1.5, dependency: "", category: "Work", subtasks: [{ id: uid(), text: "Collect attendance data", done: true }, { id: uid(), text: "Review leave requests", done: false }], attachments: ["hr-template.xlsx"], comments: [], approval: "pending", recurrence: "monthly", timerRunning: false, timerStarted: null, completedAt: "", createdAt: new Date().toISOString(), audit: [{ message: "Task created", at: new Date().toISOString() }] };
    const second = { id: uid(), title: "Polish onboarding flow", description: "Review the new employee onboarding screens.", project: projectB.id, assignee: taylor.id, status: "todo", priority: "Medium", start: today(), due: dateAfter(7), estimate: 8, actual: 1, dependency: "", category: "Projects", subtasks: [{ id: uid(), text: "Review wireframes", done: false }, { id: uid(), text: "Update handoff notes", done: false }], attachments: ["onboarding.pdf"], comments: [], approval: "none", recurrence: "none", timerRunning: false, timerStarted: null, completedAt: "", createdAt: new Date().toISOString(), audit: [{ message: "Task created", at: new Date().toISOString() }] };
    const third = { id: uid(), title: "Assign system access", description: "Create accounts after onboarding is complete.", project: projectB.id, assignee: sam.id, status: "backlog", priority: "High", start: dateAfter(8), due: dateAfter(10), estimate: 3, actual: 0, dependency: second.id, category: "Work", subtasks: [{ id: uid(), text: "Create accounts", done: false }, { id: uid(), text: "Send credentials", done: false }], attachments: [], comments: [], approval: "none", recurrence: "none", timerRunning: false, timerStarted: null, completedAt: "", createdAt: new Date().toISOString(), audit: [{ message: "Task created", at: new Date().toISOString() }] };
    return {
      employees: [jordan, sam, taylor], projects: [projectA, projectB], tasks: [first, second, third],
      meetings: [{ id: uid(), title: "Weekly project sync", date: today(), notes: "Review blockers and upcoming milestones.", actions: [{ text: "Update HRMS milestone", done: false }, { text: "Share onboarding checklist", done: true }] }],
      notifications: [
        { id: uid(), message: "Jordan Lee assigned “Prepare monthly HR report” to you.", read: false, at: new Date().toISOString() },
        { id: uid(), message: "Polish onboarding flow is due next week.", read: false, at: new Date().toISOString() },
        { id: uid(), message: "Prepare monthly HR report is waiting for approval.", read: true, at: new Date().toISOString() }
      ], activities: [], activeRole: "Manager", employeeViewId: sam.id, theme: "light"
    };
  }
  function normalizeStatus(value) {
    const map = { pending: "todo", "in-progress": "progress", "in progress": "progress", "in-review": "review", "in review": "review", done: "completed" };
    const status = map[value] || value;
    return STATUSES.includes(status) ? status : "todo";
  }
  function migrateLegacy() {
    try {
      const old = JSON.parse(localStorage.getItem(LEGACY_KEY) || "null");
      if (!old || !Array.isArray(old.employees)) return makeSeed();
      const employees = old.employees.map(e => ({ ...e, availability: e.availability || (e.status === "On leave" ? "On leave" : "Working") }));
      const tasks = (old.tasks || []).map(t => ({
        ...t, title: t.title || t.text || "Untitled task", description: t.description || "", project: t.project || "", assignee: t.assignedTo || t.assignee || "",
        status: normalizeStatus(t.status || (t.completed ? "completed" : "todo")), priority: (t.priority || "medium").toLowerCase().replace(/^./, c => c.toUpperCase()),
        start: t.start || t.createdAt?.slice(0, 10) || today(), due: t.due || t.dueDate || "", estimate: Number(t.estimate || 0), actual: Number(t.actual || 0), dependency: t.dependency || "", category: t.category || "Work",
        subtasks: Array.isArray(t.subtasks) ? t.subtasks.map(s => typeof s === "string" ? { id: uid(), text: s, done: false } : s) : [], attachments: Array.isArray(t.attachments) ? t.attachments : [], comments: Array.isArray(t.comments) ? t.comments : [], approval: t.approval || "none", recurrence: t.recurrence || "none", timerRunning: false, timerStarted: null, createdAt: t.createdAt || new Date().toISOString(), audit: t.audit || []
      }));
      return { employees, projects: old.projects || [], tasks, meetings: old.meetings || [], notifications: old.notifications || [], activities: old.activities || [], activeRole: old.employees.find(e => e.id === old.activeUserId)?.role || "Manager", employeeViewId: employees.find(e => e.role === "Employee")?.id || "", theme: old.theme || "light" };
    } catch (_error) { return makeSeed(); }
  }
  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved && Array.isArray(saved.employees) && Array.isArray(saved.tasks) && Array.isArray(saved.projects)) return sanitize(saved);
    } catch (_error) { /* Create a valid starter workspace below. */ }
    return sanitize(migrateLegacy());
  }
  function sanitize(data) {
    data = data || makeSeed();
    data.employees = Array.isArray(data.employees) ? data.employees : [];
    data.projects = Array.isArray(data.projects) ? data.projects : [];
    data.tasks = Array.isArray(data.tasks) ? data.tasks.map(t => ({
      ...t, status: normalizeStatus(t.status), priority: ["High", "Medium", "Low"].includes(t.priority) ? t.priority : "Medium",
      subtasks: Array.isArray(t.subtasks) ? t.subtasks : [], attachments: Array.isArray(t.attachments) ? t.attachments : [], comments: Array.isArray(t.comments) ? t.comments : [],
      actual: Number(t.actual || 0), estimate: Number(t.estimate || 0), audit: Array.isArray(t.audit) ? t.audit : [], approval: t.approval || "none", recurrence: t.recurrence || "none"
    })) : [];
    data.meetings = Array.isArray(data.meetings) ? data.meetings : [];
    data.notifications = Array.isArray(data.notifications) ? data.notifications : [];
    data.activities = Array.isArray(data.activities) ? data.activities : [];
    data.activeRole = ["Admin", "Manager", "Employee"].includes(data.activeRole) ? data.activeRole : "Manager";
    data.employeeViewId = data.employeeViewId || data.employees.find(e => e.role === "Employee")?.id || "";
    data.theme = data.theme === "dark" ? "dark" : "light";
    return data;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (_error) { toast("Storage is unavailable or full; changes may not persist."); }
  }
  function esc(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function person(id) { return state.employees.find(e => e.id === id); }
  function project(id) { return state.projects.find(p => p.id === id); }
  function findTask(id) { return state.tasks.find(t => t.id === id); }
  function managerMode() { return ["Admin", "Manager"].includes(state.activeRole); }
  function visibleTasks() { return state.activeRole === "Employee" ? state.tasks.filter(t => t.assignee === state.employeeViewId) : state.tasks; }
  function taskIsOverdue(t) { return t.status !== "completed" && Boolean(t.due) && t.due < today(); }
  function initials(name) { return String(name || "?").split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase(); }
  function displayDate(value) { if (!value) return "No date"; const d = new Date(`${value}T00:00:00`); return Number.isNaN(d.getTime()) ? "No date" : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(d); }
  function toast(message) { const el = $("#toast"); el.textContent = message; el.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2800); }
  function addActivity(message) {
    const entry = { id: uid(), message, at: new Date().toISOString() };
    state.activities.unshift(entry); state.activities = state.activities.slice(0, 100);
    state.notifications.unshift({ ...entry, read: false }); state.notifications = state.notifications.slice(0, 100);
  }
  function addAudit(task, message) { task.audit.unshift({ message, at: new Date().toISOString() }); }

  function render() {
    document.documentElement.dataset.theme = state.theme;
    $("#themeLabel").textContent = state.theme === "dark" ? "Light mode" : "Dark mode";
    renderNavigation(); populateSelects(); renderDashboard(); renderProjects(); renderBoard(); renderTasks(); renderEmployees(); renderCalendar(); renderTimeline(); renderMeetings(); renderReports(); renderNotifications();
  }
  function renderNavigation() {
    document.querySelectorAll(".nav-item[data-view]").forEach(button => button.classList.toggle("active", button.dataset.view === currentView));
    document.querySelectorAll(".view").forEach(section => section.classList.toggle("active", section.id === `view-${currentView}`));
    const labels = { dashboard: "Dashboard", projects: "Projects", board: "Kanban board", tasks: "All tasks", calendar: "Calendar", timeline: "Timeline", employees: "Employees", meetings: "Meetings", reports: "Reports", notifications: "Notifications" };
    $("#breadcrumb").textContent = labels[currentView] || "Dashboard";
    document.querySelectorAll(".manager-only").forEach(button => button.hidden = !managerMode());
    const unread = state.notifications.filter(n => !n.read).length;
    const badge = document.querySelector('[data-view="notifications"] b');
    if (badge) badge.textContent = unread;
    $("#currentName").textContent = state.activeRole === "Employee" ? (person(state.employeeViewId)?.name || "Employee") : "Jordan Lee";
    $("#currentRole").textContent = state.activeRole;
    $("#currentInitial").textContent = initials($("#currentName").textContent);
    $("#roleSelect").value = state.activeRole;
    $("#dateHeading").textContent = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date()).toUpperCase();
  }
  function renderDashboard() {
    const tasks = visibleTasks();
    $("#statProjects").textContent = state.projects.filter(p => p.status === "Active").length;
    $("#statOpen").textContent = tasks.filter(t => t.status !== "completed").length;
    $("#statCompleted").textContent = tasks.filter(t => t.status === "completed").length;
    $("#statOverdue").textContent = tasks.filter(taskIsOverdue).length;
    const workload = $("#workloadList"); workload.replaceChildren();
    state.employees.forEach(e => {
      const count = tasks.filter(t => t.assignee === e.id && t.status !== "completed").length;
      const row = document.createElement("div"); row.className = `workload-row${count >= 5 ? " overloaded" : ""}`;
      row.innerHTML = `<b>${esc(e.name)}</b><div class="workload-bar"><span style="width:${Math.min(100, count * 20)}%"></span></div><b>${count}${count >= 5 ? " ⚠" : ""}</b>`;
      workload.append(row);
    });
    const attention = $("#attentionList"); attention.replaceChildren();
    const items = [...tasks.filter(taskIsOverdue).map(t => `Overdue: “${t.title}”`), ...tasks.filter(t => t.approval === "pending").map(t => `Approval requested: “${t.title}”`)];
    items.slice(0, 8).forEach(message => { const row = document.createElement("div"); row.className = "attention-row"; row.textContent = message; attention.append(row); });
    if (!items.length) attention.innerHTML = '<p class="muted">Nothing needs attention.</p>';
  }
  function projectProgress(p) { const tasks = state.tasks.filter(t => t.project === p.id); return tasks.length ? Math.round(tasks.filter(t => t.status === "completed").length / tasks.length * 100) : 0; }
  function renderProjects() {
    const grid = $("#projectGrid"); grid.replaceChildren();
    state.projects.forEach(p => {
      const percent = projectProgress(p); const tasks = state.tasks.filter(t => t.project === p.id);
      const card = document.createElement("article"); card.className = "project-card";
      card.innerHTML = `<span class="chip">${esc(p.status || "Active")}</span><h2>${esc(p.name)}</h2><p class="muted">${esc(p.description || "No description")}</p><div class="progress"><span style="width:${percent}%"></span></div><p><b>${percent}%</b> complete · ${tasks.filter(t => t.status === "completed").length} of ${tasks.length} tasks</p><p class="muted">Manager: ${esc(person(p.manager)?.name || "Not assigned")} · ${esc(displayDate(p.start))} – ${esc(displayDate(p.end))}</p><div class="card-actions">${managerMode() ? `<button class="icon-btn edit-project" data-id="${esc(p.id)}" aria-label="Edit project">✎</button>` : ""}</div>`;
      grid.append(card);
    });
    grid.querySelectorAll(".edit-project").forEach(button => button.addEventListener("click", () => openProject(button.dataset.id)));
    if (!state.projects.length) grid.innerHTML = '<p class="panel muted">No projects yet. Create one to organize tasks.</p>';
  }
  function createTaskCard(t) {
    const card = document.createElement("article"); card.className = "task-card"; card.draggable = true; card.dataset.id = t.id;
    const dependency = findTask(t.dependency);
    const waiting = dependency && dependency.status !== "completed";
    const done = t.subtasks.filter(s => s.done).length;
    const percent = t.subtasks.length ? Math.round(done / t.subtasks.length * 100) : 0;
    const statusOptions = STATUSES.map(status => `<option value="${status}" ${t.status === status ? "selected" : ""}>${({ backlog: "Backlog", todo: "To Do", progress: "In Progress", review: "In Review", completed: "Completed" })[status]}</option>`).join("");
    card.innerHTML = `<div class="chips"><span class="chip ${t.priority === "High" ? "high" : ""}">${esc(t.priority)}</span>${waiting ? '<span class="chip review">Waiting for dependency</span>' : ""}${t.approval && t.approval !== "none" ? `<span class="chip">Approval: ${esc(t.approval)}</span>` : ""}</div><h3>${esc(t.title)}</h3><p>${esc(person(t.assignee)?.name || "Unassigned")} · ${esc(displayDate(t.due))}</p><p>${esc(project(t.project)?.name || "No project")}${waiting ? ` · Depends on ${esc(dependency.title)}` : ""}</p><div class="chips">${t.subtasks.length ? `<span class="chip">Checklist ${done}/${t.subtasks.length} · ${percent}%</span>` : ""}${t.attachments.map(name => `<span class="chip">📎 ${esc(name)}</span>`).join("")}</div><div class="card-actions"><select class="board-status" data-id="${esc(t.id)}" aria-label="Task status">${statusOptions}</select>${managerMode() ? `<button class="icon-btn edit-task" data-id="${esc(t.id)}" aria-label="Edit task">✎</button>` : ""}<button class="icon-btn timer-task" data-id="${esc(t.id)}">${t.timerRunning ? "■ Stop" : "▶ Timer"}</button></div><details class="task-extra"><summary>Checklist, comments & history</summary><div class="task-extra-content">${t.subtasks.map(s => `<label class="checkline"><input type="checkbox" data-subtask="${esc(s.id)}" ${s.done ? "checked" : ""}><span>${esc(s.text)}</span></label>`).join("") || '<small class="muted">No checklist items.</small>'}<p class="muted">Tracked: ${Number(t.actual || 0).toFixed(2)}h / ${Number(t.estimate || 0).toFixed(2)}h estimated</p>${t.comments.map(c => `<p class="comment"><b>${esc(c.author || "Team")}</b>: ${esc(c.text)}</p>`).join("")}<form class="comment-form"><input name="comment" placeholder="Comment (use @Name to mention)" maxlength="300" required><button class="btn quiet">Send</button></form><details><summary>Audit trail (${t.audit.length})</summary>${t.audit.map(a => `<small class="audit-entry">${esc(a.message)} · ${esc(new Date(a.at).toLocaleString())}</small>`).join("")}</details></div></details>`;
    card.addEventListener("dragstart", event => { event.dataTransfer.setData("text/plain", t.id); event.dataTransfer.effectAllowed = "move"; card.classList.add("dragging"); });
    card.addEventListener("dragend", () => card.classList.remove("dragging"));
    $(".board-status", card).addEventListener("change", event => changeStatus(t.id, event.target.value));
    $(".edit-task", card)?.addEventListener("click", () => openTask(t.id));
    $(".timer-task", card).addEventListener("click", () => toggleTimer(t.id));
    card.querySelectorAll("[data-subtask]").forEach(input => input.addEventListener("change", () => toggleSubtask(t.id, input.dataset.subtask)));
    $(".comment-form", card).addEventListener("submit", event => { event.preventDefault(); const text = new FormData(event.currentTarget).get("comment"); addComment(t.id, text); });
    return card;
  }
  function renderBoard() {
    STATUSES.forEach(status => {
      const zone = $("#board-" + status); const tasks = visibleTasks().filter(t => t.status === status);
      zone.replaceChildren(...tasks.map(createTaskCard)); $("#count-" + status).textContent = String(tasks.length);
    });
    document.querySelectorAll(".kanban").forEach(column => {
      const zone = $(".dropzone", column);
      zone.ondragover = event => { event.preventDefault(); column.classList.add("drag-over"); if (event.dataTransfer) event.dataTransfer.dropEffect = "move"; };
      zone.ondragleave = event => { if (!zone.contains(event.relatedTarget)) column.classList.remove("drag-over"); };
      zone.ondrop = event => { event.preventDefault(); column.classList.remove("drag-over"); changeStatus(event.dataTransfer.getData("text/plain"), column.dataset.status); };
    });
  }
  function changeStatus(id, nextStatus) {
    const t = findTask(id); if (!t || !STATUSES.includes(nextStatus)) return;
    if (nextStatus === t.status) return;
    const dependency = findTask(t.dependency);
    if (["progress", "review", "completed"].includes(nextStatus) && dependency && dependency.status !== "completed") { toast(`Complete “${dependency.title}” first.`); renderBoard(); return; }
    const oldStatus = t.status; t.status = nextStatus; t.updatedAt = new Date().toISOString();
    if (nextStatus === "completed") {
      t.completedAt = new Date().toISOString();
      t.approval = state.activeRole === "Employee" ? "pending" : "approved";
      if (t.recurrence && t.recurrence !== "none") createRecurring(t);
    } else { t.completedAt = ""; }
    addAudit(t, `Status changed from ${oldStatus} to ${nextStatus} by ${currentActor()}`);
    addActivity(`${currentActor()} moved “${t.title}” to ${nextStatus.replace("-", " ")}.`);
    save(); render(); toast("Task status updated");
  }
  function renderTasks() {
    const holder = $("#taskList"); if (!holder) return;
    const q = $("#taskSearch").value.trim().toLowerCase(), status = $("#statusFilter").value, priority = $("#priorityFilter").value, assignee = $("#assigneeFilter").value;
    const tasks = visibleTasks().filter(t => (status === "all" || t.status === status) && (priority === "all" || t.priority.toLowerCase() === priority) && (assignee === "all" || t.assignee === assignee) && `${t.title} ${t.description} ${person(t.assignee)?.name || ""} ${project(t.project)?.name || ""}`.toLowerCase().includes(q));
    holder.replaceChildren();
    tasks.forEach(t => {
      const row = document.createElement("article"); row.className = "task-row";
      const approvalControl = managerMode() ? `<select class="approval-control" aria-label="Approval status"><option value="none">No approval</option><option value="pending">Pending approval</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select>` : `<small>Approval: ${esc(t.approval)}</small>`;
      row.innerHTML = `<div><h3>${esc(t.title)}</h3><small>${esc(project(t.project)?.name || "No project")} · ${t.subtasks.filter(s => s.done).length}/${t.subtasks.length} subtasks</small></div><div><span class="chip ${t.priority === "High" ? "high" : ""}">${esc(t.priority)}</span></div><small>${esc(person(t.assignee)?.name || "Unassigned")}</small><small>${esc(displayDate(t.due))}</small>${approvalControl}<div class="card-actions">${managerMode() ? `<button class="icon-btn edit-task" aria-label="Edit">✎</button>` : ""}<button class="icon-btn timer-task">${t.timerRunning ? "■" : "▶"}</button></div>`;
      const approval = $(".approval-control", row);
      if (approval) { approval.value = t.approval || "none"; approval.addEventListener("change", () => { const before = t.approval; t.approval = approval.value; addAudit(t, `Approval changed from ${before} to ${t.approval} by ${currentActor()}`); addActivity(`${currentActor()} ${t.approval} task “${t.title}”.`); save(); render(); }); }
      $(".edit-task", row)?.addEventListener("click", () => openTask(t.id));
      $(".timer-task", row).addEventListener("click", () => toggleTimer(t.id));
      holder.append(row);
    });
    if (!tasks.length) holder.innerHTML = '<p class="panel muted">No tasks match these filters.</p>';
  }
  function renderEmployees() {
    const grid = $("#employeeGrid"); grid.replaceChildren();
    state.employees.forEach(e => {
      const tasks = state.tasks.filter(t => t.assignee === e.id), completed = tasks.filter(t => t.status === "completed"), overdue = tasks.filter(taskIsOverdue);
      const onTime = completed.filter(t => !t.completedAt || !t.due || t.completedAt.slice(0, 10) <= t.due).length;
      const card = document.createElement("article"); card.className = "employee-card";
      card.innerHTML = `<div class="avatar">${esc(initials(e.name))}</div><h2>${esc(e.name)}</h2><p class="muted">${esc(e.title || "Team member")} · ${esc(e.department || "No department")}</p><span class="availability ${e.availability === "On leave" || e.availability === "Unavailable" ? "leave" : ""}">${esc(e.availability || "Working")}</span><p>${tasks.filter(t => t.status !== "completed").length} active · ${completed.length} completed · ${onTime} on time · ${overdue.length} overdue</p>${managerMode() ? '<button class="btn quiet edit-employee">Edit profile</button>' : ""}`;
      $(".edit-employee", card)?.addEventListener("click", () => openEmployee(e.id)); grid.append(card);
    });
    if (!state.employees.length) grid.innerHTML = '<p class="panel muted">No employees yet.</p>';
  }
  function renderCalendar() {
    const title = $("#calendarTitle"), grid = $("#calendarGrid");
    title.textContent = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(calendarDate); grid.replaceChildren();
    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach(day => { const el = document.createElement("div"); el.innerHTML = `<b>${day}</b>`; grid.append(el); });
    const first = new Date(calendarDate.getFullYear(), calendarDate.getMonth(), 1), start = new Date(first); start.setDate(1 - first.getDay());
    for (let i = 0; i < 42; i++) {
      const date = new Date(start); date.setDate(start.getDate() + i);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      const cell = document.createElement("div"); cell.className = `calendar-day${date.getMonth() !== calendarDate.getMonth() ? " outside" : ""}`; cell.innerHTML = `<strong>${date.getDate()}</strong>`;
      visibleTasks().filter(t => t.due === key).forEach(t => { const item = document.createElement("div"); item.className = "calendar-task"; item.textContent = t.title; cell.append(item); }); grid.append(cell);
    }
  }
  function renderTimeline() {
    const grid = $("#timelineGrid"); grid.replaceChildren();
    if (!state.tasks.length) { grid.textContent = "No tasks to display."; return; }
    const dates = state.tasks.flatMap(t => [t.start, t.due]).filter(Boolean).map(s => new Date(`${s}T00:00:00`).getTime());
    const min = dates.length ? Math.min(...dates) : Date.now(), max = dates.length ? Math.max(...dates) : min + 86400000, span = Math.max(86400000, max - min + 86400000);
    visibleTasks().forEach(t => {
      const start = new Date(`${t.start || today()}T00:00:00`).getTime(), end = new Date(`${t.due || t.start || today()}T00:00:00`).getTime();
      const left = Math.max(0, Math.min(98, (start - min) / span * 100)), width = Math.max(2, Math.min(100 - left, (end - start + 86400000) / span * 100));
      const dependency = findTask(t.dependency); const row = document.createElement("div"); row.className = "timeline-row";
      row.innerHTML = `<div><b>${esc(t.title)}</b><br><small class="muted">${esc(t.start || "No start")} → ${esc(t.due || "No deadline")} · ${esc(dependency ? `Depends on ${dependency.title}` : "No dependency")}</small></div><div class="timeline-track"><div class="timeline-bar" style="left:${left}%;width:${width}%" title="${esc(t.status)}"></div></div>`; grid.append(row);
    });
  }
  function renderMeetings() {
    const holder = $("#meetingList"); holder.replaceChildren();
    state.meetings.forEach(m => { const card = document.createElement("article"); card.className = "panel meeting"; card.innerHTML = `<h2>${esc(m.title)}</h2><p class="muted">${esc(m.date || "No date")} · ${esc(m.notes || "No notes")}</p><div class="meeting-actions">${(m.actions || []).map((a, i) => `<label class="meeting-action"><input type="checkbox" data-action="${i}" ${a.done ? "checked" : ""}><span>${esc(a.text)}</span></label>`).join("")}</div>`; card.querySelectorAll("[data-action]").forEach(input => input.addEventListener("change", () => { m.actions[Number(input.dataset.action)].done = input.checked; save(); })); holder.append(card); });
    if (!state.meetings.length) holder.innerHTML = '<p class="panel muted">No meetings recorded.</p>';
  }
  function renderReports() {
    const tasks = visibleTasks(), completed = tasks.filter(t => t.status === "completed"), onTime = completed.filter(t => !t.completedAt || !t.due || t.completedAt.slice(0, 10) <= t.due).length;
    const average = completed.length ? completed.reduce((sum, t) => sum + Number(t.actual || 0), 0) / completed.length : 0;
    const stats = [["Completion rate", tasks.length ? `${Math.round(completed.length / tasks.length * 100)}%` : "0%"], ["Completed on time", `${onTime}/${completed.length}`], ["Average tracked hours", `${average.toFixed(1)}h`], ["Overdue tasks", tasks.filter(taskIsOverdue).length], ["Pending approvals", tasks.filter(t => t.approval === "pending").length], ["Active projects", state.projects.filter(p => p.status === "Active").length]];
    const grid = $("#reportGrid"); grid.replaceChildren(); stats.forEach(([label, value]) => { const card = document.createElement("article"); card.className = "report-card"; card.innerHTML = `<p class="muted">${esc(label)}</p><b style="font-size:24px">${esc(value)}</b>`; grid.append(card); });
  }
  function renderNotifications() {
    const holder = $("#notificationList"); holder.replaceChildren();
    state.notifications.forEach(n => { const row = document.createElement("div"); row.className = `notification${n.read ? " read" : ""}`; row.innerHTML = `<span class="notification-dot"></span><div><p>${esc(n.message)}</p><small>${esc(new Date(n.at).toLocaleString())}</small></div>`; row.addEventListener("click", () => { n.read = true; save(); renderNavigation(); renderNotifications(); }); holder.append(row); });
    if (!state.notifications.length) holder.innerHTML = '<p class="muted">No notifications.</p>';
  }
  function populateSelects() {
    const assignee = $("#taskAssignee"), assigneeFilter = $("#assigneeFilter"), projectSelect = $("#taskProject"), dependency = $("#taskDependency"), manager = $("#projectManager");
    const selected = assignee.value, filtered = assigneeFilter.value, selectedProject = projectSelect.value, selectedDependency = dependency.value, selectedManager = manager.value;
    assignee.innerHTML = '<option value="">Unassigned</option>' + state.employees.map(e => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join("");
    assigneeFilter.innerHTML = '<option value="all">Everyone</option>' + state.employees.map(e => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join("");
    projectSelect.innerHTML = '<option value="">No project</option>' + state.projects.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("");
    dependency.innerHTML = '<option value="">No dependency</option>' + state.tasks.map(t => `<option value="${esc(t.id)}">${esc(t.title)}</option>`).join("");
    manager.innerHTML = state.employees.map(e => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join("");
    if ([...assignee.options].some(o => o.value === selected)) assignee.value = selected;
    if ([...assigneeFilter.options].some(o => o.value === filtered)) assigneeFilter.value = filtered;
    if ([...projectSelect.options].some(o => o.value === selectedProject)) projectSelect.value = selectedProject;
    if ([...dependency.options].some(o => o.value === selectedDependency)) dependency.value = selectedDependency;
    if ([...manager.options].some(o => o.value === selectedManager)) manager.value = selectedManager;
  }
  function currentActor() { return state.activeRole === "Employee" ? person(state.employeeViewId)?.name || "Employee" : "Jordan Lee"; }
  function openTask(id = "") {
    if (!managerMode()) { toast("Switch to Manager or Admin to manage tasks."); return; }
    const t = findTask(id); $("#taskForm").reset(); populateSelects(); $("#taskId").value = t?.id || ""; $("#taskDialogTitle").textContent = t ? "Edit task" : "New task";
    if (t) {
      $("#taskTitle").value = t.title; $("#taskDescription").value = t.description || ""; $("#taskProject").value = t.project || ""; $("#taskAssignee").value = t.assignee || ""; $("#taskPriority").value = t.priority || "Medium"; $("#taskStatus").value = t.status; $("#taskStart").value = t.start || ""; $("#taskDue").value = t.due || ""; $("#taskEstimate").value = t.estimate || ""; $("#taskDependency").value = t.dependency || ""; $("#taskRecurrence").value = t.recurrence || "none"; $("#taskCategory").value = t.category || "Work"; $("#taskSubtasks").value = t.subtasks.map(s => s.text).join("\n");
    } else { $("#taskStart").value = today(); }
    $("#taskDialog").showModal();
  }
  function openEmployee(id = "") {
    if (!managerMode()) return; const e = person(id); $("#employeeForm").reset(); $("#employeeId").value = e?.id || "";
    if (e) { $("#employeeName").value = e.name; $("#employeeEmail").value = e.email; $("#employeeIdCode").value = e.code; $("#employeeDepartment").value = e.department || ""; $("#employeeTitle").value = e.title || ""; $("#employeeTeam").value = e.team || ""; $("#employeeRole").value = e.role || "Employee"; $("#employeeAvailability").value = e.availability || "Working"; }
    $("#employeeDialog").showModal();
  }
  function openProject(id = "") {
    if (!managerMode()) return; const p = project(id); $("#projectForm").reset(); populateSelects(); $("#projectId").value = p?.id || ""; $("#projectDialogTitle").textContent = p ? "Edit project" : "New project";
    if (p) { $("#projectName").value = p.name; $("#projectDescription").value = p.description || ""; $("#projectManager").value = p.manager || ""; $("#projectStatus").value = p.status || "Active"; $("#projectStart").value = p.start || ""; $("#projectEnd").value = p.end || ""; $("#projectBudget").value = p.budget || ""; }
    $("#projectDialog").showModal();
  }
  function createRecurring(t) {
    const next = new Date(`${t.due || today()}T00:00:00`);
    if (t.recurrence === "daily") next.setDate(next.getDate() + 1);
    if (t.recurrence === "weekly") next.setDate(next.getDate() + 7);
    if (t.recurrence === "monthly") next.setMonth(next.getMonth() + 1);
    const date = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
    state.tasks.unshift({ ...t, id: uid(), status: "todo", due: date, actual: 0, completedAt: "", timerRunning: false, timerStarted: null, comments: [], subtasks: t.subtasks.map(s => ({ ...s, id: uid(), done: false })), createdAt: new Date().toISOString(), audit: [{ message: "Recurring task generated", at: new Date().toISOString() }] });
  }
  function toggleTimer(id) {
    const t = findTask(id); if (!t) return;
    if (t.timerRunning) { const elapsed = Math.max(0, Date.now() - new Date(t.timerStarted).getTime()); t.actual = Number(t.actual || 0) + elapsed / 3600000; t.timerRunning = false; t.timerStarted = null; addAudit(t, `Timer stopped; total ${t.actual.toFixed(2)} hours`); toast(`Timer stopped · ${t.actual.toFixed(2)}h tracked`); }
    else { if (state.tasks.some(x => x.timerRunning && x.id !== id)) { toast("Stop the other running timer first."); return; } t.timerRunning = true; t.timerStarted = new Date().toISOString(); addAudit(t, "Timer started by " + currentActor()); toast("Timer started"); }
    save(); render();
  }
  function toggleSubtask(taskId, subtaskId) { const t = findTask(taskId), s = t?.subtasks.find(item => item.id === subtaskId); if (!s) return; s.done = !s.done; addAudit(t, `Checklist item ${s.done ? "completed" : "reopened"}: ${s.text}`); save(); render(); }
  function addComment(taskId, text) { const t = findTask(taskId), value = String(text || "").trim(); if (!t || !value) return; t.comments.push({ id: uid(), author: currentActor(), text: value.slice(0, 300), at: new Date().toISOString() }); addAudit(t, "Comment added by " + currentActor()); addActivity(`${currentActor()} commented on “${t.title}”.`); save(); render(); }

  function bindEvents() {
    document.querySelectorAll(".nav-item[data-view]").forEach(button => button.addEventListener("click", () => { currentView = button.dataset.view; render(); }));
    document.querySelectorAll("[data-open-task]").forEach(button => button.addEventListener("click", () => openTask()));
    document.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => $("#" + button.dataset.close).close()));
    $("#addEmployeeBtn").addEventListener("click", () => openEmployee()); $("#addProjectBtn").addEventListener("click", () => openProject()); $("#addMeetingBtn").addEventListener("click", () => $("#meetingDialog").showModal());
    $("#roleSelect").addEventListener("change", event => { state.activeRole = event.target.value; if (state.activeRole === "Employee" && !person(state.employeeViewId)) state.employeeViewId = state.employees.find(e => e.role === "Employee")?.id || ""; save(); render(); });
    $("#themeToggle").addEventListener("click", () => { state.theme = state.theme === "dark" ? "light" : "dark"; save(); render(); });
    ["taskSearch", "statusFilter", "priorityFilter", "assigneeFilter"].forEach(id => $("#" + id).addEventListener("input", renderTasks));
    $("#prevMonth").addEventListener("click", () => { calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() - 1, 1); renderCalendar(); });
    $("#nextMonth").addEventListener("click", () => { calendarDate = new Date(calendarDate.getFullYear(), calendarDate.getMonth() + 1, 1); renderCalendar(); });
    $("#clearNotifications").addEventListener("click", () => { state.notifications.forEach(n => n.read = true); save(); renderNavigation(); renderNotifications(); });
    $("#globalSearchBtn").addEventListener("click", () => { $("#searchDialog").showModal(); $("#globalSearch").value = ""; $("#searchResults").replaceChildren(); $("#globalSearch").focus(); });
    $("#globalSearch").addEventListener("input", event => {
      const q = event.target.value.trim().toLowerCase(), results = $("#searchResults"); results.replaceChildren(); if (!q) return;
      [...state.tasks.filter(t => `${t.title} ${t.description}`.toLowerCase().includes(q)).map(t => `Task: ${t.title}`), ...state.employees.filter(e => `${e.name} ${e.email} ${e.department}`.toLowerCase().includes(q)).map(e => `Employee: ${e.name}`), ...state.projects.filter(p => p.name.toLowerCase().includes(q)).map(p => `Project: ${p.name}`)].slice(0, 30).forEach(value => { const p = document.createElement("p"); p.textContent = value; results.append(p); });
    });
    $("#exportBtn").addEventListener("click", exportJson); $("#downloadCsvBtn").addEventListener("click", exportCsv);
    $("#taskForm").addEventListener("submit", event => {
      event.preventDefault(); if (!managerMode()) return;
      const id = $("#taskId").value, old = findTask(id), dependencyId = $("#taskDependency").value;
      if (dependencyId === id) { toast("A task cannot depend on itself."); return; }
      const dependency = findTask(dependencyId);
      if (["progress", "review", "completed"].includes($("#taskStatus").value) && dependency && dependency.status !== "completed") { toast("Complete the selected dependency first."); return; }
      const files = [...$("#taskAttachments").files].map(file => file.name);
      const subtasks = $("#taskSubtasks").value.split("\n").map(s => s.trim()).filter(Boolean).map(text => { const match = old?.subtasks.find(s => s.text === text); return { id: match?.id || uid(), text, done: match?.done || false }; });
      const value = { id: id || uid(), title: $("#taskTitle").value.trim(), description: $("#taskDescription").value.trim(), project: $("#taskProject").value, assignee: $("#taskAssignee").value, status: $("#taskStatus").value, priority: $("#taskPriority").value, start: $("#taskStart").value, due: $("#taskDue").value, estimate: Number($("#taskEstimate").value || 0), actual: old?.actual || 0, dependency: dependencyId, category: $("#taskCategory").value, recurrence: $("#taskRecurrence").value, subtasks, attachments: [...new Set([...(old?.attachments || []), ...files])], comments: old?.comments || [], approval: old?.approval || "none", timerRunning: old?.timerRunning || false, timerStarted: old?.timerStarted || null, completedAt: old?.completedAt || "", createdAt: old?.createdAt || new Date().toISOString(), audit: old?.audit || [] };
      addAudit(value, old ? "Task edited by " + currentActor() : "Task created by " + currentActor());
      if (old) state.tasks = state.tasks.map(t => t.id === id ? value : t); else state.tasks.unshift(value);
      addActivity(`${old ? "Updated" : "Created"} task “${value.title}”.`); save(); $("#taskDialog").close(); render(); toast("Task saved");
    });
    $("#employeeForm").addEventListener("submit", event => {
      event.preventDefault(); const id = $("#employeeId").value;
      const value = { id: id || uid(), code: $("#employeeIdCode").value.trim(), name: $("#employeeName").value.trim(), email: $("#employeeEmail").value.trim(), department: $("#employeeDepartment").value.trim(), title: $("#employeeTitle").value.trim(), team: $("#employeeTeam").value.trim(), role: $("#employeeRole").value, availability: $("#employeeAvailability").value };
      if (state.employees.some(e => e.id !== id && (e.code.toLowerCase() === value.code.toLowerCase() || e.email.toLowerCase() === value.email.toLowerCase()))) { toast("Employee ID and email must be unique."); return; }
      if (id) state.employees = state.employees.map(e => e.id === id ? value : e); else state.employees.push(value);
      addActivity(`${value.name} ${id ? "profile updated" : "joined the team"}.`); save(); $("#employeeDialog").close(); render();
    });
    $("#projectForm").addEventListener("submit", event => {
      event.preventDefault(); const id = $("#projectId").value, old = project(id);
      const value = { id: id || uid(), name: $("#projectName").value.trim(), description: $("#projectDescription").value.trim(), manager: $("#projectManager").value, status: $("#projectStatus").value, start: $("#projectStart").value, end: $("#projectEnd").value, budget: Number($("#projectBudget").value || 0), members: old?.members || [] };
      if (id) state.projects = state.projects.map(p => p.id === id ? value : p); else state.projects.push(value);
      addActivity(`${id ? "Updated" : "Created"} project “${value.name}”.`); save(); $("#projectDialog").close(); render();
    });
    $("#meetingForm").addEventListener("submit", event => {
      event.preventDefault(); const meeting = { id: uid(), title: $("#meetingTitle").value.trim(), date: $("#meetingDate").value, notes: $("#meetingNotes").value.trim(), actions: $("#meetingActions").value.split("\n").map(s => s.trim()).filter(Boolean).map(text => ({ text, done: false })) };
      state.meetings.unshift(meeting); addActivity(`Meeting “${meeting.title}” recorded.`); save(); $("#meetingDialog").close(); $("#meetingForm").reset(); render();
    });
  }
  function exportJson() { download("focus-team-backup.json", JSON.stringify(state, null, 2), "application/json"); }
  function exportCsv() {
    const rows = [["Title", "Project", "Assignee", "Status", "Priority", "Start", "Due", "Estimate hours", "Actual hours", "Approval"], ...state.tasks.map(t => [t.title, project(t.project)?.name || "", person(t.assignee)?.name || "", t.status, t.priority, t.start || "", t.due || "", t.estimate || 0, t.actual || 0, t.approval || "none"])];
    const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\n"); download("focus-report.csv", csv, "text/csv;charset=utf-8");
  }
  function download(name, content, type) { const url = URL.createObjectURL(new Blob([content], { type })); const link = document.createElement("a"); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }

  bindEvents(); save(); render();
})();
