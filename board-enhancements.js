(() => {
  "use strict";
  const STORAGE_KEY = "focus-team-management-v1";
  const STATUSES = ["pending", "in-progress", "completed"];
  const $ = (selector, root = document) => root.querySelector(selector);
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const getState = () => {
    try {
      const state = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      return state && Array.isArray(state.tasks) ? state : null;
    } catch (_error) { return null; }
  };
  const storeState = (state) => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
    catch (_error) { return false; }
  };
  const uid = () => globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();

  function seedSampleNotifications() {
    const state = getState();
    if (!state || state.sampleNotificationsSeeded) return;
    state.notifications = Array.isArray(state.notifications) ? state.notifications : [];
    state.activities = Array.isArray(state.activities) ? state.activities : [];
    const examples = [
      { id: uid(), key: "sample-assignment", message: "Jordan Lee assigned “Prepare monthly HR report” to you.", type: "task", at: minutesAgo(8), read: false },
      { id: uid(), key: "sample-deadline", message: "Reminder: “Fix mobile navigation bug” is due today.", type: "reminder", at: minutesAgo(32), read: false },
      { id: uid(), key: "sample-completion", message: "Taylor Chen completed “Review onboarding checklist”.", type: "complete", at: minutesAgo(95), read: true }
    ];
    const existingKeys = new Set(state.notifications.map((item) => item.key).filter(Boolean));
    examples.filter((item) => !existingKeys.has(item.key)).forEach((item) => state.notifications.unshift(item));
    const activityExamples = examples.map((item) => ({ id: item.id, message: item.message, type: item.type, taskId: "", at: item.at }));
    const existingActivity = new Set(state.activities.map((item) => item.id));
    activityExamples.filter((item) => !existingActivity.has(item.id)).forEach((item) => state.activities.unshift(item));
    state.sampleNotificationsSeeded = true;
    storeState(state);
  }

  function renderNotifications() {
    const state = getState();
    if (!state) return;
    const list = $("#notificationList");
    if (!list) return;
    const notifications = Array.isArray(state.notifications) ? state.notifications : [];
    $("#notificationCount").textContent = String(notifications.filter((item) => !item.read).length);
    list.replaceChildren();
    if (!notifications.length) {
      const empty = document.createElement("p");
      empty.className = "muted-note";
      empty.textContent = "You are all caught up.";
      list.append(empty);
      return;
    }
    notifications.forEach((notification) => {
      const row = document.createElement("article");
      row.className = `notification-row ${notification.read ? "read" : "unread"}`;
      row.tabIndex = notification.read ? -1 : 0;
      row.setAttribute("role", notification.read ? "article" : "button");
      const dot = document.createElement("span");
      dot.className = "activity-dot";
      const content = document.createElement("div");
      const message = document.createElement("p");
      message.textContent = notification.message || "Team update";
      const time = document.createElement("small");
      time.textContent = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(notification.at));
      content.append(message, time);
      row.append(dot, content);
      const markRead = () => {
        if (notification.read) return;
        notification.read = true;
        storeState(state);
        renderNotifications();
      };
      row.addEventListener("click", markRead);
      row.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); markRead(); } });
      list.append(row);
    });
  }

  function renderActivity() {
    const state = getState();
    const list = $("#activityList");
    if (!state || !list) return;
    list.replaceChildren();
    (state.activities || []).slice(0, 6).forEach((activity) => {
      const row = document.createElement("div");
      row.className = "activity-row";
      const dot = document.createElement("span"); dot.className = "activity-dot";
      const content = document.createElement("div");
      const message = document.createElement("p"); message.textContent = activity.message || "Team update";
      const time = document.createElement("small");
      const date = new Date(activity.at);
      time.textContent = Number.isNaN(date.getTime()) ? "Recently" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
      content.append(message, time); row.append(dot, content); list.append(row);
    });
  }

  function addDragDrop() {
    document.querySelectorAll(".kanban-column").forEach((column) => {
      const dropZone = $(".kanban-cards", column);
      if (!dropZone || dropZone.dataset.dragReady) return;
      dropZone.dataset.dragReady = "true";
      dropZone.addEventListener("dragover", (event) => {
        if (event.dataTransfer?.types.includes("text/task-id")) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          column.classList.add("drag-over");
        }
      });
      dropZone.addEventListener("dragleave", (event) => {
        if (!dropZone.contains(event.relatedTarget)) column.classList.remove("drag-over");
      });
      dropZone.addEventListener("drop", (event) => {
        event.preventDefault();
        column.classList.remove("drag-over");
        const taskId = event.dataTransfer?.getData("text/task-id");
        const nextStatus = column.dataset.status;
        if (!taskId || !STATUSES.includes(nextStatus)) return;
        const state = getState();
        const task = state?.tasks.find((item) => item.id === taskId);
        if (!task || task.status === nextStatus) return;
        const previous = task.status;
        task.status = nextStatus;
        task.updatedAt = new Date().toISOString();
        const actor = state.employees?.find((employee) => employee.id === state.activeUserId)?.name || "A team member";
        const message = `${actor} moved “${task.title}” from ${previous.replace("-", " ")} to ${nextStatus.replace("-", " ")}.`;
        const entry = { id: uid(), message, type: nextStatus === "completed" ? "complete" : "update", taskId, at: new Date().toISOString() };
        state.activities = [entry, ...(state.activities || [])].slice(0, 100);
        state.notifications = [{ ...entry, read: false }, ...(state.notifications || [])].slice(0, 100);
        if (!storeState(state)) { window.alert("Could not save this status change in browser storage."); return; }
        // Reloading re-renders every view and counter from the persisted task state.
        window.location.reload();
      });
    });
    document.querySelectorAll(".kanban-cards .task-card").forEach((card) => {
      const id = $(".delete-task", card)?.dataset.id || $(".edit-task", card)?.dataset.id;
      if (!id) return;
      card.dataset.taskId = id;
      card.draggable = true;
      card.addEventListener("dragstart", (event) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/task-id", id);
        card.classList.add("is-dragging");
      });
      card.addEventListener("dragend", () => {
        card.classList.remove("is-dragging");
        document.querySelectorAll(".kanban-column.drag-over").forEach((item) => item.classList.remove("drag-over"));
      });
    });
  }

  function init() {
    seedSampleNotifications();
    renderNotifications();
    renderActivity();
    addDragDrop();
    const board = $(".kanban-board");
    if (board) new MutationObserver(addDragDrop).observe(board, { childList: true, subtree: true });
    $("#clearNotificationsBtn")?.addEventListener("click", () => {
      const state = getState();
      if (!state) return;
      state.notifications = [];
      storeState(state);
      renderNotifications();
    });
  }
  init();
})();
