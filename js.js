// CREATE 15-minute slots for the 24-hour timeline
const timeSlots = document.getElementById("time-slots");
const timeSlotButtons = [];

for (let hour = 0; hour < 24; hour++) {
    const row = document.createElement("div");
    const hourLabel = document.createElement("span");

    row.className = "grid grid-cols-[3.5rem_repeat(4,minmax(0,1fr))]";
    row.dataset.hour = hour;
    hourLabel.textContent = `${String(hour).padStart(2, "0")}:00`;
    hourLabel.className = "border-b border-[var(--line)] flex items-center justify-center px-2 text-xs font-medium tabular-nums text-[var(--secondary)]";
    row.appendChild(hourLabel);

    for (let quarter = 0; quarter < 4; quarter++) {
        const slotIndex = hour * 4 + quarter;
        const slot = document.createElement("button");
        const startMinute = quarter * 15;
        const endMinute = startMinute + 15;

        slot.type = "button";
        slot.dataset.slot = slotIndex;
        slot.setAttribute(
            "aria-label",
            `${String(hour).padStart(2, "0")}:${String(startMinute).padStart(2, "0")}` +
            `-${String(hour + (endMinute === 60 ? 1 : 0)).padStart(2, "0")}:` +
            `${String(endMinute % 60).padStart(2, "0")}`
        );
        slot.dataset.intervalLabel = slot.getAttribute("aria-label");
        slot.className = `
            border-b border-r border-[var(--line)]
            hover:bg-[var(--primary)]
            transition-colors
            min-h-8
            timeline-slot
        `;

        slot.addEventListener("click", () => {
            const slotStartMinute = slotIndex * 15;
            const session = plannerData.studySessions.find(item => {
                const [startHour, startMinute] = item.startTime.split(":").map(Number);
                const [endHour, endMinute] = item.endTime.split(":").map(Number);
                return startHour * 60 + startMinute <= slotStartMinute &&
                    slotStartMinute < endHour * 60 + endMinute;
            });
            if (session) {
                const project = projects.find(item => item.id === session.projectId);
                openStudyNotesPopover(slot, session, project);
            }
        });

        row.appendChild(slot);
        timeSlotButtons[slotIndex] = slot;
    }

    timeSlots.appendChild(row);
}

const dailyTimeline = document.getElementById("dailyTimeline");
const sixAmRow = timeSlots.querySelector('[data-hour="6"]');
const studyNotesPopover = document.createElement("div");
studyNotesPopover.className = "study-notes-popover";
studyNotesPopover.hidden = true;
studyNotesPopover.setAttribute("role", "dialog");
studyNotesPopover.setAttribute("aria-label", "Study session notes");
document.body.appendChild(studyNotesPopover);
let activeStudyNoteAnchor = null;

function closeStudyNotesPopover(restoreFocus = false) {
    if (studyNotesPopover.hidden) {
        return;
    }

    const anchor = activeStudyNoteAnchor;
    studyNotesPopover.hidden = true;
    studyNotesPopover.replaceChildren();
    activeStudyNoteAnchor = null;
    if (anchor && anchor.isConnected) {
        anchor.setAttribute("aria-expanded", "false");
    }
    if (restoreFocus && anchor && anchor.isConnected) {
        anchor.focus();
    }
}

document.addEventListener("pointerdown", event => {
    if (
        !studyNotesPopover.hidden &&
        !studyNotesPopover.contains(event.target) &&
        event.target !== activeStudyNoteAnchor
    ) {
        closeStudyNotesPopover();
    }
});
document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !studyNotesPopover.hidden) {
        closeStudyNotesPopover(true);
    }
});
window.addEventListener("resize", () => closeStudyNotesPopover());
window.addEventListener("scroll", () => closeStudyNotesPopover(), true);

function openStudyNotesPopover(anchor, session, project) {
    closeStudyNotesPopover();
    activeStudyNoteAnchor = anchor;
    anchor.setAttribute("aria-haspopup", "dialog");
    anchor.setAttribute("aria-expanded", "true");
    studyNotesPopover.style.setProperty("--project-hue", project ? project.hue : 245);

    const heading = document.createElement("strong");
    const time = document.createElement("span");
    const note = document.createElement("p");
    const actions = document.createElement("div");
    heading.className = "study-notes-popover-title";
    heading.textContent = project ? project.name : "Study session";
    time.className = "study-notes-popover-time";
    time.textContent = `${session.startTime}-${session.endTime}`;
    note.className = "study-notes-popover-text";
    note.textContent = [
        session.planningType === "reading" && session.pagesFrom && session.pagesTo
            ? `Pages ${session.pagesFrom}-${session.pagesTo}. `
            : "",
        session.notes
    ].join("");
    note.dir = "auto";
    actions.className = "study-notes-popover-actions";

    const editButton = createEditButton(() => {
        closeStudyNotesPopover();
        beginStudySessionEdit(session);
    }, "study session");
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "planner-remove-button";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", "Delete study session");
    deleteButton.addEventListener("click", () => {
        closeStudyNotesPopover();
        removeStudySession(session.id);
    });
    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "planner-remove-button";
    closeButton.textContent = "Close";
    closeButton.addEventListener("click", () => closeStudyNotesPopover(true));
    actions.append(editButton, deleteButton, closeButton);
    studyNotesPopover.append(heading, time, note, actions);
    studyNotesPopover.hidden = false;

    const anchorBounds = anchor.getBoundingClientRect();
    const popoverBounds = studyNotesPopover.getBoundingClientRect();
    const margin = 8;
    const left = Math.max(
        margin,
        Math.min(anchorBounds.left, window.innerWidth - popoverBounds.width - margin)
    );
    const belowTop = anchorBounds.bottom + margin;
    const top = belowTop + popoverBounds.height <= window.innerHeight - margin
        ? belowTop
        : Math.max(margin, anchorBounds.top - popoverBounds.height - margin);
    studyNotesPopover.style.left = `${left}px`;
    studyNotesPopover.style.top = `${top}px`;
    closeButton.focus();
}

requestAnimationFrame(() => {
    dailyTimeline.scrollTop =
        sixAmRow.getBoundingClientRect().top - dailyTimeline.getBoundingClientRect().top;
});

// SHOW TODAY'S DATE AND CURRENT TIME
const dateElement = document.getElementById("current-date");
const timeElement = document.getElementById("current-time");
const jalaliDateButton = document.getElementById("planner-date-button");
const gregorianDateOutput = document.getElementById("planner-date-gregorian");
const jalaliCalendar = document.getElementById("planner-date-picker");
const jalaliCalendarHeading = document.getElementById("jalali-calendar-heading");
const jalaliCalendarWeekdays = document.getElementById("jalali-calendar-weekdays");
const jalaliCalendarDays = document.getElementById("jalali-calendar-days");
const previousJalaliMonthButton = document.getElementById("jalali-calendar-previous");
const nextJalaliMonthButton = document.getElementById("jalali-calendar-next");
const todayButton = document.getElementById("today-button");
const jalaliDateFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "long",
    day: "numeric"
});
const jalaliMonthFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "long"
});
const jalaliPartsFormatter = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
    year: "numeric",
    month: "numeric",
    day: "numeric"
});

