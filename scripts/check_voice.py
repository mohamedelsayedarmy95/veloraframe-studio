import urllib.request
import urllib.error
import json

import os
from pathlib import Path

def _load_dotenv_key():
    env_path = Path(__file__).resolve().parent.parent / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            s = line.strip()
            if not s or s.startswith("#") or "=" not in s:
                continue
            k, v = s.split("=", 1)
            if k.strip() == "ELEVENLABS_API_KEY":
                return v.strip().strip('"').strip("'")
    return os.environ.get("ELEVENLABS_API_KEY", "").strip()

api_key = _load_dotenv_key()
if not api_key:
    raise RuntimeError("ELEVENLABS_API_KEY is missing. Set it in .env or environment variables.")
vid = 'xPcC3nehhziQaOrIeAwv'
url = f'https://api.elevenlabs.io/v1/voices/{vid}'
req = urllib.request.Request(url, headers={'xi-api-key': api_key})

try:
    with urllib.request.urlopen(req) as resp:
        print(resp.read().decode())
except urllib.error.HTTPError as e:
    print('HTTPError:', e.code, e.read().decode())

