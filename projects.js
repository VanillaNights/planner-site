const projectsStorageKey = "planner-projects";
const projectSelect = document.getElementById("project-select");
const projectForm = document.getElementById("project-form");
const projectNameInput = document.getElementById("project-name");
const projectPlanningTypeSelect = document.getElementById("project-planning-type");
const projectDescriptionInput = document.getElementById("project-description");
const projectHueInput = document.getElementById("project-hue");
const projectColorSwatch = document.getElementById("project-color-swatch");
const saveProjectButton = document.getElementById("save-project-button");
const targetForm = document.getElementById("target-form");
const targetDateInput = document.getElementById("target-date");
const targetPageFromInput = document.getElementById("target-page-from");
const targetPageToInput = document.getElementById("target-page-to");
const targetPageFields = document.getElementById("target-page-fields");
const targetFocusInput = document.getElementById("target-focus");
const targetFocusLabel = document.getElementById("target-focus-label");
const targetHeading = document.getElementById("target-heading");
const targetDescription = document.getElementById("target-description");
const saveTargetButton = document.getElementById("save-target-button");
const targetStatus = document.getElementById("target-status");
const historyList = document.getElementById("project-history");
const historySummary = document.getElementById("history-summary");
const projectsStatus = document.getElementById("projects-status");
let projects = [];
let selectedProjectId = null;

function localDateKey(date) {
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

function isProjectList(value) {
    return Array.isArray(value) && value.every(project =>
        project &&
        typeof project.id === "string" &&
        typeof project.name === "string" &&
        typeof project.description === "string" &&
        Number.isInteger(project.hue) &&
        project.hue >= 0 &&
        project.hue <= 359 &&
        (
            typeof project.planningType === "undefined" ||
            ["reading", "course", "build"].includes(project.planningType)
        ) &&
        (
            typeof project.targets === "undefined" ||
            (
                project.targets &&
                typeof project.targets === "object" &&
                !Array.isArray(project.targets) &&
                Object.values(project.targets).every(target =>
                    target &&
                    (
                        (
                            Number.isInteger(target.fromPage) &&
                            target.fromPage > 0 &&
                            Number.isInteger(target.toPage) &&
                            target.toPage >= target.fromPage
                        ) ||
                        (
                            typeof target.fromPage === "undefined" &&
                            typeof target.toPage === "undefined"
                        )
                    ) &&
                    (typeof target.focus === "undefined" || typeof target.focus === "string")
                )
            )
        )
    );
}

function readProjects() {
    const saved = localStorage.getItem(projectsStorageKey);
    if (saved === null) {
        return [];
    }

    const parsed = JSON.parse(saved);
    if (!isProjectList(parsed)) {
        throw new Error("Saved project data has an invalid format.");
    }

    return parsed.map(project => ({
        ...project,
        planningType: project.planningType || "reading",
        targets: project.targets || {}
    }));
}

function saveProjects() {
    localStorage.setItem(projectsStorageKey, JSON.stringify(projects));
}

function setProjectStatus(message, isError) {
    projectsStatus.textContent = message;
    projectsStatus.classList.toggle("is-error", isError);
}

function setHuePreview() {
    const hue = Number(projectHueInput.value);
    projectColorSwatch.style.setProperty("--project-hue", hue);
    projectColorSwatch.setAttribute("aria-label", `Selected hue ${hue}`);
}

function renderProjectOptions() {
    const previousSelection = selectedProjectId;
    projectSelect.replaceChildren();

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = projects.length ? "Select a project..." : "No projects yet";
    projectSelect.appendChild(placeholder);

    projects
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .forEach(project => {
            const option = document.createElement("option");
            option.value = project.id;
            option.textContent = project.name;
            projectSelect.appendChild(option);
        });

    selectedProjectId = projects.some(project => project.id === previousSelection)
        ? previousSelection
        : null;
    projectSelect.value = selectedProjectId || "";
    renderSelectedProject();
}

function renderSelectedProject() {
    const project = projects.find(item => item.id === selectedProjectId);
    projectNameInput.value = project ? project.name : "";
    projectPlanningTypeSelect.value = project ? project.planningType : "reading";
    projectDescriptionInput.value = project ? project.description : "";
    projectHueInput.value = project ? project.hue : 245;
    saveProjectButton.textContent = project ? "Save changes" : "Create project";
    setHuePreview();

    const hasProject = Boolean(project);
    saveTargetButton.disabled = !hasProject;
    targetDateInput.disabled = !hasProject;
    targetPageFromInput.disabled = !hasProject;
    targetPageToInput.disabled = !hasProject;
    targetFocusInput.disabled = !hasProject;
    renderTargetForDate();
    renderProjectHistory();
}

function renderTargetForDate() {
    const project = projects.find(item => item.id === selectedProjectId);
    const target = project && project.targets[targetDateInput.value];
    const planningType = project ? projectPlanningTypeSelect.value : "reading";
    const isReading = planningType === "reading";

    targetPageFields.hidden = !project || !isReading;
    targetHeading.textContent = isReading ? "Daily reading target" : "Daily target";
    saveTargetButton.textContent = isReading ? "Save page target" : "Save daily target";
    targetDescription.textContent = isReading
        ? "Set the page range you want to cover on this date."
        : planningType === "course"
            ? "Set a lesson, module, or course milestone for this date."
            : "Set a build milestone or objective for this date.";
    targetFocusLabel.textContent = isReading
        ? "Reading focus (optional)"
        : planningType === "course"
            ? "Lesson or module target"
            : "Milestone or objective";
    targetFocusInput.placeholder = isReading
        ? "e.g. Routing fundamentals"
        : planningType === "course"
            ? "e.g. Finish lessons 4-6 on subnetting"
            : "e.g. Build the project settings screen";

    targetPageFromInput.value = isReading && target && target.fromPage ? target.fromPage : "";
    targetPageToInput.value = isReading && target && target.toPage ? target.toPage : "";
    targetFocusInput.value = target && target.focus ? target.focus : "";
    targetPageFromInput.setCustomValidity("");
    targetPageToInput.setCustomValidity("");
    targetFocusInput.setCustomValidity("");
    targetStatus.textContent = target && (isReading ? target.fromPage && target.toPage : target.focus)
        ? isReading
            ? `Target saved: pages ${target.fromPage}-${target.toPage}${target.focus ? ` · ${target.focus}` : ""}.`
            : `Target saved: ${target.focus}.`
        : project
            ? "No target saved for this date yet."
            : "Create or select a project to set a target.";
}

function createEmptyHistoryMessage(message) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "planner-empty";
    emptyItem.textContent = message;
    historyList.appendChild(emptyItem);
}