function localDateKey(date) {
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

function isValidDateKey(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    return localDateKey(new Date(`${value}T00:00:00`)) === value;
}

function getJalaliParts(date) {
    const parts = jalaliPartsFormatter.formatToParts(date);
    return {
        year: Number(parts.find(part => part.type === "year").value),
        month: Number(parts.find(part => part.type === "month").value),
        day: Number(parts.find(part => part.type === "day").value)
    };
}

function getJalaliMonthStart(date) {
    const monthStart = new Date(date);
    for (let offset = 0; offset < 32; offset += 1) {
        if (getJalaliParts(monthStart).day === 1) {
            return monthStart;
        }
        monthStart.setDate(monthStart.getDate() - 1);
    }

    throw new Error("Could not find the start of the selected Persian calendar month.");
}

const todayKey = localDateKey(new Date());
const requestedDayKey = new URLSearchParams(window.location.search).get("date");
const dayKey = isValidDateKey(requestedDayKey) ? requestedDayKey : todayKey;
const selectedDate = new Date(`${dayKey}T00:00:00`);
let visibleCalendarDate = new Date(selectedDate);
todayButton.hidden = dayKey === todayKey;

function navigateToDate(date) {
    const selectedDayKey = localDateKey(date);
    const url = new URL(window.location.href);
    if (selectedDayKey === todayKey) {
        url.searchParams.delete("date");
    } else {
        url.searchParams.set("date", selectedDayKey);
    }
    window.location.assign(url.href);
}

todayButton.addEventListener("click", () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("date");
    window.location.assign(url.href);
});

function renderJalaliCalendarWeekdays() {
    jalaliCalendarWeekdays.replaceChildren();
    const saturday = new Date(2026, 11, 12);
    const weekdayFormatter = new Intl.DateTimeFormat("fa-IR", { weekday: "short" });
    for (let weekday = 0; weekday < 7; weekday += 1) {
        const label = document.createElement("span");
        label.textContent = weekdayFormatter.format(saturday);
        jalaliCalendarWeekdays.appendChild(label);
        saturday.setDate(saturday.getDate() + 1);
    }
}

function renderJalaliCalendar() {
    const monthStart = getJalaliMonthStart(visibleCalendarDate);
    const monthParts = getJalaliParts(monthStart);
    const dayOffset = (monthStart.getDay() + 1) % 7;
    const gridStart = new Date(monthStart);
    gridStart.setDate(gridStart.getDate() - dayOffset);
    jalaliCalendarHeading.textContent = jalaliMonthFormatter.format(monthStart);
    jalaliCalendarDays.replaceChildren();

    for (let index = 0; index < 42; index += 1) {
        const date = new Date(gridStart);
        date.setDate(gridStart.getDate() + index);
        const parts = getJalaliParts(date);
        const isCurrentMonth = parts.year === monthParts.year && parts.month === monthParts.month;
        const dateKey = localDateKey(date);
        const dayButton = document.createElement("button");

        dayButton.type = "button";
        dayButton.className = "jalali-calendar-day";
        dayButton.textContent = new Intl.NumberFormat("fa-IR").format(parts.day);
        dayButton.setAttribute("aria-label", jalaliDateFormatter.format(date));
        dayButton.setAttribute("aria-pressed", String(dateKey === dayKey));
        dayButton.title = dateKey;
        if (!isCurrentMonth) {
            dayButton.classList.add("is-outside-month");
        }
        if (dateKey === dayKey) {
            dayButton.classList.add("is-selected");
        }
        if (dateKey === todayKey) {
            dayButton.classList.add("is-today");
        }
        dayButton.addEventListener("click", () => navigateToDate(date));
        jalaliCalendarDays.appendChild(dayButton);
    }
}

function setJalaliCalendarOpen(isOpen) {
    jalaliCalendar.hidden = !isOpen;
    jalaliDateButton.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) {
        visibleCalendarDate = new Date(selectedDate);
        renderJalaliCalendar();
    }
}

jalaliDateButton.addEventListener("click", () => {
    setJalaliCalendarOpen(jalaliCalendar.hidden);
});
previousJalaliMonthButton.addEventListener("click", () => {
    const previousMonth = getJalaliMonthStart(visibleCalendarDate);
    previousMonth.setDate(previousMonth.getDate() - 1);
    visibleCalendarDate = previousMonth;
    renderJalaliCalendar();
});
nextJalaliMonthButton.addEventListener("click", () => {
    const nextMonth = getJalaliMonthStart(visibleCalendarDate);
    nextMonth.setDate(nextMonth.getDate() + 35);
    visibleCalendarDate = nextMonth;
    renderJalaliCalendar();
});
jalaliCalendar.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        setJalaliCalendarOpen(false);
        jalaliDateButton.focus();
    }
});
document.addEventListener("click", event => {
    if (!jalaliCalendar.hidden &&
        !jalaliCalendar.contains(event.target) &&
        !jalaliDateButton.contains(event.target)) {
        setJalaliCalendarOpen(false);
    }
});

renderJalaliCalendarWeekdays();

function updateDateAndTime() {
    const now = new Date();
    jalaliDateButton.textContent = jalaliDateFormatter.format(selectedDate);
    gregorianDateOutput.textContent = dayKey;
    dateElement.textContent = selectedDate.toLocaleDateString("fa-IR", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
    });
    timeElement.hidden = dayKey !== todayKey;
    if (!timeElement.hidden) {
        timeElement.textContent = now.toLocaleTimeString("fa-IR", {
            hour: "2-digit",
            minute: "2-digit"
        });
    }
}

updateDateAndTime();
setInterval(updateDateAndTime, 60_000);

const storageKey = `planner-day:${dayKey}`;
const projectsStorageKey = "planner-projects";
const saveStatus = document.getElementById("save-status");
const agendaList = document.getElementById("agenda-list");
const agendaSummary = document.getElementById("agenda-summary");
const goalsList = document.getElementById("goals-list");
const goalsSummary = document.getElementById("goals-summary");
const projectDailyTargets = document.getElementById("project-daily-targets");
const projectTargetList = document.getElementById("project-target-list");
const tasksList = document.getElementById("tasks-list");
const notesInput = document.getElementById("notes-text");
const notesForm = document.getElementById("notes-form");
const notesDialog = document.getElementById("notes-editor");
const addNoteButton = document.getElementById("add-note-button");
const notesList = document.getElementById("notes-list");
const notesSaveButton = document.getElementById("notes-save-button");
const notesCancelEditButton = document.getElementById("notes-cancel-edit");
const notesEditorHeading = document.getElementById("notes-editor-heading");
const notesEditorStatus = document.getElementById("notes-editor-status");
const studySessionForm = document.getElementById("study-session-form");
const studyProjectSelect = document.getElementById("study-project");
const studySessionList = document.getElementById("study-session-list");
const studyLogStatus = document.getElementById("study-log-status");
const studyTargetHint = document.getElementById("study-target-hint");
const studyTotal = document.getElementById("study-total");
const selectedDayAriaLabel = dayKey === todayKey ? "today" : dayKey;
agendaList.setAttribute("aria-label", `Agenda for ${selectedDayAriaLabel}`);
goalsList.setAttribute("aria-label", `Goals for ${selectedDayAriaLabel}`);
tasksList.setAttribute("aria-label", `Tasks for ${selectedDayAriaLabel}`);
studySessionList.setAttribute("aria-label", `Study sessions for ${selectedDayAriaLabel}`);

const plannerData = {
    agenda: [],
    goals: [],
    tasks: [],
    notes: [],
    studySessions: [],
    cancelledClassSchedules: []
};
let projects = [];
const agendaColorHues = {
    indigo: 245,
    blue: 215,
    teal: 170,
    amber: 38,
    rose: 345
};
const defaultAgendaColor = "indigo";
let editingAgendaIndex = null;
let editingChecklistEntry = null;
let editingStudySessionId = null;
let editingNoteId = null;

function setSaveStatus(message, isError) {
    saveStatus.textContent = message;
    saveStatus.classList.toggle("is-error", isError);
}

function isChecklist(value) {
    return Array.isArray(value) && value.every(item =>
        item &&
        typeof item.text === "string" &&
        typeof item.done === "boolean"
    );
}

function isNoteList(value) {
    return Array.isArray(value) && value.every(note =>
        note &&
        typeof note.id === "string" &&
        typeof note.text === "string"
    );
}

