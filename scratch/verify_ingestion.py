from data_processor import DataProcessor
import os
import json

def verify():
    # Set up paths
    base_dir = r"c:\Users\errol\OneDrive\Documents\Build_Intel-Ai.2.0\buildintel-ai"
    file_path = os.path.join(base_dir, "data", "Project status Az.xlsx")
    backend_dir = os.path.join(base_dir, "backend")
    
    # Change to backend dir to allow imports and uploads access
    os.chdir(backend_dir)
    
    dp = DataProcessor()
    
    print(f"--- Verifying Ingestion for {file_path} ---")
    
    try:
        # 1. Test Clean Dataset
        df = dp.clean_dataset(file_path)
        print(f"Success: Cleaned dataset has {len(df)} rows.")
        print("Mapped Columns:", df.columns.tolist())
        
        # 2. Test KPIs
        kpis = dp.get_kpis(df)
        print("\nKPIs calculated:")
        print(json.dumps(kpis, indent=2))
        
        # 3. Test Summary Report
        report = dp.generate_summary_report(df)
        print("\nSummary Report generated:")
        print(json.dumps(report, indent=2))
        
        print("\n--- Verification Complete SUCESSFULLY ---")
        
    except Exception as e:
        print(f"\nVerification FAILED: {str(e)}")

if __name__ == "__main__":
    verify()
