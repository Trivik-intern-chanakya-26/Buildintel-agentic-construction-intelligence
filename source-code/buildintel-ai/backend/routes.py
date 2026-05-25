from fastapi import APIRouter, UploadFile, File, HTTPException, BackgroundTasks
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

# API Key handling
HF_API_KEY = os.getenv("HF_API_KEY", "")
if not HF_API_KEY:
    print("[WARNING] HF_API_KEY not found in environment variables.")

# Storage for the most recently uploaded file and precomputed cache
app_state = {
    "last_filename": None,
    "cache": {
        "df": None,
        "kpis": None,
        "summary_report": None,
        "projects_list": None,
        "narratives": None,
        "chart_explanations": None,
        "ai_insights": None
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
                'balance': f"{row.get('balance', 0):,.0f}",
                'health': "High" if row.get('normalized_status') == 'completed' else "Stable",
                'completion': round((row.get('production_done', 0) / row.get('total_tonnage', 1)) * 100, 1) if row.get('total_tonnage', 0) > 0 else 0,
                'location': str(row.get('location', row.get('Location', 'Global')))
            })
            
    narratives = {
        "summary": narrative_service.generate_executive_summary(kpis, projects_list),
        "portfolio": narrative_service.generate_portfolio_intelligence(kpis, projects_list),
        "health": narrative_service.generate_operational_health_audit(kpis, projects_list),
        "risk": narrative_service.generate_risk_narrative(kpis, projects_list),
        "recovery": narrative_service.generate_recovery_recommendations(kpis, projects_list),
        "outlook": narrative_service.generate_strategic_outlook(kpis, projects_list),
        "conclusion": narrative_service.generate_executive_conclusion(kpis, projects_list)
    }
    
    app_state["cache"] = {
        "df": df,
        "kpis": kpis,
        "summary_report": summary_report,
        "projects_list": projects_list,
        "narratives": narratives,
        "chart_explanations": narrative_service.generate_chart_explanations(kpis, projects_list),
        "ai_insights": None
    }
    print("[BACKEND] CACHE WARMED: All assets ready for instant export.")

@router.post("/ai-insights")
async def ai_insights(data: dict):
    """Proxy AI requests to Hugging Face Router API with robust error handling and backend fallback."""
    prompt = data.get("prompt", "")
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt is required")
    
    if not HF_API_KEY:
        print("[WARNING] HF_API_KEY is missing. Using backend default dataset-grounded fallback.")
        cache = app_state["cache"]
        kpis = cache.get("kpis") or {}
        fallback_res = narrative_service.generate_default_ai_insights(kpis)
        app_state["cache"]["ai_insights"] = fallback_res
        return fallback_res

    try:
        print(f"[BACKEND] Sending request to AI Router...")
        response = requests.post(
            "https://router.huggingface.co/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {HF_API_KEY}",
                "Content-Type": "application/json"
            },
            json={
                "model": "meta-llama/Meta-Llama-3-8B-Instruct",
                "messages": [{"role": "user", "content": prompt}],
                "max_tokens": 800, # Increased for higher quality responses
                "temperature": 0.4  # Slightly higher for more professional variety
            },
            timeout=25 # Increased timeout for larger datasets
        )
        
        if response.status_code != 200:
            error_detail = response.text
            try:
                error_detail = response.json().get("error", {}).get("message", response.text)
            except:
                pass
            print(f"[ERROR] AI Router returned status {response.status_code}: {error_detail}")
            raise Exception(f"AI Engine Error: {error_detail}")

        result = response.json()
        if 'choices' not in result or not result['choices']:
            print(f"[ERROR] Unexpected AI response format: {result}")
            raise Exception("AI Engine returned an unexpected response format.")
            
        content = result['choices'][0]['message']['content']
        print(f"[BACKEND] AI Response received successfully ({len(content)} chars)")
        
        # Parse for structured response
        summary = ""
        recs = []
        
        try:
            if "[EXECUTIVE_SUMMARY]" in content and "[STRATEGIC_RECOMMENDATIONS]" in content:
                parts = content.split("[STRATEGIC_RECOMMENDATIONS]")
                summary = parts[0].replace("[EXECUTIVE_SUMMARY]", "").strip()
                recs_raw = parts[1].strip().split("\n")
                recs = [r.strip().replace("- ", "").replace("• ", "") for r in recs_raw if len(r.strip()) > 10]
            else:
                summary = content[:200] + "..."
                recs = ["Analysis pending structural validation."]
        except Exception as parse_err:
            print(f"[WARNING] AI Parsing failed: {parse_err}")
            summary = content[:200]
            recs = ["Detailed recommendations available in generated text."]

        res = {
            "generated_text": content,
            "summary": summary,
            "recommendations": recs
        }
        app_state["cache"]["ai_insights"] = res
        return res

    except Exception as e:
        print(f"[WARNING] AI Insights Failure, falling back to local dataset-grounded generation: {str(e)}")
        cache = app_state["cache"]
        kpis = cache.get("kpis") or {}
        fallback_res = narrative_service.generate_default_ai_insights(kpis)
        app_state["cache"]["ai_insights"] = fallback_res
        return fallback_res

