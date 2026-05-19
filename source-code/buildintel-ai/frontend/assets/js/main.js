/**
 * CORE INITIALIZATION
 */
window.appState = {
    processedData: null,
    kpiData: null,
    lastAIResponse: null,
    intelligenceData: null
};

/**
 * GLOBAL DATA MANAGER (Source of Truth)
 * Centralizes state across all views to prevent desync and lag.
 */
window.DataManager = {
    isDatasetValid() {
        try {
            const raw = localStorage.getItem("dataset");
            if (!raw) return false;
            const data = JSON.parse(raw);
            return data && Array.isArray(data.rows) && data.rows.length > 0;
        } catch (e) { return false; }
    },

    _datasetPromise: null,
    async getDataset(forceRefresh = false) {
        if (window.appState.processedData && !forceRefresh) return window.appState.processedData;
        if (this._datasetPromise && !forceRefresh) return this._datasetPromise;

        this._datasetPromise = (async () => {
            const cached = localStorage.getItem("dataset");
            if (cached && !forceRefresh) {
                try {
                    const data = JSON.parse(cached);
                    if (data && data.rows && data.rows.length > 0) {
                        window.appState.processedData = data;
                        return data;
                    }
                } catch (e) { console.warn("Cache parse failed."); }
            }

            try {
                const data = await Api.getProcessedData();
                if (data && data.rows) {
                    this.saveDataset(data);
                    return data;
                }
            } catch (e) { console.error("DataManager fetch failed:", e); }
            return null;
        })();

        return this._datasetPromise;
    },

    saveDataset(data) {
        if (!data) return;
        localStorage.setItem("dataset", JSON.stringify(data));
        window.appState.processedData = data;
        window.datasetValid = true;
        window.dashboardReady = true;
        this._datasetPromise = Promise.resolve(data);
    },

    _kpiPromise: null,
    async getKPIs(forceRefresh = false) {
        if (window.appState.kpiData && !forceRefresh) return window.appState.kpiData;
        if (this._kpiPromise && !forceRefresh) return this._kpiPromise;

        this._kpiPromise = (async () => {
            try {
                const data = await Api.getKPIData();
                if (data && data.total_projects > 0) {
                    window.appState.kpiData = data;
                    return data;
                }
            } catch (e) { console.error("KPI fetch failed:", e); }

            if (window.appState.processedData) {
                return this.calculateKPIsLocally(window.appState.processedData);
            }
            return null;
        })();

        return this._kpiPromise;
    },

    calculateKPIsLocally(data) {
        const rows = data.rows || [];
        const kpis = {
            total_projects: rows.length,
            completed: 0, ongoing: 0, yet_to_start: 0, delayed: 0,
            total_planned_tonnage: 0, production_done: 0, remaining_workload: 0,
            completion_rate: 0, health_index: 0, high_risk: 0
        };

        rows.forEach(r => {
            const status = (r.status || "").toLowerCase();
            if (status.includes("complete")) kpis.completed++;
            else if (status.includes("ongoing") || status.includes("progres")) kpis.ongoing++;
            else if (status.includes("delay") || status.includes("risk") || status.includes("hold")) kpis.delayed++;
            else if (status.includes("yet") || status.includes("start")) kpis.yet_to_start++;

            kpis.total_planned_tonnage += Number(r.total_tonnage || 0);
            kpis.production_done += Number(r.production_done || 0);
            kpis.remaining_workload += Number(r.balance || 0);
            
            if (status.includes("delay") && Number(r.balance) > (Number(r.total_tonnage) * 0.5)) kpis.high_risk++;
        });

        kpis.completion_rate = kpis.total_planned_tonnage > 0 ? (kpis.production_done / kpis.total_planned_tonnage * 100).toFixed(1) : 0;
        window.appState.kpiData = kpis;
        return kpis;
    },

    _intelligencePromise: null,
    async getIntelligenceData(forceRefresh = false) {
        if (window.appState.intelligenceData && !forceRefresh) return window.appState.intelligenceData;
        if (this._intelligencePromise && !forceRefresh) return this._intelligencePromise;

        this._intelligencePromise = (async () => {
            try {
                const data = await Api.getIntelligenceData();
                if (data) {
                    window.appState.intelligenceData = data;
                    return data;
                }
            } catch (e) {
                console.error("Intelligence data fetch failed:", e);
            }
            return null;
        })();

        return this._intelligencePromise;
    }
};

