(() => {
  "use strict";
  const KEY = "focus-advanced-v1";
  const $ = (selector, root = document) => root.querySelector(selector);
  const uid = () => globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  function loadState() {
    try {
      const state = JSON.parse(localStorage.getItem(KEY) || "null");
      if (state && Array.isArray(state.meetings)) return state;
    } catch (_error) {}
    return null;
  }
  function saveState(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; }
    catch (_error) { showToast("Could not save this meeting in browser storage."); return false; }
  }
  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
  }
  function showToast(message) {
    const toast = $("#toast"); if (!toast) return;
    toast.textContent = message; toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove("show"), 2800);
  }
  function localToday() {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
  }
  function meetingTimestamp(meeting) {
    const time = /^\d{2}:\d{2}$/.test(meeting.time || "") ? meeting.time : "09:00";
    return new Date(`${meeting.date || localToday()}T${time}:00`).getTime();
  }
  function formatTime(meeting) {
    if (!meeting.time) return "Time not set";
    const [hours, minutes] = meeting.time.split(":").map(Number);
    if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return "Time not set";
    const date = new Date(); date.setHours(hours, minutes, 0, 0);
    return new Intl.DateTimeFormat(undefined, { hour:"numeric", minute:"2-digit" }).format(date);
  }
  function formatDay(value) {
    if (!value) return "Date not set";
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { weekday:"short", month:"short", day:"numeric", year:"numeric" }).format(date);
  }
  function meetings() {
    const state = loadState();
    if (!state) return [];
    state.meetings = Array.isArray(state.meetings) ? state.meetings : [];
    return state.meetings;
  }

  function renderMeetings() {
    const holder = $("#meetingList"); if (!holder) return;
    const all = meetings();
    const query = $("#meetingSearch")?.value.trim().toLocaleLowerCase() || "";
    const filter = $("#meetingFilter")?.value || "upcoming";
    const today = localToday();

    const visible = all.filter(meeting => {
      const haystack = `${meeting.title || ""} ${meeting.notes || ""} ${meeting.location || ""} ${(meeting.attendees || []).join(" ")}`.toLocaleLowerCase();
      if (query && !haystack.includes(query)) return false;
      if (filter === "upcoming" && meeting.date < today) return false;
      if (filter === "past" && meeting.date >= today) return false;
      return true;
    }).sort((a, b) => meetingTimestamp(a) - meetingTimestamp(b));

    const todayCount = all.filter(meeting => meeting.date === today).length;
    const upcomingCount = all.filter(meeting => meeting.date >= today).length;
    const summary = $("#meetingSummary");
    if (summary) {
      summary.innerHTML = `<article><span class="meeting-stat-icon">◷</span><div><b>${all.length}</b><small>Total meetings</small></div></article><article><span class="meeting-stat-icon today">●</span><div><b>${todayCount}</b><small>Today</small></div></article><article><span class="meeting-stat-icon upcoming">↗</span><div><b>${upcomingCount}</b><small>Upcoming</small></div></article>`;
    }

    holder.replaceChildren();
    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "meeting-empty";
      empty.innerHTML = `<span>◫</span><h2>${query ? "No matching meetings" : filter === "past" ? "No past meetings" : "Your calendar is clear"}</h2><p>${query ? "Try a different search." : "Schedule a meeting to add it to your team calendar."}</p>`;
      holder.append(empty);
      return;
    }

    visible.forEach(meeting => {
      const card = document.createElement("article");
      card.className = "meeting-card";
      const date = new Date(`${meeting.date}T00:00:00`);
      const day = Number.isNaN(date.getTime()) ? "—" : date.getDate();
      const month = Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(undefined, { month:"short" }).format(date);
      const actions = Array.isArray(meeting.actions) ? meeting.actions : [];
      const done = actions.filter(action => action.done).length;
      const attendees = Array.isArray(meeting.attendees) ? meeting.attendees : [];
      const stateLabel = meeting.date === today ? "TODAY" : meeting.date < today ? "PAST MEETING" : "SCHEDULED";

      card.innerHTML = `<div class="meeting-date-block"><b>${escapeHtml(day)}</b><span>${escapeHtml(month)}</span></div><div class="meeting-card-body"><div class="meeting-card-top"><div><span class="meeting-kicker">${stateLabel}</span><h2>${escapeHtml(meeting.title || "Untitled meeting")}</h2></div><div class="meeting-actions-menu"><button class="icon-btn edit-meeting" type="button" aria-label="Edit meeting">✎</button><button class="icon-btn delete-meeting" type="button" aria-label="Delete meeting">×</button></div></div><div class="meeting-details"><span>◷ ${escapeHtml(formatTime(meeting))} · ${Number(meeting.duration || 60)} min</span>${meeting.location ? `<span>⌖ ${escapeHtml(meeting.location)}</span>` : ""}</div>${meeting.notes ? `<p class="meeting-notes">${escapeHtml(meeting.notes)}</p>` : ""}${attendees.length ? `<div class="meeting-attendees"><b>Attendees</b>${attendees.map(name => `<span>${escapeHtml(name)}</span>`).join("")}</div>` : ""}<details class="meeting-followups"><summary>Action items <span>${done}/${actions.length} complete</span></summary><div class="meeting-action-list">${actions.length ? actions.map((action, index) => `<label><input type="checkbox" data-action-index="${index}" ${action.done ? "checked" : ""}><span>${escapeHtml(action.text)}</span></label>`).join("") : "<small>No follow-up actions yet.</small>"}</div></details><button class="meeting-calendar-link" type="button">View in calendar →</button></div>`;

      card.querySelector(".edit-meeting").addEventListener("click", () => openMeeting(meeting.id));
      card.querySelector(".delete-meeting").addEventListener("click", () => deleteMeeting(meeting.id));
      card.querySelectorAll("[data-action-index]").forEach(input => input.addEventListener("change", () => toggleAction(meeting.id, Number(input.dataset.actionIndex), input.checked)));
      card.querySelector(".meeting-calendar-link").addEventListener("click", () => openCalendar(meeting.date));
      holder.append(card);
    });
  }

  function ensureFormFields() {
    const form = $("#meetingForm"); if (!form) return;
    if (!$("#meetingId", form)) {
      const hidden = document.createElement("input"); hidden.type = "hidden"; hidden.id = "meetingId"; form.prepend(hidden);
    }
    if (!$("#meetingTime", form)) {
      const grid = $(".form-grid", form); if (!grid) return;
      const wrapper = document.createElement("div"); wrapper.className = "meeting-extra-fields";
      wrapper.innerHTML = `<label>Start time<input id="meetingTime" type="time"></label><label>Duration<select id="meetingDuration"><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">1 hour</option><option value="90">1.5 hours</option><option value="120">2 hours</option></select></label><label class="meeting-extra-wide">Location or link<input id="meetingLocation" maxlength="160" placeholder="Room or video call link"></label><label class="meeting-extra-wide">Attendees<input id="meetingAttendees" maxlength="300" placeholder="Names separated by commas"></label>`;
      grid.prepend(wrapper);
    }
  }
  function openMeeting(id = "") {
    ensureFormFields();
    const meeting = meetings().find(item => item.id === id);
    const form = $("#meetingForm"); if (!form) return;
    form.reset(); ensureFormFields();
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
      $("#meetingDuration").value = "60";
    }
    $("#meetingDialog").showModal();
  }

  function submitMeeting(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    const state = loadState(); if (!state) { showToast("Meeting storage is unavailable."); return; }
    state.meetings = Array.isArray(state.meetings) ? state.meetings : [];
    const id = $("#meetingId")?.value || "";
    const old = state.meetings.find(meeting => meeting.id === id);
    const actionTexts = $("#meetingActions").value.split("\n").map(text => text.trim()).filter(Boolean);
    const actions = actionTexts.map(text => {
      const existing = old?.actions?.find(action => action.text === text);
      return { id: existing?.id || uid(), text, done: existing?.done || false };
    });
    const meeting = {
      id: id || uid(), title: $("#meetingTitle").value.trim(), date: $("#meetingDate").value,
      time: $("#meetingTime").value, duration: Number($("#meetingDuration")?.value || 60),
      location: $("#meetingLocation")?.value.trim() || "",
      attendees: $("#meetingAttendees")?.value.split(",").map(name => name.trim()).filter(Boolean) || [],
      notes: $("#meetingNotes").value.trim(), actions,
      createdAt: old?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString()
    };
    if (!meeting.title || !meeting.date) { showToast("Add a meeting title and date."); return; }
    if (old) state.meetings = state.meetings.map(item => item.id === id ? meeting : item);
    else state.meetings.unshift(meeting);
    state.activities = Array.isArray(state.activities) ? state.activities : [];
    state.notifications = Array.isArray(state.notifications) ? state.notifications : [];
    const message = `${old ? "Updated" : "Scheduled"} meeting “${meeting.title}” for ${formatDay(meeting.date)}.`;
    const entry = { id: uid(), message, at: new Date().toISOString() };
    state.activities.unshift(entry); state.activities = state.activities.slice(0, 100);
    state.notifications.unshift({ ...entry, read:false }); state.notifications = state.notifications.slice(0, 100);
    if (!saveState(state)) return;
    $("#meetingDialog").close();
    renderMeetings();
    renderCalendarMeetings();
    showToast(old ? "Meeting updated" : "Meeting scheduled");
  }

  function toggleAction(meetingId, actionIndex, checked) {
    const state = loadState(); const meeting = state?.meetings.find(item => item.id === meetingId);
    if (!meeting?.actions?.[actionIndex]) return;
    meeting.actions[actionIndex].done = checked;
    saveState(state); renderMeetings();
  }
  function deleteMeeting(id) {
    const state = loadState(); const meeting = state?.meetings.find(item => item.id === id);
    if (!meeting || !confirm(`Delete “${meeting.title}”?`)) return;
    state.meetings = state.meetings.filter(item => item.id !== id);
    state.activities = Array.isArray(state.activities) ? state.activities : [];
    state.activities.unshift({ id:uid(), message:`Deleted meeting “${meeting.title}”.`, at:new Date().toISOString() });
    if (!saveState(state)) return;
    renderMeetings(); renderCalendarMeetings(); showToast("Meeting deleted");
  }

  function openCalendar(dateString) {
    const nav = document.querySelector('[data-view="calendar"]'); nav?.click();
    const stateDate = new Date(`${dateString}T00:00:00`); if (Number.isNaN(stateDate.getTime())) return;
    const target = new Intl.DateTimeFormat(undefined, { month:"long", year:"numeric" }).format(stateDate);
    const title = $("#calendarTitle")?.textContent;
    if (title && title !== target) {
      const parts = title.match(/(.+) (\d{4})$/);
      if (parts) {
        const current = new Date(`${parts[1]} 1, ${parts[2]}`);
        const delta = (stateDate.getFullYear() - current.getFullYear()) * 12 + stateDate.getMonth() - current.getMonth();
        const button = delta < 0 ? $("#prevMonth") : $("#nextMonth");
        for (let i = 0; i < Math.abs(delta) && i < 24; i++) button?.click();
      }
    }
    setTimeout(() => {
      renderCalendarMeetings();
      document.querySelector(`[data-meeting-date="${dateString}"]`)?.scrollIntoView({ behavior:"smooth", block:"center" });
    }, 50);
  }

  function renderCalendarMeetings() {
    const grid = $("#calendarGrid"), title = $("#calendarTitle");
    if (!grid || !title || !grid.children.length) return;
    grid.querySelectorAll(".calendar-meeting-event").forEach(element => element.remove());

    let displayedMonth;
    const match = title.textContent.match(/(.+) (\d{4})$/);
    if (match) displayedMonth = new Date(`${match[1]} 1, ${match[2]}`);
    else displayedMonth = new Date(title.textContent);
    if (Number.isNaN(displayedMonth.getTime())) return;

    const first = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth(), 1);
    const start = new Date(first); start.setDate(1 - first.getDay());
    meetings().forEach(meeting => {
      if (!meeting.date) return;
      const date = new Date(`${meeting.date}T00:00:00`);
      if (date.getMonth() !== displayedMonth.getMonth() || date.getFullYear() !== displayedMonth.getFullYear()) return;
      const offset = Math.round((date - start) / 86400000);
      const cell = grid.children[7 + offset]; if (!cell) return;
      cell.dataset.meetingDate = meeting.date;
      const item = document.createElement("button");
      item.type = "button"; item.className = "calendar-meeting-event";
      item.title = `${meeting.title}${meeting.time ? ` · ${formatTime(meeting)}` : ""}${meeting.location ? ` · ${meeting.location}` : ""}`;
      item.textContent = `${meeting.time ? `${formatTime(meeting)} ` : ""}${meeting.title || "Meeting"}`;
      item.addEventListener("click", () => openMeeting(meeting.id));
      cell.append(item);
    });
  }

  function init() {
    ensureFormFields();
    const form = $("#meetingForm");
    form?.addEventListener("submit", submitMeeting, true);
    $("#addMeetingBtn")?.addEventListener("click", () => openMeeting());
    $("#meetingSearch")?.addEventListener("input", renderMeetings);
    $("#meetingFilter")?.addEventListener("change", renderMeetings);

    const main = $("main");
    if (main) {
      let refreshTimer;
      new MutationObserver(() => {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => {
          if ($("#view-meetings")?.classList.contains("active")) renderMeetings();
          if ($("#view-calendar")?.classList.contains("active")) renderCalendarMeetings();
        }, 20);
      }).observe(main, { childList:true, subtree:true });
    }

    $("#meetingFilter") && renderMeetings();
  }
  init();
})();
