# System Architecture

The BuildIntel AI platform utilizes a modular, "Hardened Enterprise" architecture. This design pattern prioritizes separation of concerns, ensuring high performance, stability, and logical isolation between data processing, intelligence generation, and user interface delivery.

---

## 🏗️ High-Level Architecture Diagram

```mermaid
graph TD
    %% Frontend Layer
    subgraph UI [Frontend Layer - Vanilla Architecture]
        A[Command Center Dashboard]
        B[Analytics & Drilldown Modules]
        C[Dataset Upload Interface]
        D[Report Download Trigger]
    end

    %% Backend Layer
    subgraph Core [Backend Core - FastAPI]
        E[API Router / Endpoints]
        F[Data Normalization Engine Pandas]
        G[Portfolio Cache Manager]
    end

    %% Intelligence & Export Layer
    subgraph Intelligence [Intelligence & Export Services]
        H[AI Narrative Engine Meta-Llama-3]
        I[PDF Export Engine Playwright + Jinja2]
    end

    %% External Systems
    subgraph External [External Interfaces]
        J[Hugging Face API]
    end

    %% Flow logic
    C -- "Uploads Data (multipart/form-data)" --> E
    E -- "Routes Payload" --> F
    F -- "Calculates KPIs" --> G
    A & B -- "Requests Telemetry" --> E
    G -- "Serves Cached Data" --> E
    
    E -- "Requests Insights" --> H
    H -- "API Call" --> J
    J -- "Returns Narrative" --> H
    H -- "Delivers Insights" --> E
    
    D -- "Requests PDF" --> I
    G -- "Supplies Context" --> I
    I -- "Renders & Streams Blob" --> E
```

---

## 🧩 Architectural Layers in Detail

### 1. Frontend (UI Layer)
The frontend deliberately avoids heavy, opinionated frameworks (like React or Angular) in favor of a highly optimized **Vanilla HTML/CSS/JS** architecture. 
*   **Rationale**: This ensures absolute zero-latency rendering of dense data visualizations, critical for executive dashboards. It provides maximum control over DOM manipulation and the custom "Boardroom" CSS design system.
*   **Communication**: The frontend communicates with the backend exclusively via asynchronous `fetch` calls to RESTful JSON endpoints.
*   **Charting**: Utilizes high-performance libraries (like Chart.js) integrated directly into the vanilla components.

### 2. Backend (Service Layer)
The core of the application is built on **FastAPI (Python)**.
*   **Rationale**: FastAPI is asynchronous by default, providing exceptional throughput for I/O bound operations (like API calls to LLMs or disk I/O for file uploads).
*   **Data Processing Engine**: Utilizes `Pandas` and `NumPy` (`data_processor.py`). This engine is responsible for ingesting raw XLSX/CSV files, normalizing column headers, executing complex statistical aggregations, and maintaining a localized "Portfolio Cache" to prevent redundant recalculations.
*   **Routing**: The `routes.py` file acts as the controller, mapping HTTP requests to internal service functions.

### 3. Intelligence Engine (AI Layer)
This subsystem handles the autonomous strategic analysis.
*   **Mechanism**: The backend sanitizes and structures the current portfolio telemetry into a highly specific prompt payload.
*   **External Integration**: This payload is transmitted via HTTP to the Hugging Face Inference API, specifically targeting the **Meta-Llama-3** model.
*   **Response Handling**: The resulting narrative is parsed and delivered back to the UI for display in the AI Insights module.

### 4. Reporting Infrastructure (Export Layer)
A heavily engineered, isolated pipeline designed specifically for generating the "Strategic Dossier."
*   **Mechanism**: When a report is requested, the backend bypasses the frontend visualization entirely to ensure stability. 
*   **Templating**: It injects the latest portfolio data into pre-defined **Jinja2** HTML templates.
*   **Rendering**: A headless **Playwright** chromium instance is spawned internally. Playwright renders the HTML/CSS with pixel-perfect precision and generates a binary PDF stream.
*   **Delivery**: The FastAPI server returns this binary stream directly to the frontend, which handles the file download without requiring a page refresh. This decoupled approach prevents "Strategic Dossier Generation Failed" errors caused by frontend syncing issues.
