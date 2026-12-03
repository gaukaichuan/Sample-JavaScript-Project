const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const taskList = document.getElementById("taskList");
const taskSummary = document.getElementById("taskSummary");
const clearCompletedBtn = document.getElementById("clearCompletedBtn");
const emptyState = document.getElementById("emptyState");

const STORAGE_KEY = "sample-todo-tasks";
let tasks = loadTasks();

function loadTasks() {
    try {
        const savedTasks = JSON.parse(localStorage.getItem(STORAGE_KEY));
        if (!Array.isArray(savedTasks)) return [];

        return savedTasks.filter((task) =>
            task &&
            typeof task.id === "string" &&
            typeof task.text === "string" &&
            typeof task.completed === "boolean"
        );
    } catch (_error) {
        return [];
    }
}

function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (_error) {
        // The app remains usable when browser storage is unavailable.
    }
}

function createTaskElement(task) {
    const item = document.createElement("li");
    item.dataset.id = task.id;
    item.classList.toggle("completed", task.completed);

    const toggleButton = document.createElement("button");
    toggleButton.type = "button";
    toggleButton.className = "toggle-btn";
    toggleButton.textContent = task.completed ? "✓" : "";
    toggleButton.setAttribute("aria-label", task.completed
        ? `Mark ${task.text} as incomplete`
        : `Mark ${task.text} as complete`);
    toggleButton.setAttribute("aria-pressed", String(task.completed));

    const taskText = document.createElement("span");
    taskText.className = "task-text";
    taskText.textContent = task.text;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-btn";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", `Delete ${task.text}`);

    toggleButton.addEventListener("click", () => toggleTask(task.id));
    deleteButton.addEventListener("click", () => deleteTask(task.id));

    item.append(toggleButton, taskText, deleteButton);
    return item;
}

function renderTasks() {
    taskList.replaceChildren(...tasks.map(createTaskElement));

    const remaining = tasks.filter((task) => !task.completed).length;
    const completed = tasks.length - remaining;

    taskSummary.textContent = remaining === 1
        ? "1 task remaining"
        : `${remaining} tasks remaining`;

    emptyState.hidden = tasks.length !== 0;
    clearCompletedBtn.hidden = completed === 0;
}

function addTask(text) {
    tasks.push({
        id: globalThis.crypto?.randomUUID
            ? globalThis.crypto.randomUUID()
            : `${Date.now()}-${Math.random()}`,
        text,
        completed: false
    });
    saveTasks();
    renderTasks();
}

function toggleTask(id) {
    tasks = tasks.map((task) => task.id === id
        ? { ...task, completed: !task.completed }
        : task);
    saveTasks();
    renderTasks();
}

function deleteTask(id) {
    tasks = tasks.filter((task) => task.id !== id);
    saveTasks();
    renderTasks();
}

taskForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = taskInput.value.trim();

    if (!text) {
        taskInput.setCustomValidity("Please enter a task.");
        taskInput.reportValidity();
        return;
    }

    addTask(text);
    taskInput.setCustomValidity("");
    taskInput.value = "";
    taskInput.focus();
});

taskInput.addEventListener("input", () => {
    taskInput.setCustomValidity("");
});

clearCompletedBtn.addEventListener("click", () => {
    tasks = tasks.filter((task) => !task.completed);
    saveTasks();
    renderTasks();
});

renderTasks();