function isClockTime(value) {
    return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function isClassSchedule(schedule) {
    return schedule &&
        typeof schedule.id === "string" &&
        Array.isArray(schedule.days) &&
        schedule.days.length > 0 &&
        schedule.days.every(day => Number.isInteger(day) && day >= 0 && day <= 6) &&
        new Set(schedule.days).size === schedule.days.length &&
        isValidDateKey(schedule.startDate) &&
        isValidDateKey(schedule.endDate) &&
        schedule.endDate >= schedule.startDate &&
        isClockTime(schedule.startTime) &&
        isClockTime(schedule.endTime) &&
        schedule.endTime > schedule.startTime;
}

function isClassScheduleList(value) {
    return Array.isArray(value) && value.every(isClassSchedule);
}

function getAgendaColorHue(color) {
    return agendaColorHues[color] || agendaColorHues[defaultAgendaColor];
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

function loadProjects() {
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
        classSchedules: project.classSchedules || []
    }));
}

function updateAgendaSummary() {
    if (plannerData.agenda.length === 0) {
        agendaSummary.textContent = "Nothing planned yet. Expand to add or view plans.";
        return;
    }

    const sortedAgenda = [...plannerData.agenda].sort((a, b) => a.time.localeCompare(b.time));
    const currentTime = new Date();
    const currentTimeText =
        `${String(currentTime.getHours()).padStart(2, "0")}:` +
        `${String(currentTime.getMinutes()).padStart(2, "0")}`;
    const nextItem = dayKey === todayKey
        ? sortedAgenda.find(item => item.time >= currentTimeText)
        : null;
    const countText = `${plannerData.agenda.length} ${plannerData.agenda.length === 1 ? "plan" : "plans"} ${dayKey === todayKey ? "today" : "on this date"}`;

    agendaSummary.textContent = nextItem
        ? `${countText}. Next: ${nextItem.time} ${nextItem.text}`
        : `${countText}. Expand to see the full agenda.`;
}

function getDailyProjectTargets() {
    return projects.flatMap(project => {
        const target = project.targets && project.targets[dayKey];
        if (!target) {
            return [];
        }

        const details = [];
        if (project.planningType === "reading" && target.fromPage && target.toPage) {
            details.push(`Pages ${target.fromPage}-${target.toPage}`);
        }
        if (target.focus) {
            details.push(target.focus);
        }
        if (details.length === 0) {
            return [];
        }

        return [{ project, description: details.join(" · ") }];
    });
}

function updateGoalsSummary() {
    const total = plannerData.goals.length;
    const completed = plannerData.goals.filter(goal => goal.done).length;
    const projectTargets = getDailyProjectTargets();

    if (total === 0) {
        goalsSummary.textContent = projectTargets.length > 0
            ? `${projectTargets.length} project ${projectTargets.length === 1 ? "target" : "targets"} on this date. ${projectTargets[0].project.name}: ${projectTargets[0].description}`
            : `No goals yet. Expand to ${dayKey === todayKey ? "choose today's focus" : "review this day's focus"}.`;
        return;
    }

    const nextGoal = plannerData.goals.find(goal => !goal.done);
    const goalsText = nextGoal
        ? `${completed} of ${total} goals complete. Next: ${nextGoal.text}`
        : `All ${total} goals complete.`;
    const targetText = projectTargets.length > 0
        ? ` ${projectTargets.length} project ${projectTargets.length === 1 ? "target" : "targets"} on this date.`
        : "";
    goalsSummary.textContent = `${goalsText}${targetText}`;
}

function renderProjectDailyTargets() {
    const projectTargets = getDailyProjectTargets();
    projectTargetList.replaceChildren();
    projectDailyTargets.hidden = projectTargets.length === 0;

    projectTargets.forEach(({ project, description }) => {
        const item = document.createElement("li");
        const projectName = document.createElement("strong");
        const targetDescription = document.createElement("span");

        item.className = "planner-item project-daily-target";
        item.style.setProperty("--project-hue", project.hue);
        projectName.className = "project-target-project";
        projectName.textContent = project.name;
        targetDescription.className = "planner-item-text";
        targetDescription.textContent = description;
        item.append(projectName, targetDescription);
        projectTargetList.appendChild(item);
    });
}

function formatAgendaTime(entry) {
    return entry.endTime ? `${entry.time}-${entry.endTime}` : entry.time;
}

