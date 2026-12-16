const UNDO_SECONDS = 5;
const SWIPE_THRESHOLD = 80;

const pendingDeletes = {};
let lastPendingId = null;

function formatMoney(amount) {
    return "£" + amount.toFixed(2);
}

function parseMoney(text) {
    return parseFloat(text.replace("£", "")) || 0;
}

function adjustTotals(category, amount, sign) {
    const totalEl = document.getElementById("total-amount");
    totalEl.textContent = formatMoney(parseMoney(totalEl.textContent) + sign * amount);

    const categoryEl = document.querySelector('.breakdown li[data-category="' + category + '"] .amount');
    if (categoryEl) {
        categoryEl.textContent = formatMoney(parseMoney(categoryEl.textContent) + sign * amount);
    }
}

function showUndoToast(item) {
    document.getElementById("undo-message").textContent = 'Deleted "' + item + '".';
    document.getElementById("undo-toast").classList.add("visible");
}

function hideUndoToast() {
    document.getElementById("undo-toast").classList.remove("visible");
}

function removeExpense(li) {
    const id = li.dataset.id;
    if (pendingDeletes[id]) {
        return;
    }

    const amount = parseFloat(li.dataset.amount);
    const category = li.dataset.category;
    const deleteUrl = li.querySelector(".delete-form").getAttribute("action");

    li.classList.add("removing");
    adjustTotals(category, amount, -1);
    showUndoToast(li.dataset.item);
    lastPendingId = id;

    const timeoutId = setTimeout(function () {
        finalizeDelete(id, deleteUrl, li);
    }, UNDO_SECONDS * 1000);

    pendingDeletes[id] = { li: li, timeoutId: timeoutId };
}

function finalizeDelete(id, deleteUrl, li) {
    delete pendingDeletes[id];
    if (lastPendingId === id) {
        hideUndoToast();
        lastPendingId = null;
    }
    if (li.parentNode) {
        li.parentNode.removeChild(li);
    }
    fetch(deleteUrl, {
        method: "POST",
        headers: { Accept: "application/json" },
    }).catch(function (error) {
        console.error("Failed to delete expense:", error);
    });
}

function undoDelete() {
    const entry = pendingDeletes[lastPendingId];
    if (!entry) {
        return;
    }
    clearTimeout(entry.timeoutId);
    entry.li.classList.remove("removing");
    adjustTotals(entry.li.dataset.category, parseFloat(entry.li.dataset.amount), 1);
    delete pendingDeletes[lastPendingId];
    lastPendingId = null;
    hideUndoToast();
}

function initDeleteButtons() {
    document.querySelectorAll(".expense-list .delete-form").forEach(function (form) {
        form.addEventListener("submit", function (event) {
            event.preventDefault();
            removeExpense(form.closest("li"));
        });
    });

    const undoButton = document.getElementById("undo-btn");
    if (undoButton) {
        undoButton.addEventListener("click", undoDelete);
    }
}

function initSwipe() {
    document.querySelectorAll(".expense-list .swipe-row").forEach(function (row) {
        let startX = 0;
        let startY = 0;
        let dragging = false;
        let horizontal = false;

        row.addEventListener("touchstart", function (event) {
            startX = event.touches[0].clientX;
            startY = event.touches[0].clientY;
            dragging = true;
            horizontal = false;
            row.style.transition = "none";
        });

        row.addEventListener(
            "touchmove",
            function (event) {
                if (!dragging) {
                    return;
                }
                const deltaX = event.touches[0].clientX - startX;
                const deltaY = event.touches[0].clientY - startY;

                if (!horizontal) {
                    if (Math.abs(deltaX) < 10 && Math.abs(deltaY) < 10) {
                        return;
                    }
                    horizontal = Math.abs(deltaX) > Math.abs(deltaY);
                    if (!horizontal) {
                        dragging = false;
                        return;
                    }
                }

                event.preventDefault();
                const clamped = Math.max(Math.min(deltaX, 0), -150);
                row.style.transform = "translateX(" + clamped + "px)";
            },
            { passive: false }
        );

        row.addEventListener("touchend", function () {
            if (!dragging) {
                return;
            }
            dragging = false;
            row.style.transition = "";

            const match = /translateX\((-?\d+(\.\d+)?)px\)/.exec(row.style.transform);
            const finalX = match ? parseFloat(match[1]) : 0;

            if (horizontal && finalX <= -SWIPE_THRESHOLD) {
                removeExpense(row.closest("li"));
            } else {
                row.style.transform = "";
            }
        });
    });
}

function setActiveTab(tab) {
    document.querySelectorAll(".tab-btn").forEach(function (button) {
        button.classList.toggle("active", button.dataset.tab === tab);
    });
    document.querySelectorAll(".tab-panel").forEach(function (panel) {
        panel.classList.toggle("active", panel.dataset.tabPanel === tab);
    });
}

function initTabs() {
    const buttons = document.querySelectorAll(".tab-btn");
    if (!buttons.length) {
        return;
    }

    try {
        const savedTab = localStorage.getItem("activeTab");
        if (savedTab) {
            setActiveTab(savedTab);
        }
    } catch (error) {
        // Storage can be unavailable (e.g. private browsing); keeps the server-rendered default tab.
    }

    buttons.forEach(function (button) {
        button.addEventListener("click", function () {
            setActiveTab(button.dataset.tab);
            try {
                localStorage.setItem("activeTab", button.dataset.tab);
            } catch (error) {
                // Storage can be unavailable (e.g. private browsing); the tab still switches for this page view.
            }
        });
    });
}

document.addEventListener("DOMContentLoaded", function () {
    initTabs();
    initDeleteButtons();
    initSwipe();
});
