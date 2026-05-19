import asyncio
import os
import sys

# Add backend to path so we can import services
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from services.pdf_generator import PDFGenerator

from routes import normalize_report_context

async def test_generation():
    print("[TEST] Initializing PDF Engine...")
    pdf_service = PDFGenerator()
    
    # BULLETPROOF MINIMAL CONTEXT
    test_context = normalize_report_context({
        'chart_explanations': {
            'status': {'interpretation': 'Test status interpretation'},
            'scurve': {'meaning': 'Test scurve meaning'},
            'pareto': {'interpretation': 'Test pareto interpretation', 'meaning': 'Test pareto meaning'}
        }
    })
    
    output_path = os.path.join(os.path.dirname(__file__), "test_minimal.pdf")
    
    print(f"[TEST] Attempting MINIMAL PDF generation...")
    success = await pdf_service.generate_pdf(test_context, output_path, report_type='test')
    
    if success and os.path.exists(output_path):
        print(f"[TEST] SUCCESS! PDF generated ({os.path.getsize(output_path)} bytes)")
    else:
        print("[TEST] FAILED. Check logs above.")

if __name__ == "__main__":
    asyncio.run(test_generation())
