# Troubleshooting Guide

This guide addresses common issues encountered when deploying, configuring, or operating the BuildIntel AI platform.

---

## 🔌 1. Server Startup Issues

### Problem: `ModuleNotFoundError` when starting the server
**Symptom**: Running `python -m uvicorn main:app` results in an error stating a module (like `fastapi` or `pandas`) cannot be found.
**Root Cause**: The virtual environment is either not activated, or the dependencies were not installed correctly.
**Resolution**:
1. Ensure your terminal prompt shows `(venv)`. If not, activate it: `.\venv\Scripts\activate` (Windows) or `source venv/bin/activate` (Mac/Linux).
2. Re-run the installation command: `pip install -r requirements.txt`.

### Problem: Port 8001 is already in use
**Symptom**: Uvicorn fails to start, citing "address already in use" or "socket error".
**Root Cause**: Another application (or a previous instance of BuildIntel AI) is currently running on port 8001.
**Resolution**:
1. Identify and terminate the process using port 8001.
2. *Alternative*: Start Uvicorn on a different port by modifying the command: `python -m uvicorn main:app --reload --port 8002`.

---

## 📊 2. Dataset Ingestion Failures

### Problem: Dashboard remains empty after upload
**Symptom**: The dataset uploads successfully, but the dashboard widgets display "0" or "No Data".
**Root Cause**: The uploaded dataset does not conform to the required schema, missing critical columns like `Project Name` or `Tonnage`.
**Resolution**:
1. Review the `Dataset_Format.md` documentation.
2. Ensure the first sheet of your Excel file contains the target data.
3. Check the backend terminal console for specific Pandas validation errors (e.g., "KeyError: 'project_name'").

---

## 🤖 3. AI Insights Connection Errors

### Problem: AI Insights module displays an error message
**Symptom**: Clicking the AI Insights tab results in a "Generation Failed" or "API Connection Error" message.
**Root Cause**: The backend cannot authenticate with the Hugging Face API, or the model is currently unavailable.
**Resolution**:
1. Verify that your `.env` file exists in the `backend` directory.
2. Ensure the `HUGGINGFACE_API_KEY` is correctly populated without quotes or trailing spaces.
3. Verify your machine has an active internet connection to reach external APIs.

---

## 📄 4. PDF Report Generation Failures

### Problem: "Strategic Dossier Generation Failed"
**Symptom**: Clicking the report download button triggers a brief loading state, followed by an error notification.
**Root Cause**: Playwright failed to render the PDF, often because the Playwright browsers were never installed, or a required data metric crashed the Jinja2 template.
**Resolution**:
1. **Critical Step**: Ensure you ran `playwright install chromium` within your active virtual environment.
2. Check the backend terminal for Jinja2 template errors. If a dataset is missing a column required by the template (and a fallback isn't configured), the render will fail.

---

## 🖥️ 5. UI/UX Display Glitches

### Problem: Charts are not rendering or overlapping
**Symptom**: The S-Curve or Donut charts appear squished or fail to load completely.
**Root Cause**: Browser caching issues or window resize events firing before the DOM is fully loaded.
**Resolution**:
1. Perform a hard refresh of your browser (`Ctrl` + `F5` or `Cmd` + `Shift` + `R`).
2. Ensure you are using a modern browser (Chrome, Edge, or Safari). The vanilla CSS architecture utilizes modern Grid/Flexbox properties that may fail on legacy browsers.
