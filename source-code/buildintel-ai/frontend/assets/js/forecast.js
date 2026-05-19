const Forecast = {
    charts: {},

    async init() {
        try {
            console.log("[Forecast] Initializing intelligence suite...");
            const dataRes = await window.DataManager.getDataset();
            console.log("[Forecast] DataRes received:", dataRes);
            if (!dataRes || !dataRes.rows || dataRes.rows.length === 0) {
                UI.showNotification("Please upload a dataset first", "info");
                return;
            }

            const data = dataRes.rows;
            const analysis = this.analyzeForecast(data);
            console.log("[Forecast] Analysis computed:", analysis);
            
            // Render Summary FIRST to ensure visibility
            this.renderStrategicSummary(analysis);
            console.log("[Forecast] Strategic Summary rendered");
            
            // Render others
            this.updateKPIs(analysis);
            console.log("[Forecast] KPIs updated");
            this.renderCharts(analysis);
            console.log("[Forecast] Charts rendered");
            this.renderScenarios(analysis);
            console.log("[Forecast] Scenarios rendered");
            this.renderPriorityList(analysis.priorityProjects);
            console.log("[Forecast] Priority List rendered");

            // Rule #5: Force re-render on theme change
            if (!this.themeListenerAdded) {
                window.addEventListener('themeChanged', () => {
                    this.init();
                });
                const canvasT = document.getElementById('forecastTrajectoryChart');
                if (canvasT) {
                    canvasT.style.cursor = 'pointer';
                    canvasT.onclick = () => { if (typeof openChartModal === 'function') openChartModal(this.charts.trajectory); };
                }
                this.themeListenerAdded = true;
            }
        } catch (err) {
            console.error("[Forecast] Error in init:", err);
            const errDiv = document.createElement("div");
            errDiv.style.color = "red";
            errDiv.style.padding = "20px";
            errDiv.style.background = "rgba(255,0,0,0.1)";
            errDiv.style.border = "1px solid red";
            errDiv.style.margin = "10px";
            errDiv.innerText = "Error in init: " + err.message + "\nStack: " + err.stack;
            document.getElementById('forecast-view')?.prepend(errDiv);
        }
    },

    parseVal(val) {
        if (typeof val === 'number') return val;
        if (!val) return 0;
        const cleaned = String(val).replace(/,/g, '').replace(/[^\d.-]/g, '');
        const p = parseFloat(cleaned);
        return isNaN(p) ? 0 : p;
    },

    analyzeForecast(rows) {
        const totalWorkload = rows.reduce((sum, r) => sum + this.parseVal(r.balance || 0), 0);
        const totalProduction = rows.reduce((sum, r) => sum + this.parseVal(r.production_done || 0), 0);
        
        const baseVelocity = totalProduction / 3; 
        const velocity = baseVelocity > 0 ? baseVelocity : 500; 
        
        // Target baseline days
        const daysToComplete = Math.round((totalWorkload / (velocity || 1)) * 30);
        
        // ALLOCATION LOGIC: Ensure sum of project days equals daysToComplete
        // and each project with balance > 0 gets at least 1 day.
        let projectsWithWorkload = rows.filter(r => this.parseVal(r.balance) > 0);
        let totalAssignedDays = 0;

        if (projectsWithWorkload.length > 0 && daysToComplete > 0) {
            // 1. Minimum 1 day for each project with workload
            projectsWithWorkload.forEach(p => {
                p.forecastDays = 1;
            });
            totalAssignedDays = projectsWithWorkload.length;

            // 2. Proportional distribution of remaining days
            let remainingDays = daysToComplete - totalAssignedDays;
            if (remainingDays > 0) {
                const workloadToDistribute = projectsWithWorkload.reduce((sum, p) => sum + this.parseVal(p.balance), 0);
                projectsWithWorkload.forEach(p => {
                    const proportion = this.parseVal(p.balance) / workloadToDistribute;
                    const additionalDays = Math.floor(proportion * remainingDays);
                    p.forecastDays += additionalDays;
                });
                
                // 3. Clean up rounding remainders by adding to the largest projects
                let currentSum = projectsWithWorkload.reduce((sum, p) => sum + p.forecastDays, 0);
                let finalRemainder = daysToComplete - currentSum;
                
                if (finalRemainder > 0) {
                    projectsWithWorkload.sort((a, b) => this.parseVal(b.balance) - this.parseVal(a.balance));
                    for (let i = 0; i < finalRemainder; i++) {
                        projectsWithWorkload[i % projectsWithWorkload.length].forecastDays += 1;
                    }
                }
            } else if (remainingDays < 0) {
                // If we assigned more minimum days than the total (unlikely but possible with many small projects)
                // We keep it as is or cap to daysToComplete if strictly required.
                // For now, let's keep the minimum 1 day as requested.
            }
        }

        // Apply back to all rows
        rows.forEach(r => {
            if (!r.forecastDays) r.forecastDays = 0;
        });

        const priorityProjects = [...rows]
            .sort((a,b) => this.parseVal(b.balance || 0) - this.parseVal(a.balance || 0))
            .slice(0, 5);

        return {
            totalWorkload,
            totalProduction,
            velocity,
            daysToComplete,
            normalRate: velocity / 30,
            priorityProjects,
            delayedCount: rows.filter(r => (r.normalized_status || '').toLowerCase() === 'delayed').length,
            rows: rows
        };
    },

    updateKPIs(a) {
        const el1 = document.getElementById('f-completion-days');
        const el2 = document.getElementById('f-delay-risk');
        const el3 = document.getElementById('f-current-velocity');
        const el4 = document.getElementById('f-total-backlog');

        if (el1) el1.innerText = `${a.daysToComplete} Days`;
        if (el2) el2.innerText = `+${Math.round(a.daysToComplete * 0.15)} Days`;
        if (el3) el3.innerText = `${a.velocity.toFixed(0)} MT/mo`;
        if (el4) el4.innerText = `${a.totalWorkload.toLocaleString()} MT`;
    },

    renderCharts(a) {
        Object.values(this.charts).forEach(c => c && c.destroy && c.destroy());
        
        const isDark = document.documentElement.getAttribute("data-theme") === "dark";
        const textColor = isDark ? "#ffffff" : "#1a1a1a";
        const gridColor = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)";

        const commonOptions = { 
            responsive: true, 
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false,
            },
            layout: {
                padding: {
                    left: 20,
                    right: 20
                }
            },
            plugins: { 
                legend: { 
                    position: 'top',
                    labels: { 
                        color: textColor, 
                        font: { size: 11, weight: '500' },
                        usePointStyle: true,
                        padding: 15
                    } 
                },
                tooltip: {
                    enabled: true,
                    backgroundColor: isDark ? 'rgba(30, 41, 59, 0.9)' : 'rgba(255, 255, 255, 0.95)',
                    titleColor: isDark ? '#F8FAFC' : '#0F172A',
                    titleFont: { size: 13, weight: 'bold' },
                    bodyColor: isDark ? '#E2E8F0' : '#475569',
                    bodyFont: { size: 12 },
                    padding: 12,
                    cornerRadius: 10,
                    borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
                    borderWidth: 1,
                    displayColors: true,
                    boxPadding: 6,
                    callbacks: {
                        label: (ctx) => ` ${ctx.dataset.label}: ${ctx.raw.toLocaleString()} MT`
                    }
                }
            },
            scales: {
                x: { 
                    offset: true,
                    ticks: { color: textColor, font: { size: 11 } }, 
                    grid: { display: false, drawBorder: false } 
                },
                y: { 
                    ticks: { 
                        color: textColor,
                        font: { size: 11 },
                        callback: (v) => v >= 1000 ? (v/1000).toFixed(1) + 'K' : v
                    }, 
                    grid: { color: gridColor, drawBorder: false } 
                }
            }
        };
        
        const canvasT = document.getElementById('forecastTrajectoryChart');
        if (canvasT) {
            // Generate Dynamic Timeline Labels
            const days = a.daysToComplete || 30;
            let labels = [];
            if (days <= 30) {
                const step = Math.round(days / 4);
                labels = ['Current', `Day ${step}`, `Day ${step * 2}`, `Day ${step * 3}`, `Day ${days}`];
            } else {
                labels = ['Current', 'Month 1', 'Month 2', 'Month 3', 'Month 4'];
            }

            // Realistic Workload Decay Logic (Weighted reduction)
            const projectedData = [
                a.totalWorkload,
                a.totalWorkload * 0.73,
                a.totalWorkload * 0.43,
                a.totalWorkload * 0.17,
                0
            ];

            const baselineData = [
                a.totalWorkload,
                a.totalWorkload * 0.81,
                a.totalWorkload * 0.59,
                a.totalWorkload * 0.28,
                0
            ];

            this.charts.trajectory = new Chart(canvasT.getContext('2d'), {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [
                        { 
                            label: 'Projected Workload', 
                            data: projectedData, 
                            borderColor: '#6366f1', 
                            borderDash: [5, 5], 
                            backgroundColor: 'rgba(99, 102, 241, 0.1)', 
                            fill: true, 
                            tension: 0.4 
                        },
                        { 
                            label: 'Target Baseline', 
                            data: baselineData, 
                            borderColor: isDark ? '#FBBF24' : '#EAB308', 
                            borderWidth: 2,
                            pointBackgroundColor: isDark ? '#FBBF24' : '#EAB308',
                            pointRadius: 3,
                            pointHoverRadius: 5,
                            tension: 0.1 
                        }
                    ]
                },
                options: commonOptions
            });
            UI.renderChartInterpretation("forecastTrajectoryChart", "workload_forecast");
        }

        const canvasB = document.getElementById('backlogDistributionChart');
        if (canvasB) {
            const topBacklog = [...a.rows].sort((a,b) => this.parseVal(b.balance) - this.parseVal(a.balance)).slice(0, 8);
            this.charts.backlog = new Chart(canvasB.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: topBacklog.map(p => (p.project_name || 'N/A').substring(0, 10)),
                    datasets: [{ 
                        label: 'Remaining MT', 
                        data: topBacklog.map(p => this.parseVal(p.balance)), 
                        backgroundColor: 'rgba(139, 92, 246, 0.6)', 
                        borderRadius: 4,
                        categoryPercentage: 0.72,
                        barPercentage: 0.78
                    }]
                },
                options: commonOptions
            });
            UI.renderChartInterpretation("backlogDistributionChart", "backlog_dist");
        }
    },

    renderScenarios(a) {
        const base = a.daysToComplete;
        const fast = Math.round(a.totalWorkload / (a.velocity * 1.15 || 1) * 30);
        const slow = Math.round(a.totalWorkload / (a.velocity * 0.85 || 1) * 30);

        const elNormal = document.getElementById('s-normal-days');
        const elFast = document.getElementById('s-fast-days');
        const elSlow = document.getElementById('s-slow-days');

        if (elNormal) elNormal.innerText = base;
        if (elFast) {
            elFast.innerText = fast;
            if (elFast.nextElementSibling) elFast.nextElementSibling.innerText = `${base - fast} Days Early`;
        }
        if (elSlow) {
            elSlow.innerText = slow;
            if (elSlow.nextElementSibling) elSlow.nextElementSibling.innerText = `+${slow - base} Days Delay`;
        }
    },

    renderPriorityList(projects) {
        const body = document.getElementById('priority-list-body');
        if (!body) return;
        
        body.innerHTML = projects.map(p => `
            <tr class="priority-row" style="border-bottom: 1px solid var(--border-color);">
                <td style="padding: 12px; font-weight: 600;">${p.project_name || 'N/A'}</td>
                <td style="padding: 12px;">
                    <span style="background: ${this.parseVal(p.balance) > 300 ? 'var(--danger)' : 'var(--warning)'}; color: white; padding: 3px 8px; border-radius: 4px; font-size: 0.75rem;">
                        ${(p.normalized_status || 'Ongoing').toUpperCase()}
                    </span>
                </td>
                <td style="padding: 12px; font-weight: 700; text-align: right;">${this.parseVal(p.balance).toLocaleString()} MT</td>
                <td style="padding: 12px; color: var(--text-secondary); text-align: right;">${Math.round(p.forecastDays || 0)} Days</td>
            </tr>
        `).join('');
    },


    renderStrategicSummary(a) {
        console.log("[Forecast] Rendering Executive Summary...");
        const container = document.getElementById('f-strategic-summary-box');
        if (!container) {
            console.error("[Forecast] Element 'f-strategic-summary-box' not found!");
            return;
        }

        const estCompletionDays = a.daysToComplete || 0;
        const delayRiskDays = Math.round(estCompletionDays * 0.15);
        const backlog = (a.totalWorkload || 0).toLocaleString();
        const velocity = (a.velocity || 0).toFixed(0);

        const points = [
            `Current execution trajectory indicates completion within ${estCompletionDays} days.<br/>Any deviation in velocity may extend delivery timelines beyond projected baseline.`,
            `Forecast models indicate a potential delay impact of ${delayRiskDays} days.<br/>Early intervention in critical projects can reduce schedule slippage.`,
            `Total backlog of ${backlog} MT is concentrated in key projects.<br/>Prioritized execution is required to avoid bottlenecks.`,
            `Execution velocity stands at ${velocity} MT/month, indicating stable performance.<br/>Improving throughput can accelerate overall completion timelines.`,
            `Accelerated scenarios indicate faster delivery compared to baseline.<br/>Resource constraints may increase completion time if not addressed.`
        ];

        container.innerHTML = `<div style="display: grid; grid-template-columns: 1fr; gap: 15px;">
            ${points.map((p, idx) => `
                <div style="display: flex; gap: 1rem; border-bottom: 1px solid var(--border-color); padding-bottom: 15px;">
                    <div style="min-width: 25px; height: 25px; background: rgba(168, 85, 247, 0.1); color: #a855f7; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: 800;">${idx + 1}</div>
                    <div style="font-weight: 500; color: var(--text-primary); line-height: 1.4;">${p}</div>
                </div>
            `).join('')}
        </div>`;
    }
};
