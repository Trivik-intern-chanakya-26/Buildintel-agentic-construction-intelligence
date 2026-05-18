import pandas as pd
import sys

file_path = r"c:\Users\errol\OneDrive\Documents\Build_Intel-Ai.2.0\buildintel-ai\data\Project status Az.xlsx"

try:
    # Try reading the first few rows to see the header
    df_check = pd.read_excel(file_path, header=None, nrows=10)
    print("Top 10 rows (raw):")
    print(df_check)
    
    # Try to find the header row
    header_row = 0
    for i in range(len(df_check)):
        if df_check.iloc[i].notna().sum() > (len(df_check.columns) / 2):
            header_row = i
            break
    print(f"\nDetected header row: {header_row}")
    
    df = pd.read_excel(file_path, header=header_row)
    print("\nColumns:")
    print(df.columns.tolist())
    print("\nHead:")
    print(df.head())
    
except Exception as e:
    print(f"Error: {e}")
