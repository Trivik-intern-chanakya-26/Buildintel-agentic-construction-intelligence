/**
 * CORE INITIALIZATION
 */
window.appState = {};

/**
 * GLOBAL HELPERS
 */
/**
 * GLOBAL ENGINE STATE (MANDATORY PER REQUIREMENTS)
 */
window.dashboardReady = false;
window.datasetValid = false;
window.currentView = "onboarding";

window.isDatasetValid = function() {
    try {
        const raw = localStorage.getItem("dataset");
        if (!raw) return false;
        const data = JSON.parse(raw);
        return data && Array.isArray(data.rows) && data.rows.length > 0;
    } catch (e) { return false; }
};

document.addEventListener('DOMContentLoaded', async () => {
    console.log("⚡ [Boot] BuildIntel AI initialization started...");
    
    // Sync initial state
    window.datasetValid = window.isDatasetValid();
    window.dashboardReady = window.datasetValid && (sessionStorage.getItem("appInitialized") === "true");
    
    try {
        ThemeManager.applySavedTheme();
        await UI.loadComponent('header-target', 'components/header.html');

        // DIRECT ROUTING: Load the correct component immediately to prevent flicker
        if (window.dashboardReady) {
            console.log("🎯 [Boot] Dashboard Ready. Direct Entry.");
            window.currentView = sessionStorage.getItem("activeView") || "dashboard";
            await UI.loadComponent('view-target', `components/${window.currentView}.html`);
            if (window.currentView === 'dashboard') await Dashboard.init();
        } else {
            console.log("📂 [Boot] Entry Gate: Onboarding Required.");
            window.currentView = "onboarding";
            await UI.loadComponent('view-target', 'components/onboarding.html');
            setupOnboardingListeners();
        }



        // Setup Navigation Groups
        setupNavigation();

        // Setup Toggles
        setupToggles();

        // Initialize Theme Toggle Logic
        ThemeManager.init();

        // Setup Sticky Header Effect
        setupStickyHeader();
        
        console.log("✅ [Boot] System ready.");
    } catch (err) {
        console.error("❌ [Boot] System failure during initialization:", err);
    }
});

function setupOnboardingListeners() {
    const btn = document.getElementById('onboarding-initialize-btn');
    const input = document.getElementById('onboarding-file-input');
    if (!btn || !input) return;

    btn.onclick = async () => {
        if (window.isDatasetValid()) {
            console.log("📊 [Onboarding] Data exists. Entering Dashboard.");
            sessionStorage.setItem("appInitialized", "true");
            await UI.loadComponent('view-target', 'components/dashboard.html');
            if (typeof Dashboard !== 'undefined') await Dashboard.init();
            
            // Dispatch view changed event for sidebar sync
            window.dispatchEvent(new CustomEvent('viewChanged', { detail: { view: 'dashboard' } }));
        } else {
            console.log("📂 [Onboarding] No data. Triggering upload.");
            input.click();
        }
    };

    input.onchange = (e) => {
        if (e.target && e.target.files.length) {
            if (typeof Dashboard !== 'undefined') {
                console.log("📁 [Onboarding] File selected. Starting ingestion...");
                Dashboard.handleUpload(e.target.files[0]);
            } else {
                console.error("Dashboard controller not found for upload.");
            }
        }
    };
}




function setupStickyHeader() {
    const header = document.querySelector('.header');
    if (!header) return;

    window.addEventListener('scroll', () => {
        if (window.scrollY > 20) {
            header.classList.add('header-scrolled');
        } else {
            header.classList.remove('header-scrolled');
        }
    });
}

/**
 * STANDARD NAVIGATION & VIEW SWITCHING
 */
