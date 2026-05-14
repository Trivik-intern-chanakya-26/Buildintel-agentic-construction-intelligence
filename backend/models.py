from pydantic import BaseModel
from typing import List, Dict, Any, Optional

class ProcessRequest(BaseModel):
    filename: str

class KPIResponse(BaseModel):
    total_projects: int
    completed: int
    ongoing: int
    yet_to_start: int
    delayed: int
    high_risk: int
    total_planned_tonnage: float
    production_done: float
    remaining_workload: float

class SummaryReportRow(BaseModel):
    Status: str
    Total_BOQ_Qty_MT: float = 0 # Handle space in names later or use alias
    # Actually simpler to use Dict[str, Any] for the report rows as headers vary
    pass

class CleanedDataResponse(BaseModel):
    columns: List[str]
    rows: List[Dict[str, Any]]
    summary_report: List[Dict[str, Any]]
    total_count: int

# Dedicated Backend Report Payload Models
class PortfolioOverview(BaseModel):
    total_tonnage: float
    production_done: float
    remaining_workload: float
    health_index: float

class RiskSummary(BaseModel):
    critical_delays: int
    risk_nodes: int

class ForecastSummary(BaseModel):
    baseline_completion: int
    optimistic_completion: int
    risk_completion: int

class AIInsights(BaseModel):
    summary: str
    observations: List[Dict[str, str]]

class ReportPayload(BaseModel):
    portfolio_overview: PortfolioOverview
    KPI_metrics: KPIResponse
    risk_summary: RiskSummary
    forecast_summary: ForecastSummary
    ai_insights: AIInsights
    project_statistics: List[Dict[str, Any]]
    charts_data: Dict[str, Any]
