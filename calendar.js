const calendarView = document.getElementById("calendar-view");
const calendarHeading = document.getElementById("calendar-period-heading");
const calendarWeekdayHeadings = document.getElementById("calendar-weekday-headings");
const calendarStatus = document.getElementById("calendar-status");
const previousPeriodButton = document.getElementById("previous-period-button");
const nextPeriodButton = document.getElementById("next-period-button");
const todayButton = document.getElementById("calendar-today-button");
const weekViewButton = document.getElementById("week-view-button");
const monthViewButton = document.getElementById("month-view-button");
const agendaColorHues = {
    indigo: 245,
    blue: 215,
    teal: 170,
    amber: 38,
    rose: 345
};
const weekOrder = [6, 0, 1, 2, 3, 4, 5];
const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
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
const jalaliDayFormatter = new Intl.NumberFormat("fa-IR");
const gregorianWeekdayFormatter = new Intl.DateTimeFormat("fa-IR", { weekday: "short" });
const todayKey = localDateKey(new Date());
const requestedDate = new URLSearchParams(window.location.search).get("date");
let selectedDate = isValidDateKey(requestedDate)
    ? new Date(`${requestedDate}T00:00:00`)
    : new Date();
let viewMode = new URLSearchParams(window.location.search).get("view") === "month"
    ? "month"
    : "week";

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

function isClockTime(value) {
    return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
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

    throw new Error("Could not find the start of this Persian calendar month.");
}

function shiftJalaliMonth(date, direction) {
    const currentMonthStart = getJalaliMonthStart(date);
    const targetMonth = new Date(currentMonthStart);
    targetMonth.setDate(targetMonth.getDate() + (direction < 0 ? -1 : 35));
    const targetMonthStart = getJalaliMonthStart(targetMonth);
    const targetMonthParts = getJalaliParts(targetMonthStart);
    const selectedDay = getJalaliParts(date).day;
    let monthLength = 1;
    const cursor = new Date(targetMonthStart);

    while (true) {
        cursor.setDate(cursor.getDate() + 1);
        const parts = getJalaliParts(cursor);
        if (parts.year !== targetMonthParts.year || parts.month !== targetMonthParts.month) {
            break;
        }
        monthLength += 1;
    }

    targetMonthStart.setDate(targetMonthStart.getDate() + Math.min(selectedDay, monthLength) - 1);
    return targetMonthStart;
}

function isValidClassSchedule(schedule) {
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

function readCalendarProjects(issues) {
    const saved = localStorage.getItem("planner-projects");
    if (saved === null) {
        return [];
    }

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) {
        throw new Error("Saved project data is not a list.");
    }

    return parsed.flatMap(project => {
        if (
            !project ||
            typeof project.name !== "string" ||
            !Number.isInteger(project.hue) ||
            project.hue < 0 ||
            project.hue > 359
        ) {
            issues.push("A saved project could not be displayed.");
            return [];
        }

        const schedules = project.classSchedules === undefined ? [] : project.classSchedules;
        if (!Array.isArray(schedules)) {
            issues.push(`Class schedules for ${project.name} could not be read.`);
            return [{ ...project, classSchedules: [], targets: project.targets || {} }];
        }

        const validSchedules = schedules.filter(isValidClassSchedule);
        if (validSchedules.length !== schedules.length) {
            issues.push(`Some class schedules for ${project.name} have invalid data.`);
        }

        return [{
            ...project,
            classSchedules: validSchedules,
            targets: project.targets && typeof project.targets === "object" ? project.targets : {}
        }];
    });
}