function setupNavigation() {
    const navItems = document.querySelectorAll('.nav-item');

    navItems.forEach(item => {
        const view = item.getAttribute('data-view');
        // Logic for Smart Reports is handled in reports.js via ID 'downloadReportBtn'
        if (!view) return;

        item.onclick = async (e) => {
            // SECURITY CHECK: Block navigation if dashboard is not fully ready/initialized
            if (!window.dashboardReady) {
                console.warn("🚫 Navigation blocked: Platform not initialized.");
                UI.showNotification("Intelligence Gap Detected. Please complete ingestion to unlock this section.", "error");
                return;
            }



            // Update UI State
            navItems.forEach(i => i.classList.remove('active'));
            item.classList.add('active');

            // Switch View - UI.loadComponent now handles the 'view-enter' animation
            await UI.loadComponent('view-target', `components/${view}.html`);


            // Re-initialize specific view logic
            if (view === 'dashboard') await Dashboard.init();
            else if (view === 'analytics') await Analytics.init();
            else if (view === 'drilldown') await Drilldown.init();
            else if (view === 'risk') await Risk.init();
            else if (view === 'insights') await Insights.init();
            else if (view === 'forecast') await Forecast.init();

            // Dispatch global event for specific view initialization (e.g. Reports)
            window.dispatchEvent(new CustomEvent('viewChanged', { detail: { view: view } }));

            // Update page header
            const pageTitle = document.getElementById('page-title');
            const spanText = item.querySelector('span')?.innerText;
            if (pageTitle && spanText) pageTitle.innerText = spanText;
        };
    });
}

function setupToggles() {
    document.addEventListener('change', (e) => {
        if (e.target.id === 'toggle-summary') {
            const container = document.getElementById('summary-report-container');
            if (container) {
                const card = container.closest('.card');
                if (card) card.style.display = e.target.checked ? 'block' : 'none';
            }
        }
    });
}

/**
 * THEME MANAGEMENT
 */
const ThemeManager = {
    init() {
        const toggleBtn = document.getElementById('theme-toggle');
        if (!toggleBtn) return;

        this.updateToggleIcon();

        toggleBtn.addEventListener('click', () => {
            this.toggleTheme();
        });
    },

    toggleTheme() {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const newTheme = isDark ? 'light' : 'dark';

        document.documentElement.setAttribute('data-theme', newTheme);
        document.body.classList.toggle('light-theme', newTheme === 'light');
        localStorage.setItem('buildintel-theme', newTheme);

        this.updateToggleIcon();
        console.log("Theme:", newTheme);

        // Close any open modal on theme change to prevent UI locking
        closeChartModal();

        // Dispatch global event for components to re-render (e.g., Charts)
        window.dispatchEvent(new CustomEvent('themeChanged', { detail: { theme: newTheme } }));
    },

    applySavedTheme() {
        const savedTheme = localStorage.getItem('buildintel-theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        document.body.classList.toggle('light-theme', savedTheme === 'light');
        console.log("Theme Initialized:", savedTheme);
    },

    updateToggleIcon() {
        const toggleBtn = document.getElementById('theme-toggle');
        if (!toggleBtn) return;

        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const icon = toggleBtn.querySelector('i');

        if (icon) {
            icon.className = isDark ? 'bi bi-sun' : 'bi bi-moon';
        }
    }
};

/**
 * PREMIUM CHART MODAL LOGIC (CENTRALIZED)
 */
let modalChartInstance = null;

/* SAFE CLONE FUNCTION */
function cloneChartConfig(config) {
    return {
        type: config.type,
        data: JSON.parse(JSON.stringify(config.data)),
        options: JSON.parse(JSON.stringify(config.options || {}))
    };
}

/* OPEN MODAL */
function openChartModal(chartInstance) {
    const modal = document.getElementById("chartModal");
    const canvas = document.getElementById("modalChartCanvas");
    if (!modal || !canvas) return;

    /* SHOW MODAL */
    modal.classList.remove("hidden");

    /* FIX SCROLL LOCK */
    document.body.style.overflow = "hidden";

    /* RESET CANVAS (IMPORTANT FIX) */
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    /* DESTROY OLD */
    if (modalChartInstance) {
        modalChartInstance.destroy();
        modalChartInstance = null;
    }

    /* WAIT UNTIL MODAL VISIBLE */
    setTimeout(() => {
        const ctx = canvas.getContext("2d");
        const isDark = document.documentElement.getAttribute("data-theme") === "dark";
        const textColor = isDark ? "#e5e7eb" : "#111827";
        const gridColor = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)";

        const safeConfig = cloneChartConfig(chartInstance.config);

        /* FIX COLORS */
        safeConfig.options.plugins = safeConfig.options.plugins || {};

        safeConfig.options.plugins.legend = {
            labels: { color: textColor }
        };

        safeConfig.options.plugins.tooltip = {
            titleColor: textColor,
            bodyColor: textColor
        };

        if (safeConfig.options.scales) {
            Object.keys(safeConfig.options.scales).forEach(scale => {
                safeConfig.options.scales[scale].ticks = { color: textColor };
                safeConfig.options.scales[scale].grid = { color: gridColor };
            });
        }

        /* CREATE CHART */
        modalChartInstance = new Chart(ctx, safeConfig);
    }, 150);
}

