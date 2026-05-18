# Executive Report Generation Engine

The BuildIntel AI platform features a robust, enterprise-grade PDF export engine designed to generate the "Strategic Dossier." This engine is isolated from the frontend visualization layer to ensure absolute stability and pixel-perfect print formatting.

---

## 📄 The Strategic Dossier Structure

The generated dossier is a 7-page document tailored for boardroom presentations:

1.  **Cover Page**: Project Title, Date of Audit, and Executive Branding.
2.  **Executive Summary**: High-level portfolio health and critical AI-generated insights.
3.  **Portfolio Health Metrics**: Quantitative breakdown of active vs. delayed nodes and tonnage distribution.
4.  **Visual Analytics**: High-resolution, print-optimized renders of the S-Curve and Status Distribution charts.
5.  **Critical Risk Drilldowns**: Specific, isolated data on the top 3 highest-risk project nodes.
6.  **Predictive Forecast**: The risk-adjusted timeline simulation.
7.  **Resolution Directives**: Actionable next steps derived from the AI Narrative Engine.

---

## ⚙️ The Generation Pipeline (Playwright + Jinja2)

To avoid the unreliability of standard browser `window.print()` functions, BuildIntel AI utilizes a backend-driven approach.

### 1. Templating (Jinja2)
The layout of the PDF is constructed using `Jinja2` HTML templates (`backend/templates/`). These templates use a specific, print-optimized CSS stylesheet that enforces "Boardroom" aesthetics (Times New Roman, 24px headers, specific page-break rules).

### 2. Data Injection
When a user requests a report, the FastAPI backend retrieves the latest, synchronized data from the Portfolio Cache. This JSON data is injected into the Jinja2 template, dynamically rendering the HTML.

### 3. Headless Rendering (Playwright)
The backend invokes a headless instance of the Chromium browser via `Playwright`.
*   Playwright opens the dynamically generated HTML.
*   It executes any embedded chart scripts specifically optimized for static rendering.
*   It applies the `@media print` CSS rules.
*   It captures the rendered DOM and converts it into a binary PDF stream.

### 4. Binary Delivery
The PDF binary is streamed directly back to the frontend client. The frontend utilizes a `Blob` object and a temporary `<a>` tag to force the browser to download the file seamlessly, without reloading the dashboard or navigating away from the current context.

---

## 🛡️ Resilience & Fallbacks

Report generation can fail if datasets are incomplete. The engine is built with safe fallbacks:
*   **Missing Data**: If a specific metric (e.g., Forecast Date) cannot be calculated, the Jinja2 template injects a safe fallback value (e.g., "Data Insufficient for Projection") rather than crashing the rendering engine.
*   **Timeouts**: The Playwright instance is wrapped in a timeout mechanism to prevent hung server processes if a render fails.
