from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
from data_processor import DataProcessor
from models import CleanedDataResponse, KPIResponse, ReportPayload, PortfolioOverview, RiskSummary, ForecastSummary, AIInsights
from services.pdf_generator import PDFGenerator
from services.narrative_service import NarrativeService
import os
import shutil
import numpy as np
import requests
import tempfile
from datetime import datetime

router = APIRouter()
processor = DataProcessor()
pdf_service = PDFGenerator()
narrative_service = NarrativeService()

# Constants
UPLOAD_DIR = "uploads"
HF_API_KEY = os.getenv("HF_API_KEY", "")

# Storage for the most recently uploaded file and precomputed cache
app_state = {
    "last_filename": None,
    "cache": {
        "df": None,
        "kpis": None,
        "summary_report": None,
        "projects_list": None,
        "narratives": None,
        "chart_explanations": None
    }
}

def update_cache(df):
    """Precompute all reporting assets once per dataset update."""
    print("[BACKEND] PRECOMPUTING reporting assets...")
    kpis = processor.get_kpis(df)
    summary_report = processor.generate_summary_report(df)
    
    projects_list = []
    if not df.empty:
        df_sorted = df.sort_values(by='normalized_status', ascending=False)
        for _, row in df_sorted.iterrows():
            projects_list.append({
                'name': str(row.get('project_name', 'Unnamed')),
                'status': str(row.get('normalized_status', 'N/A')).capitalize(),
                'tonnage': f"{row.get('total_tonnage', 0):,.0f}",
                'done': f"{row.get('production_done', 0):,.0f}",
                'health': "High" if row.get('normalized_status') == 'completed' else "Stable",
                'completion': round((row.get('production_done', 0) / row.get('total_tonnage', 1)) * 100, 1) if row.get('total_tonnage', 0) > 0 else 0
            })
            
    narratives = {
        "summary": narrative_service.generate_executive_summary(kpis),
        "portfolio": narrative_service.generate_portfolio_intelligence(kpis),
        "health": narrative_service.generate_operational_health_audit(kpis),
        "risk": narrative_service.generate_risk_narrative(kpis),
        "recovery": narrative_service.generate_recovery_recommendations(kpis),
        "outlook": narrative_service.generate_strategic_outlook(kpis),
        "conclusion": narrative_service.generate_executive_conclusion(kpis)
    }
    
    app_state["cache"] = {
        "df": df,
        "kpis": kpis,
        "summary_report": summary_report,
        "projects_list": projects_list,
        "narratives": narratives,
        "chart_explanations": narrative_service.generate_chart_explanations()
    }
    print("[BACKEND] CACHE WARMED: All assets ready for instant export.")

@router.post("/ai-insights")
async def ai_insights(data: dict):
    """Proxy AI requests to Hugging Face Router API (OpenAI Compatible)."""
    prompt = data.get("prompt", "")
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt is required")
    try:
        response = requests.post(
            "https://router.huggingface.co/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {HF_API_KEY}",
                "Content-Type": "application/json"
            },
            json={
                "model": "meta-llama/Meta-Llama-3-8B-Instruct",
                "messages": [{"role": "user", "content": prompt}],
                "max_tokens": 300,
                "temperature": 0.3
            },
            timeout=15
        )
        response.raise_for_status()
        result = response.json()
        content = result['choices'][0]['message']['content']
        return {"generated_text": content}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI connection error: {str(e)}")

@router.post("/reset")
async def reset_data():
    app_state["last_filename"] = None
    app_state["cache"] = {k: None for k in app_state["cache"]}
    return {"status": "reset done"}

@router.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    """Upload Excel file to server."""
    if not file.filename.endswith(('.xlsx', '.xls')):
        raise HTTPException(status_code=400, detail="Only Excel files are allowed")
    
    file_path = os.path.join(UPLOAD_DIR, file.filename)
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    
    app_state["last_filename"] = file.filename
    # Warm cache immediately on upload
    df = processor.clean_dataset(file_path)
    update_cache(df)
    
    return {"filename": file.filename, "status": "success"}

