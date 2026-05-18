# User Manual: BuildIntel AI Platform

Welcome to the BuildIntel AI Platform. This manual is designed to guide Enterprise PMO directors, analysts, and stakeholders through the core functionalities of the platform, enabling you to extract maximum strategic value from your construction project data.

---

## 🧭 1. Platform Navigation & UI

The BuildIntel AI interface is engineered with a "Boardroom Intelligence" design philosophy, focusing on high-density data clarity and intuitive navigation.

### The Sidebar Menu
The primary navigation is located on the left sidebar, providing access to all intelligence modules:
*   **Command Center (Dashboard)**: The default landing view for high-level portfolio telemetry.
*   **Project Analytics**: Macro-level visual trend analysis.
*   **Project Drilldown**: Granular, node-specific inspections.
*   **AI Insights**: Autonomous strategic recommendations.
*   **Forecast & Planning**: Predictive completion models.
*   **Intelligence Reports**: Dossier export engine.
*   **Dataset Configuration**: Data ingestion and mapping interface.

### Theme Toggling
The platform supports full Light Mode and Dark Mode environments.
*   **Action**: Click the moon/sun icon located at the bottom of the sidebar to toggle themes instantly. The platform maintains premium visual contrast and readability across both modes.

---

## 📊 2. Initializing the Platform (Dataset Upload)

When you first launch the platform, you will encounter the "Intelligence Gap Detected" onboarding experience. The system requires data to function.

### Uploading a Dataset
1.  Navigate to the **Dataset Configuration** view via the sidebar, or click the primary call-to-action on the empty dashboard.
2.  Click the designated dropzone or "Browse Files" button.
3.  Select a valid Excel (`.xlsx`) or CSV file (e.g., `data/Project status Az.xlsx`).
4.  The system will automatically validate the file format and map required columns (Project Name, Tonnage, Status, Location, etc.).
5.  Upon successful ingestion, the platform will instantly transition from a "Cold State" to live analytics, populating all dashboard widgets simultaneously.

---

## 🖥️ 3. Using the Command Center (Dashboard)

The Command Center provides a 10-second pulse check on the entire project registry.

*   **KPI Cards**: At the top, view critical aggregate metrics such as total active projects, cumulative tonnage, and overall completion percentages.
*   **Health Index**: A dynamic indicator showing the macro-stability of the portfolio.
*   **Delayed Nodes Widget**: Instantly flags projects that have breached their timeline thresholds or are stuck in a "Delayed" status.

---

## 📈 4. Exploring Project Analytics

This module is built for macro-level visual intelligence.

*   **S-Curve Analysis**: Use the primary charts to track cumulative progress (Tonnage/Value) against time/status maturity. This visualizes velocity and identifies plateaus in production.
*   **Pareto Charts / Distribution**: Analyze which geographic clusters or project types are consuming the most resources.
*   **Interaction**: Hover over data points in the charts to view precise numeric values via the modern, theme-aware tooltips.

---

## 🔍 5. Deep-Dive Project Drilldown

When the Command Center or Analytics views flag a discrepancy, use the Drilldown module for a micro-audit.

1.  Navigate to **Project Drilldown**.
2.  Use the selector or search bar to isolate a specific project node (e.g., "Module A-01").
3.  The view will dynamically update to show localized site observations, specific risk factors, and individual tonnage balances.
4.  This is crucial for isolating the *root cause* of delays identified at the macro level.

---

## 🧠 6. Leveraging AI Insights

BuildIntel AI acts as your autonomous strategic advisor.

1.  Navigate to **AI Insights**.
2.  The platform transmits the current sanitized dataset telemetry to the Meta-Llama-3 engine.
3.  Review the generated intelligence narrative. The AI will output:
    *   Executive summaries of current bottlenecks.
    *   Non-obvious correlations (e.g., specific locations consistently causing delays).
    *   Actionable strategic directives to neutralize risks.

---

## 🔮 7. Forecast & Planning

Use predictive modeling to manage stakeholder expectations.

*   **Risk-Adjusted Projections**: Compare the "Optimistic" completion trajectory against the "Risk-Adjusted" model, which factors in historical delays and current bottlenecks.
*   Use these visual simulations to justify requests for additional resources or timeline extensions.

---

## 📄 8. Generating Intelligence Reports (PDF)

For formal management meetings, use the robust reporting engine to generate a "Strategic Dossier."

1.  Navigate to **Intelligence Reports**.
2.  Click the **"Execute Strategic Dossier Audit"** button.
3.  The backend engine (Playwright + Jinja2) will compile all current dashboard telemetry, charts, and AI narratives.
4.  The system will automatically download a highly formatted, 7-page PDF document.
5.  *Note: The platform is designed to handle report generation gracefully, utilizing backend fallbacks if certain data points are missing, ensuring the PDF engine does not crash.*
