const UNDO_SECONDS = 5;
const SWIPE_THRESHOLD = 80;
const SWIPE_MAX_DRAG = 150;
const PILL_MAX_WIDTH = 72;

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

function resetSwipeVisuals(li) {
    const row = li.querySelector(".swipe-row");
    const pill = li.querySelector(".swipe-pill");
    row.style.transition = "";
    row.style.transform = "";
    pill.style.transition = "";
    pill.style.width = "";
    pill.style.opacity = "";
    pill.classList.remove("ready");
}

function removeExpense(li) {
    const id = li.dataset.id;
    if (pendingDeletes[id]) {
        return;
    }

    const amount = parseFloat(li.dataset.amount);
    const category = li.dataset.category;
    const deleteUrl = li.dataset.deleteUrl;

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
    resetSwipeVisuals(entry.li);
    adjustTotals(entry.li.dataset.category, parseFloat(entry.li.dataset.amount), 1);
    delete pendingDeletes[lastPendingId];
    lastPendingId = null;
    hideUndoToast();
}

function initUndoButton() {
    const undoButton = document.getElementById("undo-btn");
    if (undoButton) {
        undoButton.addEventListener("click", undoDelete);
    }
}

function initSwipe() {
    document.querySelectorAll(".expense-list li[data-id]").forEach(function (li) {
        const row = li.querySelector(".swipe-row");
        const pill = li.querySelector(".swipe-pill");

        let startX = 0;
        let startY = 0;
        let dragging = false;
        let horizontal = false;

        function handleStart(x, y) {
            startX = x;
            startY = y;
            dragging = true;
            horizontal = false;
            row.style.transition = "none";
            pill.style.transition = "none";
        }

        function handleMove(x, y) {
            if (!dragging) {
                return false;
            }
            const deltaX = x - startX;
            const deltaY = y - startY;

            if (!horizontal) {
                if (Math.abs(deltaX) < 10 && Math.abs(deltaY) < 10) {
                    return false;
                }
                horizontal = Math.abs(deltaX) > Math.abs(deltaY);
                if (!horizontal) {
                    dragging = false;
                    return false;
                }
            }

            const clamped = Math.max(Math.min(deltaX, 0), -SWIPE_MAX_DRAG);
            row.style.transform = "translateX(" + clamped + "px)";

            const progress = Math.min(Math.abs(clamped) / SWIPE_THRESHOLD, 1);
            pill.style.width = progress * PILL_MAX_WIDTH + "px";
            pill.style.opacity = String(progress);
            pill.classList.toggle("ready", progress >= 1);

            return true;
        }

        function handleEnd() {
            if (!dragging) {
                return;
            }
            dragging = false;
            row.style.transition = "";
            pill.style.transition = "";

            const match = /translateX\((-?\d+(\.\d+)?)px\)/.exec(row.style.transform);
            const finalX = match ? parseFloat(match[1]) : 0;

            if (horizontal && Math.abs(finalX) >= SWIPE_THRESHOLD) {
                removeExpense(li);
            } else {
                resetSwipeVisuals(li);
            }
        }

        row.addEventListener("touchstart", function (event) {
            handleStart(event.touches[0].clientX, event.touches[0].clientY);
        });

        row.addEventListener(
            "touchmove",
            function (event) {
                if (handleMove(event.touches[0].clientX, event.touches[0].clientY)) {
                    event.preventDefault();
                }
            },
            { passive: false }
        );

        row.addEventListener("touchend", handleEnd);

        row.addEventListener("mousedown", function (event) {
            handleStart(event.clientX, event.clientY);
            event.preventDefault();

            function onMouseMove(moveEvent) {
                handleMove(moveEvent.clientX, moveEvent.clientY);
            }
            function onMouseUp() {
                document.removeEventListener("mousemove", onMouseMove);
                document.removeEventListener("mouseup", onMouseUp);
                handleEnd();
            }

            document.addEventListener("mousemove", onMouseMove);
            document.addEventListener("mouseup", onMouseUp);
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

function initMonthPicker() {
    const monthInput = document.getElementById("month-input");
    if (monthInput) {
        monthInput.addEventListener("change", function () {
            monthInput.form.submit();
        });
    }
}

document.addEventListener("DOMContentLoaded", function () {
    initTabs();
    initUndoButton();
    initSwipe();
    initMonthPicker();
});