function renderTimelineAgenda() {
    closeStudyNotesPopover();
    const eventsBySlot = timeSlotButtons.map(() => []);

    timeSlotButtons.forEach(slot => {
        slot.replaceChildren();
        slot.classList.remove("has-event", "timeline-slot-continuation", "has-project-session");
        slot.style.removeProperty("--slot-project-hue");
        slot.style.removeProperty("--slot-agenda-hue");
        slot.style.removeProperty("background");
        slot.setAttribute("aria-label", slot.dataset.intervalLabel);
        slot.removeAttribute("title");
    });

    const timelineItems = [
        ...plannerData.agenda.map(entry => ({
            kind: "agenda",
            startTime: entry.time,
            endTime: entry.endTime,
            title: entry.text,
            detail: "",
            hue: getAgendaColorHue(entry.color)
        })),
        ...plannerData.studySessions.map(session => {
            const project = projects.find(item => item.id === session.projectId);
            const pageRange = session.planningType === "reading" && session.pagesFrom && session.pagesTo
                ? `Pages ${session.pagesFrom}-${session.pagesTo}. `
                : "";

            return {
                kind: "study",
                session,
                project,
                startTime: session.startTime,
                endTime: session.endTime,
                title: project ? project.name : "Project",
                detail: `${pageRange}${session.notes}`,
                hue: project ? project.hue : 245
            };
        }),
        ...projects.flatMap(project =>
            project.planningType === "class"
                ? (project.classSchedules || [])
                    .filter(schedule =>
                        schedule.startDate <= dayKey &&
                        dayKey <= schedule.endDate &&
                        schedule.days.includes(selectedDate.getDay())
                    )
                    .map(schedule => ({
                        kind: "class",
                        scheduleId: schedule.id,
                        startTime: schedule.startTime,
                        endTime: schedule.endTime,
                        title: project.name,
                        hue: project.hue,
                        cancelled: plannerData.cancelledClassSchedules.includes(schedule.id)
                    }))
                : []
        )
    ];

    timelineItems.forEach(item => {
        const [startHour, startMinute] = item.startTime.split(":").map(Number);
        const startMinutes = startHour * 60 + startMinute;
        const startSlot = Math.floor(startMinutes / 15);
        const [endHour, endMinute] = item.endTime
            ? item.endTime.split(":").map(Number)
            : [startHour, startMinute + 15];
        const endMinutes = endHour * 60 + endMinute;
        const endSlot = Math.min(96, Math.ceil(endMinutes / 15));

        const lastSlot = item.cancelled
            ? startSlot + 1
            : Math.max(startSlot + 1, endSlot);
        for (let slotIndex = startSlot; slotIndex < lastSlot; slotIndex++) {
            eventsBySlot[slotIndex].push(item);
        }

        const event = document.createElement("span");
        const time = document.createElement("time");
        const text = document.createElement("span");
        const startButton = timeSlotButtons[startSlot];

        event.className = item.kind === "study" || item.kind === "class"
            ? "timeline-event timeline-study-event"
            : "timeline-event";
        if (item.kind === "class") {
            event.classList.add("timeline-class-toggle");
            event.setAttribute("role", "button");
            event.tabIndex = 0;
            event.setAttribute("aria-pressed", String(item.cancelled));
            event.setAttribute(
                "aria-label",
                item.cancelled
                    ? `${item.title}, ${item.startTime}-${item.endTime}, cancelled. Activate to restore class.`
                    : `${item.title}, ${item.startTime}-${item.endTime}. Activate to mark cancelled.`
            );
            event.title = item.cancelled
                ? "Cancelled class — click to restore"
                : "Click to mark this class cancelled";
            if (item.cancelled) {
                event.classList.add("is-cancelled");
            }
            const toggleClassCancellation = eventClick => {
                eventClick.stopPropagation();
                const previousCancelled = plannerData.cancelledClassSchedules.slice();
                if (item.cancelled) {
                    plannerData.cancelledClassSchedules =
                        plannerData.cancelledClassSchedules.filter(id => id !== item.scheduleId);
                } else {
                    plannerData.cancelledClassSchedules.push(item.scheduleId);
                }
                if (!savePlannerData()) {
                    plannerData.cancelledClassSchedules = previousCancelled;
                    renderTimelineAgenda();
                    return;
                }
                renderTimelineAgenda();
            };
            event.addEventListener("click", toggleClassCancellation);
            event.addEventListener("keydown", eventKey => {
                if (eventKey.key === "Enter" || eventKey.key === " ") {
                    eventKey.preventDefault();
                    toggleClassCancellation(eventKey);
                }
            });
        }
        if (item.kind === "study") {
            event.classList.add("timeline-study-note-trigger");
            event.setAttribute("role", "button");
            event.tabIndex = 0;
            event.setAttribute("aria-haspopup", "dialog");
            event.setAttribute("aria-expanded", "false");
            event.setAttribute("aria-label", `${item.title}, ${item.startTime}-${item.endTime}. Show study notes and actions.`);
            event.title = "Show study notes, edit, or delete";
            const showStudyNotes = eventClick => {
                eventClick.stopPropagation();
                openStudyNotesPopover(event, item.session, item.project);
            };
            event.addEventListener("click", showStudyNotes);
            event.addEventListener("keydown", eventKey => {
                if (eventKey.key === "Enter" || eventKey.key === " ") {
                    eventKey.preventDefault();
                    showStudyNotes(eventKey);
                }
            });
        }
        time.className = "timeline-event-time";
        time.dateTime = item.startTime;
        time.textContent = item.kind === "class"
            ? `${item.startTime} - ${item.endTime}`
            : `${item.startTime}${item.endTime ? `-${item.endTime}` : ""}`;
        text.className = "timeline-event-text";
        if (item.kind === "class") {
            const label = document.createElement("strong");
            label.className = "timeline-class-label";
            label.textContent = "Class:";
            text.append(label, document.createTextNode(` ${item.title}`));
        } else {
            text.textContent = item.title;
        }
        if (!item.cancelled) {
            event.append(time);
        }
        event.append(text);
        if (item.detail && item.kind !== "study" && item.kind !== "class") {
            const detail = document.createElement("span");
            detail.className = "timeline-event-detail";
            detail.textContent = item.detail;
            event.appendChild(detail);
        }
        if (item.kind === "study" || item.kind === "class") {
            event.style.setProperty("--project-hue", item.hue);
        }
        startButton.appendChild(event);
    });

    timeSlotButtons.forEach((slot, slotIndex) => {
        const events = eventsBySlot[slotIndex];

        if (events.length === 0) {
            return;
        }

        const descriptions = events.map(item =>
            `${item.startTime}${item.endTime ? `-${item.endTime}` : ""} ${item.title}`
        );
        const hasEventStart = events.some(entry => {
            const [hour, minute] = entry.startTime.split(":").map(Number);
            return Math.floor((hour * 60 + minute) / 15) === slotIndex;
        });
        const projectHues = [...new Set(
            events
                .filter(item =>
                    (item.kind === "study" || item.kind === "class") && !item.cancelled
                )
                .map(item => item.hue)
        )];
        const eventHues = [...new Set(events.map(item => item.hue))];

        const onlyCancelledClasses = events.every(item => item.kind === "class" && item.cancelled);
        if (!onlyCancelledClasses) {
            slot.classList.add("has-event");
        }
        if (!hasEventStart) {
            slot.classList.add("timeline-slot-continuation");
        }
        if (projectHues.length === 1) {
            slot.classList.add("has-project-session");
            slot.style.setProperty("--slot-project-hue", projectHues[0]);
        }
        if (onlyCancelledClasses) {
            slot.style.removeProperty("background");
        } else if (eventHues.length > 1) {
            const colorStops = eventHues.map((hue, index) => {
                const start = index * 100 / eventHues.length;
                const end = (index + 1) * 100 / eventHues.length;
                return `hsl(${hue} 50% 48% / 0.16) ${start}% ${end}%`;
            });
            slot.style.background = `linear-gradient(90deg, ${colorStops.join(", ")})`;
        } else if (projectHues.length === 0 && eventHues.length === 1) {
            slot.style.setProperty("--slot-agenda-hue", eventHues[0]);
        }
        slot.title = descriptions.join(" | ");
        slot.setAttribute("aria-label", `${slot.dataset.intervalLabel}: ${descriptions.join("; ")}`);
    });
}

function loadPlannerData() {
    const saved = localStorage.getItem(storageKey);

    if (saved === null) {
        return false;
    }

    const parsed = JSON.parse(saved);
    const storedStudySessions = parsed && typeof parsed.studySessions !== "undefined"
        ? parsed.studySessions
        : [];
    const storedCancelledClasses = parsed && typeof parsed.cancelledClassSchedules !== "undefined"
        ? parsed.cancelledClassSchedules
        : [];
    const validAgenda = Array.isArray(parsed && parsed.agenda) &&
        parsed.agenda.every(item =>
            item &&
            typeof item.time === "string" &&
            /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(item.time) &&
            (
                typeof item.endTime === "undefined" ||
                item.endTime === "" ||
                (
                    typeof item.endTime === "string" &&
                    /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(item.endTime) &&
                    item.endTime > item.time
                )
            ) &&
            typeof item.text === "string" &&
            (
                typeof item.color === "undefined" ||
                Object.prototype.hasOwnProperty.call(agendaColorHues, item.color)
            )
        );
    const validStudySessions = Array.isArray(storedStudySessions) &&
        storedStudySessions.every(session => {
            if (!session) {
                return false;
            }

            const hasValidPages =
                (session.pagesFrom === null && session.pagesTo === null) ||
                (
                    Number.isInteger(session.pagesFrom) &&
                    session.pagesFrom > 0 &&
                    Number.isInteger(session.pagesTo) &&
                    session.pagesTo >= session.pagesFrom
                );

            return typeof session.id === "string" &&
                typeof session.projectId === "string" &&
                (
                    typeof session.planningType === "undefined" ||
                    ["reading", "course", "build", "class"].includes(session.planningType)
                ) &&
                isClockTime(session.startTime) &&
                isClockTime(session.endTime) &&
                session.endTime > session.startTime &&
                hasValidPages &&
                typeof session.notes === "string";
        });

    if (
        !parsed ||
        typeof parsed !== "object" ||
        !validAgenda ||
        !isChecklist(parsed.goals) ||
        !isChecklist(parsed.tasks) ||
        !(typeof parsed.notes === "string" || isNoteList(parsed.notes)) ||
        !validStudySessions ||
        !Array.isArray(storedCancelledClasses) ||
        !storedCancelledClasses.every(id => typeof id === "string")
    ) {
        throw new Error("Saved planner data has an invalid format.");
    }

    plannerData.agenda = parsed.agenda.map(entry => ({
        ...entry,
        color: entry.color || defaultAgendaColor
    }));
    plannerData.goals = parsed.goals;
    plannerData.tasks = parsed.tasks;
    plannerData.notes = typeof parsed.notes === "string"
        ? parsed.notes.trim()
            ? [{ id: `legacy-${dayKey}`, text: parsed.notes }]
            : []
        : parsed.notes;
    plannerData.studySessions = storedStudySessions.map(session => ({
        ...session,
        planningType: session.planningType || "reading"
    }));
    plannerData.cancelledClassSchedules = storedCancelledClasses;
    return true;
}

function savePlannerData() {
    try {
        localStorage.setItem(storageKey, JSON.stringify(plannerData));
        setSaveStatus(`Saved for ${dayKey} in this browser.`, false);
        return true;
    } catch (error) {
        console.error(`Could not save planner data for ${dayKey}.`, error);
        setSaveStatus("Couldn't save changes. Check this browser's storage settings.", true);
        return false;
    }
}