@router.post("/reset")
async def reset_data():
    app_state["last_filename"] = None
    app_state["cache"] = {k: None for k in app_state["cache"]}
    
    # Fully purge the uploads folder so auto-load never triggers
    try:
        for f in os.listdir(UPLOAD_DIR):
            file_path = os.path.join(UPLOAD_DIR, f)
            if os.path.isfile(file_path):
                os.unlink(file_path)
    except Exception as e:
        print(f"[ERROR] Failed to clear uploads: {e}")
        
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

@router.get("/intelligence-data")
async def get_intelligence_data():
    """Retrieve precalculated narratives, advanced metrics, and chart explanations from cache."""
    cache = app_state["cache"]
    if not cache or cache["kpis"] is None:
        fname = app_state["last_filename"]
        if not fname:
            files = [f for f in os.listdir(UPLOAD_DIR) if f.endswith(('.xlsx', '.xls'))]
            if files:
                latest_file = max([os.path.join(UPLOAD_DIR, f) for f in files], key=os.path.getctime)
                app_state["last_filename"] = os.path.basename(latest_file)
                fname = app_state["last_filename"]
        if fname:
            file_path = os.path.join(UPLOAD_DIR, fname)
            df = processor.clean_dataset(file_path)
            update_cache(df)
            cache = app_state["cache"]
        else:
            raise HTTPException(status_code=400, detail="No dataset loaded. Please upload a dataset.")

    advanced_metrics = narrative_service.calculate_advanced_metrics(cache["kpis"])

    return {
        "kpis": cache["kpis"],
        "narratives": cache["narratives"],
        "chart_explanations": cache["chart_explanations"],
        "advanced_metrics": advanced_metrics,
        "summary_report": cache["summary_report"]
    }

from fastapi import APIRouter, UploadFile, File, HTTPException, Body

