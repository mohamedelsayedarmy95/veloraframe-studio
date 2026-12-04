import asyncio
import json
import os
import subprocess
import edge_tts

OUT_DIR = r"D:\AntiGravity\Studio\studio-engine\public\savefix\generated"
SFX_DIR = r"D:\AntiGravity\Studio\studio-engine\public\savefix\sfx"
MUSIC = r"D:\AntiGravity\Studio\studio-engine\public\savefix\audio\soundtrack.wav"
os.makedirs(OUT_DIR, exist_ok=True)

SCRIPT_EN_PROMO = (
    "Every day, hours disappear into endless scrolling, and money vanishes without a trace. "
    "Meet SaveFix: the private Life Brain that connects your habits, your focus, and your finances. "
    "Log any expense in one second by voice, or offline from bank alerts. "
    "See impulse purchases in real days of your life. "
    "And lock distracting apps until eighty percent of your daily habits are done. "
    "Offline-first. Zero clutter. Download SaveFix today on Google Play."
)


async def synth_with_captions(text: str, voice: str, rate: str, mp3_path: str, cap_json_path: str):
    comm = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary")
    captions = []
    with open(mp3_path, "wb") as f:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start_ms = round(chunk["offset"] / 10000)
                dur_ms = round(chunk["duration"] / 10000)
                captions.append(
                    {
                        "text": (" " if captions else "") + chunk["text"],
                        "startMs": start_ms,
                        "endMs": start_ms + dur_ms,
                        "timestampMs": start_ms + dur_ms // 2,
                        "confidence": 1.0,
                    }
                )
    with open(cap_json_path, "w", encoding="utf-8") as cf:
        json.dump(captions, cf, ensure_ascii=False, indent=2)
    return captions


def main():
    vo_mp3 = os.path.join(OUT_DIR, "play_promo_en_vo.mp3")
    cap_json = os.path.join(OUT_DIR, "play_promo_en_captions.json")
    master_wav = os.path.join(OUT_DIR, "play_promo_en_master.wav")

    caps = asyncio.run(
        synth_with_captions(SCRIPT_EN_PROMO, "en-US-ChristopherNeural", "+12%", vo_mp3, cap_json)
    )
    delay_ms = 900
    vo_end_ms = caps[-1]["endMs"] + delay_ms
    total_sec = round((vo_end_ms + 2200) / 1000.0, 2)
    print(f"Generated EN Promo VO: {len(caps)} words -> vo_end={vo_end_ms}ms, master_duration={total_sec}s ({round(total_sec*60)} frames @ 60fps)")

    t1 = 2700
    t2 = int(vo_end_ms * 0.34)
    t3 = int(vo_end_ms * 0.68)
    t4 = max(vo_end_ms - 600, t3 + 1500)
    fade_out_st = round(total_sec - 1.6, 2)

    cmd = [
        "ffmpeg", "-y",
        "-i", vo_mp3,
        "-stream_loop", "-1", "-i", MUSIC,
        "-i", os.path.join(SFX_DIR, "whoosh.wav"),
        "-i", os.path.join(SFX_DIR, "voice_mic_chime.wav"),
        "-i", os.path.join(SFX_DIR, "lock_slam.wav"),
        "-i", os.path.join(SFX_DIR, "bloom.wav"),
        "-filter_complex",
        (
            f"[0:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay={delay_ms}|{delay_ms},volume=1.35,apad[vo];"
            f"[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.18,afade=t=in:st=0:d=0.6,afade=t=out:st={fade_out_st}:d=1.6[bgm];"
            f"[2:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay={t1}|{t1},volume=0.55[sfx1];"
            f"[3:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay={t2}|{t2},volume=0.50[sfx2];"
            f"[4:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay={t3}|{t3},volume=0.62[sfx3];"
            f"[5:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay={t4}|{t4},volume=0.50[sfx4];"
            "[vo][bgm]sidechaincompress=threshold=0.025:ratio=5:attack=15:release=260[ducked];"
            "[ducked][sfx1][sfx2][sfx3][sfx4]amix=inputs=5:duration=longest:normalize=0,"
            f"atrim=0:{total_sec},loudnorm=I=-14:TP=-1.5:LRA=9[out]"
        ),
        "-map", "[out]",
        "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le",
        master_wav,
    ]
    subprocess.run(cmd, check=True)
    for c in caps:
        c["startMs"] += delay_ms
        c["endMs"] += delay_ms
        if c["timestampMs"] is not None:
            c["timestampMs"] += delay_ms
    with open(cap_json, "w", encoding="utf-8") as cf:
        json.dump(caps, cf, ensure_ascii=False, indent=2)
    with open(os.path.join(OUT_DIR, "play_promo_en_meta.json"), "w", encoding="utf-8") as mf:
        json.dump({"durationSec": total_sec, "durationFrames60": round(total_sec * 60), "voEndMs": vo_end_ms}, mf, indent=2)
    print("Master WAV & synced captions written cleanly:", master_wav)


if __name__ == "__main__":
    main()