function updateStudyTargetHint() {
    const project = projects.find(item => item.id === studyProjectSelect.value);

    if (!project) {
        studyTargetHint.textContent = "Create a project to log study time.";
        return;
    }

    if (project.planningType === "class") {
        const scheduledClasses = (project.classSchedules || []).filter(schedule =>
            schedule.startDate <= dayKey &&
            dayKey <= schedule.endDate &&
            schedule.days.includes(selectedDate.getDay())
        );
        studyTargetHint.textContent = scheduledClasses.length
            ? `Class scheduled ${scheduledClasses.map(schedule => `${schedule.startTime}-${schedule.endTime}`).join(", ")}.`
            : "No class scheduled for this date.";
        return;
    }

    const target = project.targets[dayKey];
    if (project.planningType === "reading") {
        studyTargetHint.textContent = target && target.fromPage && target.toPage
            ? `${dayKey === todayKey ? "Today's" : "This day's"} target for ${project.name}: pages ${target.fromPage}-${target.toPage}${target.focus ? ` · ${target.focus}` : ""}.`
            : `No reading target set for ${project.name} ${dayKey === todayKey ? "today" : "on this date"}. Set one on the Projects page.`;
        return;
    }

    studyTargetHint.textContent = target && target.focus
        ? `${dayKey === todayKey ? "Today's" : "This day's"} target for ${project.name}: ${target.focus}`
        : `No target set for ${project.name} ${dayKey === todayKey ? "today" : "on this date"}. Set one on the Projects page.`;
}

function updateStudyPlanningFields() {
    const project = projects.find(item => item.id === studyProjectSelect.value);
    const isReading = project && project.planningType === "reading";
    document.getElementById("study-pages-field").hidden = !isReading;
    document.getElementById("study-page-to-field").hidden = !isReading;
    document.getElementById("study-notes-label").textContent = !project || isReading
        ? "What did you read?"
        : project.planningType === "course"
            ? "What did you watch or learn?"
            : project.planningType === "class"
                ? "What did you learn in class?"
                : "What did you build or work on?";

    if (!isReading) {
        document.getElementById("study-page-from").value = "";
        document.getElementById("study-page-to").value = "";
    }
    updateStudyTargetHint();
}

function renderStudyProjectOptions() {
    const currentProjectId = studyProjectSelect.value;
    studyProjectSelect.replaceChildren();

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = projects.length ? "Choose a project..." : "Create a project first";
    placeholder.disabled = projects.length > 0;
    studyProjectSelect.appendChild(placeholder);

    projects
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .forEach(project => {
            const option = document.createElement("option");
            option.value = project.id;
            option.textContent = project.name;
            studyProjectSelect.appendChild(option);
        });

    studyProjectSelect.disabled = projects.length === 0;
    studySessionForm.querySelector('button[type="submit"]').disabled = projects.length === 0;
    studyProjectSelect.value = projects.some(project => project.id === currentProjectId)
        ? currentProjectId
        : projects.length
            ? projects[0].id
            : "";
    updateStudyPlanningFields();

    if (projects.length === 0) {
        studyLogStatus.textContent = "Create a project before logging study time.";
    } else {
        studyLogStatus.textContent = "";
    }
}

function getStudyDurationMinutes(session) {
    const [startHour, startMinute] = session.startTime.split(":").map(Number);
    const [endHour, endMinute] = session.endTime.split(":").map(Number);
    return endHour * 60 + endMinute - (startHour * 60 + startMinute);
}

function formatDuration(totalMinutes) {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    if (hours === 0) {
        return `${minutes}m`;
    }
    if (minutes === 0) {
        return `${hours}h`;
    }
    return `${hours}h ${minutes}m`;
}

function updateStudyTotal() {
    const totalMinutes = plannerData.studySessions.reduce(
        (total, session) => total + getStudyDurationMinutes(session),
        0
    );
    studyTotal.textContent = totalMinutes === 0
        ? `No study time logged ${dayKey === todayKey ? "today" : "on this date"}`
        : `${formatDuration(totalMinutes)} productive ${dayKey === todayKey ? "today" : "on this date"}`;
}

function renderStudySessions() {
    studySessionList.replaceChildren();

    if (plannerData.studySessions.length === 0) {
        createEmptyMessage(studySessionList, "No study sessions logged yet.");
        updateStudyTotal();
        return;
    }

    plannerData.studySessions
        .slice()
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
        .forEach(session => {
            const project = projects.find(item => item.id === session.projectId);
            const item = document.createElement("li");
            const time = document.createElement("time");
            const details = document.createElement("span");
            const title = document.createElement("span");
            const note = document.createElement("span");
            const pageRange = session.planningType === "reading" && session.pagesFrom && session.pagesTo
                ? `Pages ${session.pagesFrom}-${session.pagesTo}. `
                : "";

            item.className = "planner-item project-study-item";
            item.style.setProperty("--project-hue", project ? project.hue : 245);
            time.className = "planner-agenda-time";
            time.dateTime = session.startTime;
            time.textContent = `${session.startTime}-${session.endTime}`;
            details.className = "study-session-details";
            title.className = "planner-item-text study-session-project";
            title.textContent = project ? project.name : "Project";
            note.className = "study-session-note";
            note.textContent = `${pageRange}${session.notes}`;
            details.append(title, note);
            const actions = document.createElement("span");
            actions.className = "planner-item-actions";
            actions.append(
                createEditButton(() => beginStudySessionEdit(session), "study session"),
                createRemoveButton(() => removeStudySession(session.id), "study session")
            );
            item.append(time, details, actions);
            studySessionList.appendChild(item);
        });

    updateStudyTotal();
}

function removeStudySession(sessionId) {
    const sessionIndex = plannerData.studySessions.findIndex(item => item.id === sessionId);
    if (sessionIndex < 0) {
        return;
    }

    if (editingStudySessionId === sessionId) {
        cancelStudySessionEdit();
    }
    const removedSession = plannerData.studySessions.splice(sessionIndex, 1)[0];
    if (!savePlannerData()) {
        plannerData.studySessions.splice(sessionIndex, 0, removedSession);
        renderStudySessions();
        return;
    }
    renderStudySessions();
    renderTimelineAgenda();
}

function beginStudySessionEdit(session) {
    const project = projects.find(item => item.id === session.projectId);
    if (!project) {
        studyLogStatus.textContent = "This session's project is unavailable, so it can't be edited.";
        return;
    }

    editingStudySessionId = session.id;
    studyProjectSelect.value = session.projectId;
    updateStudyPlanningFields();
    document.getElementById("study-start-time").value = session.startTime;
    document.getElementById("study-end-time").value = session.endTime;
    document.getElementById("study-page-from").value = session.pagesFrom || "";
    document.getElementById("study-page-to").value = session.pagesTo || "";
    document.getElementById("study-notes").value = session.notes;
    studySessionForm.querySelector('button[type="submit"]').textContent = "Save changes";
    document.getElementById("study-cancel-edit").hidden = false;
    studyLogStatus.textContent = "Editing this study session.";
    document.getElementById("study-start-time").focus();
}

function cancelStudySessionEdit() {
    editingStudySessionId = null;
    studySessionForm.querySelector('button[type="submit"]').textContent = "Log study session";
    document.getElementById("study-cancel-edit").hidden = true;
    document.getElementById("study-notes").value = "";
    document.getElementById("study-page-from").value = "";
    document.getElementById("study-page-to").value = "";
    studyLogStatus.textContent = "";
}

function mergeStudyPageRanges(sessions) {
    const ranges = sessions
        .filter(session =>
            session.planningType === "reading" &&
            Number.isInteger(session.pagesFrom) &&
            Number.isInteger(session.pagesTo)
        )
        .map(session => ({ fromPage: session.pagesFrom, toPage: session.pagesTo }))
        .sort((a, b) => a.fromPage - b.fromPage || a.toPage - b.toPage);
    const mergedRanges = [];

    ranges.forEach(range => {
        const previousRange = mergedRanges[mergedRanges.length - 1];
        if (previousRange && range.fromPage <= previousRange.toPage + 1) {
            previousRange.toPage = Math.max(previousRange.toPage, range.toPage);
        } else {
            mergedRanges.push(range);
        }
    });

    return mergedRanges;
}

