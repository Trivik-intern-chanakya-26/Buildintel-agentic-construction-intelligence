# Installation Guide

This guide provides detailed instructions for setting up the BuildIntel AI platform in a local or development environment. The application utilizes a Python/FastAPI backend and a vanilla web frontend.

---

## 📋 Prerequisites

Before beginning the installation, ensure your system meets the following requirements:

*   **Operating System**: Windows 10/11, macOS (Intel/M-series), or modern Linux distribution.
*   **Python**: Version 3.10 or higher.
*   **Git**: For version control and repository cloning.
*   **Node.js & npm** (Optional): Only required if you plan to introduce advanced frontend build tools in the future (the current vanilla architecture does not require it).
*   **Browser**: A modern web browser (Chrome, Edge, Firefox, or Safari).

---

## 📥 Step 1: Clone the Repository

Begin by cloning the enterprise repository to your local machine. Open your terminal or command prompt and execute:

```bash
git clone https://github.com/Trivik-intern-chanakya-26/Buildintel-agentic-construction-intelligence.git
cd Buildintel-agentic-construction-intelligence
```

---

## 🏗️ Step 2: Environment Configuration

BuildIntel AI relies on isolated virtual environments to manage dependencies cleanly and avoid system-level conflicts.

### Create the Virtual Environment

Run the following command in the root of the project:

```bash
python -m venv venv
```

### Activate the Virtual Environment

*   **Windows (PowerShell)**:
    ```powershell
    .\venv\Scripts\activate
    ```
*   **Windows (Command Prompt)**:
    ```cmd
    venv\Scripts\activate.bat
    ```
*   **macOS / Linux**:
    ```bash
    source venv/bin/activate
    ```

*You should see `(venv)` appear at the beginning of your terminal prompt, indicating successful activation.*

---

## 📦 Step 3: Install Backend Dependencies

With the virtual environment active, navigate to the source directory and install the required Python packages. 

```bash
cd source-code/buildintel-ai
pip install -r requirements.txt
```

> [!IMPORTANT]
> **Playwright Installation**
> BuildIntel AI uses Playwright for high-fidelity PDF report generation. You must install the Playwright browsers after installing the Python package.
> ```bash
> playwright install chromium
> ```

---

## 🔐 Step 4: Environment Variables Setup

BuildIntel AI requires specific environment variables, particularly for the AI narrative engine.

1.  Copy the provided `.env.example` file to create your local `.env` file in the `source-code/buildintel-ai/` directory.
    ```bash
    cp .env.example .env
    ```
2.  Open `.env` in your text editor and configure the necessary keys:
    *   **HUGGINGFACE_API_KEY**: Required for connecting to the Meta-Llama-3 model.
    *   **ENVIRONMENT**: Set to `development` or `production`.
    *   **PORT**: Default is `8001`.

---

## 🚀 Step 5: Launching the Application

The BuildIntel AI backend serves both the API endpoints and the frontend assets.

1.  Ensure you are in the `source-code/buildintel-ai/backend` directory.
2.  Start the FastAPI server using Uvicorn:

```bash
cd backend
python -m uvicorn main:app --reload --port 8001
```

> [!TIP]
> **Accessing the Platform**
> Once the server initializes, you will see a message indicating the application is running. Open your web browser and navigate to:
> **http://localhost:8001**

---

## 🛠️ Step 6: VS Code Integrated Workflow (Alternative)

If you prefer using Visual Studio Code as your IDE:

1.  Open the project root folder in VS Code.
2.  Open the integrated terminal (`Ctrl` + `~`).
3.  Activate the virtual environment: `.\venv\Scripts\activate` (Windows).
4.  Navigate to the backend: `cd source-code/buildintel-ai/backend`
5.  Launch the server: `python -m uvicorn main:app --reload --port 8001`

---

## ✅ Verification

To verify the installation was successful:
1.  Navigate to `http://localhost:8001`. You should see the premium "Command Center" dashboard.
2.  Click the **Dataset** tab and upload the sample file located at `source-code/buildintel-ai/data/Project status Az.xlsx`.
3.  Confirm that the dashboard populates with telemetry data, indicating successful API communication and data processing.
