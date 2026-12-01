const addBtn = document.getElementById("addBtn");
const taskList = document.getElementById("taskList");

addBtn.addEventListener("click", function () {

    const task = taskInput.value;

    if  (task === "") {
        alert("Please enter a task");
        return;
    }

    const li = document.createElement("li");

    li.textContext = task;

    li.addEventListener("click", function () {
      li.remove();
    });

    taskList.appendChild(li);

    taskInput.value = "";
});
  
