/**
 * 🔥 BUILDINTEL AI — FINAL KPI MASTER FIX (ULTRA STABLE)
 */

document.addEventListener("DOMContentLoaded", () => {
    initKPI();
});

/* Re-bind after dataset upload */
window.addEventListener("uploadComplete", () => {
    console.log("🔄 Re-ingestion detected. Resetting KPI bindings...");
    setTimeout(() => initKPI(), 300);
});

/* ================= INIT ================= */

function initKPI() {
    console.log("✅ KPI SYSTEM INITIALIZED");
    bindKPICards();
    bindBackButton();
}

/* ================= KPI CLICK ================= */

function bindKPICards() {
    // Clear and re-bind clicks
    const cards = document.querySelectorAll(".kpi-card");

    cards.forEach(card => {
        // Use direct property binding to override any previous listeners
        card.onclick = async (e) => {
            const type = card.dataset.kpi;
            const dataRes = await window.DataManager.getDataset();
            const data = dataRes?.rows || [];

            console.log("🔥 KPI CLICK:", type);
            openKPIPage(type, data);
        };
    });
}

/* ================= BACK BUTTON ================= */

function bindBackButton() {
    const backBtn = document.getElementById("kpi-back-btn");

    if (!backBtn) return;

    backBtn.onclick = () => {
        console.log("⬅️ Returning to dashboard content...");
        const dashboard = document.getElementById("dashboard-content");
        const kpiPage = document.getElementById("dashboard-kpi-page");
        
        if (dashboard) dashboard.style.display = "block";
        if (kpiPage) kpiPage.style.display = "none";
        
        const content = document.getElementById("kpi-page-content");
        if (content) content.innerHTML = "";
    };
}

/* ================= UTILS ================= */

function normalizeStatus(status) {
    return (status || "")
        .toString()
        .toLowerCase()
        .replace(/[\s\-_]+/g, "")
        .trim();
}

/* ================= PAGE SWITCH ================= */

function openKPIPage(type, data) {
    const dashboard = document.getElementById("dashboard-content");
    const kpiPage = document.getElementById("dashboard-kpi-page");

    const title = document.getElementById("kpi-page-title");
    const desc = document.getElementById("kpi-page-desc");
    const content = document.getElementById("kpi-page-content");

    if (!dashboard || !kpiPage) {
        console.error("❌ Critical containers missing for KPI Page Switch");
        return;
    }

    dashboard.style.display = "none";
    kpiPage.style.display = "block";

    const show = (t, d, html) => {
        if (title) title.innerText = t;
        if (desc) desc.innerText = d;
        if (content) content.innerHTML = html;
        window.scrollTo(0, 0);
    };

    /* ================= KPI FILTER LOGIC ================= */
    let filtered = [];
    const kpiType = type; // for console logging

    if (kpiType === "total" || kpiType === "planned") {
        filtered = data;
    } else {
        filtered = data.filter(row => {
            const status = normalizeStatus(row.STATUS || row.Status);
            
            if (kpiType === "completed") return status === "completed";
            if (kpiType === "ongoing") return status === "ongoing";
            if (kpiType === "yet") return status === "yettostart";
            if (kpiType === "delayed") return status === "delayed";
            
            return true;
        });
    }

    console.log("🔥 KPI TYPE:", kpiType);
    console.log("📊 Filtered Count:", filtered.length);

    /* ================= SHOW RESULTS ================= */

    if (type === "total") {
        show("Total Projects", "Complete project portfolio overview", renderTable(filtered));
    }

    else if (type === "completed") {
        show("Completed Projects", "Successfully delivered construction milestones.", renderTable(filtered));
    }

    else if (type === "ongoing") {
        show("Ongoing Projects", "Projects currently in site execution.", renderTable(filtered));
    }

    else if (type === "yet") {
        show("Yet to Start Projects", "Scheduled and upcoming initiatives.", renderTable(filtered));
    }

    else if (type === "delayed") {
        show("Delayed / Risk Projects", "Critical projects requiring immediate executive oversight.", renderTable(filtered));
    }

    else if (type === "planned") {
        show("Total Planned Tonnage", "Portfolio-wide cumulative Metric Tonnage (MT).", renderTable(data));
    }

    else if (type === "production") {
        show(
            "Production Performance",
            "Tonnage production achievements across specific project timelines.",
            `<div class="card glass" style="height:400px;padding:20px; border: 1px solid var(--glass-border);">
                <canvas id="kpiChart"></canvas>
             </div>`
        );
        renderChart(data, "line");
    }

    else if (type === "remaining") {
        show(
            "Remaining Workload",
            "Predictive workload distribution and portfolio backlog analysis.",
            `<div class="card glass" style="height:400px;padding:20px; border: 1px solid var(--glass-border);">
                <canvas id="kpiChart"></canvas>
             </div>`
        );
        renderChart(data, "bar");
    }
}