@router.get("/process", response_model=CleanedDataResponse)
async def process_data(filename: str = None):
    """Clean dataset and return structured JSON + Summary Report."""
    fname = filename or app_state["last_filename"]
    if not fname:
        raise HTTPException(status_code=400, detail="No file uploaded yet")
    
    file_path = os.path.join(UPLOAD_DIR, fname)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File not found")
    
    try:
        df = processor.clean_dataset(file_path)
        # Ensure cache is updated if process is called explicitly
        if app_state["cache"]["df"] is None or len(df) != len(app_state["cache"]["df"]):
            update_cache(df)
            
        rows_cleaned = df.replace([np.nan, np.inf, -np.inf], 0).to_dict(orient="records")
        for row in rows_cleaned:
            for k, v in row.items():
                if hasattr(v, 'item'): row[k] = v.item()
        
        return {
            "columns": df.columns.tolist(),
            "rows": rows_cleaned,
            "summary_report": app_state["cache"]["summary_report"],
            "total_count": len(df)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Processing error: {str(e)}")

@router.get("/kpi", response_model=KPIResponse)
async def get_kpis(filename: str = None):
    """Get summary KPIs for the uploaded file."""
    if app_state["cache"]["kpis"]:
        return app_state["cache"]["kpis"]
        
    fname = filename or app_state["last_filename"]
    if not fname:
        raise HTTPException(status_code=400, detail="No file uploaded yet")
    
    file_path = os.path.join(UPLOAD_DIR, fname)
    df = processor.clean_dataset(file_path)
    update_cache(df)
    return app_state["cache"]["kpis"]

from fastapi import APIRouter, UploadFile, File, HTTPException, Body

@router.post("/api/reports/master-dossier")
async def generate_master_dossier(payload: dict = Body(default={})):
    """Download UNIFIED EXECUTIVE INTELLIGENCE DOSSIER PDF with dashboard synchronization."""
    try:
        selected_project = payload.get("selected_project")
        ai_insights = payload.get("ai_insights")
        print(f"[BACKEND] DOSSIER START: Project='{selected_project}', AI={bool(ai_insights)}")
        return await download_report(report_type='executive', selected_project=selected_project, ai_insights=ai_insights)
    except Exception as e:
        import traceback
        print(f"[BACKEND] FATAL DOSSIER ERROR: {str(e)}")
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Dossier Failure: {str(e)}")

def normalize_report_context(context):
    """Ensure all required keys for master_dossier.html exist to prevent UndefinedError."""
    defaults = {
        'date': datetime.now().strftime("%B %d, %Y"),
        'timestamp': datetime.now().strftime("%Y%m%d-%H%M%S"),
        'version': "v3.2.5-HARDENED",
        'classification': "BOARDROOM CONFIDENTIAL",
        'region': "Global Strategic Portfolio",
        'confidence': 94.0,
        'risk_temp': 12.0,
        'kpis': {
            'total_projects': 0, 'completed': 0, 'ongoing': 0, 'delayed': 0,
            'high_risk': 0, 'total_planned_tonnage': 0.0, 'production_done': 0.0,
            'remaining_workload': 0.0, 'completion_rate': 0.0, 'health_index': 100.0,
            'delayed_pct': 0.0
        },
        'forecast': {'baseline_completion': 0, 'risk_completion': 0, 'optimistic_completion': 0},
        'summary_report': [],
        'drilldown_project': None,
        'ai_insights_sync': None,
        'chart_explanations': {},
        'section_summary': {},
        'section_portfolio': {},
        'section_health': {},
        'section_risk': {},
        'section_forecast': {},
        'recommendations': [],
        'strategic_outlook': "",
        'conclusion': ""
    }
    
    # Deep merge defaults
    for key, val in defaults.items():
        if key not in context:
            context[key] = val
        elif isinstance(val, dict) and isinstance(context[key], dict):
            for subkey, subval in val.items():
                if subkey not in context[key]:
                    context[key][subkey] = subval
    return context

@router.get("/download-report")
async def download_report(filename: str = None, report_type: str = 'executive', selected_project: str = None, ai_insights: dict = None):
    """Optimized Report Assembly Flow (Sub-3s target)"""
    print(f"\n[BACKEND] EXPORT START: {report_type.upper()}")
    
    try:
        # 1. RETRIEVE CACHED ASSETS
        cache = app_state["cache"]
        if cache["df"] is None:
            print("[BACKEND] Cache cold. Initializing baseline...")
            df = processor.clean_dataset(None)
            update_cache(df)
            cache = app_state["cache"]

        kpis = cache.get("kpis") or {}
        narratives = cache.get("narratives") or {}
        summary_report = cache.get("summary_report") or []
        projects_list = cache.get("projects_list") or []
        chart_exps = cache.get("chart_explanations") or {}
        
        # 2. ASSEMBLE RAW CONTEXT
        forecast_data = {'baseline_completion': 240, 'risk_completion': 275, 'optimistic_completion': 220}
        
        raw_context = {
            'date': datetime.now().strftime("%B %d, %Y | %H:%M"),
            'timestamp': datetime.now().strftime("%Y%m%d-%H%M%S"),
            'confidence': kpis.get('confidence_index', 94.0),
            'risk_temp': kpis.get('risk_temperature', 12.0),
            'kpis': kpis,
            'forecast': forecast_data,
            'summary_report': summary_report,
            'drilldown_project': None, # Populated below if match found
            'ai_insights_sync': ai_insights,
            'chart_explanations': chart_exps,
            'section_summary': narratives.get("summary", {}),
            'section_portfolio': narratives.get("portfolio", {}),
            'section_health': narratives.get("health", {}),
            'section_risk': narratives.get("risk", {}),
            'section_forecast': narrative_service.generate_forecast_commentary(forecast_data),
            'recommendations': narratives.get("recovery", []),
            'strategic_outlook': narratives.get("outlook", ""),
            'conclusion': narratives.get("conclusion", "")
        }

        # 3. PROJECT DRILLDOWN LOOKUP
        if selected_project and cache["df"] is not None:
            df_cache = cache["df"]
            if 'project_name' in df_cache.columns:
                match = df_cache[df_cache['project_name'].astype(str).str.lower() == str(selected_project).lower()]
                if not match.empty:
                    row = match.iloc[0]
                    raw_context['drilldown_project'] = {
                        'name': str(row.get('project_name')),
                        'status': str(row.get('normalized_status', 'N/A')).capitalize(),
                        'tonnage': f"{row.get('total_tonnage', 0):,.0f}",
                        'done': f"{row.get('production_done', 0):,.0f}",
                        'balance': f"{row.get('balance', 0):,.0f}",
                        'completion': round((row.get('production_done', 0) / row.get('total_tonnage', 1)) * 100, 1) if row.get('total_tonnage', 0) > 0 else 0,
                        'location': str(row.get('location', 'N/A')),
                        'obs': f"Project {row.get('project_name')} is currently {row.get('normalized_status')}."
                    }

        # 4. NORMALIZE & HARDEN CONTEXT
        context = normalize_report_context(raw_context)

        # 5. GENERATE PDF
        fd, temp_path = tempfile.mkstemp(suffix=".pdf")
        os.close(fd)
        
        print(f"[BACKEND] Invoking Rendering Engine (Isolated Pipeline)...")
        render_start = datetime.now()
        success = await pdf_service.generate_pdf(context, temp_path, report_type='executive', projects=projects_list)
        render_time = (datetime.now() - render_start).total_seconds()
        
        if not success or not os.path.exists(temp_path) or os.path.getsize(temp_path) == 0:
            print(f"[BACKEND] RENDER FAILED after {render_time:.2f}s")
            raise Exception("PDF Engine failed to produce a valid document buffer.")

        print(f"[BACKEND] EXPORT SUCCESS: {temp_path} ({os.path.getsize(temp_path)} bytes) in {render_time:.2f}s")
        
        headers = {
            "Content-Disposition": f"attachment; filename=BuildIntel_EXECUTIVE_Dossier_{datetime.now().strftime('%H%M%S')}.pdf",
            "Cache-Control": "no-cache, no-store, must-revalidate",
            "Pragma": "no-cache",
            "Expires": "0"
        }
        
        return FileResponse(
            path=temp_path, 
            media_type="application/pdf",
            headers=headers
        )
        
    except Exception as e:
        import traceback
        print(f"[BACKEND] CRITICAL EXPORT FAILURE: {str(e)}")
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=str(e))
