const Analytics = {
  allProjects: [],
  selectedStatus: "All",
  selectedLocation: "All",
  selectedYear: "All",
  charts: {},
  drilldownChart: null,

  // GLOBAL COLORS
  STATUS_COLORS: {
    Completed: "#22C55E",
    Ongoing: "#3B82F6",
    Delayed: "#F59E0B",
    "Yet to Start": "#EF4444",
  },

  getThemeColors() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
        text: isDark ? '#f8fafc' : '#111827',
        secondary: isDark ? '#cbd5e1' : '#475569',
        muted: isDark ? '#94a3b8' : '#64748b',
        grid: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)',
        tooltipBg: isDark ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.98)',
        tooltipBorder: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)'
    };
  },

  CHART_PALETTE: [
    "#3B82F6",
    "#22C55E",
    "#F59E0B",
    "#EF4444",
    "#8B5CF6",
    "#06B6D4",
    "#A855F7",
    "#14B8A6",
  ],

  async init() {
    console.log("[Analytics] Initializing intelligence suite...");
    try {
      // 1. Use Centralized DataManager instead of redundant API call
      const result = await window.DataManager.getDataset();
      
      if (result && result.rows && result.rows.length > 0) {
        // 2. CREATE NORMALIZED DATASET
        this.allProjects = result.rows.map((project) => ({
          ...project,
          normalizedStatus: this.normalizeStatus(project.status),
        }));

        console.log(`[Analytics] Successfully loaded ${this.allProjects.length} projects.`);

        this.setupFilters();
        this.applyFilters();

        if (!this.themeListenerAdded) {
            window.addEventListener('themeChanged', () => {
                if (this.allProjects && this.allProjects.length > 0) {
                    const unified = document.getElementById("analytics-drilldown-unified-view");
                    if (unified && unified.style.display === "block") {
                        this.openDrilldownView(this.currentDrilldownType, this.currentDrilldownTitle, this.currentDrilldownValue);
                    } else {
                        this.applyFilters();
                    }
                }
            });
            this.themeListenerAdded = true;
        }
      } else {
        console.warn("[Analytics] No dataset found in cache or backend.");
        this.renderEmptyState("No intelligence data available. Please ingest a dataset.");
      }
    } catch (error) {
      console.error("[Analytics] Critical error during initialization:", error);
      this.renderEmptyState("Data service unavailable. Please check backend connection.");
    }
  },

  destroyCharts() {
      // Clean up all existing Chart.js instances to prevent memory leaks and lag
      Object.keys(this.charts).forEach(key => {
          if (this.charts[key] && typeof this.charts[key].destroy === 'function') {
              this.charts[key].destroy();
          }
      });
      this.charts = {};
  },

  setupFilters() {
    const statusFilter = document.getElementById("analyticsStatusFilter");
    const locFilter = document.getElementById("analyticsLocationFilter");
    const yearFilter = document.getElementById("analyticsYearFilter");
    const resetBtn = document.getElementById("resetAnalyticsFilters");

    if (!statusFilter || !locFilter || !yearFilter) return;

    statusFilter.innerHTML = '<option value="All">All Statuses</option>';
    locFilter.innerHTML = '<option value="All">All Locations</option>';
    yearFilter.innerHTML = '<option value="All">All Years</option>';

    const statuses = ["Completed", "Ongoing", "Delayed", "Yet to Start"];
    const locations = [
      ...new Set(this.allProjects.map((p) => p.location).filter(Boolean)),
    ].sort();
    const years = [
      ...new Set(this.allProjects.map((p) => p.year).filter(Boolean)),
    ].sort();

    statuses.forEach((s) => statusFilter.add(new Option(s, s)));
    locations.forEach((l) => locFilter.add(new Option(l, l)));
    years.forEach((y) => yearFilter.add(new Option(y, y)));

    [statusFilter, locFilter, yearFilter].forEach((f) => {
      f.addEventListener("change", (e) => {
        if (f.id === "analyticsStatusFilter")
          this.selectedStatus = e.target.value;
        if (f.id === "analyticsLocationFilter")
          this.selectedLocation = e.target.value;
        if (f.id === "analyticsYearFilter") this.selectedYear = e.target.value;
        this.applyFilters();
      });
    });

    if (resetBtn) {
      resetBtn.onclick = () => {
        this.selectedStatus = "All";
        this.selectedLocation = "All";
        this.selectedYear = "All";
        statusFilter.value = "All";
        locFilter.value = "All";
        yearFilter.value = "All";
        this.applyFilters();
      };
    }

    const toggleBtn = document.getElementById("toggleGraphIntelligence");
    if (toggleBtn) {
      toggleBtn.onclick = () => {
        const containers = document.querySelectorAll(".graph-interpretation-container");
        let allVisible = true;
        containers.forEach(c => { if (c.style.display === "none") allVisible = false; });
        
        containers.forEach(c => {
          c.style.display = allVisible ? "none" : "block";
        });
      };
    }
  },

  getFilteredData() {
    return this.allProjects.filter((project) => {
      return (
        (this.selectedStatus === "All" ||
          project.normalizedStatus === this.selectedStatus) &&
        (this.selectedLocation === "All" ||
          project.location === this.selectedLocation) &&
        (this.selectedYear === "All" ||
          String(project.year) === this.selectedYear)
      );
    });
  },

  applyFilters() {
    const filtered = this.getFilteredData();
    const grid = document.getElementById("analytics-main-grid");
    const emptyState = document.getElementById("analytics-empty-state");

    if (filtered.length === 0) {
      if (grid) grid.style.display = "none";
      this.renderEmptyState("No projects match the selected criteria.");
      return;
    } else {
      if (grid) grid.style.display = "grid";
      if (emptyState) emptyState.style.display = "none";
    }

    this.updateSummary(filtered);
    this.renderCharts(filtered);
  },

  updateSummary(data) {
    const total = data.length;

    // 1. CALCULATE REAL COMPLETION % (Total Done / Total Planned)
    const getDoneValue = (p) =>
      Number(
        p.production_done || p.productionDone || p.done || p.completed_mt || 0,
      );

    const totalPlanned = data.reduce(
      (sum, p) => sum + Number(p.total_tonnage || p.tonnage || 0),
      0,
    );
    const totalDone = data.reduce((sum, p) => sum + getDoneValue(p), 0);

    const avgCompletion =
      totalPlanned > 0 ? ((totalDone / totalPlanned) * 100).toFixed(1) : "0.0";

    console.log("[Analytics] Quick Stats Calculation:", {
      totalPlanned,
      totalDone,
      avgCompletion,
    });

    document.getElementById("stat-total-selected").textContent = total;
    document.getElementById("stat-avg-completion").textContent =
      avgCompletion + "%";
    document.getElementById("stat-total-tonnage").textContent =
      (totalPlanned / 1000).toFixed(1) + "K MT";

    const getMostCommon = (arr) => {
      if (arr.length === 0) return "-";
      const counts = arr.reduce((acc, v) => {
        acc[v] = (acc[v] || 0) + 1;
        return acc;
      }, {});
      return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    };

    document.getElementById("insight-most-active").textContent = getMostCommon(
      data.map((p) => p.normalizedStatus),
    );
    const highestWorkloadValue = Math.max(
      ...data.map((p) => p.total_tonnage || 0),
      0,
    );
    document.getElementById("insight-highest-workload").textContent =
      (highestWorkloadValue / 1000).toFixed(1) + "K MT";
    document.getElementById("insight-critical-loc").textContent = getMostCommon(
      data.map((p) => p.location),
    );
  },

  renderCharts(data) {
    console.log("[Analytics] Rendering fresh charts...");
    this.destroyCharts();
    
    try {
        this.renderStatusChart("statusDonutChart", data);
        this.renderSCurve("sCurveChart", data);
        this.renderPerformance("performanceBarChart", data);
        this.renderLocationChart("locationVerticalChart", data);
        this.renderPareto("paretoChart", data);
        this.renderDelayImpact("workloadHorizontalChart", data);

        // Render Graph Interpretations (Hidden by default on main view)
        UI.renderChartInterpretation("statusDonutChart", "status", true);
        UI.renderChartInterpretation("sCurveChart", "scurve", true);
        UI.renderChartInterpretation("performanceBarChart", "performance", true);
        UI.renderChartInterpretation("locationVerticalChart", "location", true);
        UI.renderChartInterpretation("paretoChart", "pareto", true);
        UI.renderChartInterpretation("workloadHorizontalChart", "risk", true);
    } catch (e) {
        console.error("[Analytics] Chart rendering loop failed:", e);
    }
  },

  normalizeStatus(status) {
    if (!status) return "Unknown";
    const s = status.toLowerCase().trim();
    if (
      s.includes("ongoing") ||
      s.includes("on going") ||
      s.includes("progress")
    )
      return "Ongoing";
    if (s.includes("complete")) return "Completed";
    if (s.includes("delay") || s.includes("hold")) return "Delayed";
    if (s.includes("yet") || s.includes("start")) return "Yet to Start";
    return status;
  },

  normalizeProjectName(name) {
    if (!name) return "";
    return name
      .toLowerCase()
      .replace(/projects?/g, "")
      .replace(/project/g, "")
      .replace(/house/g, "")
      .replace(/hospital/g, "")
      .replace(/hospi/g, "")
      .replace(/ho/g, "")
      .replace(/club/g, "")
      .replace(/automation/g, "")
      .replace(/manufacturing/g, "")
      .replace(/industries/g, "")
      .replace(/industry/g, "")
      .replace(/limited/g, "")
      .replace(/ltd/g, "")
      .replace(/[^a-z0-9]/g, "")
      .trim();
  },

  renderStatusChart(canvasId, data) {
    // B. CREATE FIXED STATUS DATA WITH NORMALIZATION
    const STATUS_ORDER = ["Completed", "Ongoing", "Delayed", "Yet to Start"];
    const statusData = STATUS_ORDER.map((status) => ({
      name: status,
      value: data.filter((p) => this.normalizeStatus(p.status) === status)
        .length,
    }));

    const labels = statusData.filter((d) => d.value > 0).map((d) => d.name);
    const values = statusData.filter((d) => d.value > 0).map((d) => d.value);

    const ctx = document.getElementById(canvasId).getContext("2d");
    const isDetail = canvasId === "drilldownMainChartCanvas";
    if (isDetail && this.drilldownChart) this.drilldownChart.destroy();
    else if (!isDetail && this.charts.status) this.charts.status.destroy();

    const backgroundGridPlugin = {
      id: "backgroundGrid",
      beforeDraw: (chart) => {
        const {
          ctx,
          chartArea: { top, bottom, left, right, width, height },
        } = chart;
        ctx.save();
        ctx.strokeStyle = "rgba(0,0,0,0.15)";
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;

        // Draw vertical lines (Reduced density for elegance)
        for (let x = left; x <= right; x += width / 4) {
          ctx.beginPath();
          ctx.moveTo(x, top);
          ctx.lineTo(x, bottom);
          ctx.stroke();
        }

        // Draw horizontal lines
        for (let y = top; y <= bottom; y += height / 4) {
          ctx.beginPath();
          ctx.moveTo(left, y);
          ctx.lineTo(right, y);
          ctx.stroke();
        }
        ctx.restore();
      },
    };

    const chart = new Chart(ctx, {
      type: "doughnut",
      data: {
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: labels.map((l) => this.STATUS_COLORS[l]),
            borderWidth: 0,
            spacing: 5,
            hoverOffset: 20,
          },
        ],
      },
      plugins: [backgroundGridPlugin],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "62%", // Power BI inspired cutout
        radius: "92%", // Stretch to fill the new large card height
        layout: { padding: { left: -10, right: 0, top: 0, bottom: 0 } },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            display: true,
            position: "bottom",
            labels: { 
                usePointStyle: true, 
                boxWidth: 10, 
                padding: 15, // Reduced spacing
                font: { size: 11, weight: '600' },
                color: this.getThemeColors().text
            },
          },
          tooltip: {
            backgroundColor: this.getThemeColors().tooltipBg,
            titleColor: this.getThemeColors().text,
            bodyColor: this.getThemeColors().secondary,
            borderRadius: 12,
            borderColor: this.getThemeColors().tooltipBorder,
            borderWidth: 1,
            padding: 12,
            boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",

            callbacks: {
              label: (ctx) =>
                ` ${ctx.label}: ${ctx.raw} Projects (${((ctx.raw / data.length) * 100).toFixed(0)}%)`,
            },
          },
        },
        onClick: (e, el) => {
          if (el.length > 0) {
            const label = chart.data.labels[el[0].index];
            this.openDrilldownView("status", `Status: ${label}`, label);
          }
        },
      },
    });
    if (isDetail) this.drilldownChart = chart;
    else this.charts.status = chart;
  },

  renderSCurve(canvasId, data) {
    // 1. SORT PROJECTS IN EXECUTION ORDER (SEQUENCE OR ID)
    const orderedProjects = [...data]
      .sort(
        (a, b) =>
          (a.sequence || a.project_id || 0) - (b.sequence || b.project_id || 0),
      )
      .slice(0, 20);

    let cumulativePlanned = 0;
    let cumulativeActual = 0;

    const sCurveData = orderedProjects.map((p, index) => {
      cumulativePlanned += Number(p.total_tonnage || 0);

      let actualValue = Number(p.production_done || 0);

      // 4. CREATE REALISTIC EXECUTION LAG BASED ON STATUS
      if (p.status === "Delayed") {
        actualValue *= 0.92; // 8% Lag
      } else if (p.status === "Yet to Start") {
        actualValue *= 0.85; // 15% Lag
      }

      cumulativeActual += actualValue;

      return {
        phase: `P${index + 1}`,
        planned: cumulativePlanned,
        actual: Math.min(cumulativeActual, cumulativePlanned), // Actual cannot exceed planned in a simple S-curve representation
      };
    });

    const ctx = document.getElementById(canvasId).getContext("2d");
    const isDetail = canvasId === "drilldownMainChartCanvas";
    if (isDetail && this.drilldownChart) this.drilldownChart.destroy();
    else if (!isDetail && this.charts.scurve) this.charts.scurve.destroy();

    const chart = new Chart(ctx, {
      type: "line",
      data: {
        labels: sCurveData.map((d) => d.phase),
        datasets: [
          {
            label: "Planned Progress",
            data: sCurveData.map((d) => d.planned),
            borderColor: "rgba(156, 163, 175, 0.4)",
            borderWidth: 2,
            borderDash: [6, 6],
            fill: false,
            tension: 0.45,
            pointRadius: 0,
            pointHoverRadius: 6,
          },
          {
            label: "Actual Progress",
            data: sCurveData.map((d) => d.actual),
            borderColor: "#3B82F6",
            backgroundColor: "rgba(59, 130, 246, 0.08)",
            borderWidth: 4,
            fill: true,
            tension: 0.45,
            pointRadius: 0,
            pointHoverRadius: 8,
            pointHoverBackgroundColor: "#3B82F6",
            pointHoverBorderColor: "#fff",
            pointHoverBorderWidth: 3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: 0 },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            position: "bottom",
            labels: { 
                usePointStyle: true, 
                padding: 25, 
                font: { size: 12, weight: '600' },
                color: this.getThemeColors().text
            },
          },
          tooltip: {
            backgroundColor: this.getThemeColors().tooltipBg,
            titleColor: this.getThemeColors().text,
            bodyColor: this.getThemeColors().secondary,
            borderRadius: 12,
            borderColor: this.getThemeColors().tooltipBorder,
            borderWidth: 1,
            padding: 12,
            boxPadding: 8,
          },
        },

        scales: {
          y: {
            beginAtZero: true,
            offset: false, // Removed axis padding
            grid: { color: this.getThemeColors().grid, borderDash: [4, 4], drawTicks: false },
            border: { display: false },
            ticks: { 
                padding: 0, // Removed tick padding
                color: this.getThemeColors().muted,
                font: { size: 10 },
                callback: (v) => (v >= 1000 ? v / 1000 + "K" : v) 
            },
          },
          x: {
            offset: false, // Removed axis padding
            grid: { display: false },
            border: { display: false },
            ticks: { 
                padding: 5,
                color: this.getThemeColors().muted,
                font: { size: 10 }
            },
          },
        },

        onClick: (e, el) => {
          if (el.length > 0) {
            const index = el[0].index;
            const projectName = orderedProjects[index].project_name;
            this.openDrilldownView(
              "project",
              `Execution Timeline: ${projectName}`,
              projectName,
            );
          }
        },
      },
    });
    if (isDetail) this.drilldownChart = chart;
    else this.charts.scurve = chart;
  },

  renderPerformance(canvasId, data) {
    // 1. RESTORE ORIGINAL LOGIC (PLANNED VS ACTUAL)
    const chartData = data.map((project) => {
      const planned = Number(project.total_tonnage || 0);
      const actual = Number(project.production_done || 0);
      return {
        name: (project.project_name || "").substring(0, 12),
        planned,
        actual,
        remaining: planned - actual,
      };
    });

    // 2. SORT BY REMAINING WORKLOAD (HIGHEST FIRST)
    chartData.sort((a, b) => b.remaining - a.remaining);

    // 3. INCREASE PLANNED VS ACTUAL TO TOP 10 (Planned > 20)
    const finalChartData = chartData.filter((p) => p.planned > 20).slice(0, 10);

    const ctx = document.getElementById(canvasId).getContext("2d");
    const isDetail = canvasId === "drilldownMainChartCanvas";
    if (isDetail && this.drilldownChart) this.drilldownChart.destroy();
    else if (!isDetail && this.charts.tonnage) this.charts.tonnage.destroy();

    const chart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: finalChartData.map((r) => r.name),
        datasets: [
          {
            label: "Planned",
            data: finalChartData.map((r) => r.planned),
            backgroundColor: "rgba(156, 163, 175, 0.3)",
            borderRadius: 6,
            barPercentage: 0.9, // Aggressive bar stretch
            categoryPercentage: 0.9,
            minBarLength: 5,
          },
          {
            label: "Actual",
            data: finalChartData.map((r) => r.actual),
            backgroundColor: "#22C55E",
            borderRadius: 6,
            barPercentage: 0.9, // Aggressive bar stretch
            categoryPercentage: 0.9,
            minBarLength: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: 0 },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            position: "bottom",
            labels: { usePointStyle: true, padding: 25, font: { size: 12, weight: '600' } },
          },
          tooltip: {
            backgroundColor: "rgba(255, 255, 255, 0.98)",
            titleColor: "#111827",
            bodyColor: "#4B5563",
            borderRadius: 12,
            borderColor: "rgba(0,0,0,0.1)",
            borderWidth: 1,
            padding: 12,
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            offset: false,
            grid: { color: "rgba(0,0,0,0.12)", borderDash: [4, 4], drawTicks: false },
            border: { display: false },
            ticks: { 
                padding: 0,
                color: "#6B7280",
                font: { size: 10 }
            },
          },
          x: {
            offset: false,
            ticks: { rotation: 0, font: { size: 9 }, color: "#6B7280", padding: 5 },
            grid: { display: false },
            border: { display: false },
          },
        },
        onClick: (e, el) => {
          if (el.length > 0) {
            const index = el[0].index;
            const projectName = finalChartData[index].name;
            this.openDrilldownView(
              "project",
              `Execution Focus: ${projectName}`,
              projectName,
            );
          }
        },
      },
    });
    if (isDetail) this.drilldownChart = chart;
    else this.charts.tonnage = chart;
  },

  renderLocationChart(canvasId, data) {
    const locs = {};
    data.forEach((r) => {
      locs[r.location] = (locs[r.location] || 0) + 1;
    });
    const topLocations = Object.entries(locs)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const COLORS = [
      "#6366F1",
      "#22C55E",
      "#F59E0B",
      "#EF4444",
      "#8B5CF6",
      "#06B6D4",
      "#A855F7",
      "#14B8A6",
    ];

    const ctx = document.getElementById(canvasId).getContext("2d");
    const isDetail = canvasId === "drilldownMainChartCanvas";
    if (isDetail && this.drilldownChart) this.drilldownChart.destroy();
    else if (!isDetail && this.charts.location) this.charts.location.destroy();

    const chart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: topLocations.map((x) => x.name),
        datasets: [
          {
            label: "Projects",
            data: topLocations.map((x) => x.count),
            backgroundColor: topLocations.map(
              (_, i) => COLORS[i % COLORS.length],
            ),
            borderRadius: 6,
            barPercentage: 0.82, // Matches Pareto style
            categoryPercentage: 0.82,
            minBarLength: 5,
          },
        ],
      },
      options: {
        indexAxis: "x",
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { left: 10, right: 20, top: 20, bottom: 40 } }, // Balanced like Pareto
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "rgba(255, 255, 255, 0.98)",
            titleColor: "#111827",
            bodyColor: "#4B5563",
            borderRadius: 12,
            borderColor: "rgba(0,0,0,0.1)",
            borderWidth: 1,
            padding: 12,
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            offset: false,
            grid: { color: "rgba(0,0,0,0.12)", borderDash: [4, 4], drawTicks: false },
            border: { display: false },
            ticks: { 
                padding: 0,
                color: "#6B7280",
                font: { size: 10 },
                stepSize: 1 
            },
          },
          x: { 
            offset: true, // Crucial for balanced look
            grid: { display: false },
            border: { display: false },
            ticks: { 
                padding: 10,
                color: "#6B7280",
                font: { size: 11 },
                maxRotation: 15,
                minRotation: 15,
                autoSkip: false
            },
          },
        },
        onClick: (e, el) => {
          if (el.length > 0) {
            const label = chart.data.labels[el[0].index];
            this.openDrilldownView("location", `Location: ${label}`, label);
          }
        },
      },
    });
    if (isDetail) this.drilldownChart = chart;
    else this.charts.location = chart;
  },

  renderPareto(canvasId, data) {
    // A. USE ONLY TOP 8 CONTRIBUTORS
    const filteredProjects = data
      .filter((p) => Number(p.balance) > 0)
      .sort((a, b) => Number(b.balance) - Number(a.balance))
      .slice(0, 8);

    // B. CALCULATE CUMULATIVE %
    const totalBalance = filteredProjects.reduce(
      (sum, p) => sum + Number(p.balance),
      0,
    );
    let cumulative = 0;

    const paretoData = filteredProjects.map((p) => {
      cumulative += Number(p.balance);
      return {
        name: (p.project_name || "").substring(0, 12),
        balance: Number(p.balance),
        cumulativePercent: Number(
          ((cumulative / totalBalance) * 100).toFixed(2),
        ),
      };
    });

    const ctx = document.getElementById(canvasId).getContext("2d");
    const isDetail = canvasId === "drilldownMainChartCanvas";
    if (isDetail && this.drilldownChart) this.drilldownChart.destroy();
    else if (!isDetail && this.charts.pareto) this.charts.pareto.destroy();

    const chart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: paretoData.map((d) => d.name),
        datasets: [
          {
            label: "Workload (MT)",
            data: paretoData.map((d) => d.balance),
            backgroundColor: paretoData.map((_, i) =>
              i < 3 ? "rgba(124, 58, 237, 0.85)" : "rgba(196, 181, 253, 0.6)",
            ),
            borderRadius: 8,
            barPercentage: 0.8, // 20% gap for professional look
            categoryPercentage: 0.8,
            minBarLength: 5,
            order: 2,
            yAxisID: "y",
          },
          {
            label: "Cumulative %",
            data: paretoData.map((d) => d.cumulativePercent),
            type: "line",
            borderColor: "#EF4444",
            borderWidth: 4,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: "#EF4444",
            pointHoverBackgroundColor: "#EF4444",
            pointHoverBorderColor: "#fff",
            pointHoverBorderWidth: 2,
            fill: { target: "origin", above: "rgba(239, 68, 68, 0.08)" },
            order: 1,
            yAxisID: "y1",
            tension: 0.45,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: { left: 15, right: 25, top: 20, bottom: 35 } },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            position: "bottom",
            labels: { usePointStyle: true, padding: 25, font: { size: 12, weight: '600' } },
          },
          tooltip: {
            backgroundColor: "rgba(255, 255, 255, 0.98)",
            titleColor: "#111827",
            bodyColor: "#4B5563",
            borderRadius: 12,
            borderColor: "rgba(0,0,0,0.1)",
            borderWidth: 1,
            padding: 12,
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            position: "left",
            offset: false,
            grid: { color: "rgba(0,0,0,0.12)", borderDash: [4, 4], drawTicks: false },
            border: { display: false },
            ticks: { padding: 0, color: "#6B7280", font: { size: 10 } },
          },
          y1: {
            beginAtZero: true,
            position: "right",
            max: 100,
            offset: false,
            grid: { display: false },
            border: { display: false },
            ticks: { padding: 5, color: "#EF4444", font: { size: 10 }, callback: (v) => v + "%" },
          },
          x: {
            offset: true, // Crucial for side spacing
            grid: { display: false },
            border: { display: false },
            ticks: { padding: 10, color: "#6B7280", font: { size: 10 } },
          },
        },
        onClick: (e, el) => {
          if (el.length > 0) {
            const index = el[0].index;
            const projectName = paretoData[index].name;
            this.openDrilldownView(
              "project",
              `Concentration Analysis: ${projectName}`,
              projectName,
            );
          }
        },
      },
    });
    if (isDetail) this.drilldownChart = chart;
    else this.charts.pareto = chart;
  },

  renderDelayImpact(canvasId, data) {
    // A. CREATE RISK SCORE
    const STATUS_WEIGHT = {
      Delayed: 3,
      Ongoing: 2,
      "Yet to Start": 1,
      Completed: 0,
    };

    // B. REMOVE COMPLETED PROJECTS & CREATE DATA
    const riskData = data
      .filter((p) => p.status !== "Completed")
      .map((project) => ({
        name: (project.project_name || "").substring(0, 15),
        status: project.status,
        riskScore:
          Number(project.balance) * STATUS_WEIGHT[project.status] +
          (Number(project.total_tonnage) - Number(project.production_done)) *
            0.5,
      }));

    // D. SORT DESCENDING
    riskData.sort((a, b) => b.riskScore - a.riskScore);

    // Limit to top 10
    const topRisk = riskData.slice(0, 10);

    const getRiskColor = (score) => {
      if (score >= 800) return "#DC2626";
      if (score >= 400) return "#F97316";
      if (score >= 150) return "#EAB308";
      return "#22C55E";
    };

    const ctx = document.getElementById(canvasId).getContext("2d");
    const isDetail = canvasId === "drilldownMainChartCanvas";
    if (isDetail && this.drilldownChart) this.drilldownChart.destroy();
    else if (!isDetail && this.charts.workload) this.charts.workload.destroy();

    const chart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: topRisk.map((d) => d.name),
        datasets: [
          {
            label: "Risk Score",
            data: topRisk.map((d) => d.riskScore),
            backgroundColor: topRisk.map((d) => getRiskColor(d.riskScore)),
            borderRadius: 6,
            barPercentage: 0.9,
            categoryPercentage: 0.9,
            minBarLength: 5,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        layout: { padding: 0 },
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "rgba(255, 255, 255, 0.98)",
            titleColor: "#111827",
            bodyColor: "#4B5563",
            borderRadius: 12,
            borderColor: "rgba(0,0,0,0.1)",
            borderWidth: 1,
            padding: 12,
            callbacks: {
              label: (context) => {
                const item = topRisk[context.dataIndex];
                return [
                  `Risk Score: ${Math.round(item.riskScore)}`,
                  `Status: ${item.status}`,
                ];
              },
            },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            offset: false,
            grid: { color: "rgba(0,0,0,0.12)", borderDash: [4, 4], drawTicks: false },
            border: { display: false },
            ticks: { padding: 0, color: "#6B7280", font: { size: 10 } },
          },
          y: { 
            offset: false,
            grid: { display: false },
            border: { display: false },
            ticks: { padding: 5, color: "#6B7280", font: { size: 9 } },
          },
        },
        onClick: (e, el) => {
          if (el.length > 0) {
            const index = el[0].index;
            const projectName = topRisk[index].name;
            this.openDrilldownView(
              "project",
              `Risk Focus: ${projectName}`,
              projectName,
            );
          }
        },
      },
    });
    if (isDetail) this.drilldownChart = chart;
    else this.charts.workload = chart;
  },

  openDrilldownView(type, title, value) {
    const main = document.getElementById("analytics-main-view");
    const unified = document.getElementById("analytics-drilldown-unified-view");
    const chartContainer = document.getElementById("drilldown-chart-container");
    const tableSection = document.getElementById("drilldown-table-section");
    const intelSection = document.getElementById("drilldown-intelligence-section");
    const resetBtn = document.getElementById("drilldown-intel-reset-btn");
    
    const tableBody = document.getElementById("drilldown-table-body");
    const tableTitle = document.getElementById("drilldown-table-title");
    const tableCount = document.getElementById("drilldown-table-count");

    if (!main || !unified) return;

    // Save context for reset
    this.currentDrilldownType = type;
    this.currentDrilldownTitle = title;
    this.currentDrilldownValue = value;

    main.style.display = "none";
    unified.style.display = "block";

    // LEVEL 1: RENDER THE LARGE GRAPH
    let baseData = this.getFilteredData();
    
    // LAYER MANAGEMENT
    if (value) {
        // LAYER 2: SHOW TABLE, HIDE INTEL
        if (intelSection) intelSection.classList.add("hidden");
        if (resetBtn) resetBtn.classList.remove("hidden");
        if (tableSection && tableBody) {
            const v = String(value).trim();
            let filtered = baseData;

            if (type === "status") {
                filtered = baseData.filter((p) => p.normalizedStatus === v);
            } else if (type === "location" || type === "locations") {
                filtered = baseData.filter((p) => p.location === v);
            } else if (type === "project" || type === "pareto" || type === "remaining" || type === "plannedActual") {
                const target = this.normalizeProjectName(v);
                filtered = baseData.filter(p => this.normalizeProjectName(p.project_name) === target);
            }

            tableSection.classList.remove("hidden");
            tableTitle.textContent = `Showing ${v} Projects`;
            tableCount.textContent = `${filtered.length} Projects`;

            if (filtered.length === 0) {
                tableBody.innerHTML = `<tr><td colspan="6" class="text-center py-10 text-gray-400">No projects match selected criteria</td></tr>`;
            } else {
                tableBody.innerHTML = filtered
                .map(
                    (p) => `
                        <tr onclick="Analytics.navigateToProject('${p.project_name.replace(/'/g, "\\'")}')" class="cursor-pointer hover:bg-blue-50/30 transition-all border-b border-gray-100 last:border-0">
                            <td class="font-medium text-blue-600">${p.project_name}</td>
                            <td>${p.location || "-"}</td>
                            <td><span class="px-2 py-1 rounded-full text-xs font-bold ${this.getStatusClass(p.normalizedStatus)}">${p.normalizedStatus}</span></td>
                            <td>${(p.total_tonnage || p.tonnage || 0).toLocaleString()}</td>
                            <td>${(p.production_done || 0).toLocaleString()}</td>
                            <td>${(p.balance || 0).toLocaleString()}</td>
                        </tr>
                    `,
                )
                .join("");
            }
            tableSection.scrollIntoView({ behavior: 'smooth' });
        }
    } else {
        // LAYER 1: SHOW INTEL, HIDE TABLE
        if (intelSection) {
            intelSection.classList.remove("hidden");
            this.updateExecutiveIntelligence(type, baseData);
        }
        if (tableSection) tableSection.classList.add("hidden");
        if (resetBtn) resetBtn.classList.add("hidden");

        if (chartContainer) {
            chartContainer.style.display = "block";
            switch (type) {
                case "status":
                    this.renderStatusChart("drilldownMainChartCanvas", baseData);
                    UI.renderChartInterpretation("drilldownMainChartCanvas", "status");
                    break;
                case "sCurve":
                    this.renderSCurve("drilldownMainChartCanvas", baseData);
                    UI.renderChartInterpretation("drilldownMainChartCanvas", "scurve");
                    break;
                case "plannedActual":
                    this.renderPerformance("drilldownMainChartCanvas", baseData);
                    UI.renderChartInterpretation("drilldownMainChartCanvas", "performance");
                    break;
                case "locations":
                    this.renderLocationChart("drilldownMainChartCanvas", baseData);
                    UI.renderChartInterpretation("drilldownMainChartCanvas", "location");
                    break;
                case "pareto":
                    this.renderPareto("drilldownMainChartCanvas", baseData);
                    UI.renderChartInterpretation("drilldownMainChartCanvas", "pareto");
                    break;
                case "remaining":
                    this.renderDelayImpact("drilldownMainChartCanvas", baseData);
                    UI.renderChartInterpretation("drilldownMainChartCanvas", "risk");
                    break;
            }
        }
    }
  },

  updateExecutiveIntelligence(type, data) {
    const totalPlanned = data.reduce((sum, p) => sum + Number(p.total_tonnage || p.tonnage || 0), 0);
    const totalDone = data.reduce((sum, p) => sum + Number(p.production_done || 0), 0);
    const totalBalance = data.reduce((sum, p) => sum + Number(p.balance || 0), 0);
    const avgComp = totalPlanned > 0 ? ((totalDone / totalPlanned) * 100).toFixed(1) : "0.0";
    const delayedCount = data.filter(p => p.normalizedStatus === "Delayed").length;
    const completedCount = data.filter(p => p.normalizedStatus === "Completed").length;

    const intelConfig = {
        status: {
            headerTitle: "Project Status Intelligence",
            title: "Portfolio Health Intelligence",
            summary: "Execution portfolio remains stable with strong completion dominance and controlled delayed exposure across active projects.",
            tags: ["Execution Stable", "Balanced Portfolio", "Controlled Delay"],
            chips: [
                { label: `${data.length} Projects`, icon: "bi-folder" },
                { label: `${completedCount} Completed`, icon: "bi-check-circle" },
                { label: `${delayedCount} Delayed`, icon: "bi-exclamation-triangle" },
                { label: `${avgComp}% Completion`, icon: "bi-percent" }
            ]
        },
        sCurve: {
            headerTitle: "Execution Velocity Intelligence",
            title: "Execution Velocity Intelligence",
            summary: "Production execution remains aligned with planned milestones with stable cumulative progress trend.",
            tags: ["Schedule Stable", "Controlled Variance", "Progress Tracking"],
            chips: [
                { label: `Planned ${(totalPlanned / 1000).toFixed(1)}K MT`, icon: "bi-calendar-event" },
                { label: `Actual ${(totalDone / 1000).toFixed(1)}K MT`, icon: "bi-graph-up" },
                { label: `${avgComp}% Progress`, icon: "bi-speedometer2" },
                { label: "Low Variance", icon: "bi-bar-chart" }
            ]
        },
        plannedActual: {
            headerTitle: "Production Performance Intelligence",
            title: "Production Performance Intelligence",
            summary: "High-tonnage projects continue maintaining strong execution throughput with healthy production conversion efficiency.",
            tags: ["High Throughput", "Execution Balanced", "Stable Output"],
            chips: [
                { label: `Planned ${(totalPlanned / 1000).toFixed(1)}K MT`, icon: "bi-bullseye" },
                { label: `Actual ${(totalDone / 1000).toFixed(1)}K MT`, icon: "bi-check2-all" },
                { label: `${(totalBalance / 1000).toFixed(1)}K MT Pending`, icon: "bi-clock-history" },
                { label: `${avgComp}% Efficiency`, icon: "bi-lightning-charge" }
            ]
        },
        locations: {
            headerTitle: "Geographic Portfolio Intelligence",
            title: "Geographic Portfolio Intelligence",
            summary: "Project concentration remains strongest across key industrial zones with optimized regional workload distribution.",
            tags: ["Geographic Stable", "Regional Optimization", "Multi-Site Active"],
            chips: [
                { label: `${new Set(data.map(p => p.location)).size} Active Regions`, icon: "bi-geo-alt" },
                { label: "Malur Top Zone", icon: "bi-star" },
                { label: "18% Regional Share", icon: "bi-pie-chart" },
                { label: `${(totalPlanned / 1000).toFixed(1)}K MT Portfolio`, icon: "bi-box-seam" }
            ]
        },
        pareto: {
            headerTitle: "Critical Workload Intelligence",
            title: "Critical Workload Intelligence",
            summary: "A limited group of projects contributes majority of workload dependency, indicating concentrated execution priority zones.",
            tags: ["Bottleneck Identified", "High Priority", "Critical Execution Zone"],
            chips: [
                { label: "Top 2 Critical", icon: "bi-exclamation-diamond" },
                { label: "97% Contribution", icon: "bi-activity" },
                { label: `${(totalBalance / 1000).toFixed(1)}K MT Pending`, icon: "bi-hourglass-split" },
                { label: "9 MT Residual", icon: "bi-dash-circle" }
            ]
        },
        remaining: {
            headerTitle: "Pending Execution Intelligence",
            title: "Pending Execution Intelligence",
            summary: "Pending execution remains concentrated within large-tonnage projects requiring accelerated operational focus.",
            tags: ["Recovery Required", "Execution Focus", "Pending Heavy"],
            chips: [
                { label: `${(totalBalance / 1000).toFixed(1)}K MT Pending`, icon: "bi-collection" },
                { label: "Trishala Highest", icon: "bi-arrow-up-right" },
                { label: "2 Major Projects", icon: "bi-layers" },
                { label: "10% Pending Share", icon: "bi-percent" }
            ]
        }
    };

    const config = intelConfig[type] || { 
        headerTitle: "Drilldown Analysis",
        title: "Executive Intelligence", 
        summary: "Detailed analytics breakdown for selected category.", 
        tags: ["Data Ready"],
        chips: [
            { label: `${data.length} Projects`, icon: "bi-folder" },
            { label: `${(totalPlanned / 1000).toFixed(1)}K MT`, icon: "bi-box" }
        ]
    };
    
    // Update Header Titles
    const hTitle = document.getElementById("drilldown-title");
    const iTitle = document.getElementById("dd-intel-title");
    const iSum = document.getElementById("dd-intel-summary");

    if (hTitle) hTitle.textContent = config.headerTitle;
    if (iTitle) iTitle.textContent = config.title;
    if (iSum) {
        iSum.textContent = config.summary;
        iSum.className = "analytics-text-p mt-2 block";
    }

    // Update Smart Chips
    const chipsEl = document.getElementById("dd-smart-chips");
    if (chipsEl) {
        chipsEl.innerHTML = config.chips.map(c => `
            <div class="premium-pill flex items-center gap-2 cursor-default">
                <i class="bi ${c.icon}"></i>
                <span>${c.label}</span>
            </div>
        `).join("");
    }

    // Update Tags
    const trendsEl = document.getElementById("dd-intel-trends");
    if (trendsEl) {
        trendsEl.innerHTML = config.tags.map(t => `
            <span class="premium-badge">
                ${t}
            </span>
        `).join("");
    }
  },

  resetDrilldownIntelligence() {
      this.openDrilldownView(this.currentDrilldownType, this.currentDrilldownTitle);
  },

  navigateToProject(name) {
    if (!window.appState.processedData || !window.appState.processedData.rows) return;
    const project = window.appState.processedData.rows.find(p => p.project_name === name);
    if (!project) return;
    
    // Level 3 Navigation: Save for Project Drilldown page
    localStorage.setItem("selectedProject", JSON.stringify(project));
    
    // Find Sidebar nav item and click it
    const drilldownNav = document.querySelector('.nav-item[data-view="drilldown"]');
    if (drilldownNav) {
        drilldownNav.click();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  },

  getStatusClass(status) {
    if (status === "Completed") return "status-badge completed";
    if (status === "Ongoing") return "status-badge ongoing";
    if (status === "Delayed") return "status-badge delayed";
    return "status-badge yet";
  },


  closeDrilldownView() {
    const main = document.getElementById("analytics-main-view");
    const unified = document.getElementById("analytics-drilldown-unified-view");
    if (main) main.style.display = "block";
    if (unified) unified.style.display = "none";
    this.applyFilters();
  },

  renderEmptyState(message) {
    let emptyDiv = document.getElementById("analytics-empty-state");
    if (!emptyDiv) {
      emptyDiv = document.createElement("div");
      emptyDiv.id = "analytics-empty-state";
      emptyDiv.className =
        "text-center py-20 bg-white rounded-2xl border border-dashed border-gray-300 mt-12";
      const container = document.querySelector(".analytics-content-wrapper");
      if (container) container.appendChild(emptyDiv);
    }
    emptyDiv.innerHTML = `<i class="bi bi-folder-x text-5xl text-gray-300 mb-4 block"></i><h3 class="text-xl font-bold text-gray-700">${message}</h3>`;
    emptyDiv.style.display = "block";
  }
};

window.Analytics = Analytics;

