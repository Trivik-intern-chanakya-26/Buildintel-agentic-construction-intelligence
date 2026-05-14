const Insights = {
    parseAIResponse(text) {
        // Remove markdown bold
        text = text.replace(/\*\*/g, "");

        let summaryText = "";
        let recText = "";

        const splitRegex = /Strategic Recommendations:?|Recommendations:?|Strategic Priority Recommendation:?/i;
        const parts = text.split(splitRegex);

        if (parts.length > 1) {
            summaryText = parts[0].replace(/Executive Summary:?|Executive Strategic Summary:?/i, "").trim();
            recText = parts[1].trim();
        } else {
            summaryText = text.replace(/Executive Summary:?|Executive Strategic Summary:?/i, "").trim();
        }

        return {
            summary: summaryText,
            recommendations: recText
        };
    },

    formatRecommendations(text) {
        if (!text) return "<li>No recommendations available</li>";
        
        // Split by newlines, extract sentences, strip bullet markers
        const lines = text.split(/\n+/).filter(line => line.trim().length > 10);
        return lines.map(p => {
            let clean = p.trim().replace(/^[\s•\-*\d.)]+/, "").trim();
            if (!clean) return "";
            return `<li style="margin-bottom: 12px;">${clean}</li>`;
        }).filter(Boolean).join("");
    },

    init() {
        const rows = window.appState?.processedData?.rows || [];
        if (!rows.length) return;

        const analysis = this.performMinimalAnalysis(rows);

        this.renderSummary(analysis);
        this.renderAIInsightsMetrics();
        this.renderRiskDrivers(analysis);
        this.renderStrategicRecommendation(analysis);
        this.attachKPIListeners(rows);

        // Rule #6: Real AI Enhancement (Silent Fallback)
        this.fetchAIInsights();

        // Rule #5: Force re-render on theme change
        if (!this.themeListenerAdded) {
            window.addEventListener('themeChanged', () => {
                const refreshedRows = window.appState.processedData?.rows || [];
                if (refreshedRows.length > 0) this.init();
            });
            this.themeListenerAdded = true;
        }
    },

    parseVal(val) {
        if (typeof val === 'number') return val;
        if (!val) return 0;
        const cleaned = String(val).replace(/,/g, '').replace(/[^\d.-]/g, '');
        return parseFloat(cleaned) || 0;
    },

    normalize(status) {
        return (status || "")
            .toString()
            .toLowerCase()
            .replace(/[\s\-_]+/g, "")
            .trim();
    },

    performMinimalAnalysis(rows) {
        const normalize = this.normalize;

        // Sync with global KPI state (Source of Truth)
        const kpis = window.appState?.kpiData;
        const highRisk = kpis?.high_risk || 0;
        const delayed = kpis?.delayed || 0;
        const backlog = kpis?.remaining_workload || 0;

        // Delayed projects filter kept ONLY for risk drivers logic
        const delayedProjects = rows.filter(r => normalize(r.status || r.STATUS) === "delayed");

        // 2. Top Risk Drivers
        // MOST DELAYED PROJECT
        const mostDelayed = [...delayedProjects].sort((a, b) =>
            (Number(b.delay) || 0) - (Number(a.delay) || 0)
        )[0];

        // HIGHEST WORKLOAD
        const highestWorkload = [...rows].sort((a, b) =>
            (Number(b.remaining) || 0) - (Number(a.remaining) || 0)
        )[0];

        // HIGHEST RISK LOCATION
        const locationMap = {};
        rows.forEach(r => {
            if (!r.location) return;
            locationMap[r.location] = (locationMap[r.location] || 0) + 1;
        });

        const highestRiskLocation = Object.keys(locationMap).reduce((a, b) =>
            locationMap[a] > locationMap[b] ? a : b,
            Object.keys(locationMap)[0] || "Unknown"
        );

        return {
            total: rows.length,
            highRisk,
            delayed,
            backlog,
            mostDelayedProjName: mostDelayed?.project_name || mostDelayed?.PROJECT_NAME || "N/A",
            highestWorkloadProjName: highestWorkload?.project_name || highestWorkload?.PROJECT_NAME || "N/A",
            topLocation: highestRiskLocation
        };
    },

    renderSummary(s) {
        const el = document.getElementById('ai-summary-text');
        if (!el) return;
        if (s.total === 0) { el.innerText = "No data available in the current portfolio."; return; }

        const delayedPct = Math.round((s.delayed / s.total) * 100);
        el.innerHTML = `Portfolio intelligence confirms that <span style="color:var(--danger); font-weight:700;">${delayedPct}% of projects</span> are currently behind schedule. 
            The primary backlog density is concentrated in <span style="color:var(--primary); font-weight:700;">${s.topLocation}</span>, representing a total pending workload of ${s.backlog.toLocaleString()} MT. 
            Strategic intervention in high-balance delayed milestones could stabilize the delivery pipeline by 15%.`;
    },

    renderAIInsightsMetrics() {
        const kpis = window.appState?.kpiData;
        if (!kpis) return;

        const setVal = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.innerText = val;
        };

        setVal("kpi-delayed", kpis.delayed);
        setVal("kpi-backlog", (kpis.remaining_workload || 0).toLocaleString());
        setVal("kpi-high-risk", kpis.high_risk);
    },

    renderRiskDrivers(s) {
        const setVal = (id, val) => { const e = document.getElementById(id); if (e) e.innerText = val; };
        setVal('driver-delayed', s.mostDelayedProjName);
        setVal('driver-workload', s.highestWorkloadProjName);
        setVal('driver-location', s.topLocation);
    },

    renderStrategicRecommendation(s) {
        const el = document.getElementById('ai-recommendation-list');
        if (!el) return;

        const points = [];
        if (s.delayed > 0) {
            points.push(`Critical schedule variance detected in ${s.mostDelayedProjName} requires an immediate 48-hour recovery sprint. Field intelligence suggests that resource re-allocation from on-track modules can neutralize this bottleneck effectively. Implementing parallel processing workflows now will protect the core project delivery timeline from further downstream erosion.`);
        } else {
            points.push(`Operational synchronization across all active project nodes is currently performing within optimal baseline parameters. Continuous monitoring of sub-contractor delivery cycles remains essential to prevent latent schedule drift in coming weeks. Sustaining this current production velocity will ensure all portfolio milestones are met without additional capital expenditure.`);
        }

        if (s.highRisk > 0) {
            points.push(`The high density of critical risk markers at ${s.topLocation} indicates a structural imbalance in local site logistics or delivery sequences. Strategic intervention should focus on neutralizing the ${s.highRisk} identified risk vectors before they propagate into neighboring project clusters. We recommend a senior site-audit to synchronize field reporting with the unified portfolio baseline immediately.`);
        } else {
            points.push(`Risk distribution metrics indicate that zero projects currently exceed the critical performance variance thresholds defined by the project charter. This stability across the portfolio suggests that existing mitigation protocols are effectively managing site-level complexities and logistics vectors. Maintaining current oversight frequency will ensure that any isolated site-level anomalies are detected before escalating into portfolio risks.`);
        }

        if (s.backlog > 500) {
            points.push(`The current backlog of ${(s.backlog || 0).toLocaleString()} MT represents a significant capital exposure that necessitates a focused production push in the next quadrant. By prioritizing the high-tonnage modules at ${s.highestWorkloadProjName}, the organization can accelerate revenue recognition while reducing interest-cost inflation on inventory. Streamlining the supply chain for these high-volume units will significantly improve the overall portfolio internal rate of return.`);
        } else {
            points.push(`Portfolio backlog volume is currently positioned at a healthy liquidity-to-workload ratio that supports steady operational cash flows. Optimization efforts should now shift toward granular cost-reduction initiatives in low-volume production cells to maximize the margin on remaining tonnage. Sustained focus on high-efficiency logistics will preserve the strong financial trajectory currently observed across the portfolio.`);
        }

        el.innerHTML = `<ul style="margin: 0; padding-left: 20px;">
            ${points.map(p => `<li style="margin-bottom: 12px;">${p}</li>`).join('')}
        </ul>`;
    },

    handleKPI(type, rows) {
        let filtered = [];
        const normalize = this.normalize;

        switch (type) {
            case "delayed":
                filtered = rows.filter(r =>
                    Number(r.remaining) > 0 &&
                    normalize(r.status || r.STATUS) !== "completed"
                );
                break;
            case "high-risk":
                filtered = rows.filter(r => normalize(r.risk || r.RISK) === "high");
                break;
            case "backlog":
                filtered = [...rows].sort((a, b) => (Number(b.remaining) || 0) - (Number(a.remaining) || 0));
                break;
            default:
                filtered = rows;
        }
        return filtered;
    },

    attachKPIListeners(data) {
        const setup = (id, type, title) => {
            const el = document.getElementById(id);
            if (!el) return;
            // Clean old listeners
            el.replaceWith(el.cloneNode(true));
            const newEl = document.getElementById(id);
            newEl.addEventListener('click', () => {
                const filtered = this.handleKPI(type, data);
                this.showDrilldown(title, filtered);
            });
        };

        setup('card-high-risk', 'high-risk', "High Risk Project Portfolio");
        setup('card-delayed', 'delayed', "Delayed Project Inventory");
        setup('card-backlog', 'backlog', "Comprehensive Backlog Analysis");
    },

    showDrilldown(title, filteredData) {
        const main = document.getElementById('insights-main-content');
        const drill = document.getElementById('insights-drilldown-view');

        if (main && drill) {
            main.classList.add('hidden');
            drill.classList.remove('hidden');
            document.getElementById('drill-title').innerText = title;

            const body = document.getElementById('drill-body');
            body.innerHTML = filteredData.length === 0 ? '<tr><td colspan="4" style="padding:40px; text-align:center;">No projects found for this category.</td></tr>' :
                filteredData.map(r => `
                    <tr style="border-bottom: 1px solid var(--border-color);">
                        <td style="padding:15px; font-weight:600;">${r.project_name || r.PROJECT_NAME || 'N/A'}</td>
                        <td style="padding:15px;">${r.location || 'Unknown'}</td>
                        <td style="padding:15px; font-weight:700;">${(Number(r.remaining) || 0).toLocaleString()} MT</td>
                        <td style="padding:15px;">
                            <span style="background: ${this.getRiskColor(r)}; color: white; padding: 4px 10px; border-radius: 6px; font-size: 0.75rem; font-weight: 700;">
                                ${r.status || 'Ongoing'}
                            </span>
                        </td>
                    </tr>
                `).join('');

            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    },

    hideDrilldown() {
        const main = document.getElementById('insights-main-content');
        const drill = document.getElementById('insights-drilldown-view');
        if (main && drill) {
            drill.classList.add('hidden');
            main.classList.remove('hidden');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    },

    getRiskColor(r) {
        const normalize = this.normalize;
        const risk = normalize(r.risk);
        const status = normalize(r.status);
        if (risk === "high" || status.includes("delay")) return '#ef4444';
        if (status.includes("active") || status.includes("ongoing")) return '#f59e0b';
        return '#22c55e';
    },

    async fetchAIInsights() {
        console.log("AI FUNCTION STARTED");
        
        // STEP 1: LOAD DATA FIRST
        const storedData = JSON.parse(localStorage.getItem("dataset"));
        const rows = storedData?.rows || window.appState?.processedData?.rows || [];
        
        if (!rows.length) {
            console.warn("No dataset found, skipping AI call");
            return;
        }

        const summaryEl = document.getElementById("ai-summary");
        const recEl = document.getElementById("recommendations");

        // STEP 5: ADD LOADING STATE
        if (summaryEl) summaryEl.innerText = "Generating insights...";
        if (recEl) recEl.innerText = "Analyzing data...";

        const prompt = `
You are an expert construction strategy consultant.

Analyze the provided project data and output EXACTLY two sections. Do not include any other text or conversational filler.

Executive Summary:
Write exactly 4 to 5 sentences explaining the overall project performance, delays, workload, and risk.

Strategic Recommendations:
Write exactly 3 bullet points. Each bullet point must contain exactly 3 to 4 sentences explaining the action, reason, and impact.

DATA:
${JSON.stringify(rows.slice(0, 15))}
`;

        try {
            // STEP 2: CREATE AI FUNCTION
            const response = await fetch("http://localhost:8000/ai-insights", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ prompt })
            });

            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);

            const result = await response.json();
            console.log("AI RESPONSE:", result);

            // STEP 1: CLEAN AI TEXT
            let aiText = "";
            if (Array.isArray(result)) {
                aiText = result[0]?.generated_text || "";
            } else if (typeof result === "string") {
                aiText = result;
            } else {
                aiText = result?.generated_text || "";
            }

            aiText = aiText.replace(/\*\*/g, "").trim();

            if (!aiText) return;

            const parsed = this.parseAIResponse(aiText);
            
            // Sync with global state for reporting
            if (!window.appState) window.appState = {};
            window.appState.lastAIResponse = {
                generated_text: aiText,
                summary: parsed.summary,
                recommendations: parsed.recommendations,
                timestamp: new Date().toISOString()
            };

            // STEP 3: RENDER INTO UI
            if (summaryEl) {
                summaryEl.innerText = parsed.summary || "No summary available";
            }
            if (recEl) {
                recEl.innerHTML = parsed.recommendations ? this.formatRecommendations(parsed.recommendations) : "No recommendation available";
            }

        } catch (err) {
            console.error("AI ERROR:", err);
            if (summaryEl) summaryEl.innerText = "AI service is currently unreachable.";
            if (recEl) recEl.innerHTML = "<li>Please check backend connection.</li>";
        }
    }
};

document.addEventListener("DOMContentLoaded", () => {
    Insights.init();
});

// STEP 4: CALL AFTER PAGE LOAD
window.onload = () => {
    const data = JSON.parse(localStorage.getItem("dataset"));
    if (data && data.rows && data.rows.length > 0) {
        Insights.fetchAIInsights();
    }
};
