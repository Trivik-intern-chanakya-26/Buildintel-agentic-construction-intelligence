import asyncio
import os
import sys

# Add backend to path so we can import services
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from services.pdf_generator import PDFGenerator

async def test_generation():
    print("[TEST] Initializing PDF Engine...")
    pdf_service = PDFGenerator()
    
    # BULLETPROOF MINIMAL CONTEXT
    test_context = {
        'date': "May 14, 2026",
        'timestamp': "TEST-ID",
        'version': "vTEST",
        'classification': "INTERNAL TEST",
        'region': "Test Region",
        'confidence': 99,
        'risk_temp': 0,
        'kpis': {'total_projects': 10, 'remaining_workload': 0, 'completion_rate': 0},
        'summary_report': [],
        'projects': [],
        'drilldown_project': {'name': 'Test', 'status': 'Stable', 'tonnage': '0', 'done': '0', 'balance': '0', 'completion': 0, 'location': 'Test', 'obs': 'Test'},
        'ai_insights_sync': None,
        'chart_explanations': {'status': {}, 'scurve': {}, 'pareto': {}},
        'section_summary': {},
        'section_portfolio': {},
        'section_health': {},
        'section_risk': {},
        'recommendations': [],
        'strategic_outlook': "",
        'conclusion': ""
    }
    
    output_path = os.path.join(os.path.dirname(__file__), "test_minimal.pdf")
    
    print(f"[TEST] Attempting MINIMAL PDF generation...")
    success = await pdf_service.generate_pdf(test_context, output_path, report_type='test')
    
    if success and os.path.exists(output_path):
        print(f"[TEST] SUCCESS! PDF generated ({os.path.getsize(output_path)} bytes)")
    else:
        print("[TEST] FAILED. Check logs above.")

if __name__ == "__main__":
    asyncio.run(test_generation())
