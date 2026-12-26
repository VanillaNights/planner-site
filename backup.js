const backupFormat = "planner-site-backup";
const exportButton = document.getElementById("export-backup");
const chooseBackupButton = document.getElementById("choose-backup");
const importInput = document.getElementById("import-backup");
const backupStatus = document.getElementById("backup-status");

function getPlannerStorageKeys() {
    const keys = [];
    for (let index = 0; index < localStorage.length; index += 1) {
        const key = localStorage.key(index);
        if (key === "planner-projects" || /^planner-day:\d{4}-\d{2}-\d{2}$/.test(key || "")) {
            keys.push(key);
        }
    }
    return keys;
}

function setBackupStatus(message, isError) {
    backupStatus.textContent = message;
    backupStatus.classList.toggle("is-error", isError);
}

function createBackup() {
    const days = {};
    let projects = null;
    getPlannerStorageKeys().forEach(key => {
        if (key === "planner-projects") {
            projects = localStorage.getItem(key);
        } else {
            days[key] = localStorage.getItem(key);
        }
    });

    return {
        format: backupFormat,
        version: 1,
        exportedAt: new Date().toISOString(),
        projects,
        days
    };
}

function isBackupDateKey(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00`);
    const localDate = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
    return !Number.isNaN(date.getTime()) && localDate === value;
}

function isBackupClassSchedule(schedule) {
    return schedule &&
        typeof schedule.id === "string" &&
        Array.isArray(schedule.days) &&
        schedule.days.length > 0 &&
        schedule.days.every(day => Number.isInteger(day) && day >= 0 && day <= 6) &&
        new Set(schedule.days).size === schedule.days.length &&
        isBackupDateKey(schedule.startDate) &&
        isBackupDateKey(schedule.endDate) &&
        schedule.endDate >= schedule.startDate &&
        typeof schedule.startTime === "string" &&
        /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(schedule.startTime) &&
        typeof schedule.endTime === "string" &&
        /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(schedule.endTime) &&
        schedule.endTime > schedule.startTime;
}

function isBackupClassScheduleList(value) {
    return Array.isArray(value) && value.every(isBackupClassSchedule);
}

function isBackupTopicList(value) {
    if (!Array.isArray(value) || !value.every(topic =>
        topic &&
        typeof topic.id === "string" &&
        topic.id.length > 0 &&
        (topic.parentId === null || typeof topic.parentId === "string") &&
        typeof topic.name === "string" &&
        topic.name.trim().length > 0
    )) {
        return false;
    }

    const topicsById = new Map(value.map(topic => [topic.id, topic]));
    if (topicsById.size !== value.length) {
        return false;
    }
    return value.every(topic => {
        const visited = new Set([topic.id]);
        let parentId = topic.parentId;
        while (parentId !== null) {
            if (!topicsById.has(parentId) || visited.has(parentId)) {
                return false;
            }
            visited.add(parentId);
            parentId = topicsById.get(parentId).parentId;
        }
        return true;
    });
}

function isBackupTopicPlanList(value, topics) {
    const topicIds = new Set(topics.map(topic => topic.id));
    return Array.isArray(value) && value.every(plan =>
        plan &&
        typeof plan.id === "string" &&
        topicIds.has(plan.topicId) &&
        isBackupDateKey(plan.date) &&
        typeof plan.done === "boolean"
    );
}

function isBackupReadingPlan(value) {
    return value &&
        typeof value === "object" &&
        typeof value.id === "string" &&
        Number.isInteger(value.totalPages) &&
        value.totalPages > 0 &&
        Number.isInteger(value.pagesPerDay) &&
        value.pagesPerDay > 0 &&
        isBackupDateKey(value.startDate) &&
        Array.isArray(value.excludedRanges) &&
        value.excludedRanges.every(range =>
            range &&
            Number.isInteger(range.fromPage) &&
            Number.isInteger(range.toPage) &&
            range.fromPage > 0 &&
            range.toPage >= range.fromPage &&
            range.toPage <= value.totalPages
        );
}

function isBackupProjectList(value) {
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
            isBackupClassScheduleList(project.classSchedules)
        ) &&
        (
            typeof project.spacedRepetition === "undefined" ||
            typeof project.spacedRepetition === "boolean"
        ) &&
        (
            typeof project.topics === "undefined" ||
            isBackupTopicList(project.topics)
        ) &&
        (
            typeof project.topicPlans === "undefined" ||
            isBackupTopicPlanList(project.topicPlans, project.topics || [])
        ) &&
        (
            typeof project.readingPlan === "undefined" ||
            isBackupReadingPlan(project.readingPlan)
        )
    );
}

function isBackupChecklist(value) {
    return Array.isArray(value) && value.every(item =>
        item &&
        typeof item.text === "string" &&
        typeof item.done === "boolean"
    );
}

function isBackupNotes(value) {
    return typeof value === "string" || (
        Array.isArray(value) &&
        value.every(note =>
            note &&
            typeof note.id === "string" &&
            typeof note.text === "string"
        )
    );
}

function isBackupStudySession(session) {
    return session &&
        typeof session.id === "string" &&
        typeof session.projectId === "string" &&
        (
            typeof session.planningType === "undefined" ||
            ["reading", "course", "build", "class"].includes(session.planningType)
        ) &&
        typeof session.startTime === "string" &&
        /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(session.startTime) &&
        typeof session.endTime === "string" &&
        /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(session.endTime) &&
        session.endTime > session.startTime &&
        (
            (session.pagesFrom === null && session.pagesTo === null) ||
            (
                Number.isInteger(session.pagesFrom) &&
                session.pagesFrom > 0 &&
                Number.isInteger(session.pagesTo) &&
                session.pagesTo >= session.pagesFrom
            )
        ) &&
        typeof session.notes === "string";
}

function isBackupDay(value) {
    return value &&
        typeof value === "object" &&
        Array.isArray(value.agenda) &&
        value.agenda.every(item =>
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
            typeof item.text === "string"
        ) &&
        isBackupChecklist(value.goals) &&
        isBackupChecklist(value.tasks) &&
        isBackupNotes(value.notes) &&
        (
            typeof value.studySessions === "undefined" ||
            (Array.isArray(value.studySessions) && value.studySessions.every(isBackupStudySession))
        ) &&
        (
            typeof value.cancelledClassSchedules === "undefined" ||
            (
                Array.isArray(value.cancelledClassSchedules) &&
                value.cancelledClassSchedules.every(id => typeof id === "string")
            )
        );
}

function validateBackup(value) {
    if (
        !value ||
        value.format !== backupFormat ||
        value.version !== 1 ||
        !(value.projects === null || typeof value.projects === "string") ||
        !value.days ||
        typeof value.days !== "object" ||
        Array.isArray(value.days)
    ) {
        throw new Error("This is not a supported Planner backup file.");
    }

    if (value.projects !== null) {
        let projects;
        try {
            projects = JSON.parse(value.projects);
        } catch (error) {
            throw new Error("The project data in this backup is invalid.");
        }
        if (!isBackupProjectList(projects)) {
            throw new Error("The project data in this backup is invalid.");
        }
    }

    Object.keys(value.days).forEach(key => {
        if (!/^planner-day:\d{4}-\d{2}-\d{2}$/.test(key) || typeof value.days[key] !== "string") {
            throw new Error("A daily record in this backup has an invalid format.");
        }
        let day;
        try {
            day = JSON.parse(value.days[key]);
        } catch (error) {
            throw new Error(`The daily record for ${key.slice("planner-day:".length)} is invalid.`);
        }
        if (!isBackupDay(day)) {
            throw new Error(`The daily record for ${key.slice("planner-day:".length)} is invalid.`);
        }
    });
}

function restoreBackup(backup) {
    const previousEntries = getPlannerStorageKeys().map(key => ({
        key,
        value: localStorage.getItem(key)
    }));

    try {
        getPlannerStorageKeys().forEach(key => localStorage.removeItem(key));
        if (backup.projects !== null) {
            localStorage.setItem("planner-projects", backup.projects);
        }
        Object.keys(backup.days).forEach(key => {
            localStorage.setItem(key, backup.days[key]);
        });
    } catch (error) {
        try {
            getPlannerStorageKeys().forEach(key => localStorage.removeItem(key));
            previousEntries.forEach(entry => localStorage.setItem(entry.key, entry.value));
        } catch (restoreError) {
            console.error("Could not restore the previous planner data after a failed import.", restoreError);
        }
        throw error;
    }
}

exportButton.addEventListener("click", () => {
    try {
        const backup = createBackup();
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const date = new Date();
        const dateKey = [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");

        link.href = url;
        link.download = `planner-backup-${dateKey}.json`;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setBackupStatus("Backup downloaded.", false);
    } catch (error) {
        console.error("Could not export planner data.", error);
        setBackupStatus("Couldn't create a backup. Check this browser's storage settings.", true);
    }
});

chooseBackupButton.addEventListener("click", () => importInput.click());

importInput.addEventListener("change", async () => {
    const file = importInput.files[0];
    if (!file) {
        return;
    }

    try {
        const backup = JSON.parse(await file.text());
        validateBackup(backup);
        const dayCount = Object.keys(backup.days).length;
        const projectCount = backup.projects === null ? 0 : JSON.parse(backup.projects).length;
        if (!window.confirm(
            `Import ${projectCount} project(s) and ${dayCount} day(s)? This replaces planner data saved in this browser.`
        )) {
            setBackupStatus("Import cancelled.", false);
            return;
        }

        restoreBackup(backup);
        setBackupStatus("Backup imported. Reloading planner...", false);
        window.location.reload();
    } catch (error) {
        console.error("Could not import planner backup.", error);
        setBackupStatus(error.message || "Couldn't import this backup file.", true);
    } finally {
        importInput.value = "";
    }
});