function readDayData(date, issues) {
    const key = `planner-day:${localDateKey(date)}`;
    const empty = { agenda: [], goals: [], tasks: [], studySessions: [], cancelledClassSchedules: [] };
    const saved = localStorage.getItem(key);
    if (saved === null) {
        return empty;
    }

    let parsed;
    try {
        parsed = JSON.parse(saved);
    } catch (error) {
        console.error(`Could not read planner data for ${key}.`, error);
        issues.push(`Planner data for ${localDateKey(date)} could not be read.`);
        return empty;
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        issues.push(`Planner data for ${localDateKey(date)} has an invalid format.`);
        return empty;
    }

    function readList(name, isValid) {
        const value = typeof parsed[name] === "undefined" ? [] : parsed[name];
        if (!Array.isArray(value)) {
            issues.push(`The ${name} list for ${localDateKey(date)} has an invalid format.`);
            return [];
        }
        const validEntries = value.filter(isValid);
        if (validEntries.length !== value.length) {
            issues.push(`Some ${name} entries for ${localDateKey(date)} could not be displayed.`);
        }
        return validEntries;
    }

    const cancelledClassSchedules = parsed.cancelledClassSchedules === undefined
        ? []
        : parsed.cancelledClassSchedules;
    if (
        !Array.isArray(cancelledClassSchedules) ||
        !cancelledClassSchedules.every(id => typeof id === "string")
    ) {
        issues.push(`Cancelled class data for ${localDateKey(date)} has an invalid format.`);
    }

    return {
        agenda: readList("agenda", entry =>
            entry &&
            isClockTime(entry.time) &&
            typeof entry.text === "string" &&
            (
                typeof entry.endTime === "undefined" ||
                entry.endTime === "" ||
                (isClockTime(entry.endTime) && entry.endTime > entry.time)
            )
        ),
        goals: readList("goals", entry =>
            entry && typeof entry.text === "string" && typeof entry.done === "boolean"
        ),
        tasks: readList("tasks", entry =>
            entry && typeof entry.text === "string" && typeof entry.done === "boolean"
        ),
        studySessions: readList("studySessions", session =>
            session &&
            typeof session.projectId === "string" &&
            isClockTime(session.startTime) &&
            isClockTime(session.endTime) &&
            session.endTime > session.startTime &&
            typeof session.notes === "string"
        ),
        cancelledClassSchedules: Array.isArray(cancelledClassSchedules)
            ? cancelledClassSchedules.filter(id => typeof id === "string")
            : []
    };
}

function getProjectTargets(dateKey, projects) {
    return projects.flatMap(project => {
        const target = project.targets && project.targets[dateKey];
        if (!target || typeof target !== "object") {
            return [];
        }

        const details = [];
        if (
            project.planningType === "reading" &&
            Number.isInteger(target.fromPage) &&
            Number.isInteger(target.toPage)
        ) {
            details.push(`Pages ${target.fromPage}-${target.toPage}`);
        }
        if (typeof target.focus === "string" && target.focus) {
            details.push(target.focus);
        }
        return details.length
            ? [{ kind: "target", title: `${project.name}: ${details.join(" · ")}`, hue: project.hue }]
            : [];
    });
}

function getDayEvents(date, data, projects) {
    const dateKey = localDateKey(date);
    const events = [
        ...data.agenda.map(entry => ({
            kind: "agenda",
            startTime: entry.time,
            endTime: entry.endTime,
            title: entry.text,
            hue: agendaColorHues[entry.color] || agendaColorHues.indigo
        })),
        ...data.tasks.map(entry => ({
            kind: entry.review ? "review" : "task",
            title: entry.text,
            done: entry.done,
            hue: entry.review
                ? (projects.find(project => project.id === entry.review.projectId) || {}).hue || 245
                : 245
        })),
        ...data.goals.map(entry => ({
            kind: "goal",
            title: entry.text,
            done: entry.done,
            hue: 170
        })),
        ...data.studySessions.map(session => {
            const project = projects.find(item => item.id === session.projectId);
            return {
                kind: "study",
                startTime: session.startTime,
                endTime: session.endTime,
                title: project ? project.name : "Project",
                detail: session.notes,
                hue: project ? project.hue : 245
            };
        }),
        ...projects.flatMap(project =>
            project.planningType === "class"
                ? project.classSchedules
                    .filter(schedule =>
                        schedule.startDate <= dateKey &&
                        dateKey <= schedule.endDate &&
                        schedule.days.includes(date.getDay())
                    )
                    .map(schedule => ({
                        kind: data.cancelledClassSchedules.includes(schedule.id)
                            ? "cancelled-class"
                            : "class",
                        startTime: schedule.startTime,
                        endTime: schedule.endTime,
                        title: project.name,
                        cancelled: data.cancelledClassSchedules.includes(schedule.id),
                        hue: project.hue
                    }))
                : []
        ),
        ...getProjectTargets(dateKey, projects)
    ];

    return events.sort((a, b) =>
        (a.startTime || "99:99").localeCompare(b.startTime || "99:99")
    );
}

