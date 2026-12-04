import urllib.request
import urllib.error
import json
import os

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
voice_id = 'ckGEQg6YnSVooU5uDRsF' # Tarek

out_dir = r'D:\AntiGravity\Studio\studio-engine\public\savefix\vo_test'
os.makedirs(out_dir, exist_ok=True)

test_text = "فلوسك في تطبيق، وعاداتك في تطبيق تاني؟ التشتت ده خلص. قابل SaveFix."

url = f'https://api.elevenlabs.io/v1/text-to-speech/{voice_id}'
payload = json.dumps({
    'text': test_text,
    'model_id': 'eleven_multilingual_v2',
    'voice_settings': {
        'stability': 0.5,
        'similarity_boost': 0.8,
        'style': 0.2,
        'use_speaker_boost': True
    }
}).encode('utf-8')

req = urllib.request.Request(url, data=payload, headers={
    'xi-api-key': api_key,
    'Content-Type': 'application/json',
    'Accept': 'audio/mpeg'
}, method='POST')

try:
    with urllib.request.urlopen(req) as resp:
        audio_data = resp.read()
        out_path = os.path.join(out_dir, 'test_tarek.mp3')
        with open(out_path, 'wb') as f:
            f.write(audio_data)
        print(f'Generated successfully: {out_path}, size={len(audio_data)} bytes')
except urllib.error.HTTPError as e:
    print('HTTPError:', e.code, e.read().decode())

