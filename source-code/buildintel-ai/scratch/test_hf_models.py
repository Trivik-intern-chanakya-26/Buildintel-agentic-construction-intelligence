import requests

HF_API_KEY = "REDACTED_KEY"
models = [
    "google/flan-t5-large",
    "google/flan-t5-base",
    "mistralai/Mistral-7B-Instruct-v0.3",
    "gpt2",
    "facebook/bart-large-cnn"
]

for model in models:
    url = f"https://api-inference.huggingface.co/models/{model}"
    print(f"Testing {model}...")
    try:
        resp = requests.post(
            url,
            headers={"Authorization": f"Bearer {HF_API_KEY}"},
            json={"inputs": "Summarize: The project is delayed by 10 days due to rain."},
            timeout=10
        )
        print(f"  Status: {resp.status_code}")
        if resp.status_code == 200:
            print(f"  Response: {resp.json()}")
            break
    except Exception as e:
        print(f"  Failed: {e}")
