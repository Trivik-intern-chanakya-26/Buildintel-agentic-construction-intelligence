import requests
import os

def check_hf():
    url = "https://api-inference.huggingface.co/models/gpt2"
    key = os.getenv("HF_API_KEY", "REDACTED_KEY")
    resp = requests.post(url, headers={"Authorization": f"Bearer {key}"}, json={"inputs": "hello"})
    print(f"Status: {resp.status_code}")
    print(f"Body: {resp.text}")

if __name__ == "__main__":
    check_hf()
