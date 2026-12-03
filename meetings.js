(() => {
  "use strict";
  const KEY = "focus-advanced-v1";
  const $ = (selector, root = document) => document.querySelector(selector);
  const uid = () => globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const monthNames = Array.from({ length: 12 }, (_, month) => new Intl.DateTimeFormat(undefined, { month: "long" }).format(new Date(2020, month, 1)));

  function readState() {
    try {
      const state = JSON.parse(localStorage.getItem(KEY) || "null");
      return state && Array.isArray(state.meetings) ? state : null;
    } catch (_error) { return null; }
  }
  function writeState(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch (_error) { notify("Could not save the meeting in browser storage."); return false; }
  }
  function notify(message) {
    const toast = $("#toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => toast.classList.remove("show"), 2800);
  }
  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
  }
  function today() {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  function normalizeAction(action, index) {
    if (typeof action === "string") return { id: `action-${index}`, text: action, done: false };
    return { id: action?.id || `action-${index}`, text: action?.text || "", done: Boolean(action?.done) };
  }
  function normalizeMeeting(meeting, index = 0) {
    return {
      ...meeting,
      id: meeting.id || `meeting-${index}-${meeting.date || ""}-${meeting.title || ""}`,
      title: meeting.title || "Untitled meeting",
      date: meeting.date || meeting.startDate || "",
      time: meeting.time || meeting.startTime || "",
      duration: Number(meeting.duration || 60),
      location: meeting.location || meeting.link || "",
      attendees: Array.isArray(meeting.attendees) ? meeting.attendees : typeof meeting.attendees === "string" ? meeting.attendees.split(",").map(name => name.trim()).filter(Boolean) : [],
      notes: meeting.notes || meeting.description || "",
      actions: Array.isArray(meeting.actions) ? meeting.actions.map(normalizeAction) : []
    };
  }
  function getMeetings(state = readState()) {
    return state ? state.meetings.map(normalizeMeeting) : [];
  }
  function formatDate(value) {
    if (!value) return "Date not set";
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(date);
  }
  function formatTime(meeting) {
    if (!meeting.time || !/^\d{2}:\d{2}$/.test(meeting.time)) return "Time not set";
    const [hour, minute] = meeting.time.split(":").map(Number);
    const date = new Date(); date.setHours(hour, minute, 0, 0);
    return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
  }
  function renderMeetings() {
    const holder = $("#meetingList");
    if (!holder) return;
    const all = getMeetings();
    const query = $("#meetingSearch")?.value.trim().toLowerCase() || "";
    const filter = $("#meetingFilter")?.value || "all";
    const currentDay = today();
    const visible = all.filter(meeting => {
      const text = `${meeting.title} ${meeting.notes} ${meeting.location} ${meeting.attendees.join(" ")}`.toLowerCase();
      if (query && !text.includes(query)) return false;
      if (filter === "upcoming" && meeting.date && meeting.date < currentDay) return false;
      if (filter === "past" && (!meeting.date || meeting.date >= currentDay)) return false;
      return true;
    }).sort((a, b) => `${a.date}T${a.time || "09:00"}`.localeCompare(`${b.date}T${b.time || "09:00"}`));

    const summary = $("#meetingSummary");
    if (summary) {
      summary.innerHTML = `<article><span class="meeting-stat-icon">◷</span><div><b>${all.length}</b><small>Total meetings</small></div></article><article><span class="meeting-stat-icon today">●</span><div><b>${all.filter(meeting => meeting.date === currentDay).length}</b><small>Today</small></div></article><article><span class="meeting-stat-icon upcoming">↗</span><div><b>${all.filter(meeting => meeting.date >= currentDay).length}</b><small>Upcoming</small></div></article>`;
    }

    holder.replaceChildren();
    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "meeting-empty";
      empty.innerHTML = `<span>◫</span><h2>${query ? "No matching meetings" : filter === "past" ? "No past meetings" : "No meetings to show"}</h2><p>${query ? "Try a different search." : "Schedule a meeting or adjust the filter."}</p>`;
      holder.append(empty);
      return;
    }

    visible.forEach(meeting => {
      const card = document.createElement("article");
      card.className = "meeting-card";
      const date = meeting.date ? new Date(`${meeting.date}T00:00:00`) : null;
      const validDate = date && !Number.isNaN(date.getTime());
      const status = meeting.date === currentDay ? "TODAY" : meeting.date && meeting.date < currentDay ? "PAST MEETING" : "SCHEDULED";
      const completed = meeting.actions.filter(action => action.done).length;
      card.innerHTML = `
        <div class="meeting-date-block"><b>${escapeHtml(validDate ? date.getDate() : "—")}</b><span>${escapeHtml(validDate ? new Intl.DateTimeFormat(undefined, { month: "short" }).format(date) : "")}</span></div>
        <div class="meeting-card-body">
          <div class="meeting-card-top"><div><span class="meeting-kicker">${status}</span><h2>${escapeHtml(meeting.title)}</h2><p class="meeting-full-date">${escapeHtml(formatDate(meeting.date))}</p></div>
            <div class="meeting-actions-menu"><button class="icon-btn edit-meeting" type="button" aria-label="Edit meeting">✎</button><button class="icon-btn delete-meeting" type="button" aria-label="Delete meeting">×</button></div>
          </div>
          <div class="meeting-details"><span>◷ ${escapeHtml(formatTime(meeting))} · ${meeting.duration} min</span>${meeting.location ? `<span>⌖ ${escapeHtml(meeting.location)}</span>` : ""}</div>
          ${meeting.notes ? `<section class="meeting-detail-section"><h3>Agenda & notes</h3><p class="meeting-notes">${escapeHtml(meeting.notes)}</p></section>` : ""}
          ${meeting.attendees.length ? `<section class="meeting-detail-section"><h3>Attendees</h3><div class="meeting-attendees">${meeting.attendees.map(name => `<span>${escapeHtml(name)}</span>`).join("")}</div></section>` : ""}
          <details class="meeting-followups"><summary>Action items <span>${completed}/${meeting.actions.length} complete</span></summary><div class="meeting-action-list">${meeting.actions.length ? meeting.actions.map((action, index) => `<label><input type="checkbox" data-action-index="${index}" ${action.done ? "checked" : ""}><span>${escapeHtml(action.text)}</span></label>`).join("") : "<small>No follow-up actions yet.</small>"}</div></details>
          <button class="meeting-calendar-link" type="button">View in calendar →</button>
        </div>`;
      card.querySelector(".edit-meeting").addEventListener("click", () => openMeeting(meeting.id));
      card.querySelector(".delete-meeting").addEventListener("click", () => deleteMeeting(meeting.id));
      card.querySelectorAll("[data-action-index]").forEach(input => input.addEventListener("change", () => toggleAction(meeting.id, Number(input.dataset.actionIndex), input.checked)));
      card.querySelector(".meeting-calendar-link").addEventListener("click", () => openCalendar(meeting.date));
      holder.append(card);
    });
  }
  function ensureExtraFields() {
    const form = $("#meetingForm");
    if (!form) return;
    if (!$("#meetingId", form)) {
      const hidden = document.createElement("input"); hidden.type = "hidden"; hidden.id = "meetingId"; form.prepend(hidden);
    }
    if (!$("#meetingTime", form)) {
      const grid = $(".form-grid", form); if (!grid) return;
      const wrapper = document.createElement("div"); wrapper.className = "meeting-extra-fields";
      wrapper.innerHTML = `<label>Start time<input id="meetingTime" type="time"></label><label>Duration<select id="meetingDuration"><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60" selected>1 hour</option><option value="90">1.5 hours</option><option value="120">2 hours</option></select></label><label class="meeting-extra-wide">Location or link<input id="meetingLocation" maxlength="160" placeholder="Room or video call link"></label><label class="meeting-extra-wide">Attendees<input id="meetingAttendees" maxlength="300" placeholder="Names separated by commas"></label>`;
      grid.prepend(wrapper);
    }
  }
  function openMeeting(id = "") {
    const form = $("#meetingForm");
    if (!form) return;
    ensureExtraFields();
    const state = readState();
    const meeting = getMeetings(state).find(item => item.id === id);
    form.reset();
    $("#meetingId").value = meeting?.id || "";
    $("#meetingDialogTitle").textContent = meeting ? "Edit meeting" : "Schedule a meeting";
    $("#saveMeetingBtn").textContent = meeting ? "Save changes" : "Save meeting";
    if (meeting) {
      $("#meetingTitle").value = meeting.title;
      $("#meetingDate").value = meeting.date;
      $("#meetingTime").value = meeting.time;
      $("#meetingDuration").value = String(meeting.duration);
      $("#meetingLocation").value = meeting.location;
      $("#meetingAttendees").value = meeting.attendees.join(", ");
      $("#meetingNotes").value = meeting.notes;
      $("#meetingActions").value = meeting.actions.map(action => action.text).join("\n");
    } else {
      $("#meetingDate").value = today();
      $("#meetingTime").value = "09:00";
      $("#meetingDuration").value = "60";
    }
    $("#meetingDialog").showModal();
  }
  function submitMeeting(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const state = readState();
    if (!state) { notify("Meeting storage is unavailable."); return; }
    const id = $("#meetingId").value;
    const previous = getMeetings(state).find(meeting => meeting.id === id);
    const actionLines = $("#meetingActions").value.split("\n").map(text => text.trim()).filter(Boolean);
    const actions = actionLines.map(text => {
      const existing = previous?.actions.find(action => action.text === text);
      return { id: existing?.id || uid(), text, done: existing?.done || false };
    });
    const updated = {
      ...(previous || {}), id: id || uid(), title: $("#meetingTitle").value.trim(), date: $("#meetingDate").value,
      time: $("#meetingTime").value, duration: Number($("#meetingDuration").value || 60),
      location: $("#meetingLocation").value.trim(), attendees: $("#meetingAttendees").value.split(",").map(name => name.trim()).filter(Boolean),
      notes: $("#meetingNotes").value.trim(), actions, updatedAt: new Date().toISOString(), createdAt: previous?.createdAt || new Date().toISOString()
    };
    if (!updated.title || !updated.date) { notify("Enter a meeting title and date."); return; }
    const index = state.meetings.findIndex(item => item.id === id);
    if (index >= 0) state.meetings[index] = updated; else state.meetings.unshift(updated);
    state.activities = Array.isArray(state.activities) ? state.activities : [];
    state.notifications = Array.isArray(state.notifications) ? state.notifications : [];
    const activity = { id: uid(), message: `${previous ? "Updated" : "Scheduled"} meeting “${updated.title}” for ${formatDate(updated.date)}.`, at: new Date().toISOString() };
    state.activities.unshift(activity);
    state.notifications.unshift({ ...activity, read: false });
    if (!writeState(state)) { notify("Meeting could not be saved."); return; }
    $("#meetingDialog").close();
    renderMeetings();
    renderCalendarMeetings();
    notify(previous ? "Meeting updated" : "Meeting scheduled");
  }
  function toggleAction(meetingId, actionIndex, checked) {
    const state = readState(); if (!state) return;
    const index = state.meetings.findIndex((item, position) => normalizeMeeting(item, position).id === meetingId);
    if (index < 0) return;
    const original = state.meetings[index];
    original.actions = Array.isArray(original.actions) ? original.actions : [];
    const action = original.actions[actionIndex];
    if (typeof action === "string") original.actions[actionIndex] = { text: action, done: checked };
    else if (action) action.done = checked;
    writeState(state);
    renderMeetings();
  }
  function deleteMeeting(meetingId) {
    const state = readState(); if (!state) return;
    const matchIndex = state.meetings.findIndex((item, index) => normalizeMeeting(item, index).id === meetingId);
    if (matchIndex < 0) return;
    const meeting = normalizeMeeting(state.meetings[matchIndex], matchIndex);
    if (!confirm(`Delete “${meeting.title}”?`)) return;
    state.meetings.splice(matchIndex, 1);
    if (!writeState(state)) return;
    renderMeetings(); renderCalendarMeetings(); notify("Meeting deleted");
  }
  function monthFromTitle(title) {
    const value = String(title || "").trim();
    const yearMatch = value.match(/(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();
    const lower = value.toLocaleLowerCase();
    const month = monthNames.findIndex(name => lower.includes(name.toLocaleLowerCase()));
    if (month >= 0) return new Date(year, month, 1);
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : new Date(parsed.getFullYear(), parsed.getMonth(), 1);
  }
  function renderCalendarMeetings() {
    const grid = $("#calendarGrid"), title = $("#calendarTitle");
    if (!grid || !title || grid.children.length < 49) return;
    grid.querySelectorAll(".calendar-meeting-event").forEach(item => item.remove());
    const shown = monthFromTitle(title.textContent); if (!shown) return;
    const first = new Date(shown.getFullYear(), shown.getMonth(), 1);
    const gridStart = new Date(first); gridStart.setDate(1 - first.getDay());
    getMeetings().forEach(meeting => {
      if (!meeting.date) return;
      const date = new Date(`${meeting.date}T00:00:00`);
      if (Number.isNaN(date.getTime()) || date.getMonth() !== shown.getMonth() || date.getFullYear() !== shown.getFullYear()) return;
      const offset = Math.round((date - gridStart) / 86400000);
      const cell = grid.children[7 + offset]; if (!cell) return;
      cell.dataset.meetingDate = meeting.date;
      const event = document.createElement("button");
      event.type = "button"; event.className = "calendar-meeting-event";
      event.title = `${meeting.title}${meeting.time ? ` · ${formatTime(meeting)}` : ""}${meeting.location ? ` · ${meeting.location}` : ""}`;
      event.textContent = `${meeting.time ? `${formatTime(meeting)} ` : ""}${meeting.title}`;
      event.addEventListener("click", () => openMeeting(meeting.id));
      cell.append(event);
    });
  }
  function openCalendar(dateString) {
    if (!dateString) return;
    $("[data-view='calendar']")?.click();
    const requested = new Date(`${dateString}T00:00:00`);
    if (Number.isNaN(requested.getTime())) return;
    setTimeout(() => {
      const shown = monthFromTitle($("#calendarTitle")?.textContent);
      if (shown) {
        const delta = (requested.getFullYear() - shown.getFullYear()) * 12 + requested.getMonth() - shown.getMonth();
        const button = delta < 0 ? $("#prevMonth") : $("#nextMonth");
        for (let count = 0; count < Math.min(Math.abs(delta), 24); count++) button?.click();
      }
      setTimeout(() => {
        renderCalendarMeetings();
        document.querySelector(`[data-meeting-date="${dateString}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 30);
    }, 0);
  }
  function bind() {
    ensureExtraFields();
    $("#meetingForm")?.addEventListener("submit", submitMeeting, true);
    $("#addMeetingBtn")?.addEventListener("click", () => openMeeting());
    $("#meetingSearch")?.addEventListener("input", renderMeetings);
    $("#meetingFilter")?.addEventListener("change", renderMeetings);
    $("[data-view='meetings']")?.addEventListener("click", () => setTimeout(renderMeetings, 0));
    $("[data-view='calendar']")?.addEventListener("click", () => setTimeout(renderCalendarMeetings, 0));
    $("#prevMonth")?.addEventListener("click", () => setTimeout(renderCalendarMeetings, 0));
    $("#nextMonth")?.addEventListener("click", () => setTimeout(renderCalendarMeetings, 0));
    setTimeout(() => { renderMeetings(); renderCalendarMeetings(); }, 50);
  }
  bind();
})();
