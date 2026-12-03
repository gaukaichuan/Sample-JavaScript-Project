(() => {
  "use strict";

  const KEYS = ["focus-advanced-v1", "focus-team-management-v1"];
  const $ = (selector, root = document) => root.querySelector(selector);

  function loadState() {
    for (const key of KEYS) {
      try {
        const state = JSON.parse(localStorage.getItem(key) || "null");
        if (state && Array.isArray(state.meetings)) return { state, key };
      } catch (_error) {}
    }
    return null;
  }

  function saveState(key, state) {
    try { localStorage.setItem(key, JSON.stringify(state)); return true; }
    catch (_error) { return false; }
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
  }

  function localToday() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  function formatDate(value) {
    if (!value) return "Date not set";
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, {
      weekday: "short", month: "short", day: "numeric", year: "numeric"
    }).format(date);
  }

  function formatTime(meeting) {
    if (!meeting.time) return "Time not set";
    const [hour, minute] = meeting.time.split(":").map(Number);
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return "Time not set";
    const date = new Date(); date.setHours(hour, minute, 0, 0);
    return new Intl.DateTimeFormat(undefined, { hour:"numeric", minute:"2-digit" }).format(date);
  }

  function normalizeMeetings(state) {
    return (state.meetings || []).map(meeting => ({
      id: meeting.id || `${meeting.date || ""}-${meeting.title || "meeting"}`,
      title: meeting.title || "Untitled meeting",
      date: meeting.date || meeting.startDate || "",
      time: meeting.time || meeting.startTime || "",
      duration: Number(meeting.duration || 60),
      location: meeting.location || meeting.link || "",
      attendees: Array.isArray(meeting.attendees) ? meeting.attendees : typeof meeting.attendees === "string" ? meeting.attendees.split(",").map(value => value.trim()).filter(Boolean) : [],
      notes: meeting.notes || meeting.description || "",
      actions: Array.isArray(meeting.actions) ? meeting.actions.map((action, index) => typeof action === "string" ? { text: action, done: false, id: `action-${index}` } : { text: action.text || "", done: Boolean(action.done), id: action.id || `action-${index}` }) : []
    }));
  }

  function renderMeetingDetails() {
    const holder = $("#meetingList");
    if (!holder) return;

    const found = loadState();
    if (!found) return;

    const today = localToday();
    const query = $("#meetingSearch")?.value?.trim().toLowerCase() || "";
    const filter = $("#meetingFilter")?.value || "all";
    const meetings = normalizeMeetings(found.state).filter(meeting => {
      const search = `${meeting.title} ${meeting.notes} ${meeting.location} ${meeting.attendees.join(" ")}`.toLowerCase();
      if (query && !search.includes(query)) return false;
      if (filter === "upcoming" && meeting.date && meeting.date < today) return false;
      if (filter === "past" && (!meeting.date || meeting.date >= today)) return false;
      return true;
    }).sort((a, b) => `${a.date}T${a.time || "09:00"}`.localeCompare(`${b.date}T${b.time || "09:00"}`));

    holder.replaceChildren();

    const summary = $("#meetingSummary");
    if (summary) {
      const all = normalizeMeetings(found.state);
      summary.innerHTML = `<article><span class="meeting-stat-icon">◷</span><div><b>${all.length}</b><small>Total meetings</small></div></article><article><span class="meeting-stat-icon today">●</span><div><b>${all.filter(meeting => meeting.date === today).length}</b><small>Today</small></div></article><article><span class="meeting-stat-icon upcoming">↗</span><div><b>${all.filter(meeting => meeting.date >= today).length}</b><small>Upcoming</small></div></article>`;
    }

    if (!meetings.length) {
      const empty = document.createElement("div");
      empty.className = "meeting-empty";
      empty.innerHTML = `<span>◫</span><h2>${query ? "No matching meetings" : "No meetings to show"}</h2><p>Schedule a meeting or adjust the filter.</p>`;
      holder.append(empty);
      return;
    }

    meetings.forEach(meeting => {
      const card = document.createElement("article");
      card.className = "meeting-card";
      const date = meeting.date ? new Date(`${meeting.date}T00:00:00`) : null;
      const month = date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat(undefined, { month:"short" }).format(date) : "";
      const day = date && !Number.isNaN(date.getTime()) ? date.getDate() : "—";
      const status = meeting.date === today ? "TODAY" : meeting.date < today ? "PAST MEETING" : "SCHEDULED";
      const complete = meeting.actions.filter(action => action.done).length;

      card.innerHTML = `
        <div class="meeting-date-block"><b>${esc(day)}</b><span>${esc(month)}</span></div>
        <div class="meeting-card-body">
          <div class="meeting-card-top">
            <div><span class="meeting-kicker">${status}</span><h2>${esc(meeting.title)}</h2></div>
            <div class="meeting-actions-menu">
              <button class="icon-btn meeting-edit" type="button" aria-label="Edit meeting">✎</button>
              <button class="icon-btn meeting-delete" type="button" aria-label="Delete meeting">×</button>
            </div>
          </div>
          <div class="meeting-details">
            <span>◷ ${esc(formatTime(meeting))} · ${meeting.duration} min</span>
            ${meeting.location ? `<span>⌖ ${esc(meeting.location)}</span>` : ""}
          </div>
          ${meeting.notes ? `<p class="meeting-notes">${esc(meeting.notes)}</p>` : ""}
          ${meeting.attendees.length ? `<div class="meeting-attendees"><b>Attendees</b>${meeting.attendees.map(name => `<span>${esc(name)}</span>`).join("")}</div>` : ""}
          <details class="meeting-followups">
            <summary>Action items <span>${complete}/${meeting.actions.length} complete</span></summary>
            <div class="meeting-action-list">
              ${meeting.actions.length ? meeting.actions.map((action, index) => `<label><input type="checkbox" data-action-index="${index}" ${action.done ? "checked" : ""}><span>${esc(action.text)}</span></label>`).join("") : "<small>No follow-up actions yet.</small>"}
            </div>
          </details>
          <button class="meeting-calendar-link" type="button">View in calendar →</button>
        </div>`;

      card.querySelector(".meeting-edit")?.addEventListener("click", () => openEditor(found, meeting));
      card.querySelector(".meeting-delete")?.addEventListener("click", () => deleteMeeting(found, meeting));
      card.querySelectorAll("[data-action-index]").forEach(input => input.addEventListener("change", () => {
        const stateMeeting = found.state.meetings.find(item => (item.id || `${item.date || ""}-${item.title || "meeting"}`) === meeting.id);
        if (!stateMeeting) return;
        stateMeeting.actions = Array.isArray(stateMeeting.actions) ? stateMeeting.actions : [];
        const action = normalizeMeetings({ meetings: [stateMeeting] })[0].actions[Number(input.dataset.actionIndex)];
        const originalActionIndex = Number(input.dataset.actionIndex);
        if (typeof stateMeeting.actions[originalActionIndex] === "string") {
          stateMeeting.actions[originalActionIndex] = { text: stateMeeting.actions[originalActionIndex], done: input.checked };
        } else if (stateMeeting.actions[originalActionIndex]) {
          stateMeeting.actions[originalActionIndex].done = input.checked;
        }
        saveState(found.key, found.state);
        renderMeetingDetails();
      }));
      card.querySelector(".meeting-calendar-link")?.addEventListener("click", () => openCalendar(meeting.date));
      holder.append(card);
    });
  }

  function ensureEditorFields() {
    const form = $("#meetingForm");
    if (!form) return;
    if (!$("#meetingId", form)) {
      const hidden = document.createElement("input"); hidden.type = "hidden"; hidden.id = "meetingId"; form.prepend(hidden);
    }
    if (!$("#meetingTime", form)) {
      const grid = $(".form-grid", form); if (!grid) return;
      const wrapper = document.createElement("div"); wrapper.className = "meeting-extra-fields";
      wrapper.innerHTML = `<label>Start time<input id="meetingTime" type="time"></label><label>Duration<select id="meetingDuration"><option value="15">15 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60" selected>1 hour</option><option value="90">1.5 hours</option><option value="120">2 hours</option></select></label><label class="meeting-extra-wide">Location or link<input id="meetingLocation" maxlength="160"></label><label class="meeting-extra-wide">Attendees<input id="meetingAttendees" maxlength="300" placeholder="Names separated by commas"></label>`;
      grid.prepend(wrapper);
    }
  }

  function openEditor(found, meeting) {
    ensureEditorFields();
    const form = $("#meetingForm"); if (!form) return;
    form.reset(); ensureEditorFields();
    $("#meetingId").value = meeting.id;
    $("#meetingDialogTitle").textContent = "Edit meeting";
    $("#saveMeetingBtn").textContent = "Save changes";
    $("#meetingTitle").value = meeting.title;
    $("#meetingDate").value = meeting.date;
    $("#meetingTime").value = meeting.time;
    $("#meetingDuration").value = String(meeting.duration || 60);
    $("#meetingLocation").value = meeting.location;
    $("#meetingAttendees").value = meeting.attendees.join(", ");
    $("#meetingNotes").value = meeting.notes;
    $("#meetingActions").value = meeting.actions.map(action => action.text).join("\n");
    $("#meetingDialog")?.showModal();
  }

  function deleteMeeting(found, meeting) {
    if (!confirm(`Delete “${meeting.title}”?`)) return;
    found.state.meetings = found.state.meetings.filter(item => (item.id || `${item.date || ""}-${item.title || "meeting"}`) !== meeting.id);
    saveState(found.key, found.state);
    renderMeetingDetails();
  }

  function openCalendar(dateString) {
    const nav = $("[data-view='calendar']"); nav?.click();
    if (!dateString) return;
    const date = new Date(`${dateString}T00:00:00`);
    if (Number.isNaN(date.getTime())) return;
    setTimeout(() => {
      const target = new Intl.DateTimeFormat(undefined, { month:"long", year:"numeric" }).format(date);
      const title = $("#calendarTitle")?.textContent || "";
      if (title !== target) {
        const [monthName, yearText] = title.split(/\s+(?=\d{4}$)/);
        const current = new Date(`${monthName} 1, ${yearText}`);
        if (!Number.isNaN(current.getTime())) {
          const delta = (date.getFullYear() - current.getFullYear()) * 12 + date.getMonth() - current.getMonth();
          const button = delta < 0 ? $("#prevMonth") : $("#nextMonth");
          for (let i = 0; i < Math.min(Math.abs(delta), 24); i++) button?.click();
        }
      }
    }, 30);
  }

  function init() {
    ensureEditorFields();
    $("#meetingSearch")?.addEventListener("input", renderMeetingDetails);
    $("#meetingFilter")?.addEventListener("change", renderMeetingDetails);

    const meetingList = $("#meetingList");
    if (meetingList) {
      const observer = new MutationObserver(() => renderMeetingDetails());
      observer.observe(meetingList, { childList:true, subtree:true });
    }

    setTimeout(renderMeetingDetails, 50);
  }

  init();
})();
