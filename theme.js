const plannerThemeStorageKey = "planner-theme";
let plannerTheme = "day";
let plannerThemeLoadError = null;

try {
    plannerTheme = localStorage.getItem(plannerThemeStorageKey) === "night" ? "night" : "day";
} catch (error) {
    plannerThemeLoadError = error;
}

document.documentElement.dataset.theme = plannerTheme;

document.addEventListener("DOMContentLoaded", () => {
    const themeButton = document.getElementById("theme-toggle");
    const themeStatus = document.getElementById("theme-status");
    if (!themeButton || !themeStatus) {
        return;
    }

    const updateThemeButton = () => {
        themeButton.setAttribute("aria-pressed", String(plannerTheme === "night"));
    };
    updateThemeButton();

    if (plannerThemeLoadError) {
        console.error("Could not load the saved theme preference.", plannerThemeLoadError);
        themeStatus.textContent = "Couldn't load the saved theme preference.";
    }

    themeButton.addEventListener("click", () => {
        const nextTheme = plannerTheme === "night" ? "day" : "night";
        try {
            localStorage.setItem(plannerThemeStorageKey, nextTheme);
        } catch (error) {
            console.error("Could not save the theme preference.", error);
            plannerTheme = nextTheme;
            document.documentElement.dataset.theme = plannerTheme;
            updateThemeButton();
            themeStatus.textContent = "Theme changed for this page but couldn't be saved.";
            return;
        }

        plannerTheme = nextTheme;
        document.documentElement.dataset.theme = plannerTheme;
        updateThemeButton();
        themeStatus.textContent = `${plannerTheme === "night" ? "Night" : "Day"} theme enabled.`;
    });

    window.addEventListener("storage", event => {
        if (event.key !== plannerThemeStorageKey) {
            return;
        }
        plannerTheme = event.newValue === "night" ? "night" : "day";
        document.documentElement.dataset.theme = plannerTheme;
        updateThemeButton();
        themeStatus.textContent = "Theme updated in another tab.";
    });
});
