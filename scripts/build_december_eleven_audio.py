"""
Master ElevenLabs Eleven v4 Audio Processor & Whisper/RMS Caption Aligner
for SaveFix December 2026 Series (SF-09 .. SF-37).

Features:
- Uses untouched ElevenLabs Eleven v4 MP3s (Ashraf / Tarek / Ghozlan + interleaved Duo turns)
  with ZERO global atempo=1.10 speed distortion.
- Splits multi-clause MP3s at natural [pause] silence valleys matched proportionally to clause
  character counts (so internal short breaths never cause false splits).
- Places clauses onto beat-locked 60fps 4-scene timelines (Scene 1 Hook <= 4.0s matching hf_hooks,
  Scene 2 UI A, Scene 3 UI B, Scene 4 Emblem CTA = last 4.0s).
- Generates RMS vocal energy word-level captions + mixes ducked soundtrack + SFX + EBU R128 -14 LUFS.
"""

import argparse
import json
import math
import os
import subprocess
import tempfile
from pathlib import Path

from audio_master_lib import (
    FFMPEG,
    FFPROBE,
    MUSIC_WAV,
    ROOT,
    SFX_DIR,
    distribute_words_by_energy,
    read_wav_mono_envelope,
    verify_master,
)
from december_catalog import DECEMBER_REELS
from december_eleven_prompts import REEL_VOICE_SPECS

RAW_VO_DIR = os.path.join(ROOT, "public", "savefix", "dec_series", "raw_vo")
AUDIO_OUT_DIR = os.path.join(ROOT, "public", "savefix", "dec_series", "audio")
CACHE_WAV_DIR = os.path.join(ROOT, "public", "savefix", "dec_series", "clause_wavs")
DATA_JSON_OUT = os.path.join(ROOT, "src", "savefix", "decemberSeriesData.json")