@router.post("/generate-report")
async def generate_report_endpoint(payload: dict = Body(default={}), background_tasks: BackgroundTasks = None):
    """Download UNIFIED EXECUTIVE INTELLIGENCE DOSSIER PDF."""
    try:
        selected_project = payload.get("selected_project")
        ai_insights = payload.get("ai_insights")
        
        print(f"\n[BACKEND] PDF GENERATION REQUEST RECEIVED")
        print(f"[BACKEND] Project Context: {selected_project}")
        print(f"[BACKEND] AI Intelligence Present: {bool(ai_insights)}")
        
        # Ensure we have a dataset to work with
        if app_state["last_filename"] is None and app_state["cache"]["df"] is None:
            print("[BACKEND] No dataset found. Attempting to load last known good state...")
            # Fallback to scanning uploads directory if cache is empty
            files = [f for f in os.listdir(UPLOAD_DIR) if f.endswith(('.xlsx', '.xls'))]
            if files:
                latest_file = max([os.path.join(UPLOAD_DIR, f) for f in files], key=os.path.getctime)
                app_state["last_filename"] = os.path.basename(latest_file)
                df = processor.clean_dataset(latest_file)
                update_cache(df)
            else:
                print("[BACKEND] No dataset available in uploads.")

        return await download_report(report_type='executive', selected_project=selected_project, ai_insights=ai_insights, background_tasks=background_tasks)
    
    except Exception as e:
        import traceback
        print(f"[BACKEND] !!! PDF GENERATION FATAL ERROR: {str(e)}")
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
            'total_projects': 0, 'completed': 0, 'ongoing': 0, 'delayed': 0, 'yet_to_start': 0,
            'high_risk': 0, 'total_planned_tonnage': 0.0, 'production_done': 0.0,
            'remaining_workload': 0.0, 'completion_rate': 0.0, 'health_index': 100.0,
            'delayed_pct': 0.0, 'execution_drift': 0.0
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
        'conclusion': "",
        'top_risks': [],
        'top_workload': []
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
async def download_report(filename: str = None, report_type: str = 'executive', selected_project: str = None, ai_insights: dict = None, background_tasks: BackgroundTasks = None):
    """Optimized Report Assembly Flow"""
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
        
        # Resolve AI Insights
        resolved_ai_insights = ai_insights
        if not resolved_ai_insights:
            resolved_ai_insights = cache.get("ai_insights")
            
        if not resolved_ai_insights or not isinstance(resolved_ai_insights, dict) or not resolved_ai_insights.get("generated_text"):
            print("[BACKEND] AI Insights missing or incomplete. Generating default dataset-grounded insights...")
            resolved_ai_insights = narrative_service.generate_default_ai_insights(kpis)
            cache["ai_insights"] = resolved_ai_insights
        
        # Calculate dynamic forecast based on KPIs
        remaining = kpis.get('remaining_workload', 0)
        done = kpis.get('production_done', 1) or 1 # avoid div zero
        # Assumed 100 days passed for fake baseline velocity (just an estimation for realism)
        velocity_per_day = done / 100 if done > 0 else 10
        baseline_days = int(remaining / velocity_per_day) if velocity_per_day > 0 else 0
        
        forecast_data = {
            'baseline_completion': max(10, baseline_days), 
            'risk_completion': max(15, int(baseline_days * 1.25)), 
            'optimistic_completion': max(5, int(baseline_days * 0.85))
        }

        # Calculate Top Risk Locations / Delayed Projects
        top_risks = [p for p in projects_list if p['status'].lower() == 'delayed']
        top_risks = sorted(top_risks, key=lambda x: float(str(x['balance']).replace(',', '')) if 'balance' in x else 0, reverse=True)[:5]

        # Calculate Workload Concentration
        top_workload = sorted(projects_list, key=lambda x: float(str(x['tonnage']).replace(',', '')), reverse=True)[:5]
        
        # 2. ASSEMBLE RAW CONTEXT
        raw_context = {
            'date': datetime.now().strftime("%B %d, %Y | %H:%M"),
            'timestamp': datetime.now().strftime("%Y%m%d-%H%M%S"),
            'confidence': kpis.get('confidence_index', 94.0),
            'risk_temp': kpis.get('risk_temperature', 12.0),
            'kpis': kpis,
            'forecast': forecast_data,
            'summary_report': summary_report,
            'drilldown_project': None, # Populated below if match found
            'ai_insights_sync': resolved_ai_insights,
            'chart_explanations': chart_exps,
            'section_summary': narratives.get("summary", {}),
            'section_portfolio': narratives.get("portfolio", {}),
            'section_health': narratives.get("health", {}),
            'section_risk': narratives.get("risk", {}),
            'section_forecast': narrative_service.generate_forecast_commentary(forecast_data),
            'recommendations': narratives.get("recovery", []),
            'strategic_outlook': narratives.get("outlook", ""),
            'conclusion': narratives.get("conclusion", ""),
            'top_risks': top_risks,
            'top_workload': top_workload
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
        
        if background_tasks:
            background_tasks.add_task(os.remove, temp_path)
            
        return FileResponse(
            path=temp_path, 
            media_type="application/pdf",
            filename="BuildIntel_Strategic_Report.pdf"
        )
        
    except Exception as e:
        import traceback
        print(f"[BACKEND] CRITICAL EXPORT FAILURE: {str(e)}")
        print(traceback.format_exc())
        raise HTTPException(status_code=500, detail=str(e))