function readProjectSessions(projectId) {
    const sessions = [];
    const keyPattern = /^planner-day:(\d{4}-\d{2}-\d{2})$/;

    for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        const match = key && key.match(keyPattern);
        if (!match) {
            continue;
        }

        try {
            const dayData = JSON.parse(localStorage.getItem(key));
            if (!dayData || !Array.isArray(dayData.studySessions)) {
                continue;
            }
            dayData.studySessions.forEach(session => {
                if (
                    session &&
                    session.projectId === projectId &&
                    typeof session.startTime === "string" &&
                    typeof session.endTime === "string"
                ) {
                    sessions.push({ ...session, day: match[1] });
                }
            });
        } catch (error) {
            console.warn(`Could not read planner history from ${key}.`, error);
        }
    }

    return sessions.sort((a, b) =>
        b.day.localeCompare(a.day) || a.startTime.localeCompare(b.startTime)
    );
}

function formatSessionDuration(session) {
    const [startHour, startMinute] = session.startTime.split(":").map(Number);
    const [endHour, endMinute] = session.endTime.split(":").map(Number);
    const minutes = endHour * 60 + endMinute - (startHour * 60 + startMinute);
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return hours && remainder ? `${hours}h ${remainder}m` : hours ? `${hours}h` : `${remainder}m`;
}

function renderProjectHistory() {
    historyList.replaceChildren();
    const project = projects.find(item => item.id === selectedProjectId);
    if (!project) {
        historySummary.textContent = "Choose a project to see its study sessions.";
        createEmptyHistoryMessage("Select a project to view study history.");
        return;
    }

    const sessions = readProjectSessions(project.id);
    historySummary.textContent = sessions.length
        ? `${sessions.length} ${sessions.length === 1 ? "session" : "sessions"} recorded`
        : "No study sessions recorded yet.";

    if (sessions.length === 0) {
        createEmptyHistoryMessage("Study sessions for this project will appear here.");
        return;
    }

    sessions.forEach(session => {
        const item = document.createElement("li");
        const time = document.createElement("time");
        const details = document.createElement("span");
        const date = document.createElement("span");
        const description = document.createElement("span");
        const pages = (session.planningType || "reading") === "reading" &&
            Number.isInteger(session.pagesFrom) &&
            Number.isInteger(session.pagesTo)
            ? `Pages ${session.pagesFrom}-${session.pagesTo}. `
            : "";
        const sessionDate = new Date(`${session.day}T00:00:00`);

        item.className = "planner-item project-history-item";
        item.style.setProperty("--project-hue", project.hue);
        time.className = "planner-agenda-time";
        time.dateTime = session.startTime;
        time.textContent = `${session.startTime}-${session.endTime}`;
        details.className = "project-history-details";
        date.className = "project-history-date";
        date.textContent = `${sessionDate.toLocaleDateString()} · ${formatSessionDuration(session)}`;
        description.className = "project-history-note";
        description.textContent = `${pages}${session.notes || ""}`;
        details.append(date, description);
        item.append(time, details);
        historyList.appendChild(item);
    });
}