function scheduleSpacedRepetitionGoals(project) {
    if (
        !project.spacedRepetition ||
        project.planningType !== "reading"
    ) {
        return { count: 0, error: null };
    }

    const sourceSessions = plannerData.studySessions.filter(session =>
        session.projectId === project.id &&
        session.planningType === "reading" &&
        Number.isInteger(session.pagesFrom) &&
        Number.isInteger(session.pagesTo)
    );
    if (sourceSessions.length === 0) {
        return { count: 0, error: null };
    }

    const pageRanges = mergeStudyPageRanges(sourceSessions);
    const pageDescription = pageRanges
        .map(range => range.fromPage === range.toPage
            ? String(range.fromPage)
            : `${range.fromPage}-${range.toPage}`)
        .join(", ");
    const sourceSessionIds = new Set(sourceSessions.map(session => session.id));
    const intervals = [1, 3, 7, 14];
    const changes = [];
    try {
        intervals.forEach(intervalDays => {
            const reviewDate = new Date(`${dayKey}T00:00:00`);
            reviewDate.setDate(reviewDate.getDate() + intervalDays);
            const reviewDayKey = localDateKey(reviewDate);
            const key = `planner-day:${reviewDayKey}`;
            const previousValue = localStorage.getItem(key);
            const dayData = previousValue === null
                ? { agenda: [], goals: [], tasks: [], notes: "", studySessions: [] }
                : JSON.parse(previousValue);
            if (!dayData || typeof dayData !== "object" || Array.isArray(dayData)) {
                throw new Error(`Saved planner data for ${reviewDayKey} has an invalid format.`);
            }
            if (typeof dayData.goals === "undefined") {
                dayData.goals = [];
            }
            if (!isChecklist(dayData.goals)) {
                throw new Error(`The goal list for ${reviewDayKey} has an invalid format.`);
            }
            if (typeof dayData.tasks === "undefined") {
                dayData.tasks = [];
            }
            if (!isChecklist(dayData.tasks)) {
                throw new Error(`The task list for ${reviewDayKey} has an invalid format.`);
            }
            const groupId = `${project.id}|${dayKey}|${intervalDays}`;
            const existingReview = dayData.goals.find(goal =>
                goal.review && goal.review.groupId === groupId
            );
            const previousRanges = existingReview && existingReview.review.pageRanges;
            const rangesUnchanged = Array.isArray(previousRanges) &&
                JSON.stringify(previousRanges) === JSON.stringify(pageRanges);
            dayData.goals = dayData.goals.filter(goal =>
                !goal.review || goal.review.groupId !== groupId
            );
            dayData.goals.push({
                id: `spaced-review-${groupId}`,
                text: `Review pages ${pageDescription} · ${project.name} (${intervalDays}-day review)`,
                done: rangesUnchanged && existingReview.done,
                review: {
                    groupId,
                    projectId: project.id,
                    sourceDate: dayKey,
                    sourceSessionIds: [...sourceSessionIds],
                    intervalDays,
                    pageRanges
                }
            });
            dayData.tasks = dayData.tasks.filter(task =>
                !(
                    task.review &&
                    task.review.projectId === project.id &&
                    sourceSessionIds.has(task.review.sourceSessionId) &&
                    task.review.intervalDays === intervalDays
                )
            );
            const nextValue = JSON.stringify(dayData);
            if (nextValue === previousValue) {
                return;
            }
            changes.push({ key, previousValue, nextValue });
        });

        const written = [];
        try {
            changes.forEach(change => {
                localStorage.setItem(change.key, change.nextValue);
                written.push(change);
            });
        } catch (error) {
            written.reverse().forEach(change => {
                try {
                    if (change.previousValue === null) {
                        localStorage.removeItem(change.key);
                    } else {
                        localStorage.setItem(change.key, change.previousValue);
                    }
                } catch (restoreError) {
                    console.error(`Could not restore ${change.key} after review scheduling failed.`, restoreError);
                }
            });
            throw error;
        }
        return { count: changes.length, error: null };
    } catch (error) {
        console.error("Could not schedule spaced-repetition reviews.", error);
        return { count: 0, error };
    }
}

function scheduleCurrentDaySpacedRepetitionGoals() {
    if (dayKey < todayKey) {
        return;
    }

    let updated = false;
    let hasError = false;
    projects
        .filter(project => project.spacedRepetition && project.planningType === "reading")
        .forEach(project => {
            const result = scheduleSpacedRepetitionGoals(project);
            if (result.error) {
                hasError = true;
            } else if (result.count > 0) {
                updated = true;
            }
        });
    if (hasError) {
        studyLogStatus.textContent =
            "Study reviews couldn't be updated. Check this browser's saved data and storage settings.";
        studyLogStatus.classList.add("is-error");
    } else if (updated) {
        studyLogStatus.textContent = "Spaced-repetition goals updated from today's logged page ranges.";
        studyLogStatus.classList.remove("is-error");
    }
}

function bindStudySessionForm() {
    const startInput = document.getElementById("study-start-time");
    const endInput = document.getElementById("study-end-time");
    const pagesFromInput = document.getElementById("study-page-from");
    const pagesToInput = document.getElementById("study-page-to");
    const notesInput = document.getElementById("study-notes");
    const submitButton = studySessionForm.querySelector('button[type="submit"]');
    const cancelButton = document.getElementById("study-cancel-edit");

    [startInput, endInput].forEach(input => {
        input.addEventListener("input", () => endInput.setCustomValidity(""));
    });
    [pagesFromInput, pagesToInput].forEach(input => {
        input.addEventListener("input", () => {
            pagesFromInput.setCustomValidity("");
            pagesToInput.setCustomValidity("");
        });
    });

    studyProjectSelect.addEventListener("change", updateStudyPlanningFields);
    cancelButton.addEventListener("click", cancelStudySessionEdit);
    studySessionForm.addEventListener("submit", event => {
        event.preventDefault();
        const startTime = startInput.value;
        const endTime = endInput.value;
        const notes = notesInput.value.trim();
        const pagesFrom = pagesFromInput.value === "" ? null : Number(pagesFromInput.value);
        const pagesTo = pagesToInput.value === "" ? null : Number(pagesToInput.value);

        if (endTime <= startTime) {
            endInput.setCustomValidity("Finish time must be later than start time.");
            endInput.reportValidity();
            return;
        }

        if ((pagesFrom === null) !== (pagesTo === null)) {
            const missingPageInput = pagesFrom === null ? pagesFromInput : pagesToInput;
            missingPageInput.setCustomValidity("Enter both page numbers, or leave both blank.");
            missingPageInput.reportValidity();
            return;
        }

        if (pagesFrom !== null && pagesTo < pagesFrom) {
            pagesToInput.setCustomValidity("The ending page must be the same as or later than the starting page.");
            pagesToInput.reportValidity();
            return;
        }

        const projectId = studyProjectSelect.value;
        const project = projects.find(item => item.id === projectId);
        if (!project) {
            studyLogStatus.textContent = "Choose an available project before logging study time.";
            return;
        }

        const session = {
            id: editingStudySessionId || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            projectId,
            planningType: project.planningType,
            startTime,
            endTime,
            pagesFrom,
            pagesTo,
            notes
        };
        const editingIndex = editingStudySessionId === null
            ? -1
            : plannerData.studySessions.findIndex(item => item.id === editingStudySessionId);
        const previousSession = editingIndex >= 0
            ? plannerData.studySessions[editingIndex]
            : null;
        if (editingIndex >= 0) {
            plannerData.studySessions[editingIndex] = session;
        } else {
            plannerData.studySessions.push(session);
        }
        if (!savePlannerData()) {
            if (editingIndex >= 0) {
                plannerData.studySessions[editingIndex] = previousSession;
            } else {
                plannerData.studySessions.pop();
            }
            renderStudySessions();
            return;
        }
        const wasEditing = editingIndex >= 0;
        const reviewResult = wasEditing
            ? { count: 0, error: null }
            : scheduleSpacedRepetitionGoals(project);
        editingStudySessionId = null;
        submitButton.textContent = "Log study session";
        cancelButton.hidden = true;
        renderStudySessions();
        renderTimelineAgenda();
        studyLogStatus.classList.toggle("is-error", Boolean(reviewResult.error));
        if (wasEditing) {
            studyLogStatus.textContent = "Study session updated in this browser.";
        } else if (reviewResult.error) {
            studyLogStatus.textContent = "Study session saved, but spaced-repetition reviews couldn't be scheduled.";
        } else if (reviewResult.count) {
            studyLogStatus.textContent = `Study session saved; ${reviewResult.count} spaced-repetition reviews scheduled.`;
        } else if (
            project.spacedRepetition &&
            (!Number.isInteger(pagesFrom) || !Number.isInteger(pagesTo))
        ) {
            studyLogStatus.textContent = "Study session saved. Add a page range to schedule spaced-repetition reviews.";
        } else {
            studyLogStatus.textContent = "Study session saved in this browser.";
        }
        notesInput.value = "";
        pagesFromInput.value = "";
        pagesToInput.value = "";
        notesInput.focus();
    });
}