document.addEventListener('DOMContentLoaded', async () => {
    console.log("⚡ [Boot] BuildIntel AI performance boot started...");
    
    // 1. IMMEDIATE THEME HYDRATION (PREVENT FLICKER)
    ThemeManager.applySavedTheme();
    
    // 2. PARALLEL COMPONENT PRE-FETCHING
    const headerPromise = UI.loadComponent('header-target', 'components/header.html');
    
    // 3. FAST-PATH DATA HYDRATION
    window.datasetValid = window.DataManager.isDatasetValid();
    window.dashboardReady = window.datasetValid && (sessionStorage.getItem("appInitialized") === "true");
    
    // Trigger background data warming
    if (window.datasetValid) {
        window.DataManager.getDataset(); // Non-blocking
        window.DataManager.getKPIs();     // Non-blocking
    }
    
    try {
        // 4. ROUTE SELECTION
        window.currentView = window.dashboardReady 
            ? (sessionStorage.getItem("activeView") || "dashboard") 
            : "onboarding";

        // 5. PARALLEL VIEW LOADING
        const viewPromise = UI.loadComponent('view-target', `components/${window.currentView}.html`);
        
        // Wait for both critical components to load
        await Promise.all([headerPromise, viewPromise]);

        // 6. ASYNC CONTROLLER INITIALIZATION
        if (window.dashboardReady) {
            console.log(`🎯 [Boot] Direct Entry: ${window.currentView}`);
            
            // Map views to controllers
            const controllers = {
                'dashboard': typeof Dashboard !== 'undefined' ? Dashboard : null,
                'analytics': typeof Analytics !== 'undefined' ? Analytics : null,
                'drilldown': typeof Drilldown !== 'undefined' ? Drilldown : null,
                'risk': typeof Risk !== 'undefined' ? Risk : null,
                'insights': typeof Insights !== 'undefined' ? Insights : null,
                'forecast': typeof Forecast !== 'undefined' ? Forecast : null
            };

            const activeCtrl = controllers[window.currentView];
            if (activeCtrl && typeof activeCtrl.init === 'function') {
                requestAnimationFrame(() => {
                    activeCtrl.init().catch(e => console.error("Init Error:", e));
                    // Always init KPI Master if on dashboard or dashboard components are present
                    if (typeof initKPI === 'function') initKPI();
                });
            }
        } else {
            console.log("📂 [Boot] Onboarding mode active.");
            setupOnboardingListeners();
        }

        // 7. DEFERRED NON-CRITICAL SETUP
        setTimeout(() => {
            setupNavigation();
            setupToggles();
            ThemeManager.init();
            setupStickyHeader();
            setupModalListeners(); // Consolidated listeners
            console.log("✅ [Boot] Performance optimization complete.");
        }, 100);

    } catch (err) {
        console.error("❌ [Boot] Critical failure:", err);
    }
});

/**
 * CONSOLIDATED MODAL LISTENERS
 */
function setupModalListeners() {
    // KPI Modal listeners
    const modalClose = document.getElementById("modalClose");
    const globalModal = document.getElementById("globalModal");
    if (modalClose) modalClose.onclick = () => { if (window.Modal) window.Modal.close(); if (window.SafeModal) window.SafeModal.close(); };
    if (globalModal) globalModal.onclick = (e) => { if (e.target.id === "globalModal") { if (window.Modal) window.Modal.close(); if (window.SafeModal) window.SafeModal.close(); }};

    // Chart Modal listeners
    const chartClose = document.getElementById("closeChartModal");
    const chartOverlay = document.querySelector(".chart-modal-overlay");
    if (chartClose) chartClose.onclick = () => { if (typeof closeChartModal === 'function') closeChartModal(); };
    if (chartOverlay) chartOverlay.onclick = () => { if (typeof closeChartModal === 'function') closeChartModal(); };

    // ESC key listener for all modals
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (typeof closeChartModal === 'function') closeChartModal();
            if (window.SafeModal) window.SafeModal.close();
            if (window.Modal) window.Modal.close();
        }
    });
}

