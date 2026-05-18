import requests
import os

HF_API_KEY = os.getenv("HF_API_KEY", "REDACTED_KEY")
url = "https://router.huggingface.co/v1/chat/completions"

print(f"Testing HF router at {url}...")
# ... rest of the file ...
