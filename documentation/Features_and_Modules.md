# Features and Modules

BuildIntel AI is composed of several tightly integrated modules, each designed to surface different dimensions of construction intelligence.

---

## 1. Executive Command Center (Dashboard)

The entry point of the platform, engineered for rapid cognitive absorption by executive stakeholders.

*   **KPI Telemetry Cards**: Displays high-level aggregates: Total Projects, Total Tonnage, Projects in Delay, and the Portfolio Health Index.
*   **Real-time Synchronization**: Automatically updates the moment a new dataset is processed, transitioning seamlessly from empty states to live data.
*   **Visual Hierarchy**: Utilizes a premium SaaS design system to draw attention immediately to underperforming metrics (e.g., highlighting delayed nodes in danger-red).

---

## 2. Multi-Vector Project Analytics

Designed for analysts and PMO directors to identify macro-trends.

*   **S-Curve Generation**: Plots cumulative completion against time, allowing visual identification of velocity plateaus.
*   **Status Distribution (Donut/Pie)**: Provides a volumetric breakdown of the portfolio (e.g., 60% Completed, 30% In Progress, 10% Delayed).
*   **Geographic Concentration (Pareto)**: Highlights which physical locations or sectors contain the highest density of work or the highest concentration of delays.

---

## 3. Deep-Dive Project Drilldown

When macro-analytics indicate a problem, this module provides the micro-context.

*   **Granular Inspection**: Users can search for a specific project ID (e.g., "Module A-01").
*   **Node-Specific Metrics**: Displays the individual tonnage balance, start/target dates, and current status for that isolated node.
*   **Risk History Tracking**: Pulls historical flags associated with that node to determine if a delay is an isolated incident or a systemic issue.

---

## 4. Autonomous AI Insights

The core differentiator of the platform, transitioning from descriptive analytics to prescriptive intelligence.

*   **Agentic Reasoning**: Powered by Meta-Llama-3, the engine interprets complex dataset correlations that human analysts might miss.
*   **Strategic Directives**: Outputs actionable recommendations (e.g., "Shift logistics resources from Sector B to Sector C to mitigate a forming bottleneck").
*   **Executive Summarization**: Translates raw numerical telemetry into clear, boardroom-ready narrative text.

---

## 5. Forecast & Planning

A predictive simulation environment.

*   **Trajectory Modeling**: Calculates the current run-rate and projects it forward to estimate completion dates.
*   **Risk-Adjusted Scenarios**: Applies historical delay coefficients to generate a pessimistic (realistic) completion model, comparing it against the optimistic baseline.

---

## 6. Intelligence Reports (Dossier Export)

A boardroom-grade PDF generation engine.

*   **The Strategic Dossier**: A professionally formatted 7-page document containing the Executive Summary, Visual Analytics, AI Insights, and specific Drilldown case studies.
*   **Playwright Engine**: Utilizes headless Chromium to ensure that the complex CSS grids, charts, and typography render perfectly in print format, avoiding the layout breakage common in standard browser print functions.
*   **Decoupled Architecture**: Downloads are handled purely via the backend to ensure stability and data integrity, even if the user navigates away from the dashboard.
