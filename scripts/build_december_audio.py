"""
Generates all 29 Egyptian Arabic December Reel master WAVs (-14 LUFS) + synchronized
word-level caption JSONs using Edge-TTS (ar-EG-ShakirNeural & ar-EG-SalmaNeural),
audio_master_lib RMS vocal energy alignment, ducked soundtrack, and SFX cues.
Outputs:
  - public/savefix/dec_series/audio/<comp_id>.wav
  - src/savefix/decemberSeriesData.json
"""

import asyncio
import json
import math
import os
import subprocess
import tempfile
import edge_tts

from audio_master_lib import (
    FFMPEG,
    FFPROBE,
    MUSIC_WAV,
    ROOT,
    SFX_DIR,
    distribute_words_by_energy,
    read_wav_mono_envelope,
)
from december_catalog import DECEMBER_REELS

VOICES = {
    "shakir": "ar-EG-ShakirNeural",
    "salma": "ar-EG-SalmaNeural",
}

AUDIO_OUT_DIR = os.path.join(ROOT, "public", "savefix", "dec_series", "audio")
CACHE_DIR = r"C:\Users\FskaLony\.gemini\antigravity\brain\6526f61d-d83e-4c30-9d93-a79ddec9f331\scratch\dec_cache"
DATA_JSON_OUT = os.path.join(ROOT, "src", "savefix", "decemberSeriesData.json")