function createEmptyMessage(list, message) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "planner-empty";
    emptyItem.textContent = message;
    list.appendChild(emptyItem);
}

function createRemoveButton(onRemove, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "planner-remove-button";
    button.textContent = "Remove";
    button.setAttribute("aria-label", `Remove ${label}`);
    button.addEventListener("click", onRemove);
    return button;
}

function createEditButton(onEdit, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "planner-remove-button";
    button.textContent = "Edit";
    button.setAttribute("aria-label", `Edit ${label}`);
    button.addEventListener("click", onEdit);
    return button;
}

function renderAgenda() {
    renderTimelineAgenda();
    updateAgendaSummary();
    agendaList.replaceChildren();

    if (plannerData.agenda.length === 0) {
        createEmptyMessage(agendaList, "No plans added yet.");
        return;
    }

    plannerData.agenda
        .map((entry, index) => ({ entry, index }))
        .sort((a, b) => a.entry.time.localeCompare(b.entry.time))
        .forEach(({ entry, index }) => {
            const item = document.createElement("li");
            const time = document.createElement("time");
            const text = document.createElement("span");
            const actions = document.createElement("span");

            item.className = "planner-item agenda-list-item";
            item.style.setProperty("--agenda-hue", getAgendaColorHue(entry.color));
            actions.className = "planner-item-actions";
            time.className = "planner-agenda-time";
            time.dateTime = entry.time;
            time.textContent = formatAgendaTime(entry);
            text.className = "planner-item-text";
            text.textContent = entry.text;
            actions.append(
                createEditButton(() => beginAgendaEdit(index), "agenda item"),
                createRemoveButton(() => {
                    if (editingAgendaIndex === index) {
                        cancelAgendaEdit();
                    } else if (editingAgendaIndex !== null && editingAgendaIndex > index) {
                        editingAgendaIndex -= 1;
                    }
                    const removedEntry = plannerData.agenda.splice(index, 1)[0];
                    if (!savePlannerData()) {
                        plannerData.agenda.splice(index, 0, removedEntry);
                    }
                    renderAgenda();
                }, "agenda item")
            );
            item.append(time, text, actions);
            agendaList.appendChild(item);
        });
}

function renderChecklist(list, entries, dataKey, entryLabel) {
    if (dataKey === "goals") {
        updateGoalsSummary();
        renderProjectDailyTargets();
    }

    list.replaceChildren();

    if (entries.length === 0 && (dataKey !== "goals" || getDailyProjectTargets().length === 0)) {
        createEmptyMessage(list, `No ${entryLabel}s added yet.`);
        return;
    }

    entries.forEach((entry, index) => {
        const item = document.createElement("li");
        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        const text = document.createElement("span");

        item.className = entry.done ? "planner-item is-complete" : "planner-item";
        label.className = "planner-check-label";
        checkbox.type = "checkbox";
        checkbox.checked = entry.done;
        checkbox.setAttribute("aria-label", `Mark ${entryLabel} complete`);
        checkbox.addEventListener("change", () => {
            entry.done = checkbox.checked;
            item.classList.toggle("is-complete", entry.done);
            if (dataKey === "goals") {
                updateGoalsSummary();
            }
            savePlannerData();
        });
        text.className = "planner-item-text";
        text.textContent = entry.text;
        label.append(checkbox, text);
        const actions = document.createElement("span");
        actions.className = "planner-item-actions";
        actions.append(
            createEditButton(() => beginChecklistEdit(dataKey, index, `${dataKey}-text`), entryLabel),
            createRemoveButton(() => {
                if (editingChecklistEntry && editingChecklistEntry.dataKey === dataKey) {
                    if (editingChecklistEntry.index === index) {
                        cancelChecklistEdit();
                    } else if (editingChecklistEntry.index > index) {
                        editingChecklistEntry.index -= 1;
                    }
                }
                plannerData[dataKey].splice(index, 1);
                renderChecklist(list, plannerData[dataKey], dataKey, entryLabel);
                savePlannerData();
            }, entryLabel)
        );
        item.append(label, actions);
        list.appendChild(item);
    });
}

function beginChecklistEdit(dataKey, index, inputId) {
    const form = document.getElementById(`${dataKey}-form`);
    const input = document.getElementById(inputId);
    if (editingChecklistEntry) {
        cancelChecklistEdit();
    }

    editingChecklistEntry = { dataKey, index, inputId };
    input.value = plannerData[dataKey][index].text;
    form.classList.add("is-editing");
    form.querySelector('button[type="submit"]').textContent = "Save changes";
    form.querySelector(".form-cancel-button").hidden = false;
    input.focus();
}

function cancelChecklistEdit() {
    if (!editingChecklistEntry) {
        return;
    }
    const { dataKey, inputId } = editingChecklistEntry;
    const form = document.getElementById(`${dataKey}-form`);
    document.getElementById(inputId).value = "";
    form.classList.remove("is-editing");
    form.querySelector('button[type="submit"]').textContent = "Add";
    form.querySelector(".form-cancel-button").hidden = true;
    editingChecklistEntry = null;
}

function bindTextEntryForm(formId, inputId, dataKey, list, entryLabel) {
    const form = document.getElementById(formId);
    const input = document.getElementById(inputId);
    const submitButton = form.querySelector('button[type="submit"]');
    const cancelButton = form.querySelector(".form-cancel-button");

    cancelButton.addEventListener("click", cancelChecklistEdit);

    form.addEventListener("submit", event => {
        event.preventDefault();
        const text = input.value.trim();

        if (!text) {
            input.focus();
            return;
        }

        if (editingChecklistEntry && editingChecklistEntry.dataKey === dataKey) {
            const { index } = editingChecklistEntry;
            const entry = plannerData[dataKey][index];
            const previousText = entry.text;
            entry.text = text;
            if (!savePlannerData()) {
                entry.text = previousText;
                return;
            }
            cancelChecklistEdit();
        } else {
            if (editingChecklistEntry) {
                cancelChecklistEdit();
            }
            plannerData[dataKey].push({ text, done: false });
            if (!savePlannerData()) {
                plannerData[dataKey].pop();
                return;
            }
            input.value = "";
        }
        renderChecklist(list, plannerData[dataKey], dataKey, entryLabel);
        submitButton.textContent = "Add";
        input.focus();
    });
}

