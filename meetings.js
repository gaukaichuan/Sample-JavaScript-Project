(() => {
  "use strict";
  const KEY = "focus-advanced-v1";
  const $ = (selector, root = document) => root.querySelector(selector);
  const uid = () => globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  let calendarObserverQueued = false;

  function load() {
    try {
      const state = JSON.parse(localStorage.getItem(KEY) || "null");
      if (state && Array.isArray(state.meetings)) return state;
    } catch (_error) { /* handled with an empty state */ }
    return null;
  }
  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch (_error) { showToast("Could not save this meeting in browser storage."); return false; }
  }
  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  }
  function showToast(message) {
    const toast = $("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2800);
  }
  function localToday() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }
  function meetingTimestamp(meeting) {
    return new Date(`${meeting.date}T${meeting.time || "09:00"}:00`).getTime();
  }
  function formatMeetingTime(meeting) {
    if (!meeting.time) return "Time not set";
    const [hours, minutes] = meeting.time.split(":").map(Number);
    const date = new Date(); date.setHours(hours, minutes, 0, 0);
    return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
  }
  function formatDay(dateString) {
    if (!dateString) return "Date not set";
    const date = new Date(`${dateString}T00:00:00`);
    return Number.isNaN(date.getTime()) ? dateString : new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric" }).format(date);
  }
  function loadMeetings() {
    const state = load();
    if (!state) return [];
    state.meetings = Array.isArray(state.meetings) ? state.meetings : [];
    return state.meetings;
  }
  function renderMeetings() {
    const holder = $("#meetingList");
    if (!holder) return;
    const all = loadMeetings();
    const query = $("#meetingSearch")?.value.trim().toLocaleLowerCase() || "";
    const filter = $("#meetingFilter")?.value || "upcoming";
    const now = localToday();
    const meetings = all.filter(meeting => {
      const text = `${meeting.title || ""} ${meeting.notes || ""} ${meeting.location || ""} ${(meeting.attendees || []).join(" ")}`.toLocaleLowerCase();
      if (query && !text.includes(query)) return false;
      if (filter === "upcoming" && meeting.date < now) return false;
      if (filter === "past" && meeting.date >= now) return false;
      return true;
    }).sort((a, b) => meetingTimestamp(a) - meetingTimestamp(b));

    const todayMeetings = all.filter(meeting => meeting.date === now).length;
    const upcomingMeetings = all.filter(meeting => meeting.date >= now).length;
    const summary = $("#meetingSummary");
    if (summary) summary.innerHTML = `<article><span class="meeting-stat-icon">◷</span><div><b>${all.length}</b><small>Total meetings</small></div></article><article><span class="meeting-stat-icon today">●</span><div><b>${todayMeetings}</b><small>Today</small></div></article><article><span class="meeting-stat-icon upcoming">↗</span><div><b>${upcomingMeetings}</b><small>Upcoming</small></div></article>`;
    holder.replaceChildren();
    if (!meetings.length) {
      const empty = document.createElement("div");
      empty.className = "meeting-empty";
      empty.innerHTML = `<span>◫</span><h2>${query ? "No matching meetings" : filter === "past" ? "No past meetings" : "Your calendar is clear"}</h2><p>${query ? "Try a different search." : "Schedule a meeting to add it to your team calendar."}</p>`;
      holder.append(empty); return;
    }

    meetings.forEach(meeting => {
      const card = document.createElement("article");
      card.className = "meeting-card";
      const actions = Array.isArray(meeting.actions) ? meeting.actions : [];
      const done = actions.filter(action => action.done).length;
      const duration = Number(meeting.duration || 60);
      const attendees = Array.isArray(meeting.attendees) ? meeting.attendees : [];
      card.innerHTML = `<div class="meeting-date-block"><b>${escapeHtml(new Date(`${meeting.date}T00:00:00`).getDate())}</b><span>${escapeHtml(new Intl.DateTimeFormat(undefined, { month: "short" }).format(new Date(`${meeting.date}T00:00:00")))}</span></div><div class="meeting-card-body"><div class="meeting-card-top"><div><span class="meeting-kicker">${meeting.date === now ? "TODAY" : meeting.date < now ? "PAST MEETING" : "SCHEDULED"}</span><h2>${escapeHtml(meeting.title || "Untitled meeting")}</h2></div><div class="meeting-actions-menu"><button class="icon-btn edit-meeting" type="button" aria-label="Edit meeting">✎</button><button class="icon-btn delete-meeting" type="button" aria-label="Delete meeting">×</button></div></div><div class="meeting-details"><span>◷ ${escapeHtml(formatMeetingTime(meeting))} · ${duration} min</span>${meeting.location ? `<span>⌖ ${escapeHtml(meeting.location)}</span>` : ""}${meeting.projectName ? `<span>◇ ${escapeHtml(meeting.projectName)}</span>` : ""}</div>${meeting.notes ? `<p class="meeting-notes">${escapeHtml(meeting.notes)}</p>` : ""}${attendees.length ? `<div class="meeting-attendees"><b>Attendees</b>${attendees.map(name => `<span>${escapeHtml(name.trim())}</span>`).join("")}</div>` : ""}<details class="meeting-followups" ${actions.length ? "" : ""}><summary>Action items <span>${done}/${actions.length} complete</span></summary><div class="meeting-action-list">${actions.length ? actions.map((action, index) => `<label><input type="checkbox" data-action-index="${index}" ${action.done ? "checked" : ""}><span>${escapeHtml(action.text)}</span></label>`).join("") : "<small>No follow-up actions yet.</small>"}</div></details><button class="meeting-calendar-link" type="button">View in calendar →</button></div>`;
      card.querySelector(".edit-meeting").addEventListener("click", () => openMeeting(meeting.id));
      card.querySelector(".delete-meeting").addEventListener("click", () => deleteMeeting(meeting.id));
      card.querySelectorAll("[data-action-index]").forEach(input => input.addEventListener("change", () => toggleAction(meeting.id, Number(input.dataset.actionIndex), input.checked)));
      card.querySelector(".meeting-calendar-link").addEventListener("click", () => openCalendarDate(meeting.date));
      holder.append(card);
    });
  }
  function addFormFields() {
    const form = $("#meetingForm");
    if (!form) return;
    if (!$("#meetingId", form)) {
      const hidden = document.createElement("input"); hidden.type = "hidden"; hidden.id = "meetingId"; form.prepend(hidden);
    }
    const title = $("#meetingTitle", form);
    if (title) title.maxLength = 100;
    const notes = $("#meetingNotes", form);
    if (notes) notes.maxLength = 1500;
    if (!$("#meetingTime", form)) {
      const grid = $(".form-grid", form);
      if (grid) {
        const additions = document.createElement("div");
        additions.className = "meeting-extra-fields";
        additions.innerHTML = `<label>Start time<input id="meetingTime" type="time"></label><label>Duration<select id="meetingDuration"><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60" selected>1 hour</option><option value="90">1.5 hours</option><option value="120">2 hours</option></select></label><label class="meeting-extra-wide">Location or call link<input id="meetingLocation" maxlength="160" placeholder="Room or video call link"></label><label class="meeting-extra-wide">Attendees<input id="meetingAttendees" maxlength="300" placeholder="Names separated by commas"></label>`;
        grid.prepend(additions);
      }
    }
  }
  function openMeeting(id = "") {
    const meeting = loadMeetings().find(item => item.id === id);
    const form = $("#meetingForm"); if (!form) return;
    form.reset(); addFormFields();
    $("#meetingId").value = meeting?.id || "";
    $("#meetingDialogTitle").textContent = meeting ? "Edit meeting" : "Schedule a meeting";
    $("#saveMeetingBtn").textContent = meeting ? "Save changes" : "Save meeting";
    if (meeting) {
      $("#meetingTitle").value = meeting.title || "";
      $("#meetingDate").value = meeting.date || "";
      $("#meetingTime").value = meeting.time || "";
      $("#meetingDuration").value = String(meeting.duration || 60);
      $("#meetingLocation").value = meeting.location || "";
      $("#meetingAttendees").value = (meeting.attendees || []).join(", ");
      $("#meetingNotes").value = meeting.notes || "";
      $("#meetingActions").value = (meeting.actions || []).map(action => action.text).join("\n");
    } else {
      $("#meetingDate").value = localToday();
      $("#meetingTime").value = "09:00";
    }
    $("#meetingDialog").showModal();
  }
  function submitMeeting(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const state = load(); if (!state) { showToast("Meeting storage is unavailable."); return; }
    state.meetings = Array.isArray(state.meetings) ? state.meetings : [];
    const id = $("#meetingId").value;
    const old = state.meetings.find(meeting => meeting.id === id);
    const actionLines = $("#meetingActions").value.split("\n").map(text => text.trim()).filter(Boolean);
    const actions = actionLines.map(text => {
      const existing = old?.actions?.find(action => action.text === text);
      return { id: existing?.id || uid(), text, done: existing?.done || false };
    });
    const meeting = {
      id: id || uid(), title: $("#meetingTitle").value.trim(), date: $("#meetingDate").value,
      time: $("#meetingTime").value, duration: Number($("#meetingDuration").value || 60),
      location: $("#meetingLocation").value.trim(), attendees: $("#meetingAttendees").value.split(",").map(name => name.trim()).filter(Boolean),
      notes: $("#meetingNotes").value.trim(), actions, createdAt: old?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    if (!meeting.title || !meeting.date) { showToast("Add a meeting title and date."); return; }
    if (old) state.meetings = state.meetings.map(item => item.id === id ? meeting : item);
    else state.meetings.unshift(meeting);
    state.activities = Array.isArray(state.activities) ? state.activities : [];
    state.notifications = Array.isArray(state.notifications) ? state.notifications : [];
    const message = `${old ? "Updated" : "Scheduled"} meeting “${meeting.title}” for ${formatDay(meeting.date)}.`;
    const activity = { id: uid(), message, at: new Date().toISOString() };
    state.activities.unshift(activity); state.activities = state.activities.slice(0, 100);
    state.notifications.unshift({ ...activity, read: false }); state.notifications = state.notifications.slice(0, 100);
    if (!save(state)) return;
    $("#meetingDialog").close();
    renderMeetings(); renderCalendarMeetings(); showToast(old ? "Meeting updated" : "Meeting scheduled");
  }
  function toggleAction(meetingId, actionIndex, checked) {
    const state = load(), meeting = state?.meetings.find(item => item.id === meetingId);
    if (!meeting?.actions?.[actionIndex]) return;
    meeting.actions[actionIndex].done = checked;
    meeting.updatedAt = new Date().toISOString();
    save(state); renderMeetings();
  }
  function deleteMeeting(id) {
    const state = load(), meeting = state?.meetings.find(item => item.id === id);
    if (!meeting || !window.confirm(`Delete “${meeting.title}”?`)) return;
    state.meetings = state.meetings.filter(item => item.id !== id);
    state.activities = Array.isArray(state.activities) ? state.activities : [];
    state.activities.unshift({ id: uid(), message: `Deleted meeting “${meeting.title}”.`, at: new Date().toISOString() });
    if (!save(state)) return;
    renderMeetings(); renderCalendarMeetings(); showToast("Meeting deleted");
  }
  function openCalendarDate(dateString) {
    const date = new Date(`${dateString}T00:00:00`);
    if (Number.isNaN(date.getTime())) return;
    const nav = document.querySelector('[data-view="calendar"]');
    nav?.click();
    const previous = $("#calendarTitle")?.textContent || "";
    const target = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(date);
    if (previous !== target) {
      const delta = (date.getFullYear() - new Date(previous + " 1").getFullYear()) * 12 + date.getMonth() - new Date(previous + " 1").getMonth();
      const button = delta < 0 ? $("#prevMonth") : $("#nextMonth");
      if (Number.isFinite(delta) && Math.abs(delta) <= 24) for (let i = 0; i < Math.abs(delta); i++) button?.click();
    }
    window.setTimeout(() => document.querySelector(`[data-meeting-date="${dateString}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 30);
  }
  function renderCalendarMeetings() {
    const grid = $("#calendarGrid"), title = $("#calendarTitle");
    if (!grid || !title || !grid.children.length) return;
    if (grid.querySelector(".calendar-meeting-event")) return;
    const displayedMonth = new Date(`${title.textContent} 1`);
    if (Number.isNaN(displayedMonth.getTime())) return;
    const first = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth(), 1);
    const start = new Date(first); start.setDate(1 - first.getDay());
    const meetings = loadMeetings();
    meetings.forEach(meeting => {
      if (!meeting.date) return;
      const date = new Date(`${meeting.date}T00:00:00`);
      if (Number.isNaN(date.getTime()) || date.getMonth() !== displayedMonth.getMonth() || date.getFullYear() !== displayedMonth.getFullYear()) return;
      const offset = Math.round((date - start) / 86400000);
      const cell = grid.children[7 + offset];
      if (!cell) return;
      cell.dataset.meetingDate = meeting.date;
      const item = document.createElement("div");
      item.className = "calendar-meeting-event";
      item.title = `${meeting.title}${meeting.time ? ` · ${formatMeetingTime(meeting)}` : ""}${meeting.location ? ` · ${meeting.location}` : ""}`;
      item.innerHTML = `<b>MEETING</b> ${escapeHtml(meeting.time ? `${formatMeetingTime(meeting)} ` : "")}${escapeHtml(meeting.title || "Meeting")}`;
      cell.append(item);
    });
  }
  function observeCalendar() {
    const grid = $("#calendarGrid"); if (!grid) return;
    new MutationObserver(() => {
      if (calendarObserverQueued) return;
      calendarObserverQueued = true;
      requestAnimationFrame(() => { calendarObserverQueued = false; renderCalendarMeetings(); });
    }).observe(grid, { childList: true });
    renderCalendarMeetings();
  }
  function init() {
    addFormFields();
    const form = $("#meetingForm");
    form?.addEventListener("submit", submitMeeting, true);
    $("#addMeetingBtn")?.addEventListener("click", () => openMeeting());
    $("#meetingSearch")?.addEventListener("input", renderMeetings);
    $("#meetingFilter")?.addEventListener("change", renderMeetings);
    observeCalendar();
    const list = $("#meetingList");
    if (list) new MutationObserver(() => { if (!list.dataset.enhancedRender) { list.dataset.enhancedRender = "true"; renderMeetings(); } }).observe(list, { childList: true });
    $("#meetingFilter") && renderMeetings();
  }
  init();
})();
