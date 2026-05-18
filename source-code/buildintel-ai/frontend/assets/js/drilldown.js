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
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        
        UI.showNotification("Generating high-fidelity intelligence report...", "info");

        let currentY = 0;

        // 1. Professional Branding Header
        pdf.setFillColor(15, 23, 42); // Primary Theme Color
        pdf.rect(0, 0, pageWidth, 45, 'F');
        
        pdf.setTextColor(255, 255, 255);
        pdf.setFontSize(24);
        pdf.setFont("helvetica", "bold");
        pdf.text("BUILDINTEL AI", 15, 20);
        
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "normal");
        pdf.text("AGENTIC CONSTRUCTION INTELLIGENCE PLATFORM", 15, 28);
        
        pdf.setDrawColor(99, 102, 241);
        pdf.setLineWidth(1);
        pdf.line(15, 32, 60, 32);

        pdf.setFontSize(9);
        pdf.text(`REPORT ID: BI-${Math.random().toString(36).substr(2, 9).toUpperCase()}`, pageWidth - 70, 20);
        pdf.text(`GENERATED: ${new Date().toLocaleString()}`, pageWidth - 70, 26);

        currentY = 60;

        // 2. Project Executive Summary Section
        pdf.setTextColor(15, 23, 42);
        pdf.setFontSize(20);
        pdf.text(p.project_name.toUpperCase(), 15, currentY);
        
        currentY += 6; // Reduced 25% for page fit
        pdf.setFontSize(11);
        pdf.setTextColor(100, 116, 139);
        pdf.text(`Location: ${p.location || 'Global Site'}  |  Status: ${p.status || 'Active'}  |  Risk: ${this.calculateRisk(p, 0, 0)}`, 15, currentY);
        
        currentY += 11; // Reduced 25% for page fit

        // 3. Metric Scorecard
        pdf.setDrawColor(226, 232, 240);
        pdf.setFillColor(248, 250, 252);
        pdf.roundedRect(15, currentY, pageWidth - 30, 28, 2, 2, 'FD');
        
        const metricY = currentY + 10;
        const colWidth = (pageWidth - 30) / 4;
        
        pdf.setTextColor(71, 85, 105);
        pdf.setFontSize(8);
        pdf.text("TOTAL PLANNED (MT)", 20, metricY);
        pdf.text("PROD. DONE (MT)", 20 + colWidth, metricY);
        pdf.text("REMAINING (MT)", 20 + colWidth * 2, metricY);
        pdf.text("COMPLETION %", 20 + colWidth * 3, metricY);
        
        pdf.setFontSize(14);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(15, 23, 42);
        
        const total = Number(p.total_tonnage) || 0;
        const done = Number(p.production_done) || 0;
        const balance = Number(p.balance) || (total - done);
        const completion = total > 0 ? ((done / total) * 100).toFixed(1) : 0;
        
        pdf.text(total.toLocaleString(), 20, metricY + 8);
        pdf.text(done.toLocaleString(), 20 + colWidth, metricY + 8);
        pdf.text(balance.toLocaleString(), 20 + colWidth * 2, metricY + 8);
        pdf.text(`${completion}%`, 20 + colWidth * 3, metricY + 8);

        currentY += 34; // Reduced 25% for page fit

        // 4. Data Visualizations (Direct Canvas Extraction)
        pdf.setFontSize(14);
        pdf.text("EXECUTION TRAJECTORY & ANALYTICS", 15, currentY);
        pdf.setDrawColor(99, 102, 241);
        pdf.line(15, currentY + 2, 40, currentY + 2);
        
        currentY += 8; // Reduced for page fit

        const charts = [
            { id: 'dd-sCurveChart', title: 'S-Curve Trajectory' },
            { id: 'dd-barChart', title: 'Volume Analysis' },
            { id: 'dd-donutChart', title: 'Completion Mix' },
            { id: 'dd-comparisonChart', title: 'Status Benchmarking' }
        ];

        const chartW = 85;
        const chartH = 45; // Reduced further to ensure one-page fit
        const gap = 10;

        charts.forEach((chart, index) => {
            const canvas = document.getElementById(chart.id);
            if (canvas) {
                const imgData = canvas.toDataURL('image/png', 1.0);
                const col = index % 2;
                const row = Math.floor(index / 2);
                const x = 15 + col * (chartW + gap);
                const y = currentY + row * (chartH + gap + 5);
                
                // Draw chart title
                pdf.setFontSize(8);
                pdf.setFont("helvetica", "bold");
                pdf.setTextColor(100, 116, 139);
                pdf.text(chart.title.toUpperCase(), x, y - 2);
                
                // Add chart image
                pdf.addImage(imgData, 'PNG', x, y, chartW, chartH);
            }
        });

        currentY += (chartH + gap + 3) * 2 + 3; // Aggressively tightened flow

        // 5. Strategic AI Insights Section
        pdf.setFontSize(11); // Reduced subheading size
        pdf.setTextColor(15, 23, 42);
        pdf.text("STRATEGIC INTELLIGENCE & RISKS", 15, currentY);
        pdf.line(15, currentY + 2, 40, currentY + 2);
        
        currentY += 8; // Reduced spacing
        const summary = document.getElementById('dd-executive-summary').innerText;
        pdf.setFontSize(8.5); // Refined to approx 11.5px
        const splitText = pdf.splitTextToSize(summary, pageWidth - 30);
        
        // Apply controlled line height (1.45)
        pdf.text(splitText, 15, currentY, { lineHeightFactor: 1.45 });
        
        currentY += (splitText.length * 4.2) + 6; // Reduced line spacing

        // 6. Project Registry Mini-Table
        pdf.setFillColor(241, 245, 249);
        pdf.rect(15, currentY, pageWidth - 30, 8, 'F');
        pdf.setFont("helvetica", "bold");
        pdf.text("FIELD NAME", 20, currentY + 5);
        pdf.text("VERIFIED VALUE", 80, currentY + 5);
        
        pdf.setFont("helvetica", "normal");
        const tableData = [
            ["Project Identifier", p.project_name],
            ["Primary Location", p.location || "Not Specified"],
            ["Production Efficiency", `${(completion/100).toFixed(2)} Index`],
            ["Tonnage Variance", `${(total - done).toLocaleString()} MT`]
        ];
        
        currentY += 5;
        tableData.forEach(row => {
            pdf.text(row[0], 20, currentY + 5);
            pdf.text(String(row[1]), 80, currentY + 5);
            pdf.setDrawColor(241, 245, 249);
            pdf.line(15, currentY + 8, pageWidth - 15, currentY + 8);
            currentY += 5; // Further reduced row height
        });

        // 7. Footer
        pdf.setFontSize(8);
        pdf.setTextColor(148, 163, 184);
        pdf.text("CONFIDENTIAL - BUILDINTEL AI PROPRIETARY SYSTEM", pageWidth / 2, pageHeight - 10, { align: "center" });

        const fileName = `BuildIntel_Executive_Report_${p.project_name.replace(/\s/g, '_')}.pdf`;
        pdf.save(fileName);
        UI.showNotification("Industry-level report generated successfully", "success");
    }
};
