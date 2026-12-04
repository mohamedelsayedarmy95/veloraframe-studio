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
public_owner_id = '7398804d9eaf2f463899a907587c33a390591775784f87857b6d0e1e4e3e66f6'
voice_id = 'xPcC3nehhziQaOrIeAwv'

url = f'https://api.elevenlabs.io/v1/voices/add/{public_owner_id}/{voice_id}'
payload = json.dumps({'new_name': 'Ghozlan - Soft Clear Conversational'}).encode()

req = urllib.request.Request(url, data=payload, headers={
    'xi-api-key': api_key,
    'Content-Type': 'application/json'
}, method='POST')

try:
    with urllib.request.urlopen(req) as resp:
        print('Added voice successfully:', resp.read().decode())
except urllib.error.HTTPError as e:
    print('HTTPError:', e.code, e.read().decode())

