(() => {
  "use strict";
  const STORAGE_KEY = "focus-team-management-v1";
  const STATUSES = ["pending", "in-progress", "completed"];
  const $ = (selector, root = document) => root.querySelector(selector);
  let draggedTaskId = "";
  let toastTimer;
  const uid = () => globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();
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
    const existingActivity = new Set(state.activities.map((item) => item.id));
    examples.map(({ id, message, type, at }) => ({ id, message, type, taskId: "", at }))
      .filter((item) => !existingActivity.has(item.id)).forEach((item) => state.activities.unshift(item));
    state.sampleNotificationsSeeded = true;
    storeState(state);
  }

  function renderNotifications() {
    const state = getState();
    const list = $("#notificationList");
    if (!state || !list) return;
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
      const dot = document.createElement("span"); dot.className = "activity-dot";
      const content = document.createElement("div");
      const message = document.createElement("p"); message.textContent = notification.message || "Team update";
      const time = document.createElement("small");
      const date = new Date(notification.at);
      time.textContent = Number.isNaN(date.getTime()) ? "Recently" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
      content.append(message, time); row.append(dot, content);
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
    const state = getState(); const list = $("#activityList");
    if (!state || !list) return;
    list.replaceChildren();
    (state.activities || []).slice(0, 6).forEach((activity) => {
      const row = document.createElement("div"); row.className = "activity-row";
      const dot = document.createElement("span"); dot.className = "activity-dot";
      const content = document.createElement("div");
      const message = document.createElement("p"); message.textContent = activity.message || "Team update";
      const time = document.createElement("small");
      const date = new Date(activity.at);
      time.textContent = Number.isNaN(date.getTime()) ? "Recently" : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
      content.append(message, time); row.append(dot, content); list.append(row);
    });
  }

  function setTaskStatus(taskId, nextStatus) {
    if (!taskId || !STATUSES.includes(nextStatus)) return;
    const card = document.querySelector(`.kanban-cards .task-card[data-task-id="${CSS.escape(taskId)}"]`);
    const statusControl = card && $(".inline-status", card);
    if (!statusControl || statusControl.value === nextStatus) return;

    // Reuse the app's own change handler so it updates storage, counters, activity,
    // notifications, recurring tasks, and the board without a full-page reload.
    statusControl.value = nextStatus;
    statusControl.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function wireBoard() {
    document.querySelectorAll(".kanban-column").forEach((column) => {
      const zone = $(".kanban-cards", column);
      if (!zone || zone.dataset.dropReady) return;
      zone.dataset.dropReady = "true";
      zone.addEventListener("dragover", (event) => {
        if (!draggedTaskId) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
        column.classList.add("drag-over");
      });
      zone.addEventListener("dragleave", (event) => {
        if (!zone.contains(event.relatedTarget)) column.classList.remove("drag-over");
      });
      zone.addEventListener("drop", (event) => {
        event.preventDefault();
        column.classList.remove("drag-over");
        const taskId = event.dataTransfer?.getData("application/x-focus-task-id") || event.dataTransfer?.getData("text/plain") || draggedTaskId;
        setTaskStatus(taskId, column.dataset.status);
      });
    });

    document.querySelectorAll(".kanban-cards .task-card").forEach((card) => {
      const control = $(".inline-status", card);
      const taskId = control?.dataset.id;
      if (!taskId || card.dataset.dragReady) return;
      card.dataset.taskId = taskId;
      card.draggable = true;
      card.dataset.dragReady = "true";
      card.setAttribute("aria-roledescription", "draggable task card");
      card.addEventListener("dragstart", (event) => {
        draggedTaskId = taskId;
        if (event.dataTransfer) {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("application/x-focus-task-id", taskId);
          // text/plain is a fallback for browsers that restrict custom drag types.
          event.dataTransfer.setData("text/plain", taskId);
        }
        card.classList.add("is-dragging");
      });
      card.addEventListener("dragend", () => {
        draggedTaskId = "";
        card.classList.remove("is-dragging");
        document.querySelectorAll(".kanban-column.drag-over").forEach((item) => item.classList.remove("drag-over"));
      });
    });
  }

  function init() {
    seedSampleNotifications();
    renderNotifications();
    renderActivity();
    wireBoard();
    const board = $(".kanban-board");
    if (board) new MutationObserver(wireBoard).observe(board, { childList: true, subtree: true });
    $("#clearNotificationsBtn")?.addEventListener("click", () => {
      const state = getState(); if (!state) return;
      state.notifications = []; storeState(state); renderNotifications();
    });
  }
  init();
})();