const agendaForm = document.getElementById("agenda-form");
const agendaTextInput = document.getElementById("agenda-text");
const agendaColorSelect = document.getElementById("agenda-color");
const agendaCancelButton = document.getElementById("agenda-cancel-edit");
const agendaEndTimeInput = document.getElementById("agenda-end-time");
const agendaStartTimeInput = document.getElementById("agenda-time");
const clearAgendaTimeError = () => {
    agendaEndTimeInput.setCustomValidity("");
};

function beginAgendaEdit(index) {
    const entry = plannerData.agenda[index];
    if (!entry) {
        return;
    }

    editingAgendaIndex = index;
    agendaStartTimeInput.value = entry.time;
    agendaEndTimeInput.value = entry.endTime || "";
    agendaTextInput.value = entry.text;
    agendaColorSelect.value = entry.color || defaultAgendaColor;
    agendaForm.classList.add("is-editing");
    agendaForm.querySelector('button[type="submit"]').textContent = "Save changes";
    agendaCancelButton.hidden = false;
    agendaTextInput.focus();
}

function cancelAgendaEdit() {
    editingAgendaIndex = null;
    agendaForm.reset();
    agendaForm.classList.remove("is-editing");
    agendaForm.querySelector('button[type="submit"]').textContent = "Add";
    agendaCancelButton.hidden = true;
    clearAgendaTimeError();
}

agendaCancelButton.addEventListener("click", cancelAgendaEdit);
agendaEndTimeInput.addEventListener("input", clearAgendaTimeError);
agendaStartTimeInput.addEventListener("input", clearAgendaTimeError);

agendaForm.addEventListener("submit", event => {
    event.preventDefault();
    const time = agendaStartTimeInput.value;
    const endTime = agendaEndTimeInput.value;
    const text = agendaTextInput.value.trim();
    const color = agendaColorSelect.value;

    if (!time || !text) {
        agendaTextInput.focus();
        return;
    }

    if (endTime && endTime <= time) {
        agendaEndTimeInput.setCustomValidity("Finish time must be later than start time.");
        agendaEndTimeInput.reportValidity();
        return;
    }

    const previousEntry = editingAgendaIndex === null
        ? null
        : plannerData.agenda[editingAgendaIndex];
    if (editingAgendaIndex === null) {
        plannerData.agenda.push({ time, endTime, text, color });
    } else {
        plannerData.agenda[editingAgendaIndex] = { time, endTime, text, color };
    }
    if (!savePlannerData()) {
        if (previousEntry) {
            plannerData.agenda[editingAgendaIndex] = previousEntry;
        } else {
            plannerData.agenda.pop();
        }
        renderAgenda();
        return;
    }

    cancelAgendaEdit();
    renderAgenda();
    agendaTextInput.focus();
});

bindTextEntryForm("goals-form", "goals-text", "goals", goalsList, "goal");
bindTextEntryForm("tasks-form", "tasks-text", "tasks", tasksList, "task");

const workspaceToggle = document.getElementById("workspace-toggle");
const dailyMain = document.getElementById("dailyMain");
workspaceToggle.addEventListener("click", () => {
    const isExpanded = workspaceToggle.getAttribute("aria-expanded") === "true";
    workspaceToggle.setAttribute("aria-expanded", String(!isExpanded));
    workspaceToggle.textContent = isExpanded ? "Show panels" : "Hide panels";
    dailyMain.classList.toggle("workspace-collapsed", isExpanded);
});

function renderNotes() {
    notesList.replaceChildren();
    if (plannerData.notes.length === 0) {
        createEmptyMessage(notesList, "No notes added yet.");
        return;
    }

    plannerData.notes.forEach(note => {
        const item = document.createElement("li");
        const text = document.createElement("span");
        const actions = document.createElement("span");
        item.className = "planner-note-entry";
        text.className = "planner-note-text";
        text.textContent = note.text;
        text.dir = "auto";
        actions.className = "planner-item-actions";
        actions.append(
            createEditButton(() => {
                openNoteEditor(note);
            }, "note"),
            createRemoveButton(() => {
                const noteIndex = plannerData.notes.findIndex(item => item.id === note.id);
                const removedNote = plannerData.notes.splice(noteIndex, 1)[0];
                if (!savePlannerData()) {
                    plannerData.notes.splice(noteIndex, 0, removedNote);
                }
                if (editingNoteId === note.id) {
                    cancelNoteEdit();
                }
                renderNotes();
            }, "note")
        );
        item.append(text, actions);
        notesList.appendChild(item);
    });
}

function openNoteEditor(note) {
    editingNoteId = note ? note.id : null;
    notesInput.value = note ? note.text : "";
    notesSaveButton.textContent = note ? "Save changes" : "Save note";
    notesEditorHeading.textContent = note ? "Edit note" : "Add a note";
    notesEditorStatus.textContent = "";
    if (!notesDialog.open) {
        notesDialog.showModal();
    }
    notesInput.focus();
}

function resetNoteEditor() {
    editingNoteId = null;
    notesInput.value = "";
    notesSaveButton.textContent = "Save note";
    notesEditorHeading.textContent = "Add a note";
    notesEditorStatus.textContent = "";
}

function cancelNoteEdit() {
    resetNoteEditor();
    if (notesDialog.open) {
        notesDialog.close();
    }
}

addNoteButton.addEventListener("click", () => openNoteEditor(null));
notesCancelEditButton.addEventListener("click", cancelNoteEdit);
notesDialog.addEventListener("cancel", resetNoteEditor);
notesForm.addEventListener("submit", event => {
    event.preventDefault();
    const text = notesInput.value.trim();
    if (!text) {
        notesEditorStatus.textContent = "Write a note before saving.";
        notesInput.focus();
        return;
    }

    if (editingNoteId) {
        const note = plannerData.notes.find(item => item.id === editingNoteId);
        if (!note) {
            cancelNoteEdit();
            renderNotes();
            return;
        }
        const previousText = note.text;
        note.text = text;
        if (!savePlannerData()) {
            note.text = previousText;
            notesEditorStatus.textContent = "Couldn't save this note. Check this browser's storage settings.";
            renderNotes();
            return;
        }
    } else {
        const note = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            text
        };
        plannerData.notes.push(note);
        if (!savePlannerData()) {
            plannerData.notes.pop();
            notesEditorStatus.textContent = "Couldn't save this note. Check this browser's storage settings.";
            renderNotes();
            return;
        }
    }

    resetNoteEditor();
    notesDialog.close();
    renderNotes();
});

bindStudySessionForm();

try {
    const hasSavedData = loadPlannerData();
    renderNotes();
    setSaveStatus(
        hasSavedData
            ? `Loaded planner data for ${dayKey} from this browser.`
            : `No saved entries for ${dayKey}. New entries autosave here by date.`,
        false
    );
} catch (error) {
    console.error(`Could not load planner data for ${dayKey}.`, error);
    setSaveStatus(`Couldn't load saved data for ${dayKey}. Check this browser's storage settings.`, true);
}

try {
    projects = loadProjects();
} catch (error) {
    console.error("Could not load projects.", error);
    studyLogStatus.textContent = "Couldn't load projects. Check this browser's storage settings.";
}

renderStudyProjectOptions();
scheduleCurrentDaySpacedRepetitionGoals();
renderStudySessions();
renderAgenda();
renderChecklist(goalsList, plannerData.goals, "goals", "goal");
renderChecklist(tasksList, plannerData.tasks, "tasks", "task");

window.addEventListener("storage", event => {
    if (event.key !== projectsStorageKey) {
        return;
    }

    try {
        projects = loadProjects();
        renderStudyProjectOptions();
        scheduleCurrentDaySpacedRepetitionGoals();
        renderStudySessions();
        renderTimelineAgenda();
        renderChecklist(goalsList, plannerData.goals, "goals", "goal");
    } catch (error) {
        console.error("Could not reload projects.", error);
        studyLogStatus.textContent = "Couldn't reload projects. Refresh this page to try again.";
    }
});

