import os
import sys
import asyncio
from dotenv import load_dotenv

# Load environment variables
# Look in the current directory (backend) or the root directory
load_dotenv(os.path.join(os.path.dirname(__file__), '.env')) # Local to backend
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env')) # Root directory

# Set ProactorEventLoopPolicy for Windows to support playwright subprocesses
# MUST BE DONE BEFORE ANY ASYNCIO CALLS
if sys.platform == 'win32':
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, RedirectResponse
from routes import router as api_router

app = FastAPI(title="BuildIntel AI – Agentic Construction Intelligence Platform")

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins for development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def add_cache_control_header(request, call_next):
    response = await call_next(request)
    # Force browser to never cache frontend assets
    response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"
    return response

# Ensure uploads directory exists
if not os.path.exists("uploads"):
    os.makedirs("uploads")

# Define frontend path once
frontend_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))

@app.get("/")
async def root():
    index_file = os.path.join(frontend_path, "index.html")
    return FileResponse(index_file)

# Include routes (API endpoints)
app.include_router(api_router)

# Serve all other frontend static assets
app.mount("/", StaticFiles(directory=frontend_path, html=True), name="frontend")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)