def probe_duration(path: str) -> float:
    out = subprocess.check_output(
        [FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", path],
        text=True,
    ).strip()
    return float(out)


def mp3_to_clean_wav(mp3_path: str, wav_path: str) -> float:
    subprocess.run(
        [
            FFMPEG, "-y", "-i", mp3_path,
            "-af", "aresample=48000,aformat=channel_layouts=stereo,highpass=f=70",
            "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", wav_path,
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return probe_duration(wav_path)


def trim_wav_span(src_wav: str, out_wav: str, start_s: float, end_s: float, max_dur_s: float | None = None) -> float:
    dur = max(0.25, end_s - start_s)
    atempo_filter = ""
    if max_dur_s and dur > max_dur_s:
        ratio = min(1.12, dur / max_dur_s)
        atempo_filter = f",atempo={ratio:.4f}"
    subprocess.run(
        [
            FFMPEG, "-y", "-i", src_wav,
            "-af", f"atrim=start={start_s:.3f}:end={end_s:.3f},asetpts=PTS-STARTPTS{atempo_filter}",
            "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", out_wav,
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return probe_duration(out_wav)


def find_speech_bounds(env: list[float], step_ms: int, s_sec: float, e_sec: float, thresh: float = 0.03) -> tuple[float, float]:
    i0 = max(0, int(s_sec * 1000 / step_ms))
    i1 = min(len(env) - 1, int(e_sec * 1000 / step_ms))
    while i0 < i1 and env[i0] < thresh:
        i0 += 1
    while i1 > i0 and env[i1] < thresh:
        i1 -= 1
    start = max(s_sec, (i0 * step_ms) / 1000.0 - 0.035)
    end = min(e_sec, ((i1 + 1) * step_ms) / 1000.0 + 0.055)
    return start, max(start + 0.25, end)


def find_silence_valleys(env: list[float], step_ms: int, total_dur: float, min_gap_ms: int = 160, thresh: float = 0.045) -> list[tuple[float, float, float]]:
    """Returns list of (start_s, end_s, mid_s) for contiguous silence valleys inside speech."""
    valleys = []
    min_bins = max(1, min_gap_ms // step_ms)
    cur_start = None
    for i, val in enumerate(env):
        if val < thresh:
            if cur_start is None:
                cur_start = i
        else:
            if cur_start is not None:
                length = i - cur_start
                s_s = (cur_start * step_ms) / 1000.0
                e_s = (i * step_ms) / 1000.0
                if length >= min_bins and s_s > 0.65 and e_s < (total_dur - 0.65):
                    valleys.append((s_s, e_s, 0.5 * (s_s + e_s)))
                cur_start = None
    return valleys


def choose_split_points(valleys: list[tuple[float, float, float]], total_dur: float, clause_weights: list[int]) -> list[float]:
    """Select K-1 valley midpoints that best align with proportional clause lengths + widest silence gaps."""
    k = len(clause_weights)
    if k <= 1:
        return []
    total_w = sum(clause_weights) or 1
    targets = []
    acc = 0
    for w in clause_weights[:-1]:
        acc += w
        targets.append((acc / total_w) * total_dur)

    if len(valleys) < k - 1:
        return targets

    chosen = []
    min_idx = 0
    for ti, target_t in enumerate(targets):
        remaining_splits = (k - 1) - ti - 1
        max_idx = len(valleys) - remaining_splits
        best_idx = min_idx
        best_score = -1e9
        for idx in range(min_idx, max_idx):
            s_s, e_s, mid_s = valleys[idx]
            gap_dur = e_s - s_s
            dist_penalty = abs(mid_s - target_t) / max(1.0, total_dur)
            score = gap_dur * 2.2 - dist_penalty * 2.5
            if score > best_score:
                best_score = score
                best_idx = idx
        chosen.append(valleys[best_idx][2])
        min_idx = best_idx + 1
    return chosen


def split_mp3_into_clauses(mp3_path: str, expected_clauses: list[tuple[str, str, list[str]]], tmp_dir: str, prefix: str) -> list[dict]:
    """Split a single-speaker ElevenLabs MP3 into clean clause WAVs."""
    full_wav = os.path.join(tmp_dir, f"{prefix}_full.wav")
    total_dur = mp3_to_clean_wav(mp3_path, full_wav)
    env, step_ms = read_wav_mono_envelope(full_wav, step_ms=10)

    k = len(expected_clauses)
    weights = [max(10, len(txt)) for _, txt, _ in expected_clauses]
    valleys = find_silence_valleys(env, step_ms, total_dur, min_gap_ms=160, thresh=0.045)
    if len(valleys) < k - 1:
        valleys = find_silence_valleys(env, step_ms, total_dur, min_gap_ms=100, thresh=0.065)

    splits = choose_split_points(valleys, total_dur, weights)
    boundaries = [0.0] + splits + [total_dur]

    results = []
    os.makedirs(CACHE_WAV_DIR, exist_ok=True)
    for idx, (spk, _, words) in enumerate(expected_clauses):
        raw_s, raw_e = boundaries[idx], boundaries[idx + 1]
        s_s, e_s = find_speech_bounds(env, step_ms, raw_s, raw_e)
        out_wav = os.path.join(CACHE_WAV_DIR, f"{prefix}_c{idx}.wav")
        dur = trim_wav_span(full_wav, out_wav, s_s, e_s)
        results.append({"idx": idx, "speaker": spk, "words": words, "wav": out_wav, "dur": dur})
    return results


def resolve_raw_mp3(reel_id: str, comp_id: str, speaker: str | None = None) -> str | None:
    if reel_id == "SF-10":
        p = os.path.join(RAW_VO_DIR, f"{comp_id}.mp3")
        if os.path.exists(p):
            return p
    if speaker:
        p = os.path.join(RAW_VO_DIR, f"{reel_id}_{speaker}.mp3")
        if os.path.exists(p):
            return p
    p = os.path.join(RAW_VO_DIR, f"{reel_id}.mp3")
    return p if os.path.exists(p) else None


def build_reel_audio(cat_reel: dict, voice_spec: dict, tmp_dir: str) -> dict:
    rid = cat_reel["id"]
    comp_id = cat_reel["comp_id"]
    turns = voice_spec["turns"]

    # Build normalized list of (speaker, clean_tts_text, display_words)
    if len(turns) == 1 and voice_spec.get("display_clauses"):
        spk, full_tts, _ = turns[0]
        tts_lines = [ln.strip() for ln in full_tts.split("\n") if ln.strip()]
        disp_clauses = voice_spec["display_clauses"]
        assert len(tts_lines) == len(disp_clauses), f"{rid}: line/display mismatch"
        clauses = [(spk, tts_lines[i], disp_clauses[i][1]) for i in range(len(tts_lines))]
        mp3_path = resolve_raw_mp3(rid, comp_id)
        if not mp3_path:
            raise FileNotFoundError(f"Missing MP3 for {rid} ({comp_id})")
        clause_files = split_mp3_into_clauses(mp3_path, clauses, tmp_dir, comp_id)
    else:
        # Duo reel: split per speaker MP3, then re-interleave in turn order
        by_spk: dict[str, list[tuple[int, str, str, list[str]]]] = {}
        for ti, (spk, txt, words) in enumerate(turns):
            by_spk.setdefault(spk, []).append((ti, spk, txt, words))

        interleaved: list[dict | None] = [None] * len(turns)
        for spk, spk_items in by_spk.items():
            mp3_path = resolve_raw_mp3(rid, comp_id, spk)
            if not mp3_path:
                raise FileNotFoundError(f"Missing Duo MP3 for {rid}_{spk}")
            sub_clauses = [(s, t, w) for _, s, t, w in spk_items]
            sliced = split_mp3_into_clauses(mp3_path, sub_clauses, tmp_dir, f"{comp_id}_{spk}")
            for (orig_idx, _, _, _), cf in zip(spk_items, sliced):
                interleaved[orig_idx] = cf
        clause_files = [c for c in interleaved if c is not None]

    # 1. Fit Hook Clause 0 without truncating or speeding up unnaturally
    hook_dur = clause_files[0]["dur"]
    if 3.82 < hook_dur <= 4.15:
        capped_wav = os.path.join(CACHE_WAV_DIR, f"{comp_id}_hook_fit.wav")
        ratio = hook_dur / 3.78
        subprocess.run(
            [FFMPEG, "-y", "-i", clause_files[0]["wav"], "-af", f"atempo={ratio:.4f}", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", capped_wav],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        clause_files[0]["wav"] = capped_wav
        clause_files[0]["dur"] = probe_duration(capped_wav)
        hook_dur = clause_files[0]["dur"]

    s1_frames = 240 if hook_dur <= 3.84 else max(240, round((hook_dur + 0.24) * 60))
    s1_end = s1_frames / 60.0

    # 2. Match Scene 2 + Scene 3 strictly to middle spoken body (eliminates 3-7s dead air!)
    gap = 0.20
    mid_clauses = clause_files[1:-1]
    cta_clause = clause_files[-1]

    mid_spoken = sum(c["dur"] for c in mid_clauses) + gap * max(0, len(mid_clauses) - 1)
    mid_frames = max(300, round((mid_spoken + 0.44) * 60))
    if len(mid_clauses) == 2:
        # Duo reel with 2 middle turns: break Scene 2 -> Scene 3 right between speaker turns
        ideal_s2_f = round((0.14 + mid_clauses[0]["dur"] + 0.14) * 60)
        s2_frames = max(150, min(mid_frames - 150, ideal_s2_f))
    else:
        s2_frames = round(mid_frames / 2)
    s3_frames = mid_frames - s2_frames
    s3_start = (s1_frames + s2_frames) / 60.0

    # 3. Fit Scene 4 Emblem CTA cleanly
    s4_frames = max(240, round((cta_clause["dur"] + 0.56) * 60))
    total_frames = s1_frames + s2_frames + s3_frames + s4_frames
    total_dur = total_frames / 60.0
    s4_start = (s1_frames + s2_frames + s3_frames) / 60.0

    placements = []
    # Clause 0 in Scene 1
    c0 = clause_files[0]
    t0 = 0.140
    placements.append((c0, t0, t0 + c0["dur"]))

    # Middle clauses across Scene 2 & Scene 3
    cur_t = s1_end + 0.140
    for idx, c in enumerate(mid_clauses):
        if len(mid_clauses) == 2 and idx == 1:
            t_start = max(cur_t, s3_start + 0.100)
        else:
            t_start = cur_t
        t_end = t_start + c["dur"]
        placements.append((c, t_start, t_end))
        cur_t = t_end + gap

    # CTA clause in Scene 4
    cta_t = max(cur_t + 0.10, s4_start + 0.100)
    if cta_t + cta_clause["dur"] > total_dur - 0.35:
        cta_t = max(cur_t + 0.08, total_dur - 0.35 - cta_clause["dur"])
    placements.append((cta_clause, cta_t, cta_t + cta_clause["dur"]))

    vo_wav = os.path.join(tmp_dir, f"{comp_id}_vo_full.wav")
    fc_parts = []
    amix_labels = []
    cmd = [FFMPEG, "-y"]
    for i, (c, t_s, _) in enumerate(placements):
        cmd.extend(["-i", c["wav"]])
        delay_ms = round(t_s * 1000)
        fade_st = max(0.02, c["dur"] - 0.04)
        fc_parts.append(
            f"[{i}:a]afade=t=in:st=0:d=0.02,afade=t=out:st={fade_st:.3f}:d=0.04,"
            f"adelay={delay_ms}|{delay_ms},apad=whole_dur={total_dur + 0.4:.3f}[v{i}]"
        )
        amix_labels.append(f"[v{i}]")

    fc = ";".join(fc_parts) + f";{''.join(amix_labels)}amix=inputs={len(placements)}:normalize=0,atrim=0:{total_dur:.3f}[vo]"
    subprocess.run(
        cmd + ["-filter_complex", fc, "-map", "[vo]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", vo_wav],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )

    env, step_ms = read_wav_mono_envelope(vo_wav, step_ms=10)
    captions = []
    for c, t_s, t_e in placements:
        # Strip shadda (\u0651) in caption display only to prevent Cairo-900 glyph collision ("حمّل" looking like "حقل")
        display_words = [w.replace("\u0651", "") for w in c["words"]]
        tokens = distribute_words_by_energy(env, step_ms, t_s, t_e, display_words)
        for tok in tokens:
            tok["speaker"] = c["speaker"]
        captions.extend(tokens)

    urgent_hooks = {"SF-09", "SF-11", "SF-13", "SF-14", "SF-18", "SF-21", "SF-25", "SF-27", "SF-28", "SF-31", "SF-34"}
    money_reels = {"SF-09", "SF-13", "SF-14", "SF-17", "SF-20", "SF-21", "SF-24", "SF-25", "SF-30", "SF-31", "SF-36"}

    sfx_cues = [
        ("cc_boom.wav" if rid in urgent_hooks else "cc_notif_picon.wav", 80, 0.28 if rid in urgent_hooks else 0.30),
        ("cc_glitch.wav" if rid in urgent_hooks else "cc_pop.wav", 420, 0.24 if rid in urgent_hooks else 0.26),
        ("cc_whoosh.wav", max(100, round((s1_end - 0.14) * 1000)), 0.34),
        ("shatter_impact.wav", max(120, round((s1_end - 0.10) * 1000)), 0.22),
        ("cc_pop.wav", round((s1_end + 10 / 60.0) * 1000), 0.22),
        ("cc_pop.wav", round((s1_end + 18 / 60.0) * 1000), 0.20),
        ("anomaly_ping.wav", round((s1_end + 24 / 60.0) * 1000), 0.26),
        ("card_flip_whoosh.wav", round((s3_start - 0.10) * 1000), 0.34),
        ("cc_pop.wav", round((s3_start + 10 / 60.0) * 1000), 0.22),
        ("anomaly_ping.wav", round((s3_start + 24 / 60.0) * 1000), 0.24),
        # Synced frame-exact with ObsidianPhoneCard tapAtFrame = 78 (+1.300s into Scene 3)
        ("tap.wav", round((s3_start + 78 / 60.0) * 1000), 0.42),
        ("cc_pop.wav", round((s3_start + 78 / 60.0) * 1000), 0.24),
        ("orbit_reassemble.wav", round((s4_start - 0.12) * 1000), 0.36),
        # Synced frame-exact with Google Play badgeRevealFrame = 45 (+0.750s into Scene 4)
        ("cc_cash_register.wav" if rid in money_reels else "confirm.wav", round((s4_start + 45 / 60.0) * 1000), 0.30),
        ("bloom.wav", round((s4_start + 1.05) * 1000), 0.28),
    ]

    os.makedirs(AUDIO_OUT_DIR, exist_ok=True)
    out_master = os.path.join(AUDIO_OUT_DIR, f"{comp_id}.wav")
    mix_cmd = [FFMPEG, "-y", "-i", vo_wav, "-i", MUSIC_WAV]
    for sfx_name, _, _ in sfx_cues:
        mix_cmd.extend(["-i", os.path.join(SFX_DIR, sfx_name)])

    sfx_filters = []
    sfx_inputs = []
    for idx, (_, delay_ms, vol) in enumerate(sfx_cues, start=2):
        lbl = f"sx{idx}"
        sfx_filters.append(f"[{idx}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={delay_ms}|{delay_ms},volume={vol:.2f}[{lbl}]")
        sfx_inputs.append(f"[{lbl}]")

    music_filter = (
        f"[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{total_dur + 0.2:.3f},asetpts=PTS-STARTPTS,"
        f"afade=t=in:st=0:d=0.20,afade=t=out:st={max(0.5, total_dur - 1.4):.2f}:d=1.4,volume=0.24[m_raw]"
    )
    mix_fc = (
        f"{music_filter};"
        f"[0:a]asplit=2[vo_sc][vo_m];"
        f"[m_raw][vo_sc]sidechaincompress=threshold=0.020:ratio=4.5:attack=28:release=260:makeup=1.0[m_duck];"
        + ";".join(sfx_filters)
        + f";[vo_m]volume=1.18[vo_c];"
        + f"[vo_c][m_duck]{''.join(sfx_inputs)}amix=inputs={2 + len(sfx_cues)}:normalize=0:dropout_transition=0,"
        + "loudnorm=I=-14.0:LRA=7.0:TP=-1.5:linear=true,"
        + f"apad=whole_dur={total_dur:.3f},atrim=0:{total_dur:.3f}[final]"
    )
    subprocess.run(
        mix_cmd + ["-filter_complex", mix_fc, "-map", "[final]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", out_master],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )

    # Exact frame accounting: s1_frames + s2_frames + s3_frames + s4_frames === total_frames (TransitionSeries matches this 1:1)

    hook_src = (
        f"savefix/hf_hooks/{cat_reel['hook_id']}.mp4"
        if cat_reel["hook_type"] == "hf"
        else f"savefix/fisco/{cat_reel['hook_id']}"
        if cat_reel["hook_type"] == "fisco"
        else cat_reel["hook_id"]
    )

    return {
        "id": rid,
        "compId": comp_id,
        "date": cat_reel["date"],
        "titleAr": cat_reel["title_ar"],
        "hookType": cat_reel["hook_type"],
        "hookSrc": hook_src,
        "hookCardTop": cat_reel.get("hook_card_top", ""),
        "hookCardBig": cat_reel.get("hook_card_big", ""),
        "stagePlate": f"savefix/stage_plates/{cat_reel['stage_plate']}",
        "voiceMode": voice_spec["voice_mode"],
        "accent": cat_reel["accent"],
        "screenA": cat_reel["screen_a"],
        "screenB": cat_reel["screen_b"],
        "spotlightA": cat_reel["spotlight_a"],
        "spotlightB": cat_reel["spotlight_b"],
        "tapB": cat_reel["tap_b"],
        "headerTag": cat_reel["header_tag"],
        "headerPre": cat_reel["header_pre"],
        "headerAccent": cat_reel["header_accent"],
        "pills": cat_reel["pills"],
        "ctaPre": cat_reel["cta_pre"],
        "pinnedComment": cat_reel["pinned_comment"],
        "audioSrc": f"savefix/dec_series/audio/{comp_id}.wav",
        "durationSec": total_dur,
        "durationFrames": total_frames,
        "sceneFrames": [s1_frames, s2_frames, s3_frames, s4_frames],
        "captions": captions,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", nargs="*", help="Filter reel IDs e.g. SF-10")
    args = parser.parse_args()

    voice_map = {r["id"]: r for r in REEL_VOICE_SPECS}
    only_set = set(args.only) if args.only else None

    existing = {}
    if os.path.exists(DATA_JSON_OUT):
        for item in json.loads(Path(DATA_JSON_OUT).read_text(encoding="utf-8")):
            existing[item["id"]] = item

    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp_dir:
        for cat_reel in DECEMBER_REELS:
            rid = cat_reel["id"]
            if only_set and rid not in only_set:
                continue
            print(f"[{cat_reel['date']}] Mastering ElevenLabs {cat_reel['comp_id']} ({voice_map[rid]['voice_mode']})...")
            entry = build_reel_audio(cat_reel, voice_map[rid], tmp_dir)
            verify_master(os.path.join(AUDIO_OUT_DIR, f"{cat_reel['comp_id']}.wav"))
            print(f"   -> {entry['durationSec']:.1f}s ({entry['durationFrames']}f), {len(entry['captions'])} words")
            existing[rid] = entry

    if not only_set:
        ordered = [existing[r["id"]] for r in DECEMBER_REELS if r["id"] in existing]
        Path(DATA_JSON_OUT).write_text(json.dumps(ordered, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"\nALL {len(ordered)} REELS MASTERED -> {DATA_JSON_OUT}")


if __name__ == "__main__":
    main()
