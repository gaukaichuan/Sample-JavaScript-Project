(() => {
    "use strict";

    const STORAGE_KEY = "focus-productivity-tasks-v1";
    const THEME_KEY = "focus-productivity-theme-v1";
    const CATEGORIES = ["Work", "Personal", "Study", "Projects", "Others"];
    const PRIORITIES = ["high", "medium", "low"];
    const $ = (selector) => document.querySelector(selector);

    const els = {
        taskForm: $("#taskForm"), taskInput: $("#taskInput"), taskDescription: $("#taskDescription"),
        taskPriority: $("#taskPriority"), taskCategory: $("#taskCategory"), taskDueDate: $("#taskDueDate"),
        taskDialog: $("#taskDialog"), dialogTitle: $("#dialogTitle"), saveTaskBtn: $("#saveTaskBtn"),
        taskList: $("#taskList"), emptyState: $("#emptyState"), categoryNav: $("#categoryNav"),
        searchInput: $("#searchInput"), statusFilter: $("#statusFilter"), priorityFilter: $("#priorityFilter"), dueFilter: $("#dueFilter"),
        toast: $("#toast"), toastMessage: $("#toastMessage"), undoDeleteBtn: $("#undoDeleteBtn")
    };

    let tasks = loadTasks();
    let currentView = "dashboard";
    let selectedCategory = null;
    let editingId = null;
    let deletedTask = null;
    let toastTimer;

    function loadTasks() {
        try {
            const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
            if (!Array.isArray(parsed)) return [];
            return parsed.filter((task) => task && typeof task.id === "string" && typeof task.text === "string")
                .map((task) => ({
                    id: task.id,
                    text: task.text.slice(0, 120),
                    description: typeof task.description === "string" ? task.description.slice(0, 500) : "",
                    completed: task.completed === true,
                    priority: PRIORITIES.includes(task.priority) ? task.priority : "medium",
                    category: CATEGORIES.includes(task.category) ? task.category : "Others",
                    dueDate: typeof task.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate) ? task.dueDate : "",
                    createdAt: typeof task.createdAt === "string" ? task.createdAt : new Date().toISOString()
                }));
        } catch (_error) {
            return [];
        }
    }

    function saveTasks() {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)); }
        catch (_error) { showToast("Could not save changes in this browser."); }
    }

    function todayString() {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    }

    function dateLabel(dateString) {
        if (!dateString) return "No due date";
        const date = new Date(`${dateString}T00:00:00`);
        if (Number.isNaN(date.getTime())) return "No due date";
        const today = todayString();
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const tomorrowString = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
        if (dateString === today) return "Today";
        if (dateString === tomorrowString) return "Tomorrow";
        return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: date.getFullYear() === new Date().getFullYear() ? undefined : "numeric" }).format(date);
    }

    function isOverdue(task) { return !task.completed && task.dueDate && task.dueDate < todayString(); }

    function updateDashboard() {
        const total = tasks.length;
        const completed = tasks.filter((task) => task.completed).length;
        const pending = total - completed;
        const overdue = tasks.filter(isOverdue).length;
        const percent = total ? Math.round((completed / total) * 100) : 0;
        $("#statTotal").textContent = total;
        $("#statCompleted").textContent = completed;
        $("#statPending").textContent = pending;
        $("#statOverdue").textContent = overdue;
        $("#progressPercent").textContent = `${percent}%`;
        $("#progressBar").style.width = `${percent}%`;
        $("#progressText").textContent = total ? `${completed} of ${total} tasks completed. Keep your momentum going.` : "A fresh start. Add a task to get going.";
        $("#allCount").textContent = pending;
        $("#todayCount").textContent = tasks.filter((task) => !task.completed && task.dueDate === todayString()).length;
        $("#dateHeading").textContent = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date()).toUpperCase();
    }

    function buildCategoryNav() {
        els.categoryNav.replaceChildren();
        CATEGORIES.forEach((category) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "nav-item category-item";
            button.dataset.category = category;
            const dot = document.createElement("span");
            dot.className = `category-dot dot-${category.toLowerCase()}`;
            const label = document.createElement("span");
            label.textContent = category;
            const count = document.createElement("span");
            count.className = "nav-count";
            count.textContent = tasks.filter((task) => !task.completed && task.category === category).length;
            button.append(dot, label, count);
            button.addEventListener("click", () => {
                currentView = "category";
                selectedCategory = category;
                setActiveNav();
                render();
            });
            els.categoryNav.append(button);
        });
    }

    function setActiveNav() {
        document.querySelectorAll(".main-nav .nav-item").forEach((button) => {
            button.classList.toggle("active", button.dataset.view === currentView && !selectedCategory);
        });
        document.querySelectorAll(".category-item").forEach((button) => {
            button.classList.toggle("active", button.dataset.category === selectedCategory);
        });
    }

    function getVisibleTasks() {
        const query = els.searchInput.value.trim().toLocaleLowerCase();
        return tasks.filter((task) => {
            if (currentView === "today" && (task.completed || task.dueDate !== todayString())) return false;
            if (currentView === "upcoming" && (task.completed || !task.dueDate || task.dueDate <= todayString())) return false;
            if (currentView === "completed" && !task.completed) return false;
            if (currentView === "category" && task.category !== selectedCategory) return false;
            if (currentView === "dashboard" && task.completed) return false;
            if (els.statusFilter.value === "pending" && task.completed) return false;
            if (els.statusFilter.value === "completed" && !task.completed) return false;
            if (els.priorityFilter.value !== "all" && task.priority !== els.priorityFilter.value) return false;
            if (els.dueFilter.value === "today" && task.dueDate !== todayString()) return false;
            if (els.dueFilter.value === "upcoming" && (!task.dueDate || task.dueDate <= todayString())) return false;
            if (els.dueFilter.value === "overdue" && !isOverdue(task)) return false;
            if (els.dueFilter.value === "no-date" && task.dueDate) return false;
            if (query && !`${task.text} ${task.description} ${task.category} ${task.priority}`.toLocaleLowerCase().includes(query)) return false;
            return true;
        }).sort((a, b) => {
            if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed);
            const priorityOrder = { high: 0, medium: 1, low: 2 };
            if (priorityOrder[a.priority] !== priorityOrder[b.priority]) return priorityOrder[a.priority] - priorityOrder[b.priority];
            if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
            if (a.dueDate) return -1;
            if (b.dueDate) return 1;
            return b.createdAt.localeCompare(a.createdAt);
        });
    }

    function createTaskCard(task) {
        const card = document.createElement("article");
        card.className = `task-card${task.completed ? " is-completed" : ""}${isOverdue(task) ? " is-overdue" : ""}`;
        const check = document.createElement("button");
        check.type = "button";
        check.className = "task-check";
        check.textContent = task.completed ? "✓" : "";
        check.setAttribute("aria-label", task.completed ? `Mark ${task.text} as pending` : `Complete ${task.text}`);
        check.setAttribute("aria-pressed", String(task.completed));
        check.addEventListener("click", () => toggleTask(task.id));

        const body = document.createElement("div");
        body.className = "task-main";
        const title = document.createElement("h3");
        title.textContent = task.text;
        body.append(title);
        if (task.description) {
            const description = document.createElement("p");
            description.className = "task-description";
            description.textContent = task.description;
            body.append(description);
        }
        const metadata = document.createElement("div");
        metadata.className = "task-meta";
        const category = document.createElement("span");
        category.className = "category-chip";
        category.textContent = task.category;
        const priority = document.createElement("span");
        priority.className = `priority-chip priority-${task.priority}`;
        priority.textContent = `${task.priority[0].toUpperCase()}${task.priority.slice(1)} priority`;
        const due = document.createElement("span");
        due.className = `due-chip${isOverdue(task) ? " overdue" : ""}`;
        due.textContent = `${isOverdue(task) ? "Overdue · " : "Due · "}${dateLabel(task.dueDate)}`;
        metadata.append(category, priority, due);
        body.append(metadata);

        const actions = document.createElement("div");
        actions.className = "task-actions";
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "icon-button";
        edit.textContent = "✎";
        edit.setAttribute("aria-label", `Edit ${task.text}`);
        edit.addEventListener("click", () => openEditor(task));
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "icon-button delete-icon";
        remove.textContent = "×";
        remove.setAttribute("aria-label", `Delete ${task.text}`);
        remove.addEventListener("click", () => deleteTask(task.id));
        actions.append(edit, remove);
        card.append(check, body, actions);
        return card;
    }

    function render() {
        updateDashboard();
        buildCategoryNav();
        setActiveNav();
        const labels = {
            dashboard: ["Your tasks", "Stay focused on what matters today."],
            all: ["All tasks", "Everything you need to keep moving."],
            today: ["Due today", "Make today a little more intentional."],
            upcoming: ["Coming up", "A look at what’s on the horizon."],
            completed: ["Completed", "Take a moment to appreciate your progress."],
            category: [selectedCategory || "Category", `Tasks filed under ${selectedCategory || "this category"}.`]
        };
        const [title, subtitle] = labels[currentView];
        $("#listTitle").textContent = title;
        $("#listDescription").textContent = subtitle;
        $("#breadcrumbCurrent").textContent = selectedCategory || title;
        const visible = getVisibleTasks();
        els.taskList.replaceChildren(...visible.map(createTaskCard));
        $("#visibleCount").textContent = `${visible.length} ${visible.length === 1 ? "task" : "tasks"}`;
        els.emptyState.hidden = visible.length > 0;
    }

    function openEditor(task = null) {
        editingId = task ? task.id : null;
        els.dialogTitle.textContent = task ? "Edit task" : "Create a task";
        els.saveTaskBtn.textContent = task ? "Save changes" : "Add task";
        els.taskInput.value = task?.text || "";
        els.taskDescription.value = task?.description || "";
        els.taskPriority.value = task?.priority || "medium";
        els.taskCategory.value = task?.category || "Work";
        els.taskDueDate.value = task?.dueDate || "";
        $("#formError").hidden = true;
        els.taskDialog.showModal();
        requestAnimationFrame(() => els.taskInput.focus());
    }

    function closeEditor() { els.taskDialog.close(); editingId = null; }

    function saveTask(event) {
        event.preventDefault();
        const text = els.taskInput.value.trim();
        if (!text) {
            $("#formError").textContent = "Please enter a task name.";
            $("#formError").hidden = false;
            els.taskInput.focus();
            return;
        }
        const values = {
            text,
            description: els.taskDescription.value.trim(),
            priority: PRIORITIES.includes(els.taskPriority.value) ? els.taskPriority.value : "medium",
            category: CATEGORIES.includes(els.taskCategory.value) ? els.taskCategory.value : "Others",
            dueDate: els.taskDueDate.value
        };
        if (editingId) tasks = tasks.map((task) => task.id === editingId ? { ...task, ...values } : task);
        else tasks.unshift({ id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`, ...values, completed: false, createdAt: new Date().toISOString() });
        saveTasks();
        closeEditor();
        render();
        showToast(editingId ? "Task updated" : "Task added");
    }

    function toggleTask(id) {
        tasks = tasks.map((task) => task.id === id ? { ...task, completed: !task.completed } : task);
        saveTasks(); render();
    }

    function deleteTask(id) {
        deletedTask = tasks.find((task) => task.id === id) || null;
        tasks = tasks.filter((task) => task.id !== id);
        saveTasks(); render();
        showToast("Task deleted", true);
    }

    function showToast(message, canUndo = false) {
        window.clearTimeout(toastTimer);
        els.toastMessage.textContent = message;
        els.undoDeleteBtn.hidden = !canUndo;
        els.toast.classList.add("show");
        toastTimer = window.setTimeout(() => els.toast.classList.remove("show"), 3500);
    }

    function exportJson() {
        downloadFile("focus-tasks.json", JSON.stringify(tasks, null, 2), "application/json");
        showToast("Tasks exported as JSON");
    }

    function downloadFile(name, content, type) {
        const url = URL.createObjectURL(new Blob([content], { type }));
        const link = document.createElement("a");
        link.href = url; link.download = name; link.click();
        URL.revokeObjectURL(url);
    }

    function importJson(file) {
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = JSON.parse(String(reader.result));
                if (!Array.isArray(parsed)) throw new Error("Expected a JSON array");
                const imported = parsed.filter((task) => task && typeof task.text === "string" && task.text.trim()).map((task) => ({
                    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
                    text: task.text.trim().slice(0, 120),
                    description: typeof task.description === "string" ? task.description.slice(0, 500) : "",
                    completed: task.completed === true,
                    priority: PRIORITIES.includes(task.priority) ? task.priority : "medium",
                    category: CATEGORIES.includes(task.category) ? task.category : "Others",
                    dueDate: typeof task.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate) ? task.dueDate : "",
                    createdAt: new Date().toISOString()
                }));
                tasks = [...imported, ...tasks]; saveTasks(); render(); showToast(`Imported ${imported.length} tasks`);
            } catch (_error) { showToast("Could not import that JSON file."); }
            $("#importFile").value = "";
        };
        reader.readAsText(file);
    }

    document.querySelectorAll(".main-nav [data-view]").forEach((button) => button.addEventListener("click", () => {
        currentView = button.dataset.view; selectedCategory = null; render();
    }));
    [els.searchInput, els.statusFilter, els.priorityFilter, els.dueFilter].forEach((control) => control.addEventListener("input", render));
    $("#focusAddBtn").addEventListener("click", () => openEditor());
    $("#emptyAddBtn").addEventListener("click", () => openEditor());
    $("#cancelTaskBtn").addEventListener("click", closeEditor);
    $("#closeDialogBtn").addEventListener("click", closeEditor);
    els.taskForm.addEventListener("submit", saveTask);
    els.taskDialog.addEventListener("click", (event) => { if (event.target === els.taskDialog) closeEditor(); });
    $("#exportBtn").addEventListener("click", exportJson);
    $("#importBtn").addEventListener("click", () => $("#importFile").click());
    $("#importFile").addEventListener("change", (event) => { if (event.target.files?.[0]) importJson(event.target.files[0]); });
    els.undoDeleteBtn.addEventListener("click", () => {
        if (!deletedTask) return;
        tasks.unshift(deletedTask); deletedTask = null; saveTasks(); render();
        els.toast.classList.remove("show");
    });

    const themeToggle = $("#themeToggle");
    function applyTheme(theme) {
        document.documentElement.dataset.theme = theme;
        $("#themeLabel").textContent = theme === "dark" ? "Light mode" : "Dark mode";
        try { localStorage.setItem(THEME_KEY, theme); } catch (_error) { /* storage optional */ }
    }
    try { applyTheme(localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light"); }
    catch (_error) { applyTheme("light"); }
    themeToggle.addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));

    render();
})();