/* ================= TABLE ================= */

function renderTable(rows) {
    if (!rows || rows.length === 0) {
        return `<div style="padding:4rem;text-align:center;color:var(--text-secondary)">No project data available for this category.</div>`;
    }

    // Detect column keys
    const first = rows[0];
    const colMap = {
        project: Object.keys(first).find(k => k.toLowerCase().includes('project')) || 'PROJECT_NAME',
        location: Object.keys(first).find(k => k.toLowerCase().includes('location')) || 'LOCATION',
        status: Object.keys(first).find(k => k.toLowerCase().includes('status')) || 'STATUS',
        tonnage: Object.keys(first).find(k => k.toLowerCase().includes('tonnage')) || 'TOTAL_TONNAGE'
    };

    return `
    <div class="card glass" style="margin-top:1.5rem; overflow:hidden; border: 1px solid var(--glass-border);">
        <div style="max-height:500px;overflow-y:auto;">
            <table style="width:100%; border-collapse:collapse; font-size: 14px;">
                <thead style="position:sticky; top:0; background: var(--glass-bg); backdrop-filter: blur(10px); z-index:10;">
                    <tr style="border-bottom: 2px solid var(--glass-border);">
                        <th style="text-align:left; padding: 15px;">Project Identity</th>
                        <th style="text-align:left; padding: 15px;">Site Location</th>
                        <th style="text-align:left; padding: 15px;">Operational Status</th>
                        <th style="text-align:right; padding: 15px;">Metric Tonnage</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows.map(r => `
                        <tr style="border-bottom: 1px solid var(--glass-border);">
                            <td style="padding: 15px; font-weight: 600; color: var(--primary);">${r[colMap.project] || "-"}</td>
                            <td style="padding: 15px;">${r[colMap.location] || "-"}</td>
                            <td style="padding: 15px;">
                                <span style="
                                    padding:4px 12px;
                                    border-radius:20px;
                                    background:rgba(0,0,0,0.05);
                                    font-size: 11px;
                                    font-weight:700;">
                                    ${r[colMap.status] || "-"}
                                </span>
                            </td>
                            <td style="text-align:right;font-weight:800; padding: 15px; font-family: monospace;">
                                ${Number(r[colMap.tonnage] || 0).toLocaleString()} MT
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    </div>`;
}

/* ================= CHART ================= */

function renderChart(data, type) {
    setTimeout(() => {
        const canvas = document.getElementById("kpiChart");
        if (!canvas) return;
        const ctx = canvas.getContext("2d");

        const isDark = document.documentElement.getAttribute("data-theme") === "dark";
        const textColor = isDark ? "#e2e8f0" : "#111827";

        new Chart(ctx, {
            type: type,
            data: {
                labels: data.map(d => (d.PROJECT_NAME || d.Project || "").substring(0, 15)),
                datasets: [{
                    label: type === "line" ? "Production Accomplished (MT)" : "Project Backlog (MT)",
                    data: type === "line"
                        ? data.map(d => Number(d.PRODUCTION_DONE || d.Production || 0))
                        : data.map(d => Number(d.BALANCE || d.Remaining || 0)),
                    borderColor: type === "line" ? "#22c55e" : "#6366f1",
                    backgroundColor: type === "line"
                        ? "rgba(34,197,94,0.1)"
                        : "rgba(99, 102, 241, 0.8)",
                    fill: type === "line",
                    tension: 0.4,
                    pointRadius: 4,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { labels: { color: textColor, font: { weight: '600' } } }
                },
                scales: {
                    y: { ticks: { color: textColor }, grid: { color: "rgba(255,255,255,0.05)" } },
                    x: { ticks: { color: textColor, maxRotation: 45, minRotation: 45 }, grid: { display: false } }
                }
            }
        });
    }, 150);
}