function createDayUrl(date) {
    const url = new URL("index.html", window.location.href);
    const dateKey = localDateKey(date);
    if (dateKey === todayKey) {
        url.searchParams.delete("date");
    } else {
        url.searchParams.set("date", dateKey);
    }
    return url.href;
}

function createDayHeader(date, mode) {
    const link = document.createElement("a");
    const jalali = document.createElement("span");
    const gregorian = document.createElement("span");

    link.className = "calendar-day-link";
    link.href = createDayUrl(date);
    link.setAttribute("aria-label", `Open planner for ${jalaliDateFormatter.format(date)} (${localDateKey(date)})`);
    jalali.className = mode === "month" ? "calendar-day-number" : "calendar-day-jalali";
    jalali.textContent = mode === "month"
        ? jalaliDayFormatter.format(getJalaliParts(date).day)
        : jalaliDateFormatter.format(date);
    gregorian.className = "calendar-day-gregorian";
    gregorian.textContent = mode === "month"
        ? String(date.getDate())
        : localDateKey(date);
    link.append(jalali, gregorian);
    return link;
}

function createCalendarEvent(event, compact) {
    const item = document.createElement("li");
    const time = document.createElement("span");
    const title = document.createElement("span");

    item.className = `calendar-event is-${event.kind}`;
    if (event.done) {
        item.classList.add("is-complete");
    }
    if (event.cancelled) {
        item.classList.add("is-cancelled");
    }
    item.style.setProperty("--calendar-event-hue", event.hue);
    if (event.startTime) {
        time.className = "calendar-event-time";
        time.textContent = `${event.startTime}${event.endTime ? `-${event.endTime}` : ""}`;
        item.appendChild(time);
    }
    title.className = "calendar-event-title";
    title.textContent = event.title;
    item.appendChild(title);
    if (!compact && event.detail) {
        const detail = document.createElement("span");
        detail.className = "calendar-event-detail";
        detail.textContent = event.detail;
        item.appendChild(detail);
    }
    item.title = event.startTime
        ? `${event.startTime}${event.endTime ? `-${event.endTime}` : ""} ${event.title}`
        : event.title;
    return item;
}

function createDayCard(date, mode, projects, dayData, monthParts) {
    const dateKey = localDateKey(date);
    const isMonthView = mode === "month";
    const isCurrentMonth = !monthParts || (
        getJalaliParts(date).year === monthParts.year &&
        getJalaliParts(date).month === monthParts.month
    );
    const card = document.createElement("article");
    const header = document.createElement("header");
    const summary = document.createElement("p");
    const eventList = document.createElement("ul");
    const events = getDayEvents(date, dayData, projects);
    const displayedEvents = events;

    card.className = `calendar-day-card ${isMonthView ? "is-month-day" : "is-week-day"}`;
    if (!isCurrentMonth) {
        card.classList.add("is-outside-month");
    }
    if (dateKey === todayKey) {
        card.classList.add("is-today");
    }
    if (dateKey === localDateKey(selectedDate)) {
        card.classList.add("is-selected");
    }
    header.className = "calendar-day-header";
    header.appendChild(createDayHeader(date, mode));
    summary.className = "calendar-day-summary";
    const summaryParts = [];
    if (dayData.goals.length) {
        summaryParts.push(`${dayData.goals.length} ${dayData.goals.length === 1 ? "goal" : "goals"}`);
    }
    if (dayData.tasks.length) {
        summaryParts.push(`${dayData.tasks.length} ${dayData.tasks.length === 1 ? "task" : "tasks"}`);
    }
    summary.textContent = summaryParts.join(" · ");
    eventList.className = "calendar-event-list";
    displayedEvents.forEach(event => eventList.appendChild(createCalendarEvent(event, isMonthView)));
    if (!isMonthView && events.length === 0) {
        const empty = document.createElement("li");
        empty.className = "calendar-no-events";
        empty.textContent = "No scheduled items";
        eventList.appendChild(empty);
    }

    card.append(header);
    if (summary.textContent) {
        card.append(summary);
    }
    card.append(eventList);
    return card;
}

