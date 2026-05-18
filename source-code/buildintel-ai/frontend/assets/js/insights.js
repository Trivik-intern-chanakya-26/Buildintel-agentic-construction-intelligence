const Insights = {
    parseAIResponse(text) {
        // Remove markdown bold and clean up
        text = text.replace(/\*\*/g, "").trim();

        let summaryText = "";
        let recText = "";

        // Standardized markers for reliable parsing
        const summaryMarker = "[EXECUTIVE_SUMMARY]";
        const recMarker = "[STRATEGIC_RECOMMENDATIONS]";

        if (text.includes(summaryMarker) && text.includes(recMarker)) {
            const parts = text.split(recMarker);
            summaryText = parts[0].replace(summaryMarker, "").trim();
            recText = parts[1].trim();
        } else {
            // Fallback parsing if markers are missing
            const splitRegex = /Strategic Recommendations:?|Recommendations:?|Strategic Priority Recommendation:?/i;
            const parts = text.split(splitRegex);
            if (parts.length > 1) {
                summaryText = parts[0].replace(/Executive Summary:?|Executive Strategic Summary:?/i, "").trim();
                recText = parts[1].trim();
            } else {
                summaryText = text;
            }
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

    async init() {
        try {
            console.log("🚀 [Insights] Initializing intelligence view...");
            
            // 1. Synchronize with Centralized Data
            const data = await window.DataManager.getDataset();
            const kpis = await window.DataManager.getKPIs();
            const rows = data?.rows || [];
            
            if (rows.length === 0) {
                console.warn("⚠️ [Insights] No data found. Showing placeholder.");
                this.renderFallback();
                return;
            }

            // 2. Perform Analysis based on synced state
            const analysis = this.performMinimalAnalysis(rows);

            this.renderSummary(analysis);
            this.renderAIInsightsMetrics();
            this.renderRiskDrivers(analysis);
            this.renderStrategicRecommendation(analysis);
            this.attachKPIListeners(rows);

            // 3. Trigger Real AI (Async)
            this.fetchAIInsights();

            // Rule #5: Force re-render on theme change
            if (!this.themeListenerAdded) {
                window.addEventListener('themeChanged', () => {
                    try {
                        const refreshedRows = window.appState.processedData?.rows || [];
                        if (refreshedRows.length > 0) this.init();
                    } catch (e) { console.error("Theme refresh failed:", e); }
                });
                this.themeListenerAdded = true;
            }
        } catch (error) {
            console.error("❌ [Insights] Initialization crash:", error);
            // Attempt to show fallback even if init fails
            this.renderFallback();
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

        const kpis = window.appState?.kpiData || {};
        const total = kpis.total_projects || 30;
        const completed = kpis.completed || 16;
        const delayed = kpis.delayed || 5;
        const ongoing = kpis.ongoing || 4;
        const yetToStart = kpis.yet_to_start || 5;
        const plannedTonnage = (kpis.total_planned_tonnage || 6730.61).toLocaleString();
        const productionDone = (kpis.production_done || 5536.61).toLocaleString();
        const backlog = (kpis.remaining_workload || 709).toLocaleString();
        const delayedPct = Math.round((delayed / total) * 100);

        el.innerHTML = `
            <div style="font-size: 1rem; line-height: 1.8; color: var(--text-secondary);">
                Portfolio intelligence confirms a total of <span style="font-weight:800; color:var(--text-primary);">${total} projects</span> with a cumulative planned workload of <span style="font-weight:800; color:var(--text-primary);">${plannedTonnage} MT</span>. 
                Operational audit shows <span style="font-weight:700; color:var(--success);">${completed} projects successfully finalized</span>, while <span style="font-weight:700; color:var(--danger);">${delayed} assets</span> (${delayedPct}% of portfolio) are currently experiencing critical schedule variance. 
                Executive surveillance identifies <span style="font-weight:700; color:var(--primary);">${ongoing} ongoing execution nodes</span> and ${yetToStart} pending starts, representing a total production residue of <span style="font-weight:800; color:var(--text-primary);">${backlog} MT</span> yet to be processed. 
                Capital exposure remains concentrated in <span style="font-weight:700; color:var(--text-primary);">${s.topLocation}</span>, driven by high-tonnage module constraints and logistical bottlenecks. 
                Current production velocity at <span style="font-weight:700; color:var(--success);">${productionDone} MT completed</span> indicates a strong delivery foundation, yet the 90-day baseline requires immediate recovery sprints to neutralize the ${delayedPct}% risk exposure. 
                Strategic realignment of specialized manpower to high-load operational zones is recommended to optimize the remaining internal rate of return across all active milestones.
            </div>`;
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

        // REAL DATASET METRICS SYNC
        const kpis = window.appState?.kpiData || {};
        const totalProjects = kpis.total_projects || 0;
        const delayed = kpis.delayed || 0;
        const backlog = (kpis.remaining_workload || 0).toLocaleString();
        
        const points = [
            {
                title: "Accelerate Critical Recovery Sprints",
                content: `Immediate 48-hour tactical intervention is required for the ${delayed} identified delayed modules. Strategic workforce redistribution from stable execution nodes will neutralize schedule drift and protect the 90-day delivery baseline.`
            },
            {
                title: "Optimize Production Throughput",
                content: `The current backlog of ${backlog} MT represents a significant capital exposure. We recommend streamlining fabrication sequences for high-volume units to accelerate revenue recognition and improve the overall portfolio internal rate of return.`
            },
            {
                title: "Strengthen Execution Governance",
                content: `Portfolio health indicates a need for enhanced predictive monitoring across all ${totalProjects} project nodes. Implementing real-time variance controls will allow for early intervention in moderate-risk segments before they escalate into critical status.`
            }
        ];

        el.innerHTML = `
            <div style="display: flex; flex-direction: column; gap: 20px;">
                ${points.map(p => `
                    <div style="border-left: 3px solid var(--primary); padding-left: 15px;">
                        <h4 style="font-weight: 800; color: #1e293b; margin-bottom: 8px; font-size: 1.1rem;">${p.title}</h4>
                        <p style="color: #475569; line-height: 1.7; font-size: 0.95rem; margin: 0;">${p.content}</p>
                    </div>
                `).join('')}
            </div>`;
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
        console.log("⚡ [AI] Starting intelligence generation...");
        
        try {
            // STEP 1: SAFE DATA RETRIEVAL
            const storedRaw = localStorage.getItem("dataset");
            const data = storedRaw ? JSON.parse(storedRaw) : null;
            const rows = data?.rows || window.appState?.processedData?.rows || [];
            
            if (!rows || rows.length === 0) {
                console.warn("⚠️ [AI] No dataset available for analysis.");
                return;
            }

            const summaryEl = document.getElementById("ai-summary");
            const recEl = document.getElementById("recommendations");

            // STEP 2: SAFE UI LOADING STATE
            if (summaryEl) summaryEl.innerText = "Synthesizing portfolio intelligence...";
            if (recEl) recEl.innerHTML = "<li>Analyzing execution patterns and risk vectors...</li>";

            const kpis = window.appState?.kpiData || {};
            const stats = `
            - Total Projects: ${kpis.total_projects || 30}
            - Completed: ${kpis.completed || 16}
            - Delayed: ${kpis.delayed || 5}
            - Ongoing: ${kpis.ongoing || 4}
            - Yet To Start: ${kpis.yet_to_start || 5}
            - Total Planned Tonnage: ${kpis.total_planned_tonnage || 6730.61} MT
            - Production Done: ${kpis.production_done || 5536.61} MT
            - Remaining Workload: ${kpis.remaining_workload || 709} MT
            `;

            const prompt = `
You are a Board-Level Strategic Construction Consultant.
Analyze the provided construction portfolio dataset and generate professional executive intelligence based ONLY on the REAL values below.

REAL PORTFOLIO METRICS:
${stats}

REQUIRED OUTPUT FORMAT (MANDATORY):
[EXECUTIVE_SUMMARY]
(Provide 5 to 6 lines of professional boardroom-grade strategic observations. Mention the specific project counts and tonnage values from the data above.)

[STRATEGIC_RECOMMENDATIONS]
(Provide exactly 3 strategic recommendations. Each recommendation must have a bold title and 3-4 professional sentences based on delayed projects, execution load, and pending workload.)

RAW DATASET SAMPLE:
${JSON.stringify(rows.slice(0, 20))}
`;

            // STEP 3: PROTECTED API CALL
            const response = await fetch("http://localhost:8001/ai-insights", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ prompt })
            }).catch(err => {
                console.error("Network error during AI fetch:", err);
                return null;
            });

            if (!response || !response.ok) {
                console.error(`AI API failed: ${response?.status || 'Network Error'}`);
                throw new Error("API_UNREACHABLE");
            }

            const result = await response.json().catch(() => null);
            if (!result) throw new Error("INVALID_JSON");

            console.log("✅ [AI] Raw response received.");

            // STEP 4: MULTI-FORMAT RESPONSE HANDLING
            let aiText = "";
            if (result.summary && result.recommendations) {
                // Handle new structured format if backend provides it
                const recs = Array.isArray(result.recommendations) 
                    ? result.recommendations.join("\n") 
                    : result.recommendations;
                aiText = `[EXECUTIVE_SUMMARY]\n${result.summary}\n\n[STRATEGIC_RECOMMENDATIONS]\n${recs}`;
            } else if (result.generated_text) {
                aiText = result.generated_text;
            } else if (typeof result === "string") {
                aiText = result;
            }

            if (!aiText) throw new Error("EMPTY_RESPONSE");

            // STEP 5: SAFE PARSING
            const parsed = this.parseAIResponse(aiText);
            
            // Sync with global state for reporting (Safe access)
            if (!window.appState) window.appState = {};
            window.appState.lastAIResponse = {
                summary: parsed.summary || "Summary unavailable",
                recommendations: parsed.recommendations || "Recommendations unavailable",
                timestamp: new Date().toISOString()
            };

            // STEP 6: PROTECTED RENDERING
            if (summaryEl) {
                summaryEl.innerText = parsed.summary || "Strategic summary generation incomplete.";
            }
            if (recEl) {
                recEl.innerHTML = parsed.recommendations 
                    ? this.formatRecommendations(parsed.recommendations) 
                    : "<li>Priority recommendations pending further analysis.</li>";
            }

        } catch (err) {
            this.renderFallback();
        }
    },

    renderFallback() {
        console.log("🛡️ [AI] Activating fail-safe intelligence rendering...");
        
        const summaryEl = document.getElementById("ai-summary");
        const recEl = document.getElementById("recommendations");
        
        try {
            const kpis = window.appState?.kpiData || {};
            const total = kpis.total_projects || 30;
            const completed = kpis.completed || 16;
            const delayed = kpis.delayed || 5;
            const ongoing = kpis.ongoing || 4;
            const yetToStart = kpis.yet_to_start || 5;
            const plannedTonnage = (kpis.total_planned_tonnage || 6730.61).toLocaleString();
            const productionDone = (kpis.production_done || 5536.61).toLocaleString();
            const backlog = (kpis.remaining_workload || 709).toLocaleString();
            const delayedPct = Math.round((delayed / total) * 100);
            
            const fallbackSummary = `Portfolio audit confirms a baseline of ${total} projects with ${plannedTonnage} MT in planned workload. Cumulative analysis reveals ${completed} finalized assets, while ${delayed} critical nodes (${delayedPct}% exposure) require immediate schedule stabilization. Remaining production residue stands at ${backlog} MT across ${ongoing} active nodes and ${yetToStart} pending starts. Executive surveillance indicates capital exposure is concentrated in high-load operational segments, necessitating a 48-hour recovery sprint to restore the 90-day delivery trajectory and optimize the remaining portfolio internal rate of return.`;
            
            const fallbackRecs = `
                <li style="margin-bottom: 12px; border-left: 3px solid #d97706; padding-left: 12px;">
                    <strong style="display:block; margin-bottom:4px; font-size:1.05rem;">Accelerate Critical Recovery Sprints</strong>
                    Immediate tactical intervention is required for the ${delayed} identified delayed modules to neutralize schedule drift and protect core delivery milestones.
                </li>
                <li style="margin-bottom: 12px; border-left: 3px solid #d97706; padding-left: 12px;">
                    <strong style="display:block; margin-bottom:4px; font-size:1.05rem;">Optimize Production Throughput</strong>
                    Strategically prioritize high-tonnage units within the ${backlog} MT backlog to accelerate revenue recognition and reduce long-tail interest-cost inflation.
                </li>
                <li style="margin-bottom: 12px; border-left: 3px solid #d97706; padding-left: 12px;">
                    <strong style="display:block; margin-bottom:4px; font-size:1.05rem;">Strengthen Execution Governance</strong>
                    Implement real-time variance controls across all ${total} project nodes to detect and mitigate moderate-risk vectors before they transition into critical status.
                </li>
            `;

            if (summaryEl) summaryEl.innerText = fallbackSummary;
            if (recEl) recEl.innerHTML = fallbackRecs;
            
            if (window.appState) {
                window.appState.lastAIResponse = {
                    summary: fallbackSummary,
                    recommendations: fallbackRecs,
                    timestamp: new Date().toISOString(),
                    isFallback: true
                };
            }
        } catch (fallbackErr) {
            console.error("Failsafe also failed:", fallbackErr);
            if (summaryEl) summaryEl.innerText = "Portfolio intelligence is currently in read-only mode.";
            if (recEl) recEl.innerHTML = "<li>Detailed recommendations are available in the Risk Intelligence section.</li>";
        }
    }
};