projectSelect.addEventListener("change", () => {
    selectedProjectId = projectSelect.value || null;
    renderSelectedProject();
});

document.getElementById("new-project-button").addEventListener("click", () => {
    selectedProjectId = null;
    projectSelect.value = "";
    projectPlanningTypeSelect.value = "reading";
    renderSelectedProject();
    projectNameInput.focus();
});

projectHueInput.addEventListener("input", setHuePreview);
targetDateInput.addEventListener("change", renderTargetForDate);
projectPlanningTypeSelect.addEventListener("change", renderTargetForDate);
targetFocusInput.addEventListener("input", () => targetFocusInput.setCustomValidity(""));
[targetPageFromInput, targetPageToInput].forEach(input => {
    input.addEventListener("input", () => {
        targetPageFromInput.setCustomValidity("");
        targetPageToInput.setCustomValidity("");
    });
});

projectForm.addEventListener("submit", event => {
    event.preventDefault();
    const name = projectNameInput.value.trim();
    if (!name) {
        projectNameInput.focus();
        return;
    }

    const project = {
        id: selectedProjectId || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name,
        planningType: projectPlanningTypeSelect.value,
        description: projectDescriptionInput.value.trim(),
        hue: Number(projectHueInput.value),
        targets: {}
    };
    const existingIndex = projects.findIndex(item => item.id === selectedProjectId);
    const previousProject = existingIndex >= 0 ? projects[existingIndex] : null;
    if (existingIndex >= 0) {
        project.targets = projects[existingIndex].targets;
        projects[existingIndex] = project;
    } else {
        projects.push(project);
    }

    try {
        saveProjects();
        selectedProjectId = project.id;
        renderProjectOptions();
        setProjectStatus("Project saved in this browser.", false);
    } catch (error) {
        if (existingIndex >= 0) {
            projects[existingIndex] = previousProject;
        } else {
            projects.pop();
        }
        console.error("Could not save project.", error);
        setProjectStatus("Couldn't save this project. Check this browser's storage settings.", true);
    }
});

targetForm.addEventListener("submit", event => {
    event.preventDefault();
    const project = projects.find(item => item.id === selectedProjectId);
    if (!project) {
        targetStatus.textContent = "Select or create a project first.";
        return;
    }
    if (project.planningType !== projectPlanningTypeSelect.value) {
        targetStatus.textContent = "Save the project planning style before setting its target.";
        return;
    }

    const fromPage = targetPageFromInput.value === "" ? null : Number(targetPageFromInput.value);
    const toPage = targetPageToInput.value === "" ? null : Number(targetPageToInput.value);
    const focus = targetFocusInput.value.trim();
    const previousTarget = project.targets[targetDateInput.value];
    if (project.planningType === "reading") {
        if ((fromPage === null) !== (toPage === null)) {
            targetPageToInput.setCustomValidity("Enter both page numbers, or leave both blank to clear this target.");
            targetPageToInput.reportValidity();
            return;
        }
        targetPageToInput.setCustomValidity("");

        if (fromPage !== null && toPage < fromPage) {
            targetPageToInput.setCustomValidity("The ending page must be the same as or later than the starting page.");
            targetPageToInput.reportValidity();
            return;
        }
        if (fromPage === null && focus) {
            targetPageFromInput.setCustomValidity("Enter a page range, or clear the focus to remove this target.");
            targetPageFromInput.reportValidity();
            return;
        }
    } else if (!focus) {
        targetFocusInput.setCustomValidity("Enter a target for this date.");
        targetFocusInput.reportValidity();
        return;
    }

    if (project.planningType === "reading" && fromPage === null && !focus) {
        delete project.targets[targetDateInput.value];
    } else {
        project.targets[targetDateInput.value] = {
            ...(previousTarget || {}),
            focus
        };
        if (project.planningType === "reading") {
            project.targets[targetDateInput.value].fromPage = fromPage;
            project.targets[targetDateInput.value].toPage = toPage;
        }
    }

    try {
        saveProjects();
        renderTargetForDate();
        renderProjectHistory();
        targetStatus.textContent = project.planningType === "reading" && fromPage === null
            ? "Reading target cleared for this date."
            : "Daily target saved in this browser.";
        setProjectStatus("Project target saved in this browser.", false);
    } catch (error) {
        if (previousTarget) {
            project.targets[targetDateInput.value] = previousTarget;
        } else {
            delete project.targets[targetDateInput.value];
        }
        console.error("Could not save project target.", error);
        setProjectStatus("Couldn't save the target. Check this browser's storage settings.", true);
    }
});

try {
    projects = readProjects();
    targetDateInput.value = localDateKey(new Date());
    renderProjectOptions();
    setProjectStatus(
        projects.length ? "Projects are saved in this browser." : "Create your first project to get started.",
        false
    );
} catch (error) {
    console.error("Could not load projects.", error);
    setProjectStatus("Couldn't load saved projects. Check this browser's storage settings.", true);
}
