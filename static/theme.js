function systemPrefersDark() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function isDarkActive() {
    const saved = document.documentElement.getAttribute("data-theme");
    if (saved === "dark") {
        return true;
    }
    if (saved === "light") {
        return false;
    }
    return systemPrefersDark();
}

function updateToggleLabel(button) {
    button.textContent = isDarkActive() ? "☀️ Light mode" : "🌙 Dark mode";
}

function initThemeToggle() {
    const button = document.querySelector(".theme-toggle");
    if (!button) {
        return;
    }
    updateToggleLabel(button);
    button.addEventListener("click", function () {
        const next = isDarkActive() ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        try {
            localStorage.setItem("theme", next);
        } catch (error) {
            // Storage can be unavailable (e.g. private browsing); the toggle still works for this page view.
        }
        updateToggleLabel(button);
    });
}

document.addEventListener("DOMContentLoaded", initThemeToggle);
