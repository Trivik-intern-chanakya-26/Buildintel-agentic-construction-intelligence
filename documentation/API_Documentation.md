# API Documentation

The BuildIntel AI backend is powered by FastAPI, exposing a suite of RESTful endpoints. These endpoints handle data ingestion, provide synchronized telemetry to the frontend, trigger AI generation, and serve binary files for report downloads.

---

## 📡 Base Configuration

*   **Default Local URL**: `http://localhost:8001`
*   **API Prefix**: `/api/v1` (if configured), otherwise endpoints reside at the root `/`.
*   **Content-Type**: Primarily `application/json`, except for file uploads (`multipart/form-data`) and report downloads (`application/pdf`).

---

## 🚀 Core Endpoints

### 1. Dataset Ingestion

*   **Endpoint**: `/upload-dataset`
*   **Method**: `POST`
*   **Description**: Receives the raw Excel (`.xlsx`) or CSV file, processes the data, normalizes columns, and initializes the backend Portfolio Cache.
*   **Request Payload**: `multipart/form-data`
    *   `file`: The dataset file binary.
*   **Response (Success - 200 OK)**:
    ```json
    {
      "status": "success",
      "message": "Dataset processed and initialized successfully.",
      "record_count": 142
    }
    ```

### 2. Portfolio Telemetry (Dashboard Data)

*   **Endpoint**: `/get-dashboard-data` (or similar endpoint)
*   **Method**: `GET`
*   **Description**: Retrieves the calculated Key Performance Indicators (KPIs) and aggregate statistics required to render the Command Center.
*   **Response (Success - 200 OK)**:
    ```json
    {
      "total_projects": 45,
      "total_tonnage": 12500,
      "delayed_nodes": 3,
      "health_index": "88%",
      "recent_updates": [...]
    }
    ```

### 3. Project Analytics & Drilldown

*   **Endpoint**: `/get-project-details/{project_id}`
*   **Method**: `GET`
*   **Description**: Fetches granular data for a specific project node, used to populate the Drilldown view.
*   **Path Parameter**: `project_id` (String) - The unique identifier of the project.
*   **Response (Success - 200 OK)**:
    ```json
    {
      "project_name": "Module A-01",
      "status": "Delayed",
      "tonnage_balance": 150,
      "risk_factors": ["Logistics bottleneck at Port C"],
      "history": [...]
    }
    ```

### 4. AI Strategic Insights

*   **Endpoint**: `/generate-insights`
*   **Method**: `POST` (or `GET`)
*   **Description**: Triggers the AI Narrative Engine. The backend formulates a prompt based on current cached data and queries the Hugging Face API.
*   **Response (Success - 200 OK)**:
    ```json
    {
      "executive_summary": "Overall portfolio health is stable, but a localized delay cluster is forming...",
      "strategic_directives": [
        "Reallocate resource pool B to Module A-01.",
        "Audit logistics flow for Region 3."
      ]
    }
    ```

### 5. Report Generation (PDF Download)

*   **Endpoint**: `/generate-report/{report_type}`
*   **Method**: `GET`
*   **Description**: Initiates the Playwright engine to generate a specific PDF dossier and streams the binary file back to the client.
*   **Path Parameter**: `report_type` (String) - e.g., `master`, `executive`, `risk`, `strategy`.
*   **Response (Success - 200 OK)**:
    *   **Headers**: `Content-Disposition: attachment; filename="BuildIntel_Strategic_Dossier.pdf"`
    *   **Body**: Binary PDF stream.
*   **Error Handling**: If data is missing or Playwright fails, returns a `500 Internal Server Error` with a descriptive JSON message, preventing frontend crashes.
