# AI Insights Logic & Engineering

The autonomous intelligence capability of BuildIntel AI is driven by a sophisticated integration with Large Language Models (LLMs), specifically engineered to transition raw construction data into strategic directives.

---

## 🧠 The Agentic Engine

BuildIntel AI employs **Meta-Llama-3**, accessed via the Hugging Face Inference API. This model was selected for its strong reasoning capabilities and ability to process dense, numerical context windows.

### 1. Data Sanitization & Prompt Construction

The backend does not blindly send raw Excel data to the LLM. Instead, it executes a highly structured pre-processing routine:

1.  **Telemetry Aggregation**: The Pandas engine calculates the current KPI state (Total Tonnage, Delay Ratios, High-Risk Locations).
2.  **Context Formulation**: These numerical aggregates are injected into a rigid, system-level prompt template.
3.  **Role Definition**: The system prompt explicitly instructs the LLM to adopt the persona of a "Senior Construction Project Management Consultant."
4.  **Constraint Injection**: The prompt dictates the output format (e.g., bulleted lists, maximum word counts) to ensure the UI can render the response cleanly without breaking the dashboard layout.

### 2. The Logic Flow

```mermaid
sequenceDiagram
    participant UI as Command Center UI
    participant Backend as FastAPI Backend
    participant Engine as Pandas Engine
    participant LLM as Hugging Face (Llama-3)

    UI->>Backend: Request AI Insights
    Backend->>Engine: Retrieve Current Portfolio State
    Engine-->>Backend: Return JSON (KPIs, Delays, Locations)
    Backend->>Backend: Construct System Prompt + Data Payload
    Backend->>LLM: POST Request (API Key Auth)
    LLM-->>Backend: Return Generated Narrative
    Backend->>Backend: Parse & Sanitize Markdown Response
    Backend-->>UI: Deliver JSON Insight Object
    UI->>UI: Render in AI Insights Module
```

---

## 🎯 Strategic Directives vs. Descriptive Summaries

The AI is explicitly tuned to avoid simply restating the data. 

*   **Descriptive (Avoided)**: "There are 3 delayed projects."
*   **Prescriptive (Targeted)**: "The cluster of 3 delayed projects in Sector 4 represents a critical path risk. Immediate recommendation: Divert logistics resources from the completed Sector 2 nodes to stabilize the Sector 4 schedule."

### Handling API Latency & Failures

Because external LLM calls can introduce latency:
*   The UI implements asynchronous loading states (spinners/skeletons) while awaiting the payload.
*   If the Hugging Face API times out or fails, the backend intercepts the error and returns a predefined, graceful fallback message to the UI (e.g., "AI Engine currently processing high-volume telemetry. Please refer to visual analytics temporarily.") to prevent application crashes.
