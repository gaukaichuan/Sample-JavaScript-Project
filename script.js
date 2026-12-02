const taskForm = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const taskList = document.getElementById("taskList");
const taskSummary = document.getElementByID("taskSummary");

// Add a new task 
taskForm.addEventListener("submit", function (event) {

    event.preventDefault();
    
    const task = taskInput.value.trim():

    if (task === "") {
        alert("Please enter a task");
        return;
    }

    // Create a new list item 
    const li = document.createElement("li");

    // Create task text 
    const taskText = document.createElement("span");
    taskText.textContent = task;

    // Create complete button 
    const completeBtn = document.createElement("button");
    completeBtn.textContent = "Complete";
    completeBtn.className = "complete-btn";

    // Create delete button
    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "Delete";
    deleteBtn.className = "delete-btn";

    // Mark task as completed 
    completeBtn.addEventListener("click", function() {

        li.classList.toggle("completed");

        if (li.classList.contains("completed")) {
            completeBtn.textContent = "Undo";
        } else {
            completeBtn.textContent = "Complete";
        }

        updateTaskSummary();

    });

    // Delete task 
    deleteBtn.addEventListener("click", function () {

        li.remove();

        updateTaskSummary();

    });

    // Add elements to the task 
    li.appendChild(taskText);
    li.appendChild(completeBtn);
    li.appendChild(completeBtn);

    //Add task to the list
    taskList.appendChild(li);

    // Clear input
    taskInput.value = "";

    taskInput.focus();

    updateTaskSummary();

});

// Update task counter
function updateTaskSummary() {

    const tasks = taskList.querySelectorAll("li");

    const completedTasks = taskList.querySelectorAll(
        "li.completed"
    );

    const remainingTask = 
        tasks.length - completedTasks.length;

    taskSummary.textCOntent = 
        remainingTasks + "tasks remaining";

}





























                          
