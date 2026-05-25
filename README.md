# BuildIntel AI: Enterprise Construction Intelligence Platform

![BuildIntel AI Logo](https://img.shields.io/badge/Enterprise-AI--Analytics-blueviolet?style=for-the-badge)
![Status](https://img.shields.io/badge/Status-Production--Ready-success?style=for-the-badge)
![Tech Stack](https://img.shields.io/badge/Stack-FastAPI%20|%20Playwright%20|%20LLM-blue?style=for-the-badge)

**BuildIntel AI** is an advanced, high-fidelity autonomous intelligence platform designed specifically for the construction and heavy engineering sectors. By translating fragmented, raw project data into boardroom-grade strategic insights, BuildIntel AI provides PMO Directors and Executive Leadership with an unparalleled "Command Center" for portfolio health, predictive risk mitigation, and automated reporting.

---

## 🌟 Key Features

*   **Executive Command Center**: A high-density dashboard providing real-time KPI telemetry and portfolio health indices.
*   **Multi-Vector Project Analytics**: Interactive visual analysis of project distribution, status maturity, and geographic concentration.
*   **Deep-Dive Project Drilldown**: Granular inspection of individual project nodes with historical risk tracking.
*   **Autonomous AI Insights**: LLM-driven strategic recommendations providing actionable directives based on dataset trends.
*   **Predictive Forecast & Planning**: S-Curve simulations and risk-adjusted completion projections.
*   **Intelligence Reports (Dossier Export)**: A professional PDF export engine that generates a 7-page, boardroom-grade "Strategic Dossier".
*   **Dynamic Dataset Ingestion**: Intelligent Excel/XLSX processing with automated column mapping and KPI normalization.
*   **Enterprise UI/UX**: A premium, boardroom-grade interface supporting both high-contrast Dark Mode and clean Light Mode.

---

## 🏗️ Technology Stack

| Technology | Role | Rationale |
| :--- | :--- | :--- |
| **Python 3.10+** | Logic Core | Industry standard for data-intensive AI applications. |
| **FastAPI** | API Gateway | High-performance, async-first web framework for rapid data delivery. |
| **Pandas / NumPy** | Analytics Engine | Robust data manipulation and complex statistical normalization. |
| **Playwright** | PDF Generation | Headless browser engine for pixel-perfect, boardroom-grade exports. |
| **Jinja2** | Templating | Flexible document structure for dynamic reporting modules. |
| **Hugging Face API**| LLM Provider | Access to Meta-Llama-3 for autonomous strategic narrative. |
| **Chart.js / Apex** | Visualizations | High-performance, interactive data visualization library. |
| **Vanilla HTML/CSS/JS**| Frontend UI | Maximum control over SaaS aesthetics without heavy framework overhead. |

---

## 📂 Project Structure

The repository has been restructured for enterprise scalability, clearly separating the application source code from extensive project documentation.

```text
buildintel-ai/
├── source-code/
│   └── buildintel-ai/
│       ├── backend/           # FastAPI application, logic, and PDF templates
│       ├── frontend/          # Vanilla web interface, CSS, and JS components
│       ├── data/              # Sample dataset files (Excel)
│       └── requirements.txt   # Python dependency list
├── documentation/         # Comprehensive platform manuals and architecture guides
│   ├── Project_Overview.md
│   ├── Installation_Guide.md
│   ├── User_Manual.md
│   ├── API_Documentation.md
│   ├── System_Architecture.md
│   ├── Dataset_Format.md
│   ├── AI_Insights_Logic.md
│   ├── Troubleshooting.md
│   └── screenshots/
├── README.md              # This file
├── requirements.txt       # Python dependency list
└── .gitignore             # Excludes venv, node_modules, cache, etc.
```

---

## 📥 Installation Commands

### 1. Clone & Set Up Environment

```bash
git clone https://github.com/Trivik-intern-chanakya-26/Buildintel-agentic-construction-intelligence.git
cd Buildintel-agentic-construction-intelligence
python -m venv venv

# Activate on Windows
.\venv\Scripts\activate

# Activate on macOS/Linux
source venv/bin/activate
```

### 2. Install Dependencies

```bash
cd source-code/buildintel-ai
pip install -r requirements.txt
playwright install chromium
```

### 3. Configure Environment

Copy the example `.env` file and input your Hugging Face API key to enable AI Insights.

```bash
cp .env.example source-code/.env
```

---

## 🚀 Usage Guide

### Starting the Server

The application must be launched from the backend directory to ensure relative paths for templates resolve correctly.

```bash
cd source-code/buildintel-ai/backend
python -m uvicorn main:app --reload --port 8001
```

> **Access the App:** Open your browser and navigate to **[http://localhost:8001](http://localhost:8001)**

### Platform User Journey

1.  **Data Ingestion**: Click the **Dataset** tab and upload the sample file (`source-code/buildintel-ai/data/Project status Az.xlsx`).
2.  **Telemetry Sync**: Watch the dashboard instantly transition from a "Cold State" to live analytics.
3.  **Intelligence Exploration**: Navigate through the **Analytics** and **Drilldown** views to identify bottlenecks.
4.  **AI Audit**: Access the **AI Insights** section to read autonomous strategic recommendations.
5.  **Dossier Generation**: Go to the **Intelligence Reports** section and click "Execute Strategic Dossier Audit" to download your boardroom-grade PDF.

---

## 📸 Screenshots

*(Images are illustrative placeholders demonstrating platform capabilities)*

### Executive Dashboard
![Executive Dashboard](documentation/screenshots/dashboard.png)

### Project Analytics
![Project Analytics](documentation/screenshots/analytics.png)

### Project Drilldown
![Project Drilldown](documentation/screenshots/drilldown.png)

### Risk Intelligence
![Risk Intelligence](documentation/screenshots/risk.png)

### AI Insights
![AI Insights](documentation/screenshots/ai-insights.png)

### Forecast & Planning
![Forecast & Planning](documentation/screenshots/forecast.png)

### Strategic Intelligence Report
![Strategic Intelligence Report](documentation/screenshots/report.png)

---

## 🔮 Future Scope

*   **ERP Real-Time Sync**: Direct API integration with enterprise systems like SAP, Oracle Primavera, and Microsoft Dynamics.
*   **Predictive Resource Re-Allocation**: AI-suggested logistics shifts to proactively neutralize bottlenecks before they manifest on the critical path.
*   **Collaborative Intelligence**: Multi-user annotations and a persistent "Strategy Board" sharing environment within the dashboard.
*   **Advanced LLM Agent**: Implementing "Chain-of-Thought" reasoning for deeper financial impact analysis and risk scoring.

---
© 2026 BuildIntel AI | **Intelligence for the Built Environment**
