import requests
import time

def verify_backend():
    base_url = "http://127.0.0.1:8000"
    endpoints = ["/", "/docs", "/ai-insights", "/upload", "/process", "/kpi"]
    
    print(f"Verifying backend at {base_url}...")
    
    # Root
    try:
        resp = requests.get(f"{base_url}/")
        print(f"GET /: {resp.status_code}")
    except Exception as e:
        print(f"GET / failed: {e}")

    # AI Insights (should be 405 if GET, 422 if POST without body)
    try:
        resp = requests.post(f"{base_url}/ai-insights", json={"prompt": "test"})
        print(f"POST /ai-insights: {resp.status_code}")
    except Exception as e:
        print(f"POST /ai-insights failed: {e}")

    # Process (without file should be 400)
    try:
        resp = requests.get(f"{base_url}/process")
        print(f"GET /process: {resp.status_code}")
    except Exception as e:
        print(f"GET /process failed: {e}")

if __name__ == "__main__":
    verify_backend()
