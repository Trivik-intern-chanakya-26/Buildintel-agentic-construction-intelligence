# Dataset Format & Guidelines

To leverage the full capabilities of the BuildIntel AI platform, datasets must be formatted according to specific structural requirements. The internal Pandas engine (`data_processor.py`) utilizes these structures to normalize data, calculate KPIs, and feed the AI Narrative Engine.

---

## 📄 Supported File Types

*   **Excel Spreadsheets**: `.xlsx` (Recommended)
*   **Comma Separated Values**: `.csv`

---

## 📊 Required Columns and Formatting

While the data processor contains fuzzy-matching logic to map similar column headers, strict adherence to the following schema guarantees zero-error ingestion.

| Column Header | Data Type | Description | Example |
| :--- | :--- | :--- | :--- |
| **Project Name** | String | The unique identifier or name of the project node. | `Module A-01` |
| **Location** | String | Geographic region, site area, or specific facility. | `Sector 4, North Block` |
| **Status** | Categorical | The current phase or condition of the project. | `In Progress`, `Delayed`, `Completed` |
| **Tonnage** | Numeric (Float) | The primary unit of measurement (e.g., steel weight, material volume). | `1450.50` |
| **Start Date** | Date | The official baseline commencement date (Format: YYYY-MM-DD or MM/DD/YYYY). | `2025-01-15` |
| **Target Date** | Date | The expected completion date. | `2025-08-30` |

---

## ⚙️ Data Validations & Normalization Logic

When a file is uploaded, the backend executes the following validation sequence:

1.  **Header Sanitization**: Converts all headers to lowercase, strips trailing/leading whitespaces, and replaces internal spaces with underscores (e.g., `Project Name` becomes `project_name`).
2.  **Type Casting**: 
    *   Forces `Tonnage` to numeric. Invalid text entries (e.g., "N/A", "TBD") are coerced to `NaN` and subsequently handled as `0.0` to prevent math errors during aggregation.
    *   Parses date columns utilizing `pd.to_datetime()`, handling multiple regional date formats.
3.  **Status Standardization**: Maps various raw status inputs to the platform's internal taxonomy:
    *   *Raw*: "done", "finished", "100%" -> *Mapped*: `Completed`
    *   *Raw*: "behind", "stuck", "hold" -> *Mapped*: `Delayed`
4.  **Null Value Handling**: Missing critical identifiers (like `Project Name`) result in the row being dropped from active KPI calculations to prevent data corruption, while logging a warning in the backend console.

---

## 🚫 Common Upload Errors

*   **"Empty Dataset"**: Ensure the first sheet of the Excel file contains the data. The processor defaults to `sheet_name=0`.
*   **"Missing Critical Columns"**: If the processor cannot map an uploaded column to `Project Name` or `Tonnage`, the ingestion will fail. Review your headers.
*   **Corrupted Date Formats**: Avoid mixing European (DD/MM) and US (MM/DD) date formats in the same column.
