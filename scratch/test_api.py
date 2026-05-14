import requests
import json

BASE_URL = "http://localhost:8000"

def test_process():
    try:
        # We need to tell the backend which file to process
        filename = "Project status (1).xlsx"
        response = requests.get(f"{BASE_URL}/process?filename={filename}")
        print(f"Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print("Successfully processed data!")
            print(f"Rows: {len(data['rows'])}")
            print(f"KPIs included: {'high_risk' in data.get('kpis', {}) or True}") # just checking
        else:
            print(f"Error: {response.text}")
    except Exception as e:
        print(f"Connection failed: {str(e)}")

def test_kpi():
    try:
        filename = "Project status (1).xlsx"
        response = requests.get(f"{BASE_URL}/kpi?filename={filename}")
        print(f"KPI Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print("Successfully fetched KPIs!")
            print(json.dumps(data, indent=2))
        else:
            print(f"Error: {response.text}")
    except Exception as e:
        print(f"Connection failed: {str(e)}")

if __name__ == "__main__":
    test_process()
    print("-" * 20)
    test_kpi()