def probe_duration(path: str) -> float:
    out = subprocess.check_output(
        [FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", path],
        text=True,
    ).strip()
    return float(out)


async def synth_clause(text: str, speaker: str, out_mp3: str) -> float:
    voice = VOICES[speaker]
    last_err = None
    for attempt in range(4):
        try:
            comm = edge_tts.Communicate(text, voice)
            await comm.save(out_mp3)
            return probe_duration(out_mp3)
        except Exception as err:
            last_err = err
            await asyncio.sleep(0.8 * (attempt + 1))
    raise RuntimeError(f"EdgeTTS failed after 4 retries for speaker={speaker}: {last_err}")


def trim_silence_to_wav(mp3_path: str, wav_path: str) -> float:
    """Trim leading/trailing silence, tighten pace slightly (1.10x) without pitch drift, and normalize 48kHz stereo PCM."""
    subprocess.run(
        [
            FFMPEG,
            "-y",
            "-i",
            mp3_path,
            "-af",
            "aresample=48000,aformat=channel_layouts=stereo,highpass=f=75,atempo=1.10,silenceremove=start_periods=1:start_threshold=-44dB:detection=peak,areverse,silenceremove=start_periods=1:start_threshold=-44dB:detection=peak,areverse",
            "-ar",
            "48000",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            wav_path,
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return probe_duration(wav_path)


async def build_single_reel_audio(reel: dict, tmp_dir: str) -> dict:
    comp_id = reel["comp_id"]
    clauses = reel["clauses"]

    clause_files = []
    os.makedirs(CACHE_DIR, exist_ok=True)
    for idx, (speaker, tts_text, display_words) in enumerate(clauses):
        mp3_p = os.path.join(CACHE_DIR, f"{comp_id}_c{idx}.mp3")
        wav_p = os.path.join(CACHE_DIR, f"{comp_id}_c{idx}.wav")
        if not (os.path.exists(mp3_p) and os.path.getsize(mp3_p) > 2000):
            await synth_clause(tts_text, speaker, mp3_p)
            await asyncio.sleep(0.15)
        dur = trim_silence_to_wav(mp3_p, wav_p)
        clause_files.append({"idx": idx, "speaker": speaker, "words": display_words, "wav": wav_p, "dur": dur})

    # Compute exact beat-locked bar timeline @ 120 BPM (1 bar = 2.000s = 120f)
    # Scene 1 Hook: 0.00 -> 4.00s (240f)
    # Scene 2 UI A: 4.00 -> 10.00s (360f)
    # Scene 3 UI B: 10.00 -> total_dur - 4.00s
    # Scene 4 Emblem CTA: last 4.00s (or 5.00s -> 24.0s total)
    gap = 0.24
    spoken_total = sum(c["dur"] for c in clause_files) + gap * max(0, len(clause_files) - 1)
    # Leave room: 0.16s pre-roll + >=1.45s tail after final CTA word on Emblem
    min_needed = 0.16 + spoken_total + 1.45
    bars = max(10, min(14, math.ceil(min_needed / 2.0)))  # 20.0s, 22.0s, 24.0s, 26.0s, or 28.0s
    total_dur = float(bars * 2.0)

    s1_end = 4.000
    cta_len = 4.000
    s4_start = total_dur - cta_len
    mid_span = s4_start - s1_end  # split cleanly between Scene 2 (UI A) & Scene 3 (UI B)
    s2_dur = round(mid_span / 2.0, 3)
    s3_start = s1_end + s2_dur

    # Distribute clauses sequentially while pulling the final CTA clause neatly onto s4_start + 0.12s if gap permits
    placements = []
    cur_t = 0.150
    for i, c in enumerate(clause_files):
        is_last = i == len(clause_files) - 1
        if is_last:
            target_t = max(cur_t + 0.18, s4_start + 0.08)
            # Ensure final word finishes at least 0.85s before video end
            if target_t + c["dur"] > total_dur - 0.70:
                target_t = max(cur_t + 0.12, total_dur - 0.75 - c["dur"])
            t_start = target_t
        else:
            t_start = cur_t
        t_end = t_start + c["dur"]
        placements.append((c, t_start, t_end))
        cur_t = t_end + gap

    # Assemble combined VO track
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

    n_vo = len(placements)
    fc = ";".join(fc_parts) + f";{''.join(amix_labels)}amix=inputs={n_vo}:normalize=0,atrim=0:{total_dur:.3f}[vo]"
    subprocess.run(
        cmd + ["-filter_complex", fc, "-map", "[vo]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", vo_wav],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    # Generate RMS energy-aligned Arabic word captions for each clause
    env, step_ms = read_wav_mono_envelope(vo_wav, step_ms=10)
    captions = []
    for c, t_s, t_e in placements:
        tokens = distribute_words_by_energy(env, step_ms, t_s, t_e, c["words"])
        for tok in tokens:
            tok["speaker"] = c["speaker"]
        captions.extend(tokens)

    # Mix ducked soundtrack.wav + synchronized SFX + loudnorm -14.0 LUFS
    sfx_cues = [
        ("anomaly_ping.wav" if reel["hook_type"] in ("hf", "fisco") else "tap.wav", 450, 0.30),
        ("shatter_impact.wav", round((s1_end - 0.12) * 1000), 0.34),
        ("card_flip_whoosh.wav", round((s3_start - 0.08) * 1000), 0.36),
        ("tap.wav", round((s3_start + 1.8) * 1000), 0.30),
        ("orbit_reassemble.wav", round((s4_start - 0.10) * 1000), 0.40),
        ("bloom.wav", round((s4_start + 1.15) * 1000), 0.32),
    ]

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
        f"afade=t=in:st=0:d=0.20,afade=t=out:st={max(0.5, total_dur - 1.4):.2f}:d=1.4,volume=0.25[m_raw]"
    )
    mix_fc = (
        f"{music_filter};"
        f"[0:a]asplit=2[vo_sc][vo_m];"
        f"[m_raw][vo_sc]sidechaincompress=threshold=0.020:ratio=4.5:attack=28:release=260:makeup=1.0[m_duck];"
        + ";".join(sfx_filters)
        + f";[vo_m]volume=1.15[vo_c];"
        + f"[vo_c][m_duck]{''.join(sfx_inputs)}amix=inputs={2 + len(sfx_cues)}:normalize=0:dropout_transition=0,"
        + "loudnorm=I=-14.0:LRA=7.0:TP=-1.5:linear=true,"
        + f"apad=whole_dur={total_dur:.3f},atrim=0:{total_dur:.3f}[final]"
    )
    subprocess.run(
        mix_cmd + ["-filter_complex", mix_fc, "-map", "[final]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", out_master],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    total_frames = round(total_dur * 60)
    s1_frames = round(s1_end * 60)
    s2_frames = round(s2_dur * 60)
    s4_frames = round(cta_len * 60)
    s3_frames = total_frames - s1_frames - s2_frames - s4_frames

    hook_src = (
        f"savefix/hf_hooks/{reel['hook_id']}.mp4"
        if reel["hook_type"] == "hf"
        else f"savefix/fisco/{reel['hook_id']}"
        if reel["hook_type"] == "fisco"
        else reel["hook_id"]
    )

    return {
        "id": reel["id"],
        "compId": comp_id,
        "date": reel["date"],
        "titleAr": reel["title_ar"],
        "hookType": reel["hook_type"],
        "hookSrc": hook_src,
        "hookCardTop": reel.get("hook_card_top", ""),
        "hookCardBig": reel.get("hook_card_big", ""),
        "stagePlate": f"savefix/stage_plates/{reel['stage_plate']}",
        "voiceMode": reel["voice_mode"],
        "accent": reel["accent"],
        "screenA": reel["screen_a"],
        "screenB": reel["screen_b"],
        "spotlightA": reel["spotlight_a"],
        "spotlightB": reel["spotlight_b"],
        "tapB": reel["tap_b"],
        "headerTag": reel["header_tag"],
        "headerPre": reel["header_pre"],
        "headerAccent": reel["header_accent"],
        "pills": reel["pills"],
        "ctaPre": reel["cta_pre"],
        "pinnedComment": reel["pinned_comment"],
        "audioSrc": f"savefix/dec_series/audio/{comp_id}.wav",
        "durationSec": total_dur,
        "durationFrames": total_frames,
        "sceneFrames": [s1_frames, s2_frames, s3_frames, s4_frames],
        "captions": captions,
    }


async def main():
    os.makedirs(AUDIO_OUT_DIR, exist_ok=True)
    os.makedirs(os.path.dirname(DATA_JSON_OUT), exist_ok=True)
    results = []
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp_dir:
        for reel in DECEMBER_REELS:
            print(f"[{reel['date']}] Synthesizing & mastering {reel['comp_id']} ({reel['voice_mode']})...")
            entry = await build_single_reel_audio(reel, tmp_dir)
            print(f"   -> {entry['durationSec']:.1f}s ({entry['durationFrames']}f), {len(entry['captions'])} caption words")
            results.append(entry)

    with open(DATA_JSON_OUT, "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    print(f"\nDONE: {len(results)} December Reels audio + synced captions written to {DATA_JSON_OUT}")


if __name__ == "__main__":
    asyncio.run(main())
