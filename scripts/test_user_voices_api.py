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
test_vids = [
    ('1kRPd5Wjc89hOhKaWlbJ', 'mizhab (generated)'),
    ('6aXW46RTUz6Y2lkBGQ1a', 'Farida'),
    ('vszNunPGBVqJg1Qd4H7Z', 'Mohammad'),
    ('ckGEQg6YnSVooU5uDRsF', 'Tarek'),
]

for vid, label in test_vids:
    url = f'https://api.elevenlabs.io/v1/text-to-speech/{vid}'
    payload = json.dumps({'text': 'مرحبا', 'model_id': 'eleven_multilingual_v2'}).encode('utf-8')
    req = urllib.request.Request(url, data=payload, headers={'xi-api-key': api_key, 'Content-Type': 'application/json'}, method='POST')
    try:
        with urllib.request.urlopen(req) as resp:
            print(f'{label} ({vid}): SUCCESS!')
    except urllib.error.HTTPError as e:
        print(f'{label} ({vid}): HTTPError {e.code}')

