const Drilldown = {
    async init() {
        const data = await window.DataManager.getDataset();
        if (!data) {
            UI.showNotification("Please upload a dataset first", "info");
            return;
        }

        await this.populateProjectSelector(data.rows);
        this.setupEventListeners();

        // Check for project selected via session (Persistence logic)
        const storedProjectJson = localStorage.getItem("selectedProject");
        if (storedProjectJson) {
            try {
                const project = JSON.parse(storedProjectJson);
                const selector = document.getElementById('dd-project-selector');
                if (selector && project.project_name) {
                    selector.value = project.project_name;
                    this.loadProjectData(project.project_name);
                    localStorage.removeItem("selectedProject"); // Clear after use
                    return;
                }
            } catch (e) {
                console.error("Failed to parse selected project", e);
            }
        }

        // Auto-load the first project if no specific selection
        const dataset = data.rows;
        if (dataset && dataset.length > 0) {
            const firstName = dataset[0].project_name;
            const selector = document.getElementById('dd-project-selector');
            if (selector && firstName && !selector.value) {
                selector.value = firstName;
                this.loadProjectData(firstName);
            }
        }

        // Rule #5: Force re-render on theme change
        if (!this.themeListenerAdded) {
            window.addEventListener('themeChanged', () => {
                const selector = document.getElementById('dd-project-selector');
                if (selector && selector.value) this.loadProjectData(selector.value);
            });
            this.themeListenerAdded = true;
        }
    },

    populateProjectSelector(dataset) {
        const selector = document.getElementById('dd-project-selector');
        if (!selector || !dataset) return;

        const projects = Array.from(new Set(dataset.map(d => d.project_name)))
            .filter(name => name && String(name).trim() !== "")
            .sort();

        selector.innerHTML = '<option value="">-- Select Project --</option>';
        projects.forEach(name => {
            const option = document.createElement('option');
            option.value = name;
            option.innerText = name;
            selector.appendChild(option);
        });
    },

    setupEventListeners() {
        const selector = document.getElementById('dd-project-selector');
        const downloadBtn = document.getElementById('download-report-btn');

        if (selector) {
            selector.onchange = (e) => {
                const name = e.target.value;
                if (name) this.loadProjectData(name);
                else this.showPlaceholder();
            };
        }

        if (downloadBtn) {
            downloadBtn.onclick = () => this.downloadReport();
        }
    },

    async loadProjectData(name) {
        const data = await window.DataManager.getDataset();
        const dataset = data?.rows || [];
        const project = dataset.find(d => d.project_name === name);
        this.onProjectSelect(project);
    },

    onProjectSelect(project) {
        // Requirement 3: Add Safe Check
        if (!project) return;
        this.selectedData = project;

        // Requirement 5: Debug (Optional but requested)
        console.log("[DRILLDOWN] Selection:", this.selectedData);
        localStorage.setItem("selectedProjectName", project.project_name);

        try {
            const reportContent = document.getElementById('drilldown-report-content');
            if (reportContent) reportContent.classList.remove('hidden');

            // Requirement 1: Update data mapping in drilldown chart logic
            const total = Number(this.selectedData.total_tonnage) || 0;
            const done = Number(this.selectedData.production_done) || 0;
            
            // Handle missing balance by calculating trajectory
            let balance = Number(this.selectedData.balance) || 0;
            if (balance === 0 && total > done) {
                balance = total - done;
            }

            const completion = total > 0 ? ((done / total) * 100).toFixed(1) : 0;

            this.renderHeader(this.selectedData, total, done, balance);
            this.renderKPIs(this.selectedData, total, done, balance, completion);
            
            // Requirement 2: ENSURE CHART FUNCTION IS CALLED (Isolated with Try-Catch)
            try { 
                this.renderCharts(this.selectedData, total, done, balance, completion); 
            } catch(e) { 
                console.error("[DRILLDOWN] Chart Rendering Failed:", e); 
            }
            
            try { 
                this.renderInsights(this.selectedData, total, done, balance, completion); 
            } catch(e) { 
                console.error("[DRILLDOWN] AI Insights Failed:", e); 
            }

            try { 
                this.renderTable(this.selectedData, total, done, balance); 
            } catch(e) { 
                console.error("[DRILLDOWN] Registry Table Failed:", e); 
            }

        } catch (err) {
            console.error("[DRILLDOWN] Critical crash in onProjectSelect:", err);
            UI.showNotification("Failed to load project drilldown", "error");
        }
    },

    showPlaceholder() {
        const reportContent = document.getElementById('drilldown-report-content');
        if (reportContent) reportContent.classList.add('hidden');
    },

    renderHeader(p, total, done, balance) {
        const nameEl = document.getElementById('dd-project-name');
        const locEl = document.getElementById('dd-location');
        const statusEl = document.getElementById('dd-status-badge');
        const riskEl = document.getElementById('dd-risk-badge');

        if (nameEl) nameEl.innerText = p.project_name || 'Unnamed Project';
        if (locEl) locEl.innerText = p.location || 'Unknown Site';
        
        if (statusEl) {
            statusEl.innerText = p.status || 'Unknown';
            statusEl.className = `badge status-${p.normalized_status || 'unknown'}`;
        }
        
        const riskLevel = this.calculateRisk(p, total, balance);
        if (riskEl) {
            riskEl.innerText = `Risk: ${riskLevel}`;
            riskEl.className = `badge status-${riskLevel.toLowerCase()}`;
        }
        
        const fmt = (v) => v.toLocaleString(undefined, { maximumFractionDigits: 0 });
        const totEl = document.getElementById('dd-total-tonnage');
        const doneEl = document.getElementById('dd-production-done');
        const balEl = document.getElementById('dd-balance');

        if (totEl) totEl.innerText = `${fmt(total)} MT`;
        if (doneEl) doneEl.innerText = `${fmt(done)} MT`;
        if (balEl) balEl.innerText = `${fmt(balance)} MT`;
    },

    renderKPIs(p, total, done, balance, completion) {
        const compEl = document.getElementById('dd-kpi-completion');
        const remEl = document.getElementById('dd-kpi-remaining');
        const riskEl = document.getElementById('dd-kpi-risk');
        const effEl = document.getElementById('dd-kpi-efficiency');

        if (compEl) compEl.innerText = `${completion}%`;
        if (remEl) remEl.innerText = `${balance.toLocaleString()} MT`;
        if (riskEl) riskEl.innerText = this.calculateRisk(p, total, balance);
        if (effEl) effEl.innerText = (completion / 100).toFixed(2);
    },

    calculateRisk(p, total, balance) {
        if (p.normalized_status === 'delayed' || (total > 0 && balance / total > 0.5)) return 'High';
        if (p.normalized_status === 'completed') return 'Low';
        return 'Medium';
    },

    // Register custom plugin for center text in donuts (Completion %)
    registerPlugins() {
        if (Chart.registry.plugins.get('ddCenterText')) return;
        Chart.register({
            id: 'ddCenterText',
            beforeDraw: function(chart) {
                if (chart.config.options.plugins.ddCenterText) {
                    const { ctx, width, height } = chart;
                    ctx.save();
                    const options = chart.config.options.plugins.ddCenterText;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    const centerX = width / 2;
                    const centerY = height / 2;

                    const isDark = document.documentElement.getAttribute("data-theme") === "dark";

                    // Line 1: Label
                    ctx.font = "600 0.8rem Inter";
                    ctx.fillStyle = isDark ? "#94a3b8" : "#555555";
                    ctx.fillText(options.line1, centerX, centerY - 12);

                    // Line 2: Value
                    ctx.font = "700 1.6rem Inter";
                    ctx.fillStyle = isDark ? "#ffffff" : "#1a1a1a";
                    ctx.fillText(options.line2, centerX, centerY + 12);
                    ctx.restore();
                }
            }
        });
    },

    renderCharts(p, total, done, balance, completion) {
        this.registerPlugins();

        if (window.dd_sCurveChart) window.dd_sCurveChart.destroy();
        if (window.dd_barChart) window.dd_barChart.destroy();
        if (window.dd_donutChart) window.dd_donutChart.destroy();
        if (window.dd_comparisonChart) window.dd_comparisonChart.destroy();

        const isDark = document.documentElement.getAttribute("data-theme") === "dark";
        const textColor = isDark ? "#ffffff" : "#1a1a1a";
        const gridColor = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)";

        const commonOptions = {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 800, easing: 'easeOutQuart' },
            interaction: {
                mode: 'index',
                intersect: false,
            },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: textColor, font: { family: 'Inter', size: 11 }, padding: 15, usePointStyle: true }
                },
                tooltip: {
                    enabled: true,
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.96)' : 'rgba(15, 23, 42, 0.92)',
                    titleColor: isDark ? '#111827' : '#ffffff',
                    bodyColor: isDark ? '#1e293b' : '#e2e8f0',
                    borderColor: isDark ? 'rgba(0, 0, 0, 0.1)' : 'rgba(99, 102, 241, 0.4)',
                    borderWidth: 1,
                    cornerRadius: 12,
                    padding: 12,
                    boxPadding: 8,
                    usePointStyle: true,
                    titleFont: { family: 'Inter', size: 13, weight: '700' },
                    bodyFont: { family: 'Inter', size: 12 }
                }
            },
            scales: {
                x: { grid: { display: false }, ticks: { color: textColor, font: { size: 10 } } },
                y: { grid: { color: gridColor }, ticks: { color: textColor, font: { size: 10 } } }
            }
        };

        const sCtx = document.getElementById('dd-sCurveChart');
        const bCtx = document.getElementById('dd-barChart');
        const dCtx = document.getElementById('dd-donutChart');
        const cCtx = document.getElementById('dd-comparisonChart');

        if (total === 0 && done === 0) return;

        // 1. S-Curve Progress
        if (sCtx) {
            window.dd_sCurveChart = new Chart(sCtx, {
                type: 'line',
                data: {
                    labels: ['Start', 'Current', 'End'],
                    datasets: [
                        { 
                            label: 'Planned Baseline', 
                            data: [0, total * 0.5, total], 
                            borderColor: isDark ? '#475569' : '#94a3b8', 
                            borderDash: [5, 5], 
                            borderWidth: 2,
                            pointRadius: 0,
                            tension: 0.3 
                        },
                        { 
                            label: 'Actual Execution', 
                            data: [0, done, total], 
                            borderColor: '#6366f1', 
                            backgroundColor: 'rgba(99, 102, 241, 0.1)', 
                            fill: true, 
                            borderWidth: 3,
                            pointRadius: 4,
                            pointBackgroundColor: '#6366f1',
                            tension: 0.3 
                        }
                    ]
                },
                options: {
                    ...commonOptions,
                    scales: {
                        x: { ...commonOptions.scales.x, title: { display: true, text: 'Project Timeline', color: isDark ? '#94a3b8' : '#555555' } },
                        y: { ...commonOptions.scales.y, title: { display: true, text: 'Cumulative Work Completed (MT)', color: isDark ? '#94a3b8' : '#555555' } }
                    }
                }
            });
        }

        // 2. Work Completion Breakdown (Progress Bar)
        if (bCtx) {
            window.dd_barChart = new Chart(bCtx, {
                type: 'bar',
                data: {
                    labels: ['Current Status'],
                    datasets: [
                        { label: 'Completed', data: [done], backgroundColor: '#22c55e', borderRadius: 6 },
                        { label: 'Remaining', data: [balance], backgroundColor: '#ef4444', borderRadius: 6 }
                    ]
                },
                options: {
                    ...commonOptions,
                    indexAxis: 'y',
                    scales: {
                        x: { stacked: true, grid: { display: false }, ticks: { color: textColor }, title: { display: true, text: 'Workload (MT)', color: textColor } },
                        y: { stacked: true, grid: { display: false }, ticks: { display: false } }
                    }
                }
            });
        }

        // 3. Work Completion Ratio (Donut with Center Text)
        if (dCtx) {
            window.dd_donutChart = new Chart(dCtx, {
                type: 'doughnut',
                data: {
                    labels: ['Completed', 'Remaining'],
                    datasets: [{
                        data: [Number(completion), 100 - Number(completion)],
                        backgroundColor: ['#6366f1', isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'],
                        borderWidth: 0,
                        hoverOffset: 10
                    }]
                },
                options: {
                    ...commonOptions,
                    cutout: '80%',
                    plugins: {
                        ...commonOptions.plugins,
                        ddCenterText: { line1: 'Completion', line2: `${completion}%` },
                        tooltip: {
                            ...commonOptions.plugins.tooltip,
                            callbacks: {
                                label: (item) => {
                                    const val = item.label === 'Completed' ? done : balance;
                                    return `${item.label}: ${val.toLocaleString()} MT (${item.raw}%)`;
                                }
                            }
                        }
                    }
                }
            });
        }

        // 4. Remaining Workload Distribution
        if (cCtx) {
            window.dd_comparisonChart = new Chart(cCtx, {
                type: 'bar',
                data: {
                    labels: ['Execution Phase'],
                    datasets: [{
                        label: 'Workload (MT)',
                        data: [balance],
                        backgroundColor: '#6366f1',
                        borderRadius: 6,
                        barThickness: 40
                    }]
                },
                options: {
                    ...commonOptions,
                    indexAxis: 'y',
                    scales: {
                        x: { ...commonOptions.scales.x, title: { display: true, text: 'Workload (MT)', color: textColor } },
                        y: { ...commonOptions.scales.y, title: { display: true, text: 'Project Phase/Category', color: textColor } }
                    },
                    plugins: { ...commonOptions.plugins, legend: { display: false } }
                }
            });
        }
    },

    renderInsights(p, total, done, balance, completion) {
        const status = p.normalized_status || 'unknown';
        const perc = Number(completion);
        
        // Helper to get project-specific tone
        const getRisks = () => {
            const items = [];
            if (status === 'delayed') {
                items.push(`Operational exposure is critically elevated as execution lags ${100 - perc}% behind the total planned scope.`);
                items.push(`Cumulative production variance indicates a high probability of schedule slippage in the upcoming delivery milestones.`);
                items.push(`Dependency risks are increasing due to the current workload concentration of ${balance.toLocaleString()} MT remaining.`);
                items.push(`Strategic focus must shift toward mitigating potential liquidated damages and contractual exposure.`);
            } else if (status === 'awaiting') {
                items.push(`Project activation is currently pending, posing a risk to the initial mobilization timeline.`);
                items.push(`Potential resource bottlenecks may arise during the rapid ramp-up phase required for the ${total.toLocaleString()} MT scope.`);
                items.push(`Baseline alignment is necessary to prevent early-stage operational friction and budget variance.`);
            } else if (perc < 50) {
                items.push(`Initial execution throughput is below the optimal quarterly benchmark for a project of this scale.`);
                items.push(`Workload pressure is expected to increase as the project moves into high-complexity phases.`);
                items.push(`Strategic monitoring of manpower efficiency is required to ensure the current pace is sustainable.`);
            } else {
                items.push(`Operational stability remains high with production achievement currently aligned with the ${perc}% trajectory.`);
                items.push(`Resource dependencies show minimal volatility, supporting a stable execution outlook.`);
                items.push(`Remaining workload of ${balance.toLocaleString()} MT is well-distributed across the remaining schedule.`);
            }
            return items;
        };

        const getActions = () => {
            const items = [];
            if (status === 'delayed' || perc < 40) {
                items.push(`Deploy a rapid recovery roadmap by reallocating high-performance resources to critical path activities.`);
                items.push(`Initiate parallel execution workflows to compress the remaining ${balance.toLocaleString()} MT timeline.`);
                items.push(`Implement daily cadence reviews to track productivity variance and ensure immediate backlog resolution.`);
                items.push(`Enhance coordination with site teams to optimize the current delivery pipeline.`);
            } else if (status === 'completed') {
                items.push(`Conduct a detailed post-execution efficiency audit to identify key performance drivers.`);
                items.push(`Finalize all resource de-mobilization activities and transfer learnings to the central knowledge repository.`);
                items.push(`Validate final production achievement against the original enterprise baseline.`);
            } else {
                items.push(`Sustain current execution velocity by maintaining consistent resource levels and workflow stability.`);
                items.push(`Optimize mid-phase logistics to ensure the remaining ${balance.toLocaleString()} MT is delivered with high efficiency.`);
                items.push(`Perform bi-weekly risk assessments to proactively identify potential throughput bottlenecks.`);
            }
            return items;
        };

        const getSummary = () => {
            if (status === 'completed') {
                return `Project ${p.project_name} has successfully reached full operational maturity, achieving ${done.toLocaleString()} MT with a 100% completion record. The execution trajectory demonstrates exceptional strategic alignment and resource efficiency throughout the lifecycle. No further management intervention is required as the project transitions to formal closure and portfolio reporting.`;
            } else if (status === 'delayed') {
                return `Portfolio health analysis for ${p.project_name} indicates a significant execution gap, with current completion at ${perc}% against the planned ${total.toLocaleString()} MT scope. The remaining ${balance.toLocaleString()} MT requires an immediate recovery strategy to mitigate schedule risks and protect delivery commitments. Operational efficiency is currently in a critical quadrant, necessitating a robust, AI-driven intervention to regain baseline alignment.`;
            } else if (status === 'awaiting') {
                return `Project ${p.project_name} is currently in a pre-execution status with a total planned scope of ${total.toLocaleString()} MT. Strategic focus should be on ensuring seamless mobilization and baseline verification before the initial ramp-up. The upcoming execution phase will require rigorous monitoring to establish a stable production rhythm early in the lifecycle.`;
            }
            return `Project ${p.project_name} demonstrates steady execution performance, currently reaching ${perc}% of the total ${total.toLocaleString()} MT scope. The production achievement of ${done.toLocaleString()} MT reflects a moderate to high operational efficiency index. Strategic focus remains on managing the remaining ${balance.toLocaleString()} MT through optimized resource allocation and sustained delivery velocity.`;
        };

        const summaryEl = document.getElementById('dd-executive-summary');
        const risksEl = document.getElementById('dd-risks-list');
        const actionsEl = document.getElementById('dd-actions-list');

        if (summaryEl) summaryEl.innerText = getSummary();
        if (risksEl) risksEl.innerHTML = getRisks().map(r => `<li>${r}</li>`).join('');
        if (actionsEl) actionsEl.innerHTML = getActions().map(a => `<li>${a}</li>`).join('');
    },

    renderTable(p, total, done, balance) {
        const head = document.getElementById('dd-head');
        const body = document.getElementById('dd-body');
        
        if (head) {
            head.innerHTML = `<tr>
                <th>Project Registry</th><th>Location</th><th>Status</th><th>Total BOQ</th><th>Erection</th><th>Balance</th>
            </tr>`;
        }

        if (body) {
            body.innerHTML = `<tr>
                <td style="font-weight: 700;">${p.project_name}</td>
                <td>${p.location || '-'}</td>
                <td><span class="badge status-${p.normalized_status || 'unknown'}">${p.status || '-'}</span></td>
                <td>${total.toLocaleString()} MT</td>
                <td>${done.toLocaleString()} MT</td>
                <td>${balance.toLocaleString()} MT</td>
            </tr>`;
        }
    },

    async downloadReport() {
        if (!this.selectedData) {
            UI.showNotification("Please select a project first", "error");
            return;
        }

        const p = this.selectedData;
        const total = Number(p.total_tonnage) || 0;
        const done = Number(p.production_done) || 0;
        const balance = Number(p.balance) || (total - done);
        const completion = total > 0 ? ((done / total) * 100).toFixed(1) : 0;
        
        UI.showNotification("Generating high-fidelity intelligence report...", "info");

        // 1. Create hidden layout for perfect charts
        const container = document.createElement('div');
        container.style.position = 'absolute';
        container.style.left = '-9999px';
        container.style.top = '-9999px';
        container.style.width = '1000px'; 
        container.style.display = 'flex';
        container.style.flexWrap = 'wrap';
        document.body.appendChild(container);

        const chartsInfo = [
            { id: 'pdf-sCurveChart', title: 'S-Curve Trajectory', w: '500px', h: '350px' },
            { id: 'pdf-barChart', title: 'Volume Analysis', w: '500px', h: '350px' },
            { id: 'pdf-donutChart', title: 'Completion Mix', w: '500px', h: '350px' },
            { id: 'pdf-comparisonChart', title: 'Status Benchmarking', w: '500px', h: '350px' }
        ];

        chartsInfo.forEach(info => {
            const wrapper = document.createElement('div');
            wrapper.style.width = info.w;
            wrapper.style.height = info.h;
            const canvas = document.createElement('canvas');
            canvas.id = info.id;
            wrapper.appendChild(canvas);
            container.appendChild(wrapper);
        });

        this.registerPlugins();

        let hasData = (total > 0 || done > 0);
        let chartInstances = [];

        if (hasData) {
            const isPdfDark = document.documentElement.getAttribute("data-theme") === "dark";
            const textColor = isPdfDark ? "#ffffff" : "#1a1a1a";
            const gridColor = isPdfDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)";
            
            const commonOptions = {
                responsive: false, 
                maintainAspectRatio: false,
                animation: false, 
                interaction: { mode: 'index', intersect: false },
                plugins: {
                    legend: { position: 'bottom', labels: { color: textColor, font: { family: 'Inter', size: 14 }, padding: 15, usePointStyle: true } }
                },
                scales: {
                    x: { grid: { display: false }, ticks: { color: textColor, font: { size: 12 } } },
                    y: { grid: { color: gridColor }, ticks: { color: textColor, font: { size: 12 } } }
                }
            };

            chartInstances.push(new Chart(document.getElementById('pdf-sCurveChart'), {
                type: 'line',
                data: {
                    labels: ['Start', 'Current', 'End'],
                    datasets: [
                        { label: 'Planned Baseline', data: [0, total * 0.5, total], borderColor: isPdfDark ? '#475569' : '#94a3b8', borderDash: [5, 5], borderWidth: 3, pointRadius: 0, tension: 0.3 },
                        { label: 'Actual Execution', data: [0, done, total], borderColor: '#6366f1', backgroundColor: 'rgba(99, 102, 241, 0.1)', fill: true, borderWidth: 4, pointRadius: 6, pointBackgroundColor: '#6366f1', tension: 0.3 }
                    ]
                },
                options: {
                    ...commonOptions,
                    scales: {
                        x: { ...commonOptions.scales.x, title: { display: true, text: 'Project Timeline', color: isPdfDark ? '#94a3b8' : '#555555', font: {size: 14} } },
                        y: { ...commonOptions.scales.y, title: { display: true, text: 'Cumulative Work Completed (MT)', color: isPdfDark ? '#94a3b8' : '#555555', font: {size: 14} } }
                    }
                }
            }));

            chartInstances.push(new Chart(document.getElementById('pdf-barChart'), {
                type: 'bar',
                data: {
                    labels: ['Current Status'],
                    datasets: [
                        { label: 'Completed', data: [done], backgroundColor: '#22c55e', borderRadius: 8 },
                        { label: 'Remaining', data: [balance], backgroundColor: '#ef4444', borderRadius: 8 }
                    ]
                },
                options: {
                    ...commonOptions,
                    indexAxis: 'y',
                    scales: {
                        x: { stacked: true, grid: { display: false }, ticks: { color: textColor }, title: { display: true, text: 'Workload (MT)', color: textColor, font: {size: 14} } },
                        y: { stacked: true, grid: { display: false }, ticks: { display: false } }
                    }
                }
            }));

            chartInstances.push(new Chart(document.getElementById('pdf-donutChart'), {
                type: 'doughnut',
                data: {
                    labels: ['Completed', 'Remaining'],
                    datasets: [{
                        data: [Number(completion), 100 - Number(completion)],
                        backgroundColor: ['#6366f1', isPdfDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'],
                        borderWidth: 0
                    }]
                },
                options: {
                    ...commonOptions,
                    maintainAspectRatio: true, 
                    cutout: '75%',
                    plugins: {
                        ...commonOptions.plugins,
                        ddCenterText: { line1: 'Completion', line2: `${completion}%` }
                    }
                }
            }));

            chartInstances.push(new Chart(document.getElementById('pdf-comparisonChart'), {
                type: 'bar',
                data: {
                    labels: ['Execution Phase'],
                    datasets: [{ label: 'Workload (MT)', data: [balance], backgroundColor: '#6366f1', borderRadius: 8, barThickness: 60 }]
                },
                options: {
                    ...commonOptions,
                    indexAxis: 'y',
                    scales: {
                        x: { ...commonOptions.scales.x, title: { display: true, text: 'Workload (MT)', color: textColor, font: {size: 14} } },
                        y: { ...commonOptions.scales.y, title: { display: true, text: 'Project Phase/Category', color: textColor, font: {size: 14} } }
                    },
                    plugins: { ...commonOptions.plugins, legend: { display: false } }
                }
            }));
        }

        await new Promise(res => setTimeout(res, 500));

        // 3. Assemble the PDF
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4'); 
        const pw = pdf.internal.pageSize.getWidth(); 
        const ph = pdf.internal.pageSize.getHeight(); 
        const margin = 20;

        const addFooter = () => {
            const totalPages = pdf.internal.getNumberOfPages();
            for (let i = 1; i <= totalPages; i++) {
                pdf.setPage(i);
                pdf.setFontSize(8);
                pdf.setTextColor(148, 163, 184);
                pdf.text(`CONFIDENTIAL - BUILDINTEL AI PROPRIETARY SYSTEM | Page ${i} of ${totalPages}`, pw / 2, ph - 10, { align: "center" });
            }
        };

        let currentY = 0;

        // --- PAGE 1 ---
        pdf.setFillColor(15, 23, 42); 
        pdf.rect(0, 0, pw, 50, 'F');
        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(26);
        pdf.setFont("helvetica", "bold");
        pdf.text("BUILDINTEL AI", margin, 22);
        pdf.setFontSize(11);
        pdf.setFont("helvetica", "normal");
        pdf.text("AGENTIC CONSTRUCTION INTELLIGENCE PLATFORM", margin, 32);
        pdf.setDrawColor(99, 102, 241);
        pdf.setLineWidth(1.5);
        pdf.line(margin, 38, 70, 38);
        pdf.setFontSize(10);
        pdf.text(`REPORT ID: BI-${Math.random().toString(36).substr(2, 9).toUpperCase()}`, pw - margin, 22, { align: "right" });
        pdf.text(`GENERATED: ${new Date().toLocaleString()}`, pw - margin, 30, { align: "right" });

        currentY = 70;
        pdf.setTextColor(15, 23, 42);
        pdf.setFontSize(24);
        pdf.text("STRATEGIC PROJECT DOSSIER", margin, currentY);
        currentY += 12;
        pdf.setFontSize(18);
        pdf.setTextColor(99, 102, 241); 
        pdf.text(p.project_name.toUpperCase(), margin, currentY);
        
        currentY += 10;
        pdf.setFontSize(12);
        pdf.setTextColor(100, 116, 139);
        pdf.text(`Location: ${p.location || 'Global Site'}    Status: ${p.status || 'Active'}    Risk: ${this.calculateRisk(p, total, balance)}`, margin, currentY);

        currentY += 25;

        pdf.setDrawColor(226, 232, 240);
        pdf.setFillColor(248, 250, 252);
        pdf.roundedRect(margin, currentY, pw - (margin * 2), 35, 3, 3, 'FD');
        
        const metricY = currentY + 12;
        const colWidth = (pw - (margin * 2)) / 4;
        
        pdf.setTextColor(71, 85, 105);
        pdf.setFontSize(9);
        pdf.text("TOTAL PLANNED", margin + 5, metricY);
        pdf.text("PROD. DONE", margin + 5 + colWidth, metricY);
        pdf.text("REMAINING", margin + 5 + colWidth * 2, metricY);
        pdf.text("COMPLETION", margin + 5 + colWidth * 3, metricY);
        
        pdf.setFontSize(18);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(15, 23, 42);
        
        pdf.text(`${total.toLocaleString()} MT`, margin + 5, metricY + 12);
        pdf.text(`${done.toLocaleString()} MT`, margin + 5 + colWidth, metricY + 12);
        pdf.text(`${balance.toLocaleString()} MT`, margin + 5 + colWidth * 2, metricY + 12);
        pdf.text(`${completion}%`, margin + 5 + colWidth * 3, metricY + 12);

        currentY += 55;
        
        pdf.setFontSize(14);
        pdf.setTextColor(15, 23, 42);
        pdf.text("EXECUTIVE OVERVIEW", margin, currentY);
        pdf.setDrawColor(99, 102, 241);
        pdf.setLineWidth(1);
        pdf.line(margin, currentY + 3, 60, currentY + 3);
        
        currentY += 15;
        const summaryTextEl = document.getElementById('dd-executive-summary');
        if (summaryTextEl) {
            const summaryText = summaryTextEl.innerText;
            pdf.setFontSize(11);
            pdf.setFont("helvetica", "normal");
            pdf.setTextColor(71, 85, 105);
            const splitSummary = pdf.splitTextToSize(summaryText, pw - (margin * 2));
            pdf.text(splitSummary, margin, currentY, { lineHeightFactor: 1.6 });
        }

        // --- PAGE 2 ---
        pdf.addPage();
        currentY = 30;

        pdf.setFontSize(18);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(15, 23, 42);
        pdf.text("EXECUTION TRAJECTORY & ANALYTICS", margin, currentY);
        pdf.setDrawColor(99, 102, 241);
        pdf.setLineWidth(1);
        pdf.line(margin, currentY + 3, 80, currentY + 3);

        currentY += 20;

        if (hasData) {
            const chartW = (pw - (margin * 2) - 10) / 2;
            const chartH = 65; 
            const gap = 10;

            chartsInfo.forEach((info, index) => {
                const canvas = document.getElementById(info.id);
                if (canvas) {
                    const imgData = canvas.toDataURL('image/png', 1.0);
                    const col = index % 2;
                    const row = Math.floor(index / 2);
                    const x = margin + col * (chartW + gap);
                    const y = currentY + row * (chartH + gap + 15);
                    
                    pdf.setFontSize(11);
                    pdf.setFont("helvetica", "bold");
                    pdf.setTextColor(71, 85, 105);
                    pdf.text(info.title.toUpperCase(), x, y - 4);
                    
                    pdf.addImage(imgData, 'PNG', x, y, chartW, chartH);
                }
            });
        } else {
            pdf.setFontSize(12);
            pdf.setFont("helvetica", "italic");
            pdf.setTextColor(100, 116, 139);
            pdf.text("No execution data available for chart generation.", margin, currentY + 20);
        }

        // --- PAGE 3 ---
        pdf.addPage();
        currentY = 30;

        pdf.setFontSize(18);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(15, 23, 42);
        pdf.text("STRATEGIC INTELLIGENCE & RISKS", margin, currentY);
        pdf.setDrawColor(99, 102, 241);
        pdf.line(margin, currentY + 3, 70, currentY + 3);
        currentY += 20;

        pdf.setFontSize(14);
        pdf.setTextColor(15, 23, 42);
        pdf.text("Key Risk Observations", margin, currentY);
        currentY += 12;

        pdf.setFontSize(11);
        pdf.setFont("helvetica", "normal");
        pdf.setTextColor(71, 85, 105);
        const risks = Array.from(document.querySelectorAll('#dd-risks-list li')).map(li => li.innerText);
        if (risks.length === 0) risks.push("No significant risks detected.");
        risks.forEach(r => {
            const t = pdf.splitTextToSize(`• ${r}`, pw - (margin * 2));
            pdf.text(t, margin, currentY, { lineHeightFactor: 1.5 });
            currentY += (t.length * 6) + 4;
        });

        currentY += 15;

        pdf.setFontSize(14);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(15, 23, 42);
        pdf.text("Suggested Executive Actions", margin, currentY);
        currentY += 12;

        pdf.setFontSize(11);
        pdf.setFont("helvetica", "normal");
        pdf.setTextColor(71, 85, 105);
        const actions = Array.from(document.querySelectorAll('#dd-actions-list li')).map(li => li.innerText);
        if (actions.length === 0) actions.push("No immediate action required.");
        actions.forEach(a => {
            const t = pdf.splitTextToSize(`• ${a}`, pw - (margin * 2));
            pdf.text(t, margin, currentY, { lineHeightFactor: 1.5 });
            currentY += (t.length * 6) + 4;
        });

        // --- PAGE 4 ---
        pdf.addPage();
        currentY = 30;

        pdf.setFontSize(18);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(15, 23, 42);
        pdf.text("PROJECT REGISTRY DRILLDOWN", margin, currentY);
        pdf.setDrawColor(99, 102, 241);
        pdf.line(margin, currentY + 3, 80, currentY + 3);
        currentY += 20;

        pdf.setFillColor(241, 245, 249);
        pdf.rect(margin, currentY, pw - (margin * 2), 12, 'F');
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(71, 85, 105);
        pdf.text("METRIC", margin + 5, currentY + 8);
        pdf.text("VERIFIED VALUE", pw / 2, currentY + 8);
        
        pdf.setFont("helvetica", "normal");
        pdf.setTextColor(15, 23, 42);
        const tableData = [
            ["Project Identifier", p.project_name],
            ["Primary Location", p.location || "Not Specified"],
            ["Operational Status", p.status || "Unknown"],
            ["Total BOQ", `${total.toLocaleString()} MT`],
            ["Production Done", `${done.toLocaleString()} MT`],
            ["Pending Balance", `${balance.toLocaleString()} MT`],
            ["Production Efficiency", `${(completion/100).toFixed(2)} Index`],
        ];
        
        currentY += 15;
        tableData.forEach(row => {
            pdf.text(row[0], margin + 5, currentY + 6);
            pdf.setFont("helvetica", "bold");
            pdf.text(String(row[1]), pw / 2, currentY + 6);
            pdf.setFont("helvetica", "normal");
            pdf.setDrawColor(241, 245, 249);
            pdf.line(margin, currentY + 10, pw - margin, currentY + 10);
            currentY += 12; 
        });

        currentY += 20;
        pdf.setFontSize(12);
        pdf.setFont("helvetica", "italic");
        pdf.setTextColor(100, 116, 139);
        pdf.text("End of Drilldown Intelligence Report.", margin, currentY);

        addFooter();

        // 4. Cleanup & Save
        chartInstances.forEach(c => c.destroy());
        document.body.removeChild(container);

        const fileName = `BuildIntel_Executive_Report_${p.project_name.replace(/\s/g, '_')}.pdf`;
        pdf.save(fileName);
        UI.showNotification("Industry-level report generated successfully", "success");
    }
};
