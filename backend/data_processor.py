import pandas as pd
import os
import numpy as np
from utils import safe_number, normalize_status

class DataProcessor:
    def __init__(self, upload_dir="uploads"):
        self.upload_dir = upload_dir
        if not os.path.exists(self.upload_dir):
            os.makedirs(self.upload_dir)

    def clean_dataset(self, file_path):
        """Read and clean Excel dataset with robust mapping and filtering."""
        if not file_path or not os.path.exists(file_path):
            return pd.DataFrame(columns=['project_name', 'total_tonnage', 'production_done', 'balance', 'status'])
        
        try:
            # 1. Read Excel with dynamic header detection
            # First, read without header to check top rows
            df_check = pd.read_excel(file_path, header=None, nrows=5)
            header_row = 0
            
            # If the first row is mostly NaN, try the second row
            for i in range(len(df_check)):
                if df_check.iloc[i].notna().sum() > (len(df_check.columns) / 2):
                    header_row = i
                    break
            
            df = pd.read_excel(file_path, header=header_row)
            
            # 2. Structural Cleaning
            # Remove entirely empty rows and columns
            df = df.dropna(how='all')
            df = df.loc[:, ~df.columns.str.contains('^Unnamed') | df.notna().any()] # Remove Unnamed columns that are all NaN
            
            # Handle duplicate columns by keeping the first instance
            df = df.loc[:, ~df.columns.duplicated()]
            
            # 3. Safe Column Normalization (No hard-coded assignments)
            # Create a normalized copy of column names
            normalized_cols = {
                col: str(col).strip().lower().replace(" ", "_").replace(".", "_") 
                for col in df.columns
            }
            df = df.rename(columns=normalized_cols)
            
            # 4. Map columns dynamically based on keywords (Prioritize exact matches)
            mapping = {
                'project_name': ['project_name', 'project', 'description'],
                'location': ['location', 'site', 'area', 'city'],
                'total_tonnage': ['total_tonnage\n(mt)', 'total_tonnage', 'boq_qty', 'tonnage'],
                'production_done': ['production_till_date\n(mt)', 'production_done', 'production', 'erection_qty'],
                'balance': ['balance_production\n(mt)', 'balance', 'remaining', 'pending_qty'],
                'status': ['status', 'project_status']
            }
            
            new_columns = {}
            current_cols = df.columns.tolist()
            
            # First pass: Look for exact matches
            matched_cols = set()
            for target, keywords in mapping.items():
                match = next((col for col in current_cols if str(col).lower() in keywords), None)
                if match:
                    new_columns[match] = target
                    matched_cols.add(match)
            
            # Second pass: Look for substring matches for remaining targets
            for target, keywords in mapping.items():
                if target in new_columns.values():
                    continue
                match = next((col for col in current_cols if col not in matched_cols and any(kw in str(col).lower() for kw in keywords)), None)
                if match:
                    new_columns[match] = target
                    matched_cols.add(match)
            
            df = df.rename(columns=new_columns)

            # 5. Remove rows containing junk keywords
            junk_keywords = ["total", "summary", "grand total", "subtotal"]
            mask = df.iloc[:, 0].astype(str).str.lower().apply(
                lambda x: not any(x.strip() == kw or x.strip().startswith(kw + " ") for kw in junk_keywords) and x.strip() != "nan"
            )
            df = df[mask]

            # 6. Handle invalid values and safe conversion
            numeric_fields = ['total_tonnage', 'production_done', 'balance']
            for field in numeric_fields:
                if field in df.columns:
                    df[field] = df[field].apply(safe_number)
                else:
                    df[field] = 0.0

            if 'status' in df.columns:
                df['normalized_status'] = df['status'].apply(normalize_status)
            else:
                df['normalized_status'] = 'unknown'

            # 7. Fill remaining NaNs
            df = df.replace([np.nan, None, 'NA', 'N/A', '-'], 0)
            
            return df
        except Exception as e:
            print(f"[BACKEND] Warning: Data cleaning error - {str(e)}")
            # Return empty but structured dataframe as fallback
            return pd.DataFrame()

    def get_kpis(self, df):
        """Calculate detailed construction KPIs."""
        if df.empty:
            return {
                "total_projects": 0, "completed": 0, "ongoing": 0, "yet_to_start": 0, "delayed": 0, "high_risk": 0,
                "total_planned_tonnage": 0.0, "production_done": 0.0, "remaining_workload": 0.0,
                "completion_rate": 0.0, "health_index": 0.0
            }

        counts = df['normalized_status'].value_counts().to_dict()
        total_projects = len(df)
        
        total_tonnage = df['total_tonnage'].sum()
        production_done = df['production_done'].sum()
        
        # Calculate balance if not explicitly provided or if sum is 0
        if 'balance' in df.columns and df['balance'].sum() > 0:
            remaining_workload = df['balance'].sum()
        else:
            remaining_workload = total_tonnage - production_done

        # Calculate High Risk Projects
        high_risk_count = 0
        if 'risk' in df.columns:
            high_risk_count = int(df[df['risk'].astype(str).str.lower().str.contains('high')].shape[0])
        else:
            # Fallback: delayed projects with low completion
            high_risk_count = int(df[(df['normalized_status'] == 'delayed') & (df['production_done'] < df['total_tonnage'] * 0.3)].shape[0])

        completion_rate = (production_done / total_tonnage * 100) if total_tonnage > 0 else 0
        
        # Health Index: Inverse of delay density
        delayed_count = int(counts.get("delayed", 0))
        health_index = max(0, min(100, 100 - (delayed_count / total_projects * 150))) if total_projects > 0 else 100

        return {
            "total_projects": int(total_projects),
            "completed": int(counts.get("completed", 0)),
            "ongoing": int(counts.get("ongoing", 0)),
            "yet_to_start": int(counts.get("yet_to_start", 0)),
            "delayed": delayed_count,
            "high_risk": int(high_risk_count),
            "total_planned_tonnage": float(round(total_tonnage, 2)),
            "production_done": float(round(production_done, 2)),
            "remaining_workload": float(round(max(0, remaining_workload), 2)),
            "completion_rate": float(round(completion_rate, 2)),
            "health_index": float(round(health_index, 2)),
            "completed_pct": float(round(int(counts.get("completed", 0)) / total_projects * 100, 1)) if total_projects > 0 else 0,
            "ongoing_pct": float(round(int(counts.get("ongoing", 0)) / total_projects * 100, 1)) if total_projects > 0 else 0,
            "delayed_pct": float(round(delayed_count / total_projects * 100, 1)) if total_projects > 0 else 0,
            **self.calculate_intelligence_metrics(df, delayed_count, total_projects, completion_rate)
        }

    def calculate_intelligence_metrics(self, df, delayed_count, total_projects, completion_rate):
        """Derive advanced enterprise intelligence scores."""
        if total_projects == 0:
            return {"confidence_index": 0, "risk_temperature": 0, "execution_drift": 0}

        # 1. AI Confidence Index (Score 0-100 based on data quality/consistency)
        # Higher if we have project names, tonnage, and status
        completeness = 0
        if not df.empty:
            completeness = (df.notna().sum().sum() / (df.shape[0] * df.shape[1])) * 100
        confidence = min(100, completeness * 0.8 + 20)
        
        # 2. Risk Temperature (Weighted score 0-100)
        # Driven by delayed percentage and backlog volume
        delayed_ratio = (delayed_count / total_projects) if total_projects > 0 else 0
        risk_temp = min(100, (delayed_ratio * 70) + (max(0, 100 - completion_rate) * 0.3))
        
        # 3. Execution Drift (Schedule variance proxy)
        # Measure of how much production is lagging behind planned tonnage for ongoing projects
        drift = 0
        if not df.empty:
            ongoing_df = df[df['normalized_status'] == 'ongoing']
            if not ongoing_df.empty:
                avg_completion = (ongoing_df['production_done'].sum() / ongoing_df['total_tonnage'].sum()) if ongoing_df['total_tonnage'].sum() > 0 else 0
                drift = max(0, min(100, (1 - avg_completion) * 100))

        return {
            "confidence_index": round(confidence, 1),
            "risk_temperature": round(risk_temp, 1),
            "execution_drift": round(drift, 1)
        }

    def generate_summary_report(self, df):
        """Generate dynamic summary report grouped by status."""
        if df.empty:
            return []

        # Ensure required columns for grouping exist
        required_cols = ['normalized_status', 'total_tonnage', 'production_done', 'balance', 'project_name']
        for col in required_cols:
            if col not in df.columns:
                df[col] = 0 if col != 'project_name' else "Unknown"

        summary = df.groupby('normalized_status').agg({
            'total_tonnage': 'sum',
            'production_done': 'sum',
            'balance': 'sum',
            'project_name': 'count'
        }).reset_index()

        # Rename columns for report safely
        column_map = {
            'normalized_status': 'Status',
            'total_tonnage': 'Total BOQ Qty (MT)',
            'production_done': 'Erection Qty (MT)',
            'balance': 'Balance Qty (MT)',
            'project_name': 'No. of Projects'
        }
        summary = summary.rename(columns=column_map)
        
        # Add Grand Total row
        grand_total = {
            'Status': 'Grand Total',
            'Total BOQ Qty (MT)': summary['Total BOQ Qty (MT)'].sum(),
            'Erection Qty (MT)': summary['Erection Qty (MT)'].sum(),
            'Balance Qty (MT)': summary['Balance Qty (MT)'].sum(),
            'No. of Projects': summary['No. of Projects'].sum()
        }
        
        report = summary.to_dict(orient="records")
        report.append(grand_total)
        
        # Formatting
        for row in report:
            for k, v in row.items():
                # Convert numpy types to native Python types for JSON serialization
                if hasattr(v, 'item'):
                    v = v.item()
                
                if isinstance(v, float):
                    row[k] = round(v, 2)
                else:
                    row[k] = v
        
        return report
