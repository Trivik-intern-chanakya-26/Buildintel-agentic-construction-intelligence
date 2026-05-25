// Global state managed in main.js
if (typeof Chart !== 'undefined') {
    Chart.register({
        id: 'centerText',
        beforeDraw(chart) {
            if (chart.config.type !== 'doughnut' || !chart.options.plugins.centerText) return;
            const { ctx } = chart;
            const { text, color } = chart.options.plugins.centerText;
            ctx.save();
            const fontSize = (chart.height / 140).toFixed(2);
            ctx.font = `bold ${fontSize}em sans-serif`;
            ctx.fillStyle = color || (document.documentElement.getAttribute("data-theme") === "dark" ? "#e2e8f0" : "#111827");
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text || '', chart.width / 2, chart.height / 2);
            ctx.restore();
        }
    });
}

const Dashboard = {
    version: '2.5',
    gridState: {
        data: [],
        filteredData: [],
        currentPage: 1,
        rowsPerPage: 6,
        searchQuery: '',
        statusFilter: '',
        sortColumn: null,
        sortAsc: true
    },
    async init() {
        console.log(`🚀 BuildIntel Dashboard v${this.version} Initializing...`);
        
        // 1. Check basic validity
        if (!window.DataManager.isDatasetValid()) {
            console.warn("⚠️ [Dashboard] Invalid dataset state. Redirecting to onboarding.");
            await UI.loadComponent('view-target', 'components/onboarding.html');
            if (typeof setupOnboardingListeners === 'function') setupOnboardingListeners();
            return;
        }

        // 2. Load data via DataManager (Centralized Cache)
        const data = await window.DataManager.getDataset();
        const kpis = await window.DataManager.getKPIs();

        if (!data) {
            console.error("❌ [Dashboard] Failed to load dataset.");
            this.showEmptyState();
            return;
        }

        // 3. Render Dashboard Components
        try {
            this.render();
            this.setupKpiClickHandlers();
            this.setupGridListeners();
        } catch (e) {
            console.error("❌ [Dashboard] Initialization logic failed:", e);
        }


        this.setupDropZone('initialize-btn', 'file-input');
        this.setupDropZone('secondary-drop-zone', 'secondary-file-input');
        
        if (!this.themeListenerAdded) {
            window.addEventListener('themeChanged', () => {
                if (window.appState.processedData) {
                    if (this.activeKpiView === "chart" && this.activeKpiType) {
                        this.openKpiChart(this.activeKpiType);
                    } else if (this.activeKpiView === "detail" && this.activeKpiType) {
                        this.openKpiDetail(this.activeKpiType);
                    } else {
                        this.render();
                    }
                }
            });
            this.themeListenerAdded = true;
        }
    },

    render() {
        if (!window.appState.processedData) {
            this.showEmptyState();
            return;
        }

        const data = window.appState.processedData;
        const columns = data.columns.map(c => c.toLowerCase());
        
        // Check for module-specific data (Graceful Degradation)
        const hasForecastData = columns.includes('planned_tonnage') && (columns.includes('production_done') || columns.includes('balance'));
        const hasDrilldownData = columns.includes('project_name');
        
        this.showDashboard();
        
        // Asynchronously render KPIs to guarantee data binding even if appState isn't perfectly synced yet
        window.DataManager.getKPIs().then(kpis => {
            if (kpis) this.renderKPIs(kpis);
        });

        this.renderTable(data);
        this.renderSummaryReport(data.summary_report);

        // Notify if certain features are limited
        if (!hasForecastData) {
            console.warn("⚠️ Forecast module limited: Volume columns missing.");
            UI.showNotification("Some analytics modules are limited due to missing dataset fields.", "warning");
        }

        UI.staggerAnimate('.kpi-card, .card');
    },


    showDashboard() {
        const content = document.getElementById("dashboard-content");
        const empty = document.getElementById("empty-state");
        const uploadSection = document.getElementById("upload-section");
        const removeBtn = document.getElementById("remove-dataset-btn");

        if (content) content.style.display = "block";
        if (empty) empty.style.display = "none";
        if (uploadSection) uploadSection.style.display = "none";
        if (removeBtn) removeBtn.style.display = "block";
    },

    showEmptyState() {
        const content = document.getElementById("dashboard-content");
        const empty = document.getElementById("empty-state");
        const uploadSection = document.getElementById("upload-section");
        const removeBtn = document.getElementById("remove-dataset-btn");

        if (content) content.style.display = "none";
        if (empty) empty.style.display = "flex";
        if (uploadSection) uploadSection.style.display = "block";
        if (removeBtn) removeBtn.style.display = "none";
    },

    REQUIRED_COLUMNS: ['project_name', 'planned_tonnage', 'status'],
    
    validateDataset(data) {
        if (!data || !data.rows || data.rows.length === 0) {
            return { valid: false, error: "The dataset is empty or could not be parsed." };
        }

        const columns = data.columns.map(c => c.toLowerCase());
        const missing = this.REQUIRED_COLUMNS.filter(req => !columns.includes(req));

        if (missing.length > 0) {
            const prettyMissing = missing.map(m => m.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()));
            return { 
                valid: false, 
                error: `Invalid dataset structure. Missing required fields: ${prettyMissing.join(', ')}` 
            };
        }

        return { valid: true };
    },

    setupDropZone(zoneId, inputId) {
        const dropZone = document.getElementById(zoneId);
        const fileInput = document.getElementById(inputId);
        if (!dropZone || !fileInput) return;

        dropZone.onclick = (e) => {
            if (e.target !== fileInput) {
                fileInput.click();
            }
        };
        fileInput.onchange = (e) => {
            if (e.target && e.target.files.length) {
                this.handleUpload(e.target.files[0]);
                e.target.value = ''; // Reset input
            }
        };

        dropZone.ondragover = (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
        };
        dropZone.ondragleave = () => {
            dropZone.classList.remove('dragover');
        };
        dropZone.ondrop = (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
            if (e.dataTransfer && e.dataTransfer.files.length) {
                this.handleUpload(e.dataTransfer.files[0]);
            }
        };
    },


    async handleUpload(file) {
        if (!file) return;
        
        // --- 1. FILE TYPE VALIDATION ---
        const allowedExtensions = ['csv', 'xlsx', 'xls'];
        const fileExt = file.name.split('.').pop().toLowerCase();
        
        if (!allowedExtensions.includes(fileExt)) {
            this.showEnterpriseAlert(
                "Invalid Dataset Format", 
                "The uploaded file does not match the required BuildIntel AI dataset structure. Please upload a valid CSV or Excel dataset with the correct project intelligence format."
            );
            return; // Prevent processing
        }

        // --- 2. STRUCTURE/SCHEMA VALIDATION ---
        try {
            await this.validateDatasetStructure(file);
        } catch (e) {
            if (e.message.includes("schema validation failed") || e.message.includes("missing")) {
                this.showEnterpriseAlert("Invalid Dataset Format", e.message);
            } else {
                this.showEnterpriseAlert(
                    "Invalid Dataset Format", 
                    "The uploaded file does not match the required BuildIntel AI dataset structure. Please upload a valid CSV or Excel dataset with the correct project intelligence format."
                );
            }
            return; // Prevent processing
        }

        UI.setLoading(true);
        UI.showNotification(`Initializing ingestion for ${file.name}...`);

        try {
            // 1. Reset ingestion state
            window.appState.ingestionComplete = false;
            window.appState.analyticsGenerated = false;
            window.appState.lastAIResponse = null;
            localStorage.removeItem("dataset");
            
            const formData = new FormData();
            formData.append("file", file);
            
            // 2. Upload to backend
            const uploadRes = await fetch("http://localhost:8001/upload", {
                method: "POST",
                body: formData
            });
            if (!uploadRes.ok) throw new Error("Upload failed on server.");

            // 3. Process and get fresh analytics
            UI.showNotification("Processing dataset and generating intelligence...");
            const processRes = await fetch("http://localhost:8001/process");
            const data = await processRes.json();
            
            // 5. FINAL SUCCESS STATE
            if (data.rows.length > 0) {
                // Synchronize with global state manager
                window.DataManager.saveDataset(data);
                
                // Refresh KPIs immediately to avoid 0s
                await window.DataManager.getKPIs(true);
                
                // Set explicit global flags for routing
                window.currentView = "dashboard";
                
                // Unlock session
                sessionStorage.setItem("appInitialized", "true");
                sessionStorage.setItem("activeView", "dashboard");

                UI.showNotification("Ingestion complete. Activating intelligence command center...");

                // 6. IMMEDIATE TRANSITION
                await this.launchDashboard();
            } else {
                throw new Error("The parsed dataset contains no projects.");
            }


        } catch (error) {
            console.error("Ingestion failed:", error);
            UI.showNotification(error.message, 'error');
            
            // Reset state
            window.appState.ingestionComplete = false;
            const inputs = document.querySelectorAll('input[type="file"]');
            inputs.forEach(i => i.value = "");
        } finally {
            UI.setLoading(false);
        }
    },

    async validateDatasetStructure(file) {
        return new Promise((resolve, reject) => {
            const fileExt = file.name.split('.').pop().toLowerCase();
            
            const checkHeaders = (headers) => {
                if (!headers || headers.length < 2) {
                    return reject(new Error("Dataset schema validation failed. Required project intelligence fields are missing."));
                }
                
                const headerString = headers.join(' ').toLowerCase();
                let missingCount = 0;
                
                // Flexible check for required intelligence fields
                if (!headerString.includes('project') && !headerString.includes('description') && !headerString.includes('name')) missingCount++;
                if (!headerString.includes('tonnage') && !headerString.includes('boq') && !headerString.includes('weight') && !headerString.includes('qty') && !headerString.includes('production') && !headerString.includes('status') && !headerString.includes('balance')) missingCount++;
                
                if (missingCount >= 2 || headers.length < 3) {
                    reject(new Error("Dataset schema validation failed. Required project intelligence fields are missing."));
                } else {
                    resolve(true);
                }
            };

            if (fileExt === 'csv') {
                if (typeof Papa === 'undefined') return resolve(true); // Fallback if library missing
                Papa.parse(file, {
                    header: true,
                    preview: 1,
                    complete: function(results) {
                        if (!results || !results.meta || !results.meta.fields || results.meta.fields.length === 0) {
                            reject(new Error("The uploaded file does not match the required BuildIntel AI dataset structure."));
                            return;
                        }
                        checkHeaders(results.meta.fields);
                    },
                    error: function() {
                        reject(new Error("Invalid CSV format."));
                    }
                });
            } else if (fileExt === 'xlsx' || fileExt === 'xls') {
                if (typeof XLSX === 'undefined') return resolve(true); // Fallback if library missing
                const reader = new FileReader();
                reader.onload = function(e) {
                    try {
                        const data = new Uint8Array(e.target.result);
                        const workbook = XLSX.read(data, {type: 'array', sheetRows: 1});
                        if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
                            reject(new Error("Empty Excel dataset."));
                            return;
                        }
                        const firstSheetName = workbook.SheetNames[0];
                        const worksheet = workbook.Sheets[firstSheetName];
                        const json = XLSX.utils.sheet_to_json(worksheet, {header: 1});
                        if (!json || json.length === 0 || json[0].length === 0) {
                            reject(new Error("Dataset schema validation failed. Required project intelligence fields are missing."));
                            return;
                        }
                        checkHeaders(json[0]);
                    } catch (err) {
                        reject(new Error("Corrupted or invalid Excel format."));
                    }
                };
                reader.onerror = function() {
                    reject(new Error("Could not read file."));
                };
                reader.readAsArrayBuffer(file);
            } else {
                reject(new Error("Unsupported file format."));
            }
        });
    },

    showEnterpriseAlert(title, message) {
        let alertBox = document.getElementById("enterprise-validation-alert");
        if (!alertBox) {
            alertBox = document.createElement("div");
            alertBox.id = "enterprise-validation-alert";
            
            // Enterprise Boardroom Styling
            alertBox.style.position = "fixed";
            alertBox.style.top = "24px";
            alertBox.style.left = "50%";
            alertBox.style.transform = "translateX(-50%)";
            alertBox.style.width = "480px";
            alertBox.style.maxWidth = "90vw";
            alertBox.style.backgroundColor = "var(--bg-card, #ffffff)";
            alertBox.style.border = "1px solid var(--border-clean, #e5e7eb)";
            alertBox.style.borderLeft = "4px solid #ef4444";
            alertBox.style.borderRadius = "12px";
            alertBox.style.boxShadow = "0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)";
            alertBox.style.padding = "20px";
            alertBox.style.zIndex = "99999";
            alertBox.style.display = "none";
            
            // Respect dark mode if applicable
            const isDark = document.documentElement.getAttribute("data-theme") === "dark";
            if (isDark) {
                alertBox.style.backgroundColor = "#1e293b";
                alertBox.style.border = "1px solid #334155";
                alertBox.style.borderLeft = "4px solid #ef4444";
                alertBox.style.boxShadow = "0 10px 25px -5px rgba(0,0,0,0.5)";
            }
            
            document.body.appendChild(alertBox);
        }

        const isDark = document.documentElement.getAttribute("data-theme") === "dark";
        const textColor = isDark ? "#f8fafc" : "#111827";
        const descColor = isDark ? "#94a3b8" : "#4b5563";

        alertBox.innerHTML = `
            <div style="display: flex; align-items: flex-start; gap: 16px;">
                <div style="background-color: rgba(239, 68, 68, 0.1); padding: 10px; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                    <i class="bi bi-exclamation-triangle-fill" style="color: #ef4444; font-size: 1.25rem;"></i>
                </div>
                <div style="flex: 1;">
                    <h3 style="margin: 0 0 8px 0; font-size: 1.1rem; font-weight: 700; color: ${textColor};">${title}</h3>
                    <p style="margin: 0; font-size: 0.95rem; color: ${descColor}; line-height: 1.5;">${message}</p>
                </div>
                <button onclick="this.parentElement.parentElement.style.display='none'" style="background: none; border: none; cursor: pointer; color: #9ca3af; padding: 4px; border-radius: 4px; transition: background 0.2s;">
                    <i class="bi bi-x-lg"></i>
                </button>
            </div>
        `;
        
        alertBox.style.display = "block";
        
        // Auto-dismiss after 8 seconds
        setTimeout(() => {
            if (alertBox && alertBox.style.display === "block") {
                alertBox.style.display = "none";
            }
        }, 8000);
    },

    async launchDashboard() {
        console.log("🎯 [Launch] Success confirmed. Opening Dashboard...");
        
        // Use direct component loading for instant experience as requested
        await UI.loadComponent('view-target', 'components/dashboard.html');
        await this.init();
        
        // Ensure sidebar reflects the active state
        window.dispatchEvent(new CustomEvent('viewChanged', { detail: { view: 'dashboard' } }));
    },






    async parseFile(file) {
        if (file.name.endsWith(".csv")) {
            return new Promise((resolve) => {
                Papa.parse(file, {
                    header: true,
                    skipEmptyLines: true,
                    complete: (results) => resolve(results.data)
                });
            });
        }
        if (file.name.endsWith(".xlsx") || file.name.endsWith(".xls")) {
            const buffer = await file.arrayBuffer();
            const workbook = XLSX.read(buffer);
            const sheetName = workbook.SheetNames[0];
            return XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
        }
        throw new Error("Unsupported file type");
    },

    renderKPIs(kpis) {
        if (!kpis) {
            console.warn("⚠️ [Dashboard] renderKPIs called with no data.");
            return;
        }
        const setVal = (id, val, statusClass) => {
            const el = document.getElementById(id);
            if (el) {
                el.innerText = val !== undefined ? val : 0;
                const card = el.closest('.kpi-card');
                if (card) {
                    card.classList.remove('success', 'danger', 'warning', 'info', 'primary');
                    if (statusClass) card.classList.add(statusClass);
                }
            }
        };
        const formatNum = (val) => new Intl.NumberFormat('en-US').format(val || 0);
        setVal('kpi-total-projects', kpis.total_projects, 'primary');
        setVal('kpi-completed', kpis.completed, 'success');
        setVal('kpi-ongoing', kpis.ongoing, 'info');
        setVal('kpi-yet-to-start', kpis.yet_to_start, 'yet-to-start');
        setVal('kpi-delayed', kpis.delayed, 'danger');
        setVal('kpi-total-planned', formatNum(kpis.total_planned_tonnage), 'primary');
        setVal('kpi-production-done', formatNum(kpis.production_done), 'success');
        setVal('kpi-remaining-workload', formatNum(kpis.remaining_workload), 'warning');
    },

    setupGridListeners() {
        const searchInput = document.getElementById('grid-search');
        const statusFilter = document.getElementById('grid-status-filter');
        const exportBtn = document.getElementById('grid-export-btn');

        if (searchInput) {
            searchInput.oninput = (e) => {
                this.gridState.searchQuery = e.target.value.toLowerCase();
                this.gridState.currentPage = 1;
                this.updateGrid();
            };
        }

        if (statusFilter) {
            statusFilter.onchange = (e) => {
                this.gridState.statusFilter = e.target.value;
                this.gridState.currentPage = 1;
                this.updateGrid();
            };
        }

        if (exportBtn) {
            exportBtn.onclick = () => this.exportToCSV();
        }
    },

    updateGrid() {
        if (!window.appState.processedData) return;
        
        const allRows = window.appState.processedData.rows;
        
        // 1. Filter
        let filtered = allRows.filter(row => {
            const matchesSearch = Object.values(row).some(val => 
                String(val).toLowerCase().includes(this.gridState.searchQuery)
            );
            
            let matchesStatus = true;
            if (this.gridState.statusFilter) {
                const status = this.normalizeStatus(row.status || row.STATUS || row.Status || "");
                if (this.gridState.statusFilter === 'delayed') {
                    matchesStatus = status.includes("delay") || status.includes("risk") || status.includes("hold") || status.includes("behind") || status.includes("late");
                } else if (this.gridState.statusFilter === 'ongoing') {
                    matchesStatus = status.includes("ongoing") || status.includes("progres") || status.includes("active") || status.includes("running");
                } else if (this.gridState.statusFilter === 'completed') {
                    matchesStatus = status.includes("complete") || status.includes("done");
                } else if (this.gridState.statusFilter === 'yet') {
                    matchesStatus = status.includes("yet") || status.includes("start");
                }
            }
            
            return matchesSearch && matchesStatus;
        });

        // 2. Sort
        if (this.gridState.sortColumn) {
            filtered.sort((a, b) => {
                const valA = a[this.gridState.sortColumn];
                const valB = b[this.gridState.sortColumn];
                
                if (valA < valB) return this.gridState.sortAsc ? -1 : 1;
                if (valA > valB) return this.gridState.sortAsc ? 1 : -1;
                return 0;
            });
        }

        this.gridState.filteredData = filtered;
        this.renderTable(window.appState.processedData);
    },

    renderTable(data) {
        const head = document.getElementById('table-head');
        const body = document.getElementById('table-body');
        const badge = document.getElementById('row-count-badge');
        
        // Use filtered data if available, otherwise use raw data
        const rowsToProcess = this.gridState.filteredData.length > 0 || this.gridState.searchQuery || this.gridState.statusFilter 
            ? this.gridState.filteredData 
            : data.rows;
        
        if (badge) badge.innerText = `${rowsToProcess.length} Rows Cached`;
        if (!head || !body) return;

        // Render Headers with Sort Logic
        head.innerHTML = data.columns.map(col => {
            const cleanCol = col.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
            const isSorted = this.gridState.sortColumn === col;
            const sortIcon = isSorted ? (this.gridState.sortAsc ? ' <i class="bi bi-arrow-up"></i>' : ' <i class="bi bi-arrow-down"></i>') : '';
            return `<th style="text-align: left; padding: 12px 15px; white-space: nowrap; cursor: pointer;" onclick="Dashboard.handleSort('${col}')">${cleanCol}${sortIcon}</th>`;
        }).join('');

        // Pagination Logic
        const totalRows = rowsToProcess.length;
        const totalPages = Math.ceil(totalRows / this.gridState.rowsPerPage);
        const start = (this.gridState.currentPage - 1) * this.gridState.rowsPerPage;
        const end = start + this.gridState.rowsPerPage;
        const pageRows = rowsToProcess.slice(start, end);

        body.innerHTML = pageRows.length > 0 ? pageRows.map(row => {
            // Determine status badge
            const statusRaw = row.status || row.STATUS || row.Status || "";
            const status = this.normalizeStatus(statusRaw);
            let badgeClass = 'badge-muted';
            if (status.includes("complete") || status.includes("done")) badgeClass = 'badge-success';
            else if (status.includes("delay") || status.includes("risk") || status.includes("hold")) badgeClass = 'badge-danger';
            else if (status.includes("ongoing") || status.includes("progres")) badgeClass = 'badge-info';
            else if (status.includes("yet") || status.includes("start")) badgeClass = 'badge-warning';

            return `
                <tr style="border-bottom: 1px solid var(--glass-border); cursor: pointer;" onclick="Dashboard.handleRowClick(${JSON.stringify(row).replace(/"/g, '&quot;')})">
                    ${data.columns.map(col => {
                        const val = row[col];
                        const displayVal = (val !== null && val !== undefined && val !== "") ? val : "-";
                        
                        // Wrap status in a badge
                        if (col.toLowerCase().includes('status')) {
                            return `<td style="padding: 12px 15px; white-space: nowrap;"><span class="badge ${badgeClass}">${displayVal}</span></td>`;
                        }
                        
                        return `<td style="padding: 12px 15px; white-space: nowrap; font-size: 0.9rem; color: var(--text-secondary);">${displayVal}</td>`;
                    }).join('')}
                </tr>
            `;
        }).join('') : '<tr><td colspan="' + data.columns.length + '" style="text-align: center; padding: 3rem; color: var(--text-secondary);">No matching records found.</td></tr>';

        // Update Footer Info
        const footerInfo = document.getElementById('dataset-footer-info');
        if (footerInfo) {
            const showingStart = totalRows > 0 ? start + 1 : 0;
            const showingEnd = Math.min(end, totalRows);
            footerInfo.innerText = `Showing ${showingStart}-${showingEnd} of ${totalRows} rows`;
        }

        // Render Pagination
        this.renderPagination(totalPages);

        // Full Dataset Modal logic (stays same but uses rowsToProcess)
        const fullHead = document.getElementById('full-table-head');
        const fullBody = document.getElementById('full-table-body');
        const fullDatasetCount = document.getElementById('full-dataset-count');
        if (fullHead && fullBody) {
            fullHead.innerHTML = data.columns.map(col => col.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())).map(h => `<th>${h}</th>`).join('');
            fullBody.innerHTML = rowsToProcess.map(row => `
                <tr>
                    ${data.columns.map(col => `<td>${row[col] || "-"}</td>`).join('')}
                </tr>
            `).join('');
            if (fullDatasetCount) fullDatasetCount.innerText = `Total: ${rowsToProcess.length} rows`;
        }

        const viewFullBtn = document.getElementById('view-full-dataset-btn');
        const fullModal = document.getElementById('full-dataset-modal');
        const closeFullModal = document.getElementById('close-full-dataset-modal');

        if (viewFullBtn && fullModal && closeFullModal) {
            viewFullBtn.onclick = () => {
                fullModal.style.display = 'flex';
                fullModal.classList.add('view-enter');
            };
            closeFullModal.onclick = () => {
                fullModal.style.display = 'none';
                fullModal.classList.remove('view-enter');
            };
        }
    },

    renderPagination(totalPages) {
        const container = document.getElementById('grid-pagination');
        if (!container) return;

        if (totalPages <= 1) {
            container.innerHTML = '';
            return;
        }

        let html = `
            <button onclick="Dashboard.changePage(${this.gridState.currentPage - 1})" ${this.gridState.currentPage === 1 ? 'disabled' : ''} style="padding: 5px 10px; border-radius: 6px; border: 1px solid var(--glass-border); background: transparent; cursor: pointer;">
                <i class="bi bi-chevron-left"></i>
            </button>
        `;

        for (let i = 1; i <= totalPages; i++) {
            if (i === 1 || i === totalPages || (i >= this.gridState.currentPage - 1 && i <= this.gridState.currentPage + 1)) {
                html += `
                    <button onclick="Dashboard.changePage(${i})" style="padding: 5px 12px; border-radius: 6px; border: 1px solid ${i === this.gridState.currentPage ? 'var(--primary)' : 'var(--glass-border)'}; background: ${i === this.gridState.currentPage ? 'var(--primary)' : 'transparent'}; color: ${i === this.gridState.currentPage ? 'white' : 'var(--text-primary)'}; cursor: pointer;">
                        ${i}
                    </button>
                `;
            } else if (i === 2 || i === totalPages - 1) {
                html += '<span style="color: var(--text-secondary);">...</span>';
            }
        }

        html += `
            <button onclick="Dashboard.changePage(${this.gridState.currentPage + 1})" ${this.gridState.currentPage === totalPages ? 'disabled' : ''} style="padding: 5px 10px; border-radius: 6px; border: 1px solid var(--glass-border); background: transparent; cursor: pointer;">
                <i class="bi bi-chevron-right"></i>
            </button>
        `;

        container.innerHTML = html;
    },

    handleSort(column) {
        if (this.gridState.sortColumn === column) {
            this.gridState.sortAsc = !this.gridState.sortAsc;
        } else {
            this.gridState.sortColumn = column;
            this.gridState.sortAsc = true;
        }
        this.updateGrid();
    },

    changePage(page) {
        this.gridState.currentPage = page;
        this.renderTable(window.appState.processedData);
    },

    handleRowClick(rowData) {
        console.log("🔍 Navigating to Drilldown for:", rowData);
        localStorage.setItem("selectedProject", JSON.stringify(rowData));
        
        // SPA Navigation Trigger
        const navDrilldown = document.querySelector('[data-view="drilldown"]');
        if (navDrilldown) {
            navDrilldown.click();
        } else {
            UI.loadComponent('view-target', 'components/drilldown.html').then(() => {
                if (window.Drilldown) window.Drilldown.init();
            });
        }
    },

    exportToCSV() {
        const data = this.gridState.filteredData.length > 0 || this.gridState.searchQuery || this.gridState.statusFilter 
            ? this.gridState.filteredData 
            : window.appState.processedData.rows;
        
        if (!data || data.length === 0) return;

        const columns = window.appState.processedData.columns;
        const csvContent = [
            columns.join(','),
            ...data.map(row => columns.map(col => `"${String(row[col] || '').replace(/"/g, '""')}"`).join(','))
        ].join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `BuildIntel_Export_${new Date().toISOString().slice(0,10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    },

    normalizeStatus(status) {
        return (status || "").toString().toLowerCase().replace(/[\s\-_]+/g, "").trim();
    },

    renderSummaryReport(report) {
        const reportContainer = document.getElementById('summary-report-container');
        if (!reportContainer || !report || report.length === 0) return;
        const headers = Object.keys(report[0]);
        reportContainer.innerHTML = `
            <table>
                <thead>
                    <tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr>
                </thead>
                <tbody>
                    ${report.map(row => {
                        let rowClass = row.Status === 'Grand Total' ? 'font-bold' : '';
                        let statusAccent = '';
                        const status = this.normalizeStatus(row.Status);
                        if (status === 'completed') statusAccent = 'success';
                        else if (status === 'delayed') statusAccent = 'danger';
                        else if (status === 'ongoing') statusAccent = 'info';
                        else if (status === 'yettostart') statusAccent = 'warning';
                        return `<tr class="${rowClass} ${statusAccent}">${headers.map(h => `<td>${row[h]}</td>`).join('')}</tr>`;
                    }).join('')}
                </tbody>
            </table>
        `;
    },

    openKpiChart(type) {
        this.activeKpiView = "chart";
        this.activeKpiType = type;
        const container = document.getElementById("kpi-content");
        const dashboardContent = document.getElementById("dashboard-content");
        const kpiPageView = document.getElementById("dashboard-kpi-page");
        const kpiDetailView = document.getElementById("kpi-detail-view");
        if (!container || !dashboardContent || !kpiPageView || !kpiDetailView) return;

        // UI Setup
        window.scrollTo(0, 0);
        dashboardContent.style.display = "none";
        kpiPageView.style.display = "block";
        kpiDetailView.style.display = "block";
        
        const pageContent = document.getElementById("kpi-page-content");
        if (pageContent) pageContent.style.display = "none";

        const rawData = window.appState.processedData.rows;
        const isDark = document.documentElement.getAttribute("data-theme") === "dark";
        const textColor = isDark ? "#e2e8f0" : "#1e293b";

        const cleanData = rawData.map(d => {
            const planned = Number(d.planned_tonnage || d["Total Planned Tonnage"] || d.total_planned || d.total_tonnage || 0);
            const done = Number(d.production_done || d["Production Done"] || 0);
            const remaining = Number(d.remaining_workload || d["Remaining Workload"] || d["Balance to Dispatch"] || d.balance || 0);
            return {
                _data: d,
                project_name: d.project_name || d.Project || d["Project Name"] || "Unknown Project",
                location: d.location || d.Location || "Various",
                status: (d.status || d.Status || "Ongoing").toUpperCase(),
                planned, done, remaining,
                completion: planned > 0 ? (done / planned * 100).toFixed(1) : 0
            };
        });

        const totalPlanned = cleanData.reduce((s,d)=>s+d.planned, 0);
        const totalDone = cleanData.reduce((s,d)=>s+d.done, 0);
        const totalRemaining = cleanData.reduce((s,d)=>s+d.remaining, 0);

        if (type === "production") {
            this.renderProductionDrilldown(container, cleanData, totalDone, totalPlanned, isDark, textColor);
        } else if (type === "remaining") {
            this.renderRemainingDrilldown(container, cleanData, totalRemaining, totalDone, totalPlanned, isDark, textColor);
        } else if (type === "planned") {
            this.renderPlannedDrilldown(container, cleanData, isDark, textColor);
        }

        const kpiBackBtn = document.getElementById("kpi-back-btn");
        if (kpiBackBtn) {
            kpiBackBtn.onclick = () => {
                kpiDetailView.style.display = "none";
                kpiPageView.style.display = "none";
                dashboardContent.style.display = "block";
                this.activeKpiView = null;
                this.activeKpiType = null;
            };
        }
    },

    renderProductionDrilldown(container, data, totalDone, totalPlanned, isDark, textColor) {
        const titleEl = document.getElementById("kpi-page-title");
        const descEl = document.getElementById("kpi-page-desc");
        if (titleEl) titleEl.innerText = "Production Execution Intelligence";
        if (descEl) descEl.innerText = "Comprehensive production achievement and delivery performance analytics";

        const avgCompletion = totalPlanned > 0 ? (totalDone/totalPlanned*100).toFixed(1) : 0;
        const sortedByDone = [...data].sort((a,b) => b.done - a.done);
        const topProject = sortedByDone[0]?.project_name || "N/A";
        
        // Calc Top Location
        const locMap = {};
        data.forEach(d => locMap[d.location] = (locMap[d.location] || 0) + d.done);
        const topLoc = Object.entries(locMap).sort((a,b) => b[1] - a[1])[0]?.[0] || "N/A";

        container.innerHTML = `
            <div class="metric-strip-premium animate-fade-in">
                <div class="metric-chip-premium">
                    <span class="m-label">Total Production Done</span>
                    <span class="m-value" style="color: var(--success);">${totalDone.toLocaleString()} MT</span>
                </div>
                <div class="metric-chip-premium">
                    <span class="m-label">Avg Completion %</span>
                    <span class="m-value" style="color: var(--primary);">${avgCompletion}%</span>
                </div>
                <div class="metric-chip-premium">
                    <span class="m-label">Highest Production Project</span>
                    <span class="m-value">${topProject.substring(0, 15)}</span>
                </div>
                <div class="metric-chip-premium">
                    <span class="m-label">Best Performing Location</span>
                    <span class="m-value">${topLoc}</span>
                </div>
            </div>

            <div class="card glass animate-fade-in" style="margin-bottom: 30px; padding: 25px;">
                <div class="card-title" style="margin-bottom: 20px;">Planned vs Actual Production (Top 10 Projects)</div>
                <div id="productionChartLarge" style="height: 450px;"></div>
            </div>

            <div class="intelligence-panel-premium animate-fade-in">
                <h4 style="font-weight: 800; color: var(--primary); margin-bottom: 15px; display: flex; align-items: center; gap: 10px;">
                    <i class="bi bi-cpu"></i> Production Performance Intelligence
                </h4>
                <p style="font-size: 1.05rem; line-height: 1.7; color: #475569; font-weight: 500; margin-bottom: 0;">
                    Production execution remains stable across major operational sites with strong contribution from high-volume projects like ${topProject}. 
                    Planned delivery targets are being achieved at a controlled pace with ${avgCompletion}% average completion across the portfolio. 
                    Variance remains limited across active execution clusters, indicating high delivery reliability.
                </p>
            </div>

            <div class="card glass animate-fade-in" style="margin-bottom: 30px; padding: 0;">
                <div class="card-title" style="padding: 20px 25px; border-bottom: 1px solid var(--glass-border);">Top Contributing Projects</div>
                <div class="table-scroll-container" style="max-height: 500px;">
                    <table style="width: 100%;">
                        <thead>
                            <tr>
                                <th>Project Name</th>
                                <th>Planned MT</th>
                                <th>Actual MT</th>
                                <th>Completion %</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${sortedByDone.slice(0, 15).map(d => `
                                <tr onclick="Dashboard.handleRowClick(${JSON.stringify(d._data).replace(/"/g, '&quot;')})" style="cursor: pointer;">
                                    <td>${d.project_name}</td>
                                    <td>${d.planned.toLocaleString()}</td>
                                    <td>${d.done.toLocaleString()}</td>
                                    <td>
                                        <div style="display: flex; align-items: center; gap: 8px;">
                                            <div style="flex: 1; height: 6px; background: #f1f5f9; border-radius: 3px; overflow: hidden;">
                                                <div style="width: ${d.completion}%; height: 100%; background: var(--primary);"></div>
                                            </div>
                                            <span style="font-weight: 700;">${d.completion}%</span>
                                        </div>
                                    </td>
                                    <td><span class="badge ${d.status === 'COMPLETED' ? 'badge-success' : 'badge-info'}">${d.status}</span></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <div style="margin-bottom: 40px;">
                <h3 style="font-weight: 800; margin-bottom: 20px;">AI Operational Recommendations</h3>
                <div class="recommendation-grid-premium">
                    <div class="recommendation-card-premium animate-fade-in">
                        <h5><i class="bi bi-lightning-charge"></i> Production Optimization</h5>
                        <p>Accelerate production workflows for projects in the 60-80% completion bracket to finalize execution within the current quarter. High-performing sites like ${topLoc} should be used as benchmarks for operational efficiency.</p>
                    </div>
                    <div class="recommendation-card-premium animate-fade-in">
                        <h5><i class="bi bi-diagram-3"></i> Workload Balancing</h5>
                        <p>Redistribute execution resources from completed clusters to projects showing moderate variance in planned vs actual output. Maintaining balanced manpower allocation will prevent operational bottlenecks in the final delivery phase.</p>
                    </div>
                    <div class="recommendation-card-premium animate-fade-in">
                        <h5><i class="bi bi-shield-check"></i> Execution Efficiency Improvement</h5>
                        <p>Implement real-time production monitoring for bottom-quartile projects to identify and resolve throughput constraints. Tighter alignment between fabrication and site delivery will improve the overall portfolio completion index.</p>
                    </div>
                </div>
            </div>
        `;

        // Render Large Chart
        const chartData = sortedByDone.slice(0, 10);
        const options = {
            series: [
                { name: 'Planned', data: chartData.map(d => d.planned) },
                { name: 'Actual', data: chartData.map(d => d.done) }
            ],
            chart: { type: 'bar', height: 450, toolbar: { show: false } },
            plotOptions: {
                bar: { horizontal: false, columnWidth: '55%', borderRadius: 8 }
            },
            dataLabels: { enabled: false },
            stroke: { show: true, width: 2, colors: ['transparent'] },
            xaxis: { categories: chartData.map(d => d.project_name.substring(0, 15)) },
            yaxis: { title: { text: 'Metric Tons (MT)' } },
            fill: { opacity: 1 },
            tooltip: { y: { formatter: (val) => val.toLocaleString() + " MT" } },
            colors: ['#6366f1', '#10b981'],
            theme: { mode: isDark ? 'dark' : 'light' }
        };
        const chart = new ApexCharts(document.querySelector("#productionChartLarge"), options);
        chart.render();
        UI.renderChartInterpretation("productionChartLarge", "production_drilldown");
    },

    renderRemainingDrilldown(container, data, totalRemaining, totalDone, totalPlanned, isDark, textColor) {
        const titleEl = document.getElementById("kpi-page-title");
        const descEl = document.getElementById("kpi-page-desc");
        if (titleEl) titleEl.innerText = "Backlog & Pending Execution Intelligence";
        if (descEl) descEl.innerText = "Operational visibility into pending production and execution backlog";

        const sortedByRemaining = [...data].sort((a,b) => b.remaining - a.remaining);
        const pendingCount = data.filter(d => d.remaining > 0).length;
        const delayedCount = data.filter(d => d.status.includes('DELAY') || d.status.includes('HOLD')).length;
        const completionRate = totalPlanned > 0 ? (totalDone / totalPlanned * 100).toFixed(1) : 0;

        container.innerHTML = `
            <div class="metric-strip-premium animate-fade-in">
                <div class="metric-chip-premium">
                    <span class="m-label">Remaining MT</span>
                    <span class="m-value" style="color: var(--warning);">${totalRemaining.toLocaleString()} MT</span>
                </div>
                <div class="metric-chip-premium">
                    <span class="m-label">Pending Projects</span>
                    <span class="m-value" style="color: var(--primary);">${pendingCount}</span>
                </div>
                <div class="metric-chip-premium">
                    <span class="m-label">Delayed Exposure</span>
                    <span class="m-value" style="color: var(--danger);">${delayedCount}</span>
                </div>
                <div class="metric-chip-premium">
                    <span class="m-label">Risk Priority</span>
                    <span class="m-value">${delayedCount > 5 ? 'High' : 'Medium'}</span>
                </div>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-in" style="margin-bottom: 30px;">
                <div class="card glass" style="padding: 25px;">
                    <div class="card-title">Backlog vs Achievement</div>
                    <div id="backlogDonutLarge" style="height: 350px;"></div>
                </div>
                <div class="card glass" style="padding: 25px;">
                    <div class="card-title">Pending Projects Intelligence</div>
                    <div class="intelligence-panel-premium" style="margin-bottom: 0; padding: 20px; border: none; background: transparent;">
                         <p style="font-size: 1rem; line-height: 1.6; color: #475569; font-weight: 500;">
                            Pending workload exposure remains controlled at ${totalRemaining.toLocaleString()} MT. 
                            Concentration is primarily distributed across ${delayedCount} delayed or on-hold segments. 
                            Current momentum indicates manageable operational pressure, however, prioritized intervention in delayed projects is recommended to prevent delivery bottlenecks.
                        </p>
                        <div style="margin-top: 15px; display: flex; gap: 10px;">
                            <span class="badge badge-warning">Exposure: ${Math.round(100 - completionRate)}%</span>
                            <span class="badge badge-danger">Critical: ${delayedCount} Sites</span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card glass animate-fade-in" style="margin-bottom: 30px; padding: 0;">
                <div class="card-title" style="padding: 20px 25px; border-bottom: 1px solid var(--glass-border);">Pending Project Breakdown</div>
                <div class="table-scroll-container" style="max-height: 500px;">
                    <table style="width: 100%;">
                        <thead>
                            <tr>
                                <th>Project Name</th>
                                <th>Remaining MT</th>
                                <th>Status</th>
                                <th>Priority Index</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${sortedByRemaining.slice(0, 15).map(d => `
                                <tr onclick="Dashboard.handleRowClick(${JSON.stringify(d._data).replace(/"/g, '&quot;')})" style="cursor: pointer;">
                                    <td>${d.project_name}</td>
                                    <td style="font-weight: 700; color: var(--warning);">${d.remaining.toLocaleString()}</td>
                                    <td><span class="badge ${d.status === 'DELAYED' || d.status === 'ON HOLD' ? 'badge-danger' : 'badge-info'}">${d.status}</span></td>
                                    <td><span class="badge ${d.remaining > 500 ? 'badge-danger' : 'badge-warning'}">${d.remaining > 500 ? 'Critical' : 'Standard'}</span></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <div style="margin-bottom: 40px;">
                <h3 style="font-weight: 800; margin-bottom: 20px;">AI Recovery Recommendations</h3>
                <div class="recommendation-grid-premium">
                    <div class="recommendation-card-premium animate-fade-in">
                        <h5><i class="bi bi-arrow-repeat"></i> Backlog Recovery Strategy</h5>
                        <p>Implement a phased backlog clearance plan for projects with over 500 MT pending. Strategic alignment with fabrication teams is required to accelerate delivery of high-volume remaining components.</p>
                    </div>
                    <div class="recommendation-card-premium animate-fade-in">
                        <h5><i class="bi bi-exclamation-triangle"></i> Delayed Segment Prioritization</h5>
                        <p>Immediate intervention required for ${delayedCount} delayed projects to unblock execution paths. Re-sequencing activities based on resource availability will reduce total portfolio exposure.</p>
                    </div>
                    <div class="recommendation-card-premium animate-fade-in">
                        <h5><i class="bi bi-graph-up-arrow"></i> Resource Acceleration Plan</h5>
                        <p>Allocate additional logistics and installation support to critical-path projects showing high remaining tonnage. Tighter monitoring of daily output will ensure the ${totalRemaining.toLocaleString()} MT backlog is cleared on schedule.</p>
                    </div>
                </div>
            </div>
        `;

        // Render Donut
        const donutOptions = {
            series: [totalDone, totalRemaining],
            labels: ['Completed', 'Remaining'],
            chart: { type: 'donut', height: 350 },
            colors: ['#10b981', '#f59e0b'],
            plotOptions: {
                pie: {
                    donut: {
                        size: '75%',
                        labels: {
                            show: true,
                            name: { show: true },
                            value: { show: true, formatter: (val) => val.toLocaleString() + " MT" },
                            total: { show: true, label: 'Portfolio Total', formatter: () => totalPlanned.toLocaleString() + " MT" }
                        }
                    }
                }
            },
            legend: { position: 'bottom' },
            theme: { mode: isDark ? 'dark' : 'light' }
        };
        const chart = new ApexCharts(document.querySelector("#backlogDonutLarge"), donutOptions);
        chart.render();
        UI.renderChartInterpretation("backlogDonutLarge", "backlog_drilldown");
    },

    renderPlannedDrilldown(container, data, isDark, textColor) {
        const titleEl = document.getElementById("kpi-page-title");
        const descEl = document.getElementById("kpi-page-desc");
        if (titleEl) titleEl.innerText = "Total Planned Tonnage Analytics";
        if (descEl) descEl.innerText = "Intelligence view of project distribution across the portfolio";

        const treemapData = data.map((d, i) => ({
            x: d.project_name,
            y: d.planned || 0,
            meta: d._data
        })).filter(d => d.y > 0);

        container.innerHTML = `
            <div class="card glass animate-fade-in" style="padding: 25px;">
                <div class="card-title" style="margin-bottom: 20px;">Portfolio Distribution (Intelligence View)</div>
                <div id="plannedTreemapLarge" style="height: 500px;"></div>
                <div class="graph-summary" style="margin-top: 20px; padding: 15px; background: rgba(99, 102, 241, 0.05); border-radius: 12px; border: 1px solid rgba(99, 102, 241, 0.1);">
                    <b>Executive Insight:</b> Portfolio distribution shows major tonnage concentration in top projects. 
                    Click any project block to view its full construction drilldown report and operational analysis.
                </div>
            </div>
        `;

        const options = {
            series: [{ data: treemapData }],
            chart: { 
                type: 'treemap', height: 500, toolbar: { show: false },
                events: {
                    dataPointSelection: (event, chartContext, config) => {
                        const selected = config.w.config.series[0].data[config.dataPointIndex];
                        if (selected && selected.meta) {
                            Dashboard.handleRowClick(selected.meta);
                        }
                    }
                }
            },
            colors: ["#6366F1", "#3B82F6", "#06B6D4", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6"],
            plotOptions: { treemap: { distributed: true, enableShades: true } },
            dataLabels: {
                enabled: true,
                formatter: (text, op) => [text, op.value.toLocaleString() + " MT"]
            },
            theme: { mode: isDark ? 'dark' : 'light' }
        };
        const chart = new ApexCharts(document.querySelector("#plannedTreemapLarge"), options);
        chart.render();
        UI.renderChartInterpretation("plannedTreemapLarge", "planned_drilldown");
    },

    openKpiDetail(type) {
        this.activeKpiView = "detail";
        this.activeKpiType = type;
        const filtered = this.getFilteredData(type);
        const container = document.getElementById("kpi-page-content");
        const dashboardContent = document.getElementById("dashboard-content");
        const kpiPageView = document.getElementById("dashboard-kpi-page");
        
        if (!container || !dashboardContent || !kpiPageView) return;

        // Update Title and Description
        const titleEl = document.getElementById("kpi-page-title");
        const descEl = document.getElementById("kpi-page-desc");
        
        let title = "Portfolio Overview";
        let desc = "Complete project intelligence data for the selected segment.";
        
        if (type === "completed") title = "Completed Projects Overview";
        else if (type === "ongoing") title = "Ongoing Projects Overview";
        else if (type === "delayed_risk") title = "Delayed / Risk Projects Overview";
        else if (type === "total") title = "Total Portfolio Overview";
        
        if (titleEl) titleEl.innerText = title;
        if (descEl) descEl.innerText = desc;

        // Reset display
        dashboardContent.style.display = "none";
        kpiPageView.style.display = "block";
        
        // Hide chart area if table is shown
        const kpiDetailView = document.getElementById("kpi-detail-view");
        if (kpiDetailView) kpiDetailView.style.display = "none";
        
        // Ensure table area is shown
        container.style.display = "block";

        // Define Important Columns for KPI Drilldown
        const importantCols = [
            { key: 'project_name', label: 'Project Name' },
            { key: 'location', label: 'Location' },
            { key: 'status', label: 'Status' },
            { key: 'planned_tonnage', label: 'Total Tonnage' },
            { key: 'production_done', label: 'Production Done' },
            { key: 'remaining_workload', label: 'Balance' }
        ];

        const tableBody = filtered.length > 0 ? filtered.map(row => {
            const statusRaw = row.status || row.STATUS || row.Status || "";
            const status = this.normalizeStatus(statusRaw);
            let badgeClass = 'badge-muted';
            if (status.includes("complete") || status.includes("done")) badgeClass = 'badge-success';
            else if (status.includes("delay") || status.includes("risk") || status.includes("hold")) badgeClass = 'badge-danger';
            else if (status.includes("ongoing") || status.includes("progres")) badgeClass = 'badge-warning'; // yellow badge
            else if (status.includes("yet") || status.includes("start")) badgeClass = 'badge-muted'; // gray badge

            return `
                <tr style="border-bottom: 1px solid var(--glass-border); cursor: pointer;" onclick="Dashboard.handleRowClick(${JSON.stringify(row).replace(/"/g, '&quot;')})">
                    ${importantCols.map(col => {
                        let val = row[col.key];
                        // Try fallback keys if direct key is missing
                        if (val === undefined || val === null) {
                            if (col.key === 'project_name') val = row.Project || row["Project Name"] || row.PROJECT_NAME;
                            else if (col.key === 'planned_tonnage') val = row["Total Planned Tonnage"] || row.total_planned || row.total_tonnage;
                            else if (col.key === 'remaining_workload') val = row["Remaining Workload"] || row["Balance to Dispatch"] || row.balance;
                        }
                        
                        const displayVal = (val !== null && val !== undefined && val !== "") ? val : "-";
                        
                        if (col.key === 'status') {
                            return `<td style="padding: 12px 15px; white-space: nowrap;"><span class="badge ${badgeClass}">${displayVal}</span></td>`;
                        }
                        
                        return `<td style="padding: 12px 15px; white-space: nowrap; font-size: 0.9rem; color: var(--text-secondary);">${displayVal}</td>`;
                    }).join('')}
                </tr>
            `;
        }).join('') : `<tr><td colspan="${importantCols.length}" style="text-align: center; padding: 3rem; color: var(--text-secondary);">No matching records found for this segment.</td></tr>`;

        container.innerHTML = `
            <div style="margin-bottom: 15px; font-weight: 600; color: var(--text-primary);">
                Showing ${filtered.length} Projects
            </div>
            <div class="card glass">
                <div class="table-scroll-container" style="max-height: 60vh;">
                    <table style="width: 100%;">
                        <thead>
                            <tr>
                                ${importantCols.map(col => `
                                    <th style="text-align: left; padding: 12px 15px; white-space: nowrap;">${col.label}</th>
                                `).join('')}
                            </tr>
                        </thead>
                        <tbody>
                            ${tableBody}
                        </tbody>
                    </table>
                </div>
            </div>
        `;

        const kpiBackBtn = document.getElementById("kpi-back-btn");
        const goBack = () => {
            kpiPageView.style.display = "none";
            dashboardContent.style.display = "block";
            this.activeKpiView = null;
            this.activeKpiType = null;
        };
        if (kpiBackBtn) kpiBackBtn.onclick = goBack;
    },

    setupKpiClickHandlers() {
        document.querySelectorAll(".kpi-card").forEach(card => {
            const type = card.getAttribute("data-kpi");
            card.onclick = (e) => {
                e.preventDefault(); e.stopPropagation();
                if (["planned", "production", "remaining"].includes(type)) this.openKpiChart(type);
                else this.openKpiDetail(type);
            };
        });
    },

    getFilteredData(type) {
        if (!window.appState || !window.appState.processedData) return [];
        const data = window.appState.processedData.rows;
        const norm = (s) => (s || "").toString().toLowerCase().replace(/\s/g, "").trim();
        if (type === "delayed_risk") {
            return data.filter(row => {
                const s = norm(row.status || row.STATUS);
                return s.includes("delay") || s.includes("risk") || s.includes("hold") || s.includes("behind") || s.includes("late");
            });
        }
        if (type === "ongoing") {
            return data.filter(row => {
                const s = norm(row.status || row.STATUS);
                return s.includes("ongoing") || s.includes("progres") || s.includes("active") || s.includes("running");
            });
        }
        if (type === "completed") {
            return data.filter(row => {
                const s = norm(row.status || row.STATUS);
                return s.includes("complete") || s.includes("done");
            });
        }
        if (type === "yet") {
            return data.filter(row => {
                const s = norm(row.status || row.STATUS);
                return s.includes("yet") || s.includes("start");
            });
        }
        return data;
    }
};

window.removeDataset = async function() {
    console.log("🧹 [Reset] Initiating full system purge...");
    
    // CALL BACKEND RESET TO DELETE FILES
    try {
        await fetch("http://localhost:8001/reset", { method: "POST" });
    } catch(e) {
        console.warn("Backend purge failed:", e);
    }
    
    // 1. CLEAR GLOBAL FLAGS (MANDATORY PER REQUIREMENTS)
    window.dashboardReady = false;
    window.datasetValid = false;
    window.currentView = "onboarding";
    
    // 2. CLEAR ALL STORAGE
    localStorage.removeItem("dataset");
    sessionStorage.removeItem("appInitialized");
    sessionStorage.removeItem("activeView");
    
    // 3. RESET RUNTIME STATE
    if (window.appState) {
        window.appState.processedData = null;
        window.appState.kpiData = null;
        window.appState.lastAIResponse = null;
        window.appState.intelligenceData = null;
    }
    
    // 4. RESET DATA MANAGER CACHES
    if (window.DataManager) {
        window.DataManager._datasetPromise = null;
        window.DataManager._kpiPromise = null;
        window.DataManager._intelligencePromise = null;
    }

    // 5. DESTROY CHARTS TO CLEAR MEMORY AND CANVAS
    if (window.dashboardCharts) {
        Object.values(window.dashboardCharts).forEach(chart => {
            if (chart && typeof chart.destroy === 'function') chart.destroy();
        });
        window.dashboardCharts = {};
    }
    if (window.analyticsCharts) {
        Object.values(window.analyticsCharts).forEach(chart => {
            if (chart && typeof chart.destroy === 'function') chart.destroy();
        });
        window.analyticsCharts = {};
    }

    // 6. RESET FILE INPUTS
    ['onboarding-file-input', 'file-input', 'secondary-file-input'].forEach(id => {
        const input = document.getElementById(id);
        if (input) input.value = "";
    });
    
    UI.showNotification("Intelligence dataset purged. System reset.");
    
    // 7. IMMEDIATE TRANSITION TO ENTRY GATE
    await UI.loadComponent('view-target', 'components/onboarding.html');
    if (typeof setupOnboardingListeners === 'function') setupOnboardingListeners();

    // Sync sidebar
    window.dispatchEvent(new CustomEvent('viewChanged', { detail: { view: 'onboarding' } }));
};



