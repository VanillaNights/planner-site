const projectsStorageKey = "planner-projects";
const projectSelect = document.getElementById("project-select");
const projectForm = document.getElementById("project-form");
const projectNameInput = document.getElementById("project-name");
const projectPlanningTypeSelect = document.getElementById("project-planning-type");
const projectDescriptionInput = document.getElementById("project-description");
const projectSpacedRepetitionInput = document.getElementById("project-spaced-repetition");
const spacedRepetitionField = document.getElementById("spaced-repetition-field");
const projectHueInput = document.getElementById("project-hue");
const projectColorSwatch = document.getElementById("project-color-swatch");
const projectColorOptions = document.getElementById("project-color-options");
const projectColorName = document.getElementById("project-color-name");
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
const shiftTargetsPanel = document.getElementById("shift-targets-panel");
const shiftTargetsForm = document.getElementById("shift-targets-form");
const shiftTargetsDaysInput = document.getElementById("shift-targets-days");
const shiftTargetsStatus = document.getElementById("shift-targets-status");
const classSchedulePanel = document.getElementById("class-schedule-panel");
const classScheduleForm = document.getElementById("class-schedule-form");
const classStartDateInput = document.getElementById("class-start-date");
const classEndDateInput = document.getElementById("class-end-date");
const classStartTimeInput = document.getElementById("class-start-time");
const classEndTimeInput = document.getElementById("class-end-time");
const classDayInputs = Array.from(classScheduleForm.querySelectorAll('input[name="class-day"]'));
const saveClassScheduleButton = document.getElementById("save-class-schedule-button");
const cancelClassScheduleEditButton = document.getElementById("cancel-class-schedule-edit");
const classScheduleList = document.getElementById("class-schedule-list");
const historyList = document.getElementById("project-history");
const historySummary = document.getElementById("history-summary");
const projectsStatus = document.getElementById("projects-status");
const jalaliDatePartsFormatter = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
    year: "numeric",
    month: "numeric",
    day: "numeric"
});
const jalaliDateFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "long",
    day: "numeric"
});
const jalaliMonthFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "long"
});
const persianDayFormatter = new Intl.NumberFormat("fa-IR");
const persianWeekdayFormatter = new Intl.DateTimeFormat("fa-IR", { weekday: "short" });
let projects = [];
let selectedProjectId = null;
let editingClassScheduleId = null;
let activeDatePicker = null;
const projectColorPalette = [
    { name: "Blue", hue: 215 },
    { name: "Teal", hue: 182 },
    { name: "Sage", hue: 145 },
    { name: "Moss", hue: 105 },
    { name: "Ochre", hue: 42 },
    { name: "Clay", hue: 18 },
    { name: "Rose", hue: 340 },
    { name: "Iris", hue: 270 }
];