function renderWeekdayHeadings() {
    calendarWeekdayHeadings.replaceChildren();
    const saturday = new Date(2026, 11, 12);
    for (let index = 0; index < weekOrder.length; index += 1) {
        const weekday = document.createElement("span");
        weekday.textContent = gregorianWeekdayFormatter.format(saturday);
        calendarWeekdayHeadings.appendChild(weekday);
        saturday.setDate(saturday.getDate() + 1);
    }
}

function renderCalendar() {
    const issues = [];
    let projects = [];
    try {
        projects = readCalendarProjects(issues);
    } catch (error) {
        console.error("Could not load planner projects for the calendar.", error);
        issues.push("Project targets and class schedules could not be loaded.");
    }

    calendarView.replaceChildren();
    weekViewButton.setAttribute("aria-pressed", String(viewMode === "week"));
    monthViewButton.setAttribute("aria-pressed", String(viewMode === "month"));
    previousPeriodButton.textContent = `Previous ${viewMode}`;
    nextPeriodButton.textContent = `Next ${viewMode}`;
    previousPeriodButton.setAttribute("aria-label", `Previous ${viewMode}`);
    nextPeriodButton.setAttribute("aria-label", `Next ${viewMode}`);

    const dayCache = new Map();
    const getCachedDayData = date => {
        const key = localDateKey(date);
        if (!dayCache.has(key)) {
            dayCache.set(key, readDayData(date, issues));
        }
        return dayCache.get(key);
    };

    if (viewMode === "week") {
        calendarWeekdayHeadings.hidden = true;
        calendarView.className = "calendar-view calendar-week-grid";
        const weekStart = new Date(selectedDate);
        weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 1) % 7));
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        calendarHeading.textContent =
            `${jalaliDateFormatter.format(weekStart)} – ${jalaliDateFormatter.format(weekEnd)}`;

        for (let index = 0; index < 7; index += 1) {
            const date = new Date(weekStart);
            date.setDate(weekStart.getDate() + index);
            calendarView.appendChild(
                createDayCard(date, "week", projects, getCachedDayData(date), null)
            );
        }
    } else {
        calendarWeekdayHeadings.hidden = false;
        calendarView.className = "calendar-view calendar-month-grid";
        const monthStart = getJalaliMonthStart(selectedDate);
        const monthParts = getJalaliParts(monthStart);
        const gridStart = new Date(monthStart);
        gridStart.setDate(gridStart.getDate() - ((gridStart.getDay() + 1) % 7));
        calendarHeading.textContent = jalaliMonthFormatter.format(monthStart);

        for (let index = 0; index < 42; index += 1) {
            const date = new Date(gridStart);
            date.setDate(gridStart.getDate() + index);
            calendarView.appendChild(
                createDayCard(date, "month", projects, getCachedDayData(date), monthParts)
            );
        }
    }

    calendarStatus.classList.toggle("is-error", issues.length > 0);
    calendarStatus.textContent = issues.length
        ? `${issues.length} saved item(s) could not be displayed. Check the browser console for details.`
        : "Select a date to open its daily planner.";
}

weekViewButton.addEventListener("click", () => {
    viewMode = "week";
    renderCalendar();
});
monthViewButton.addEventListener("click", () => {
    viewMode = "month";
    renderCalendar();
});
previousPeriodButton.addEventListener("click", () => {
    if (viewMode === "week") {
        selectedDate.setDate(selectedDate.getDate() - 7);
    } else {
        selectedDate = shiftJalaliMonth(selectedDate, -1);
    }
    renderCalendar();
});
nextPeriodButton.addEventListener("click", () => {
    if (viewMode === "week") {
        selectedDate.setDate(selectedDate.getDate() + 7);
    } else {
        selectedDate = shiftJalaliMonth(selectedDate, 1);
    }
    renderCalendar();
});
todayButton.addEventListener("click", () => {
    selectedDate = new Date();
    renderCalendar();
});

window.addEventListener("storage", event => {
    if (
        event.key === "planner-projects" ||
        (event.key && /^planner-day:\d{4}-\d{2}-\d{2}$/.test(event.key))
    ) {
        renderCalendar();
    }
});

renderWeekdayHeadings();
renderCalendar();