function setupOnboardingListeners() {
    const btn = document.getElementById('onboarding-initialize-btn');
    const input = document.getElementById('onboarding-file-input');
    if (!btn || !input) return;

    btn.onclick = async () => {
        let isValid = window.DataManager.isDatasetValid();
        if (!isValid) {
            UI.setLoading(true);
            try {
                const srvData = await window.DataManager.getDataset(true);
                if (srvData && srvData.rows && srvData.rows.length > 0) {
                    isValid = true;
                }
            } catch (e) {
                console.warn("[Onboarding] Auto-fetch server dataset failed:", e);
            } finally {
                UI.setLoading(false);
            }
        }

        if (isValid) {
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

/**
 * Boardroom-grade Graph Interpretation Layer Injection Helper
 */
window.UI = window.UI || {};
window.UI.renderChartInterpretation = async function(elementId, key, isHidden = false) {
    try {
        const intel = await window.DataManager.getIntelligenceData();
        if (!intel || !intel.chart_explanations || !intel.chart_explanations[key]) {
            console.warn(`[UI] Interpretation not found for key: ${key}`);
            return;
        }

        const exp = intel.chart_explanations[key];
        const el = document.getElementById(elementId);
        if (!el) {
            console.warn(`[UI] Canvas or container element not found: ${elementId}`);
            return;
        }

        // Find the card container (e.g. .chart-card, .card, .chart-box, or parent element)
        let container = el.closest(".chart-card, .card, .chart-box, .analytics-card, .dashboard-card");
        if (!container) {
            container = el.parentNode;
        }

        // Set dimensions of the container so content flow fits
        container.style.height = "auto";
        container.style.minHeight = "400px";
        container.style.overflow = "visible";

        // Remove ANY existing interpretation containers first to prevent duplicates/stacking
        const oldBoxes = container.querySelectorAll(".graph-interpretation-container");
        oldBoxes.forEach(box => box.remove());

        const interpretBox = document.createElement("div");
        interpretBox.className = "graph-interpretation-container";
        interpretBox.setAttribute("data-key", key);

        // Apply a premium, boardroom styling
        interpretBox.style.marginTop = "24px";
        interpretBox.style.padding = "20px";
        interpretBox.style.borderTop = "1px solid var(--border-clean, rgba(120, 120, 120, 0.15))";
        interpretBox.style.background = "var(--bg-card-subtle, rgba(128, 128, 128, 0.04))";
        interpretBox.style.borderRadius = "12px";
        interpretBox.style.fontSize = "0.85rem";
        interpretBox.style.lineHeight = "1.6";
        interpretBox.style.transition = "all 0.3s ease";
        interpretBox.style.animation = "fadeInUp 0.5s ease-out";
        if (isHidden) {
            interpretBox.style.display = "none";
        }

        interpretBox.innerHTML = `
            <div style="font-family: 'Outfit', sans-serif; font-size: 0.9rem; font-weight: 800; color: var(--primary, #6366f1); text-transform: uppercase; margin-bottom: 16px; letter-spacing: 0.75px; display: flex; align-items: center; gap: 8px;">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="feather feather-activity"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>
                ${exp.name} &mdash; Executive Analysis
            </div>
            <div class="interpret-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
                <div style="display: flex; flex-direction: column; gap: 12px;">
                    <div>
                        <span style="color: var(--text-secondary, #64748b); font-weight: 700; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 3px;">What This Graph Represents</span>
                        <span style="color: var(--text-primary, #1e293b); font-weight: 500;">${exp.represents}</span>
                    </div>
                    <div>
                        <span style="color: var(--text-secondary, #64748b); font-weight: 700; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 3px;">Why It Matters</span>
                        <span style="color: var(--text-primary, #1e293b); font-weight: 500;">${exp.why_matters}</span>
                    </div>
                    <div>
                        <span style="color: var(--text-secondary, #64748b); font-weight: 700; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 3px;">Current Observation</span>
                        <span style="color: var(--text-primary, #1e293b); font-weight: 500;">${exp.observation}</span>
                    </div>
                </div>
                <div style="display: flex; flex-direction: column; gap: 12px;">
                    <div>
                        <span style="color: var(--text-secondary, #64748b); font-weight: 700; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 3px;">Executive Interpretation</span>
                        <span style="color: var(--text-primary, #1e293b); font-weight: 500;">${exp.interpretation}</span>
                    </div>
                    <div>
                        <span style="color: var(--text-secondary, #64748b); font-weight: 700; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 3px;">Business Impact</span>
                        <span style="color: var(--text-primary, #1e293b); font-weight: 500;">${exp.impact}</span>
                    </div>
                    <div>
                        <span style="color: var(--text-secondary, #64748b); font-weight: 700; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 3px;">Suggested Action</span>
                        <span style="color: var(--text-primary, #1e293b); font-weight: 700; border-left: 3px solid var(--primary, #6366f1); padding-left: 8px; display: block; background: var(--bg-action-subtle, rgba(99, 102, 241, 0.05)); padding-top: 4px; padding-bottom: 4px;">${exp.action}</span>
                    </div>
                </div>
            </div>
            <style>
                @keyframes fadeInUp {
                    from { opacity: 0; transform: translateY(12px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                @media (max-width: 768px) {
                    .interpret-grid { grid-template-columns: 1fr !important; }
                }
            </style>
        `;
        container.appendChild(interpretBox);
    } catch (e) {
        console.error("[UI] Error rendering chart interpretation:", e);
    }
};
