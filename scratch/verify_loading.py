import sys
import os
import pandas as pd

# Add the backend directory to sys.path so we can import the processor
sys.path.append(os.path.abspath('buildintel-ai/backend'))

from data_processor import DataProcessor

def verify():
    processor = DataProcessor()
    file_path = 'buildintel-ai/data/Project status Az.xlsx'
    
    print(f"--- Testing loading of {file_path} ---")
    df = processor.clean_dataset(file_path)
    
    if df.empty:
        print("FAILED: Cleaned dataframe is empty.")
        return

    print("\n--- CLEANED COLUMNS ---")
    print(df.columns.tolist())
    
    print("\n--- FIRST 5 ROWS ---")
    print(df[['project_name', 'total_tonnage', 'production_done', 'status', 'normalized_status']].head().to_string())
    
    print("\n--- KPI CALCULATION ---")
    kpis = processor.get_kpis(df)
    import json
    print(json.dumps(kpis, indent=2))

    print("\n--- SUMMARY REPORT ---")
    report = processor.generate_summary_report(df)
    print(json.dumps(report, indent=2))

if __name__ == "__main__":
    verify()
