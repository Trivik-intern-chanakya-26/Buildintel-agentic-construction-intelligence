import requests

HF_API_KEY = "REDACTED_KEY"
model = "facebook/bart-large-cnn"
url = f"https://api-inference.huggingface.co/models/{model}"

print(f"Testing {model} at {url}...")
resp = requests.post(
    url,
    headers={"Authorization": f"Bearer {HF_API_KEY}", "Content-Type": "application/json"},
    json={"inputs": "The construction project is currently 10% behind schedule due to logistics delays in the east wing. We need to reallocate resources from the west wing to compensate."},
    timeout=20
)

print(f"Status: {resp.status_code}")
print(f"Response: {resp.text}")
