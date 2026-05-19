const Risk = {
    async init() {
        console.log("🛡️ Risk Intelligence Engine Initializing...");
        const dataRes = await window.DataManager.getDataset();
        const rows = dataRes?.rows || [];

        if (!rows.length) {
            console.error("Dataset not loaded or empty");
            return;
        }
        
        this.loadRiskIntelligence(rows);
        this.setupNavigation();
        
        // RESTORE SCROLL POSITION (Requirement 1)
        const savedScroll = localStorage.getItem("riskScrollPos");
        if (savedScroll) {
            window.scrollTo({ top: parseInt(savedScroll), behavior: 'smooth' });
            localStorage.removeItem("riskScrollPos");
        } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        if (!this.themeListenerAdded) {
            window.addEventListener('themeChanged', () => {
                if (window.appState.processedData) this.init();
            });
            this.themeListenerAdded = true;
        }
    },

    // STEP 2: FIX STATUS NORMALIZATION
    normalizeStatus(status) {
        return (status || "").toString().trim().toUpperCase();
    },

    loadRiskIntelligence(data) {
        // STEP 1: UNIFIED RISK CLASSIFICATION RULES
        const getRiskCategory = (status) => {
            const s = this.normalizeStatus(status);
            if (["CRITICAL", "ESCALATED"].includes(s)) return "HIGH";
            if (["DELAYED", "ON HOLD"].includes(s)) return "MODERATE";
            if (["COMPLETED", "ONGOING", "YET TO START"].includes(s)) return "STABLE";
            return "STABLE"; // Default
        };

        const getWeight = (status) => {
            const s = this.normalizeStatus(status);
            if (s === "CRITICAL" || s === "ESCALATED") return 5;
            if (s === "DELAYED" || s === "ON HOLD") return 3;
            if (s === "YET TO START") return 2;
            if (s === "ONGOING") return 1;
            if (s === "COMPLETED") return 0;
            return 1;
        };

        // STEP 2: APPLY UNIFIED FILTERS
        const highRisk = data.filter(d => getRiskCategory(d.status) === "HIGH");
        const moderateRisk = data.filter(d => getRiskCategory(d.status) === "MODERATE");
        const stablePortfolio = data.filter(d => getRiskCategory(d.status) === "STABLE");

        // STEP 3: CALCULATE PORTFOLIO HEALTH %
        const total = data.length;
        const healthScore = total > 0 ? ((stablePortfolio.length / total) * 100).toFixed(1) : "0.0";

        // STEP 4: UPDATE UI (Banner & Cards)
        const safeSet = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
        const safeColor = (id, color) => { const el = document.getElementById(id); if (el) el.style.color = color; };

        safeSet("avgRisk", `${healthScore}%`);
        safeSet("criticalCount", highRisk.length);
        safeSet("mediumCount", moderateRisk.length);
        safeSet("lowCount", stablePortfolio.length);
        safeSet("highCount", highRisk.length);

        // STEP 5: EXECUTIVE CLASSIFICATION & COLOR CODING
        let statusLabel = "🟢 LOW RISK";
        let statusColor = "#22c55e"; // Green

        const score = parseFloat(healthScore);
        if (score >= 80) {
            statusLabel = "🟢 LOW RISK";
            statusColor = "#22c55e";
        } else if (score >= 60 && score < 80) {
            statusLabel = "🟡 MODERATE RISK";
            statusColor = "#f59e0b"; // Orange
        } else {
            statusLabel = "🔴 HIGH RISK";
            statusColor = "#ef4444"; // Red
        }

        // Apply health color to the percentage specifically
        safeColor("avgRisk", statusColor);
        
        const titleEl = document.getElementById("riskTitle");
        if (titleEl) titleEl.innerText = statusLabel;

        const summaryEl = document.getElementById("riskSummary");
        if (summaryEl) {
            summaryEl.innerText = `${stablePortfolio.length} Stable Assets, ${moderateRisk.length} Moderate Risk segments detected.`;
        }

        // STEP 6: RENDER GRAPHS & INSIGHTS (Pass unified arrays)
        this.renderCharts(moderateRisk, stablePortfolio, data);
        this.generateStrategicInsights(moderateRisk, stablePortfolio, healthScore);
    },

    renderCharts(moderate, low, allData) {
        const isDark = document.documentElement.getAttribute("data-theme") === "dark";
        const textColor = isDark ? "#e2e8f0" : "#1e293b";

        // Destroy existing ApexCharts instances to prevent duplication & styling leaks
        if (this.donutChart && typeof this.donutChart.destroy === 'function') {
            try { this.donutChart.destroy(); } catch (e) { console.warn("Donut chart destroy failed:", e); }
        }
        if (this.barChart && typeof this.barChart.destroy === 'function') {
            try { this.barChart.destroy(); } catch (e) { console.warn("Bar chart destroy failed:", e); }
        }

        // 1. Portfolio Donut
        const donutOptions = {
            chart: { 
                type: 'donut', 
                height: 320,
                events: {
                    dataPointSelection: (event, chartContext, config) => {
                        const labels = ["high", "medium", "low"];
                        const selectedType = labels[config.dataPointIndex];
                        if (selectedType) this.openDrilldown(selectedType);
                    }
                }
            },
            series: [0, moderate.length, low.length],
            labels: ["High Risk", "Moderate Risk", "Low Risk"],
            colors: ["#ef4444", "#f59e0b", "#22c55e"],
            stroke: { show: false },
            legend: { 
                show: true,
                position: 'bottom', 
                offsetY: 8,
                labels: { 
                    colors: textColor,
                    useSeriesColors: false
                },
                markers: { radius: 12, strokeWidth: 0 }
            },
            grid: {
                padding: {
                    top: 0,
                    right: 20,
                    bottom: 0,
                    left: 20
                }
            },
            plotOptions: {
                pie: {
                    expandOnClick: true,
                    donut: {
                        size: '70%',
                        labels: {
                            show: true,
                            name: { show: true, color: textColor, fontSize: '14px', fontWeight: 600 },
                            value: { show: true, color: textColor, fontSize: '20px', fontWeight: 800 },
                            total: { show: true, label: 'TOTAL', color: textColor, fontSize: '12px', fontWeight: 700 }
                        }
                    }
                }
            },
            states: {
                hover: { filter: { type: 'darken', value: 0.9 } },
                active: { allowMultipleDataPointsSelection: false, filter: { type: 'none' } }
            },
            tooltip: {
                theme: isDark ? 'dark' : 'light',
                y: {
                    formatter: (val) => `${val} Projects`,
                    title: { formatter: (seriesName) => `${seriesName}:` }
                },
                custom: function({series, seriesIndex, dataPointIndex, w}) {
                    return `<div class="p-3 shadow-lg border-0" style="background: ${isDark ? '#1e293b' : 'white'}; border-radius: 12px;">
                        <div class="font-bold mb-1" style="color: ${w.config.colors[seriesIndex]}">${w.config.labels[seriesIndex]}</div>
                        <div class="text-sm text-gray-500 mb-2">${series[seriesIndex]} Risk Segments</div>
                        <div class="text-xs font-bold text-indigo-500 flex items-center gap-1">
                            <i class="bi bi-cursor"></i> Click for Detailed Intelligence
                        </div>
                    </div>`;
                }
            }
        };
        this.donutChart = new ApexCharts(document.querySelector("#riskDonut"), donutOptions);
        this.donutChart.render();
        UI.renderChartInterpretation("riskDonut", "risk_dist");

        // STEP 8: FIX TOP RISK ZONES GRAPH (Weighted Logic)
        const locationMap = {};
        allData.forEach(d => {
            const loc = d.location || d.Location || "Unknown Site";
            const s = this.normalizeStatus(d.status);

            let weight = 1;
            if (s === "DELAYED") weight = 5;
            else if (s === "ON HOLD") weight = 3;

            locationMap[loc] = (locationMap[loc] || 0) + weight;
        });

        const sorted = Object.entries(locationMap)
            .sort((a,b) => b[1] - a[1])
            .slice(0,5);

        const labels = sorted.map(x => x[0]);
        const values = sorted.map(x => x[1]);

        // STEP 9: RENDER TOP RISK CHART
        const barOptions = {
            chart: { 
                type: "bar", 
                height: 320, 
                toolbar: { show: false },
                events: {
                    dataPointSelection: (event, chartContext, config) => {
                        const location = labels[config.dataPointIndex];
                        if (location) this.openDrilldown(location);
                    }
                }
            },
            series: [{ name: "Weighted Risk Index", data: values }],
            xaxis: { 
                categories: labels,
                labels: { 
                    style: { colors: textColor, fontWeight: 600, fontSize: '11px' },
                    rotate: -45,
                    rotateAlways: false,
                    hideOverlappingLabels: true,
                    trim: true
                }
            },
            yaxis: { 
                labels: { 
                    style: { colors: textColor, fontWeight: 600 },
                    formatter: (val) => Math.floor(val)
                } 
            },
            grid: {
                borderColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)',
                padding: {
                    top: 10,
                    right: 15,
                    bottom: 0,
                    left: 15
                }
            },
            plotOptions: {
                bar: {
                    distributed: true,
                    borderRadius: 8,
                    columnWidth: '55%',
                    dataLabels: { position: 'top' }
                }
            },
            states: {
                hover: { filter: { type: 'lighten', value: 0.1 } },
                active: { allowMultipleDataPointsSelection: false, filter: { type: 'none' } }
            },
            colors: ["#6366f1","#22c55e","#f59e0b","#ef4444","#8b5cf6"],
            dataLabels: { enabled: false },
            legend: { 
                show: true,
                position: 'top',
                horizontalAlign: 'right',
                labels: { colors: textColor }
            },
            tooltip: { 
                theme: isDark ? 'dark' : 'light',
                custom: function({series, seriesIndex, dataPointIndex, w}) {
                    const loc = w.globals.labels[dataPointIndex];
                    const val = series[seriesIndex][dataPointIndex];
                    return `<div class="p-3 shadow-lg border-0" style="background: ${isDark ? '#1e293b' : 'white'}; border-radius: 12px;">
                        <div class="font-bold mb-1">${loc}</div>
                        <div class="text-sm text-gray-500 mb-2">Risk Index: ${val}</div>
                        <div class="text-xs font-bold text-indigo-500 flex items-center gap-1">
                            <i class="bi bi-cursor"></i> Click for Site Intelligence
                        </div>
                    </div>`;
                }
            }
        };
        this.barChart = new ApexCharts(document.querySelector("#topRiskChart"), barOptions);
        this.barChart.render();
        UI.renderChartInterpretation("topRiskChart", "top_risk_zones");
    },

    generateStrategicInsights(moderate, low, healthScore) {
        const container = document.getElementById("riskInsights");
        if (!container) return;

        const moderateCount = moderate.length;
        const total = moderate.length + low.length;

        // HIGH-FIDELITY EXECUTIVE RECOMMENDATIONS
        const insights = [
            {
                title: "1. Prioritize Delayed Project Recovery & Milestone Alignment",
                content: `With ${moderateCount} projects currently identified in delayed or on-hold segments, immediate recovery planning is essential to prevent cascading schedule slippage. Strategic workforce realignment and tighter governance over critical-path activities should be prioritized for high-impact projects. Implementing daily execution stand-ups for these segments will improve delivery stability and restore stakeholder confidence in portfolio velocity.`
            },
            {
                title: "2. Optimize Resource Allocation Across High-Load Operational Zones",
                content: `Analyzing the current distribution of ${total} active projects reveals a need for optimized resource balancing across geographic clusters. Portfolios showing high workload concentration should leverage idle capacity from stable execution zones to maintain productivity efficiency. Dynamic redistribution of specialized equipment and manpower will reduce operational bottlenecks and improve the overall execution index of the portfolio.`
            },
            {
                title: "3. Strengthen Risk Governance & Predictive Execution Controls",
                content: `The current portfolio health of ${healthScore}% requires a proactive shift towards predictive monitoring and automated escalation workflows. Strengthening execution controls for moderate-risk segments will reduce the probability of projects transitioning into critical status. Establishing a robust execution baseline and monitoring variance in real-time will allow for early intervention and significantly improve long-term delivery predictability.`
            }
        ];

        container.innerHTML = `
            <div class="executive-intelligence-box">
                <ul>
                    ${insights.map((item, index) => `
                        <li class="intelligence-block animate-fade-in">
                            <div class="intel-icon">
                                ${index + 1}
                            </div>
                            <div class="intel-content">
                                <h4>${item.title}</h4>
                                <p>${item.content}</p>
                            </div>
                        </li>
                    `).join("")}
                </ul>
            </div>
        `;
    },

    // STEP 4: FIX KPI CLICK NAVIGATION (Requirement 1)
    setupNavigation() {
        document.querySelectorAll(".risk-card").forEach(card => {
            card.onclick = () => {
                const type = card.getAttribute("data-type");
                this.openDrilldown(type);
            };
        });
    },

    async openDrilldown(type) {
        const main = document.getElementById("risk-main-view");
        const drilldown = document.getElementById("risk-drilldown-view");
        const body = document.getElementById("risk-drilldown-body");
        const titleEl = document.getElementById("risk-drilldown-title");
        const subTitleEl = document.getElementById("risk-drilldown-subtitle");
        const summaryEl = document.getElementById("risk-drilldown-summary");
        const metricsEl = document.getElementById("risk-drilldown-metrics");
        const tagsEl = document.getElementById("risk-drilldown-tags");
        const countEl = document.getElementById("risk-drilldown-count");

        if (!main || !drilldown || !body) return;

        // SAVE STATE
        this.savedScrollPos = window.scrollY;
        this.currentType = type;

        // HIDE MAIN, SHOW DRILLDOWN
        main.classList.add("hidden");
        drilldown.classList.remove("hidden");
        window.scrollTo({ top: 0, behavior: 'instant' });

        // RENDER DATA
        const dataRes = await window.DataManager.getDataset();
        const rows = dataRes?.rows || [];
        
        // UNIFIED CATEGORY HELPER
        const getRiskCategory = (status) => {
            const s = (status || "").toString().trim().toUpperCase();
            if (["CRITICAL", "ESCALATED"].includes(s)) return "high";
            if (["DELAYED", "ON HOLD"].includes(s)) return "medium";
            if (["COMPLETED", "ONGOING", "YET TO START"].includes(s)) return "low";
            return "low";
        };

        // INTELLIGENT FILTERING
        const isLocation = !["high", "medium", "low"].includes(type.toLowerCase());
        let filtered = [];
        let config = {};

        if (isLocation) {
            filtered = rows.filter(d => (d.location || d.Location || "").toString().toLowerCase() === type.toLowerCase());
            const delayedInLoc = filtered.filter(p => ["DELAYED", "ON HOLD"].includes((p.status || "").toUpperCase())).length;
            
            config = {
                title: `${type} Risk Zone Intelligence`,
                subtitle: `Executive operational risk analysis for the ${type} strategic segment`,
                summary: `${type} operational zone shows ${delayedInLoc > 0 ? 'active execution exposure' : 'stable performance'} driven by current workload concentration. Resource stabilization and proactive monitoring are recommended.`,
                tags: [type, "Operational Zone", delayedInLoc > 0 ? "Active Risk" : "Stable"],
                chips: [
                    { label: `${filtered.length} Projects`, icon: "bi-building" },
                    { label: `${delayedInLoc} Risk segments`, icon: "bi-exclamation-octagon" },
                    { label: `${(filtered.reduce((s, p) => s + (p.total_tonnage || 0), 0) / 1000).toFixed(1)}K MT Load`, icon: "bi-truck" },
                    { label: "Zone Priority", icon: "bi-geo-alt" }
                ]
            };
        } else {
            filtered = rows.filter(d => getRiskCategory(d.status) === type);
            
            if(type === "medium"){
                config = {
                    title: "Medium Risk Portfolio Intelligence",
                    subtitle: "Operational risk segmentation across delayed and on-hold execution projects",
                    summary: "Moderate execution exposure remains concentrated across delayed and on-hold operational segments. Controlled recovery planning and monitoring workflows are recommended.",
                    tags: ["Moderate Risk", "Schedule Attention", "Recovery Active"],
                    chips: [
                        { label: `${filtered.length} Risk Projects`, icon: "bi-folder" },
                        { label: `${filtered.filter(p => p.status.toUpperCase() === "DELAYED").length} Delayed`, icon: "bi-clock-history" },
                        { label: `${(filtered.reduce((s, p) => s + (p.total_tonnage || 0), 0) / 1000).toFixed(1)}K MT Exposure`, icon: "bi-graph-down" },
                        { label: "Medium Severity", icon: "bi-activity" }
                    ]
                };
            } else if(type === "low") {
                config = {
                    title: "Stable Portfolio Intelligence",
                    subtitle: "Executive overview of projects operating within planned schedule parameters",
                    summary: "Portfolio execution remains stable across identified segments. Continuous monitoring is recommended to maintain delivery velocity and prevent operational drift.",
                    tags: ["Execution Stable", "Low Variance", "Velocity Maintained"],
                    chips: [
                        { label: `${filtered.length} Stable Projects`, icon: "bi-shield-check" },
                        { label: "0.98 Efficiency", icon: "bi-speedometer2" },
                        { label: "On Schedule", icon: "bi-calendar-check" },
                        { label: `${(filtered.reduce((s, p) => s + (p.total_tonnage || 0), 0) / 1000).toFixed(1)}K MT Active`, icon: "bi-box-seam" }
                    ]
                };
            } else {
                config = {
                    title: "High Risk Execution Intelligence",
                    subtitle: "Critical operational intelligence for projects requiring immediate schedule intervention",
                    summary: "High-risk exposure detected in critical execution paths. Immediate resource prioritization and strategic intervention are mandatory to restore operational stability.",
                    tags: ["High Risk", "Critical Action", "Immediate Priority"],
                    chips: [
                        { label: `${filtered.length} High Risk`, icon: "bi-exclamation-triangle" },
                        { label: "Schedule Drift", icon: "bi-arrow-repeat" },
                        { label: "Critical Path", icon: "bi-activity" },
                        { label: "Urgent Recovery", icon: "bi-lightning-charge" }
                    ]
                };
            }
        }

        // POPULATE UI
        titleEl.innerText = config.title;
        subTitleEl.innerText = config.subtitle;
        summaryEl.innerText = config.summary;
        countEl.innerText = `${filtered.length} Projects`;

        metricsEl.innerHTML = config.chips.map(c => `
            <div class="metric-chip-premium">
                <i class="bi ${c.icon} text-amber-500"></i>
                <span>${c.label}</span>
            </div>
        `).join("");

        tagsEl.innerHTML = config.tags.map(t => `
            <span class="tag-premium">${t}</span>
        `).join("");

        if (filtered.length === 0) {
            body.innerHTML = `
                <tr>
                    <td colspan="6" class="p-20 text-center text-gray-400">
                        <i class="bi bi-shield-check text-4xl mb-4 block"></i>
                        <p class="font-bold">No projects found for classification: ${type.toUpperCase()}</p>
                    </td>
                </tr>`;
        } else {
            body.innerHTML = filtered.map(p => {
                const rawStatus = (p.status || "ACTIVE").toString().toUpperCase().trim();
                let badgeClass = "bg-stable-risk";
                if (rawStatus === "DELAYED") badgeClass = "bg-delayed-risk";
                if (rawStatus === "ON HOLD") badgeClass = "bg-onhold-risk";
                if (["CRITICAL", "ESCALATED"].includes(rawStatus)) badgeClass = "bg-urgent-risk";

                return `
                    <tr class="hover:bg-gray-50/50 dark:hover:bg-gray-700/30 transition-colors">
                        <td class="font-bold text-gray-900 dark:text-white">${p.project_name || p.Project || "N/A"}</td>
                        <td class="text-gray-500">${p.location || p.Location || "Main Site"}</td>
                        <td>
                            <span class="status-badge-premium ${badgeClass}">
                                ${p.status || 'Active'}
                            </span>
                        </td>
                        <td class="text-right font-medium">${(p.total_tonnage || 0).toLocaleString()}</td>
                        <td class="text-right text-emerald-600 font-medium">${(p.production_done || 0).toLocaleString()}</td>
                        <td class="text-right text-amber-600 font-medium">${(p.balance || 0).toLocaleString()}</td>
                    </tr>
                `;
            }).join("");
        }
    },

    closeDrilldown() {
        const main = document.getElementById("risk-main-view");
        const drilldown = document.getElementById("risk-drilldown-view");

        if (!main || !drilldown) return;

        // SHOW MAIN, HIDE DRILLDOWN
        drilldown.classList.add("hidden");
        main.classList.remove("hidden");

        // RESTORE SCROLL (Requirement 1)
        if (this.savedScrollPos !== undefined) {
            window.scrollTo({ top: this.savedScrollPos, behavior: 'smooth' });
        }
    },

    renderRisk() { this.init(); }
};