/* CLOSE MODAL */
function closeChartModal() {
    console.log("[Modal] Closing...");
    const modal = document.getElementById("chartModal");
    if (modal) modal.classList.add("hidden");

    /* RESTORE SCROLL */
    document.body.style.overflow = "auto";
    document.documentElement.style.overflow = "auto";

    /* DESTROY */
    if (modalChartInstance) {
        modalChartInstance.destroy();
        modalChartInstance = null;
    }
}

// Global listeners for modal closure
document.addEventListener("DOMContentLoaded", () => {
    const closeBtn = document.getElementById("closeChartModal");
    const overlay = document.querySelector(".chart-modal-overlay");

    if (closeBtn) closeBtn.onclick = closeChartModal;
    if (overlay) overlay.onclick = closeChartModal;

    // ESC key listener
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeChartModal();
            SafeModal.close();
        }
    });
});

/**
 * SAFE GLOBAL MODAL CONTROLLER (KPI/CHART)
 * Non-intrusive implementation
 */
window.SafeModal = {
    openWithClone(element) {
        const modal = document.getElementById("globalModal");
        const body = document.getElementById("modalBody");
        if (!modal || !body) return;

        body.innerHTML = "";

        // Clone clicked chart safely
        const clone = element.cloneNode(true);
        
        // Remove fixed dimensions to allow modal scaling
        clone.style.height = "auto";
        clone.style.maxHeight = "500px";
        clone.style.width = "100%";
        clone.id = "cloned-view-" + Date.now();

        body.appendChild(clone);
        modal.classList.remove("hidden");
        document.body.style.overflow = "hidden"; // Prevent background scroll
    },

    close() {
        const modal = document.getElementById("globalModal");
        if (modal) modal.classList.add("hidden");
        document.body.style.overflow = "auto";
    }
};

// V2 Callback-based Modal Service
window.Modal = {
    open(renderFn) {
        const modal = document.getElementById("globalModal");
        const content = document.getElementById("modalContent");
        if (!modal || !content) return;

        content.innerHTML = "";
        renderFn(content);
        
        modal.classList.remove("hidden");
        document.body.style.overflow = "hidden";
    },
    close() {
        const modal = document.getElementById("globalModal");
        if (modal) modal.classList.add("hidden");
        document.body.style.overflow = "auto";
    }
};

// Initialize Modal Close Listeners
document.addEventListener("DOMContentLoaded", () => {
    const closeBtn = document.getElementById("modalClose");
    const modalOverlay = document.getElementById("globalModal");

    if (closeBtn) closeBtn.onclick = () => window.Modal.close();
    if (modalOverlay) {
        modalOverlay.onclick = (e) => {
            if (e.target.id === "globalModal") window.Modal.close();
        };
    }
});

// Global Event Delegation (Non-destructive)
document.addEventListener("click", function(e) {
    // 1. Check KPI cards
    const kpi = e.target.closest(".kpi-card");
    if (kpi) {
        const chart = kpi.querySelector("canvas, .apexcharts-canvas");
        if (chart) {
            SafeModal.openWithClone(chart);
            return;
        }
    }

    // 2. Check Chart Containers (Analytics)
    const chartCard = e.target.closest(".chart-container");
    if (chartCard) {
        const chart = chartCard.querySelector("canvas, .apexcharts-canvas");
        if (chart) {
            SafeModal.openWithClone(chart);
            return;
        }
    }
});

// Modal Cleanup Listeners
document.addEventListener("DOMContentLoaded", () => {
    const closeBtn = document.getElementById("modalClose");
    const modalOverlay = document.getElementById("globalModal");

    if (closeBtn) closeBtn.onclick = () => SafeModal.close();
    if (modalOverlay) {
        modalOverlay.onclick = (e) => {
            if (e.target.id === "globalModal") SafeModal.close();
        };
    }
});
