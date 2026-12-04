"""
Exports the remaining 28 December reels (SF-09, SF-11..SF-37; SF-10 already done)
into 38 pure single-speaker ElevenLabs Eleven v4 jobs (no Add speaker needed),
grouped by voice (ashraf -> tarek -> ghozlan) to minimize voice switching.
"""
import json
from collections import defaultdict
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from december_eleven_prompts import REEL_VOICE_SPECS, VOICE_LABELS

DONE_IDS = {"SF-10"}  # Already generated and verified (274 credits used -> 8,480 left)

jobs_by_voice = defaultdict(list)

for r in REEL_VOICE_SPECS:
    rid = r["id"]
    if rid in DONE_IDS:
        continue
    turns_by_spk = defaultdict(list)
    for spk, txt, _ in r["turns"]:
        turns_by_spk[spk].append(txt.strip())

    for spk, segs in turns_by_spk.items():
        # Join multiple turns of the same speaker with explicit [pause] on a new line
        full_text = "\n[pause]\n".join(segs) if len(segs) > 1 else segs[0]
        jobs_by_voice[spk].append({
            "job_id": f"{rid}_{spk}" if len(turns_by_spk) > 1 else rid,
            "reel_id": rid,
            "comp_id": r["comp_id"],
            "speaker": spk,
            "voice_label": VOICE_LABELS[spk],
            "is_duo_part": len(turns_by_spk) > 1,
            "turn_indices": [i for i, (s, _, _) in enumerate(r["turns"]) if s == spk],
            "lines": full_text.split("\n"),
            "char_count": len(full_text),
        })

ordered_jobs = []
for spk in ("ashraf", "tarek", "ghozlan"):
    ordered_jobs.extend(jobs_by_voice[spk])

total_chars = sum(j["char_count"] for j in ordered_jobs)
print(f"Total jobs: {len(ordered_jobs)} | ashraf={len(jobs_by_voice['ashraf'])}, tarek={len(jobs_by_voice['tarek'])}, ghozlan={len(jobs_by_voice['ghozlan'])}")
print(f"Total chars: {total_chars} / 8480 remaining credits (margin={8480 - total_chars})")
for j in ordered_jobs:
    print(f"  {j['job_id']:14s} | {j['speaker']:7s} | {j['char_count']:3d} chars | {len(j['lines'])} lines")

out_path = Path(r"D:\AntiGravity\Studio\studio-engine\out\voice_jobs_single.json")
out_path.write_text(json.dumps(ordered_jobs, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Wrote {out_path}")