function localDateKey(date) {
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

function isStoredDateKey(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00`);
    return !Number.isNaN(date.getTime()) && localDateKey(date) === value;
}

function isClassSchedule(schedule) {
    return schedule &&
        typeof schedule.id === "string" &&
        Array.isArray(schedule.days) &&
        schedule.days.length > 0 &&
        schedule.days.every(day => Number.isInteger(day) && day >= 0 && day <= 6) &&
        new Set(schedule.days).size === schedule.days.length &&
        isStoredDateKey(schedule.startDate) &&
        isStoredDateKey(schedule.endDate) &&
        schedule.endDate >= schedule.startDate &&
        typeof schedule.startTime === "string" &&
        /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(schedule.startTime) &&
        typeof schedule.endTime === "string" &&
        /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(schedule.endTime) &&
        schedule.endTime > schedule.startTime;
}

function isClassScheduleList(value) {
    return Array.isArray(value) && value.every(isClassSchedule);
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
            ["reading", "course", "build", "class"].includes(project.planningType)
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
        ) &&
        (
            typeof project.classSchedules === "undefined" ||
            isClassScheduleList(project.classSchedules)
        ) &&
        (
            typeof project.spacedRepetition === "undefined" ||
            typeof project.spacedRepetition === "boolean"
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
        targets: project.targets || {},
        classSchedules: project.classSchedules || [],
        spacedRepetition: project.spacedRepetition === true
    }));
}

function getPersianDateParts(date) {
    const parts = jalaliDatePartsFormatter.formatToParts(date);
    return {
        year: Number(parts.find(part => part.type === "year").value),
        month: Number(parts.find(part => part.type === "month").value),
        day: Number(parts.find(part => part.type === "day").value)
    };
}

function getPersianMonthStart(date) {
    const monthStart = new Date(date);
    for (let offset = 0; offset < 32; offset += 1) {
        if (getPersianDateParts(monthStart).day === 1) {
            return monthStart;
        }
        monthStart.setDate(monthStart.getDate() - 1);
    }

    throw new Error("Could not find the start of this Persian calendar month.");
}

function renderProjectDatePicker(input) {
    const dateField = input.closest(".project-date-field");
    const dialog = dateField.querySelector(".project-jalali-calendar");
    const heading = dialog.querySelector(".project-jalali-calendar-heading");
    const days = dialog.querySelector(".project-jalali-calendar-days");
    const selectedDate = input.value && isStoredDateKey(input.value)
        ? new Date(`${input.value}T00:00:00`)
        : new Date();
    const monthStart = dialog.dataset.visibleMonth && isStoredDateKey(dialog.dataset.visibleMonth)
        ? new Date(`${dialog.dataset.visibleMonth}T00:00:00`)
        : getPersianMonthStart(selectedDate);
    const monthParts = getPersianDateParts(monthStart);
    const gridStart = new Date(monthStart);
    gridStart.setDate(gridStart.getDate() - ((gridStart.getDay() + 1) % 7));
    heading.textContent = jalaliMonthFormatter.format(monthStart);
    days.replaceChildren();

    for (let index = 0; index < 42; index += 1) {
        const date = new Date(gridStart);
        date.setDate(gridStart.getDate() + index);
        const parts = getPersianDateParts(date);
        const button = document.createElement("button");
        const dateKey = localDateKey(date);
        button.type = "button";
        button.className = "jalali-calendar-day";
        button.textContent = persianDayFormatter.format(parts.day);
        button.setAttribute("aria-label", jalaliDateFormatter.format(date));
        button.setAttribute("aria-pressed", String(dateKey === input.value));
        button.title = dateKey;
        if (parts.year !== monthParts.year || parts.month !== monthParts.month) {
            button.classList.add("is-outside-month");
        }
        if (dateKey === input.value) {
            button.classList.add("is-selected");
        }
        if (dateKey === localDateKey(new Date())) {
            button.classList.add("is-today");
        }
        button.addEventListener("click", () => {
            input.value = dateKey;
            input.dispatchEvent(new Event("change", { bubbles: true }));
            closeProjectDatePicker();
        });
        days.appendChild(button);
    }
}

function closeProjectDatePicker() {
    if (!activeDatePicker) {
        return;
    }
    activeDatePicker.dialog.hidden = true;
    activeDatePicker.button.setAttribute("aria-expanded", "false");
    activeDatePicker = null;
}

function createProjectDatePickers() {
    const referenceSaturday = new Date(2026, 11, 12);
    const weekdayLabels = [];
    for (let index = 0; index < 7; index += 1) {
        weekdayLabels.push(persianWeekdayFormatter.format(referenceSaturday));
        referenceSaturday.setDate(referenceSaturday.getDate() + 1);
    }

    document.querySelectorAll(".project-date-field").forEach(dateField => {
        const input = dateField.querySelector('input[type="date"]');
        const button = dateField.querySelector(".project-date-button");
        const gregorian = dateField.querySelector(".project-date-gregorian");
        const dialog = document.createElement("div");
        const header = document.createElement("div");
        const previous = document.createElement("button");
        const heading = document.createElement("h3");
        const next = document.createElement("button");
        const weekdays = document.createElement("div");
        const days = document.createElement("div");

        dialog.className = "jalali-calendar project-jalali-calendar";
        dialog.setAttribute("role", "dialog");
        dialog.setAttribute("aria-label", "Choose a Persian calendar date");
        dialog.hidden = true;
        header.className = "jalali-calendar-header";
        previous.type = "button";
        previous.className = "calendar-month-button";
        previous.textContent = "‹";
        previous.setAttribute("aria-label", "Previous Persian month");
        heading.className = "jalali-calendar-heading project-jalali-calendar-heading";
        next.type = "button";
        next.className = "calendar-month-button";
        next.textContent = "›";
        next.setAttribute("aria-label", "Next Persian month");
        weekdays.className = "jalali-calendar-weekdays";
        weekdays.dir = "rtl";
        weekdayLabels.forEach(label => {
            const weekday = document.createElement("span");
            weekday.textContent = label;
            weekdays.appendChild(weekday);
        });
        days.className = "jalali-calendar-days project-jalali-calendar-days";
        days.dir = "rtl";
        header.append(previous, heading, next);
        dialog.append(header, weekdays, days);
        dateField.appendChild(dialog);

        const updateButtonText = () => {
            button.textContent = input.value && isStoredDateKey(input.value)
                ? jalaliDateFormatter.format(new Date(`${input.value}T00:00:00`))
                : jalaliDateFormatter.format(new Date());
            gregorian.textContent = input.value || "";
        };
        const shiftMonth = direction => {
            const currentDate = input.value && isStoredDateKey(input.value)
                ? new Date(`${input.value}T00:00:00`)
                : new Date();
            const currentMonthStart = dialog.dataset.visibleMonth && isStoredDateKey(dialog.dataset.visibleMonth)
                ? new Date(`${dialog.dataset.visibleMonth}T00:00:00`)
                : getPersianMonthStart(currentDate);
            currentMonthStart.setDate(currentMonthStart.getDate() + (direction < 0 ? -1 : 35));
            const targetMonthStart = getPersianMonthStart(currentMonthStart);
            dialog.dataset.visibleMonth = localDateKey(targetMonthStart);
            renderProjectDatePicker(input);
        };

        button.addEventListener("click", () => {
            if (activeDatePicker && activeDatePicker.dialog !== dialog) {
                closeProjectDatePicker();
            }
            if (dialog.hidden) {
                activeDatePicker = { dialog, button };
                const selectedDate = input.value && isStoredDateKey(input.value)
                    ? new Date(`${input.value}T00:00:00`)
                    : new Date();
                dialog.dataset.visibleMonth = localDateKey(getPersianMonthStart(selectedDate));
                dialog.hidden = false;
                button.setAttribute("aria-expanded", "true");
                renderProjectDatePicker(input);
            } else {
                closeProjectDatePicker();
            }
        });
        previous.addEventListener("click", () => shiftMonth(-1));
        next.addEventListener("click", () => shiftMonth(1));
        input.addEventListener("change", updateButtonText);
        updateButtonText();
    });

    document.addEventListener("click", event => {
        if (
            activeDatePicker &&
            !activeDatePicker.dialog.contains(event.target) &&
            !activeDatePicker.button.contains(event.target)
        ) {
            closeProjectDatePicker();
        }
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeProjectDatePicker();
        }
    });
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
    const color = projectColorPalette.find(option => option.hue === hue);
    projectColorName.textContent = color ? color.name : "Custom";
    projectColorOptions.querySelectorAll(".project-color-option").forEach(button => {
        button.setAttribute("aria-pressed", String(Number(button.dataset.hue) === hue));
    });
}

function getNearestProjectColorHue(hue) {
    return projectColorPalette.reduce((nearest, option) => {
        const distance = Math.min(
            Math.abs(option.hue - hue),
            360 - Math.abs(option.hue - hue)
        );
        return distance < nearest.distance
            ? { hue: option.hue, distance }
            : nearest;
    }, { hue: projectColorPalette[0].hue, distance: Infinity }).hue;
}

function renderProjectColorOptions() {
    projectColorOptions.replaceChildren();
    projectColorPalette.forEach(option => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "project-color-option";
        button.dataset.hue = String(option.hue);
        button.style.setProperty("--project-hue", option.hue);
        button.title = option.name;
        button.setAttribute("aria-label", option.name);
        button.setAttribute("aria-pressed", "false");
        button.addEventListener("click", () => {
            projectHueInput.value = String(option.hue);
            setHuePreview();
        });
        projectColorOptions.appendChild(button);
    });
    setHuePreview();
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
    projectSpacedRepetitionInput.checked = project ? project.spacedRepetition : false;
    spacedRepetitionField.hidden = projectPlanningTypeSelect.value !== "reading";
    projectHueInput.value = project
        ? String(getNearestProjectColorHue(project.hue))
        : String(projectColorPalette[0].hue);
    saveProjectButton.textContent = project ? "Save changes" : "Create project";
    setHuePreview();

    const hasProject = Boolean(project);
    saveTargetButton.disabled = !hasProject;
    targetDateInput.disabled = !hasProject;
    document.querySelectorAll(".project-date-button").forEach(button => {
        button.disabled = !hasProject;
    });
    targetPageFromInput.disabled = !hasProject;
    targetPageToInput.disabled = !hasProject;
    targetFocusInput.disabled = !hasProject;
    document.getElementById("target-date-button").disabled = !hasProject;
    renderTargetForDate();
    renderProjectHistory();
}

function renderClassSchedules(project) {
    classScheduleList.replaceChildren();
    const schedules = project ? project.classSchedules || [] : [];
    if (schedules.length === 0) {
        const emptyItem = document.createElement("li");
        emptyItem.className = "planner-empty";
        emptyItem.textContent = project
            ? "No weekly class schedules added yet."
            : "Save this project as a class to add a schedule.";
        classScheduleList.appendChild(emptyItem);
        return;
    }

    const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const weekdayOrder = [6, 0, 1, 2, 3, 4, 5];
    schedules
        .slice()
        .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.startTime.localeCompare(b.startTime))
        .forEach(schedule => {
            const item = document.createElement("li");
            const details = document.createElement("span");
            const title = document.createElement("strong");
            const dateRange = document.createElement("span");
            const actions = document.createElement("span");
            const editButton = document.createElement("button");
            const removeButton = document.createElement("button");

            item.className = "planner-item class-schedule-item";
            item.style.setProperty("--project-hue", project.hue);
            details.className = "class-schedule-details";
            title.className = "class-schedule-title";
            title.textContent = `${schedule.days.slice().sort((a, b) => weekdayOrder.indexOf(a) - weekdayOrder.indexOf(b)).map(day => weekdayNames[day]).join(", ")} · ${schedule.startTime}-${schedule.endTime}`;
            dateRange.className = "class-schedule-date-range";
            dateRange.textContent =
                `${jalaliDateFormatter.format(new Date(`${schedule.startDate}T00:00:00`))} (${schedule.startDate}) through ` +
                `${jalaliDateFormatter.format(new Date(`${schedule.endDate}T00:00:00`))} (${schedule.endDate})`;
            details.append(title, dateRange);
            actions.className = "planner-item-actions";
            editButton.className = "planner-remove-button";
            editButton.type = "button";
            editButton.textContent = "Edit";
            editButton.setAttribute("aria-label", `Edit class schedule: ${title.textContent}`);
            editButton.addEventListener("click", () => beginClassScheduleEdit(schedule));
            removeButton.className = "planner-remove-button";
            removeButton.type = "button";
            removeButton.textContent = "Remove";
            removeButton.setAttribute("aria-label", `Remove class schedule: ${title.textContent}`);
            removeButton.addEventListener("click", () => removeClassSchedule(schedule));
            actions.append(editButton, removeButton);
            item.append(details, actions);
            classScheduleList.appendChild(item);
        });
}

function resetClassScheduleForm() {
    classScheduleForm.reset();
    editingClassScheduleId = null;
    classStartDateInput.value = localDateKey(new Date());
    classStartDateInput.dispatchEvent(new Event("change"));
    classEndDateInput.dispatchEvent(new Event("change"));
    saveClassScheduleButton.textContent = "Add schedule";
    cancelClassScheduleEditButton.hidden = true;
    classEndDateInput.setCustomValidity("");
    classEndTimeInput.setCustomValidity("");
}

function beginClassScheduleEdit(schedule) {
    editingClassScheduleId = schedule.id;
    classStartDateInput.value = schedule.startDate;
    classEndDateInput.value = schedule.endDate;
    classStartDateInput.dispatchEvent(new Event("change"));
    classEndDateInput.dispatchEvent(new Event("change"));
    classStartTimeInput.value = schedule.startTime;
    classEndTimeInput.value = schedule.endTime;
    classDayInputs.forEach(input => {
        input.checked = schedule.days.includes(Number(input.value));
    });
    saveClassScheduleButton.textContent = "Save schedule changes";
    cancelClassScheduleEditButton.hidden = false;
    targetStatus.textContent = "Edit the schedule details, then save your changes.";
    classScheduleForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
    document.getElementById("class-start-date-button").focus();
}

function removeClassSchedule(schedule) {
    const project = projects.find(item => item.id === selectedProjectId);
    if (!project || !window.confirm("Remove this weekly class schedule?")) {
        return;
    }

    const previousSchedules = project.classSchedules;
    project.classSchedules = previousSchedules.filter(item => item.id !== schedule.id);
    try {
        saveProjects();
        if (editingClassScheduleId === schedule.id) {
            resetClassScheduleForm();
        }
        renderClassSchedules(project);
        targetStatus.textContent = "Class schedule removed.";
        setProjectStatus("Class schedule removed in this browser.", false);
    } catch (error) {
        project.classSchedules = previousSchedules;
        console.error("Could not remove class schedule.", error);
        setProjectStatus("Couldn't remove the class schedule. Check this browser's storage settings.", true);
    }
}

function updateClassScheduleDateValidity() {
    if (
        classStartDateInput.value &&
        classEndDateInput.value &&
        classEndDateInput.value < classStartDateInput.value
    ) {
        targetStatus.textContent = "The through date must be the same as or later than the from date.";
    } else if (targetStatus.textContent === "The through date must be the same as or later than the from date.") {
        targetStatus.textContent = "";
    }
}

function renderTargetForDate() {
    const project = projects.find(item => item.id === selectedProjectId);
    const target = project && project.targets[targetDateInput.value];
    const planningType = project ? projectPlanningTypeSelect.value : "reading";
    const isReading = planningType === "reading";
    const isClass = planningType === "class";
    const canEditClassSchedules = Boolean(
        project &&
        project.planningType === "class" &&
        project.planningType === projectPlanningTypeSelect.value
    );

    targetPageFields.hidden = !project || !isReading;
    targetForm.hidden = isClass;
    shiftTargetsPanel.hidden = !project || isClass;
    classSchedulePanel.hidden = !project || !isClass;
    targetHeading.textContent = isClass
        ? "Weekly class schedule"
        : isReading
            ? "Daily reading target"
            : "Daily target";
    saveTargetButton.textContent = isReading ? "Save page target" : "Save daily target";
    targetDescription.textContent = isClass
        ? "Schedule recurring class meetings by weekday, time, and date range."
        : isReading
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
    [
        classStartDateInput,
        classEndDateInput,
        classStartTimeInput,
        classEndTimeInput,
        ...classDayInputs
    ].forEach(input => {
        input.disabled = !canEditClassSchedules;
    });
    document.getElementById("class-start-date-button").disabled = !canEditClassSchedules;
    document.getElementById("class-end-date-button").disabled = !canEditClassSchedules;
    saveClassScheduleButton.disabled = !canEditClassSchedules;
    if (isClass) {
        targetStatus.textContent = canEditClassSchedules
            ? "Add a weekly class time, or edit an existing schedule below."
            : "Save the project planning style as Class before adding its schedule.";
    }
    renderClassSchedules(project);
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
    resetClassScheduleForm();
    selectedProjectId = projectSelect.value || null;
    renderSelectedProject();
});

document.getElementById("new-project-button").addEventListener("click", () => {
    resetClassScheduleForm();
    selectedProjectId = null;
    projectSelect.value = "";
    projectPlanningTypeSelect.value = "reading";
    renderSelectedProject();
    projectNameInput.focus();
});

projectPlanningTypeSelect.addEventListener("change", () => {
    spacedRepetitionField.hidden = projectPlanningTypeSelect.value !== "reading";
});
targetDateInput.addEventListener("change", renderTargetForDate);
projectPlanningTypeSelect.addEventListener("change", () => {
    resetClassScheduleForm();
    renderTargetForDate();
});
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
        spacedRepetition: projectPlanningTypeSelect.value === "reading" &&
            projectSpacedRepetitionInput.checked,
        targets: {},
        classSchedules: []
    };
    const existingIndex = projects.findIndex(item => item.id === selectedProjectId);
    const previousProject = existingIndex >= 0 ? projects[existingIndex] : null;
    if (existingIndex >= 0) {
        project.targets = projects[existingIndex].targets;
        project.classSchedules = projects[existingIndex].classSchedules || [];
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
    if (!isStoredDateKey(targetDateInput.value)) {
        targetStatus.textContent = "Choose a valid target date from the Persian calendar.";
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

shiftTargetsForm.addEventListener("submit", event => {
    event.preventDefault();
    const project = projects.find(item => item.id === selectedProjectId);
    const daysToMove = Number(shiftTargetsDaysInput.value);
    const startDate = targetDateInput.value;
    if (!project || project.planningType === "class") {
        shiftTargetsStatus.textContent = "Select a project with daily targets first.";
        return;
    }
    if (!isStoredDateKey(startDate) || !Number.isSafeInteger(daysToMove) || daysToMove === 0) {
        shiftTargetsStatus.textContent = "Choose a valid start date and a non-zero whole number of days.";
        return;
    }

    const movableTargets = Object.entries(project.targets)
        .filter(([dateKey]) => isStoredDateKey(dateKey) && dateKey >= startDate);
    if (movableTargets.length === 0) {
        shiftTargetsStatus.textContent = "There are no saved targets on or after this date to move.";
        return;
    }

    const movedTargets = movableTargets.map(([dateKey, target]) => {
        const newDate = new Date(`${dateKey}T00:00:00`);
        newDate.setDate(newDate.getDate() + daysToMove);
        const newDateKey = localDateKey(newDate);
        if (!isStoredDateKey(newDateKey)) {
            return null;
        }
        return { oldDate: dateKey, newDate: newDateKey, target };
    });
    if (movedTargets.some(target => target === null)) {
        shiftTargetsStatus.textContent = "That shift would move a target outside the supported date range.";
        return;
    }

    const movingDates = new Set(movableTargets.map(([dateKey]) => dateKey));
    const replacedDates = movedTargets
        .map(target => target.newDate)
        .filter(dateKey => Object.prototype.hasOwnProperty.call(project.targets, dateKey) &&
            !movingDates.has(dateKey));
    const uniqueReplacedDates = [...new Set(replacedDates)];
    if (uniqueReplacedDates.length > 0 && !window.confirm(
        `This will replace ${uniqueReplacedDates.length} existing target(s) on the destination date(s). Continue?`
    )) {
        shiftTargetsStatus.textContent = "Target shift cancelled.";
        return;
    }

    const previousTargets = project.targets;
    const nextTargets = { ...project.targets };
    movableTargets.forEach(([dateKey]) => delete nextTargets[dateKey]);
    movedTargets.forEach(target => {
        nextTargets[target.newDate] = target.target;
    });
    project.targets = nextTargets;

    try {
        saveProjects();
        shiftTargetsDaysInput.value = "";
        renderTargetForDate();
        renderProjectHistory();
        shiftTargetsStatus.textContent =
            `Moved ${movedTargets.length} target(s) ${Math.abs(daysToMove)} day(s) ` +
            `${daysToMove > 0 ? "later" : "earlier"}.`;
        setProjectStatus("Project targets moved in this browser.", false);
    } catch (error) {
        project.targets = previousTargets;
        console.error("Could not move project targets.", error);
        shiftTargetsStatus.textContent = "Couldn't move targets. Check this browser's storage settings.";
        setProjectStatus("Couldn't move project targets. Check this browser's storage settings.", true);
    }
});

classStartDateInput.addEventListener("change", updateClassScheduleDateValidity);
classEndDateInput.addEventListener("change", updateClassScheduleDateValidity);
classEndTimeInput.addEventListener("input", () => classEndTimeInput.setCustomValidity(""));
cancelClassScheduleEditButton.addEventListener("click", () => {
    resetClassScheduleForm();
    targetStatus.textContent = "Class schedule edit cancelled.";
});

classScheduleForm.addEventListener("submit", event => {
    event.preventDefault();
    const project = projects.find(item => item.id === selectedProjectId);
    if (!project || project.planningType !== "class") {
        targetStatus.textContent = "Save the project planning style as Class before adding its schedule.";
        return;
    }

    const days = classDayInputs
        .filter(input => input.checked)
        .map(input => Number(input.value));
    if (days.length === 0) {
        targetStatus.textContent = "Choose at least one day of the week for this class.";
        classDayInputs[0].focus();
        return;
    }

    if (!isStoredDateKey(classStartDateInput.value) ||
        !isStoredDateKey(classEndDateInput.value) ||
        classEndDateInput.value < classStartDateInput.value) {
        targetStatus.textContent = "Choose a valid date range; the end date must not be before the start date.";
        return;
    }
    updateClassScheduleDateValidity();
    if (classEndTimeInput.value <= classStartTimeInput.value) {
        classEndTimeInput.setCustomValidity("Finish time must be later than start time.");
        classEndTimeInput.reportValidity();
        return;
    }
    classEndTimeInput.setCustomValidity("");

    const previousSchedules = project.classSchedules || [];
    const schedule = {
        id: editingClassScheduleId || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        days,
        startDate: classStartDateInput.value,
        endDate: classEndDateInput.value,
        startTime: classStartTimeInput.value,
        endTime: classEndTimeInput.value
    };
    const existingIndex = previousSchedules.findIndex(item => item.id === editingClassScheduleId);
    project.classSchedules = existingIndex >= 0
        ? previousSchedules.map(item => item.id === editingClassScheduleId ? schedule : item)
        : [...previousSchedules, schedule];

    try {
        saveProjects();
        renderClassSchedules(project);
        resetClassScheduleForm();
        targetStatus.textContent = existingIndex >= 0
            ? "Class schedule updated."
            : "Class schedule added.";
        setProjectStatus("Class schedule saved in this browser.", false);
    } catch (error) {
        project.classSchedules = previousSchedules;
        console.error("Could not save class schedule.", error);
        setProjectStatus("Couldn't save the class schedule. Check this browser's storage settings.", true);
    }
});

createProjectDatePickers();
renderProjectColorOptions();
try {
    projects = readProjects();
    targetDateInput.value = localDateKey(new Date());
    targetDateInput.dispatchEvent(new Event("change"));
    resetClassScheduleForm();
    renderProjectOptions();
    setProjectStatus(
        projects.length ? "Projects are saved in this browser." : "Create your first project to get started.",
        false
    );
} catch (error) {
    console.error("Could not load projects.", error);
    setProjectStatus("Couldn't load saved projects. Check this browser's storage settings.", true);
}
