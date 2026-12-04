import json
import math
import os
import shutil
import struct
import subprocess
import wave

ROOT = r"D:\AntiGravity\Studio\studio-engine"
FFMPEG = r"C:\Users\FskaLony\AppData\Roaming\npm\ffmpeg.exe"
FFPROBE = r"C:\Users\FskaLony\AppData\Roaming\npm\ffprobe.exe"
if not os.path.exists(FFMPEG):
    FFMPEG = shutil.which("ffmpeg") or "ffmpeg"
if not os.path.exists(FFPROBE):
    FFPROBE = shutil.which("ffprobe") or "ffprobe"

MUSIC_WAV = os.path.join(ROOT, "public", "savefix", "audio", "soundtrack.wav")
SFX_DIR = os.path.join(ROOT, "public", "savefix", "sfx")


def read_wav_mono_envelope(wav_path: str, step_ms: int = 10) -> tuple[list[float], int]:
    """Read 48kHz stereo WAV and compute normalized RMS energy per step_ms window."""
    with wave.open(wav_path, "rb") as wf:
        sr = wf.getframerate()
        ch = wf.getnchannels()
        frames = wf.getnframes()
        raw = wf.readframes(frames)
    samples = struct.unpack(f"<{frames * ch}h", raw)
    step_samples = int(sr * step_ms / 1000)
    env: list[float] = []
    for idx in range(0, frames, step_samples):
        end = min(frames, idx + step_samples)
        acc = 0.0
        for s_i in range(idx, end):
            v = samples[s_i * ch] / 32768.0
            acc += v * v
        env.append(math.sqrt(acc / max(1, end - idx)))
    peak = max(env) or 1.0
    return [v / peak for v in env], step_ms


def build_vo_timeline(raw_vo_path: str, out_vo_wav: str, segments: list, total_dur: float) -> None:
    """Slice natural spoken blocks from raw VO and place them strictly on musical scene offsets."""
    splits = []
    filters = []
    labels = []
    for idx, (r_start, r_end, m_start, _) in enumerate(segments, start=1):
        dur = r_end - r_start
        delay_ms = round(m_start * 1000)
        fade_in = "afade=t=in:st=0:d=0.035," if idx > 1 else ""
        fade_out_st = max(0.05, dur - 0.07)
        splits.append(f"[v{idx}]")
        filters.append(
            f"[v{idx}]atrim=start={r_start:.3f}:end={r_end:.3f},asetpts=PTS-STARTPTS,"
            f"{fade_in}afade=t=out:st={fade_out_st:.3f}:d=0.07,"
            f"adelay={delay_ms}|{delay_ms},apad=whole_dur={total_dur + 0.5:.3f}[s{idx}]"
        )
        labels.append(f"[s{idx}]")

    n = len(segments)
    fc = (
        f"[0:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=75,asplit={n}{''.join(splits)};"
        + ";".join(filters)
        + ";"
        + f"{''.join(labels)}amix=inputs={n}:normalize=0,atrim=0:{total_dur:.3f},apad=whole_dur={total_dur:.3f},atrim=0:{total_dur:.3f}[vo]"
    )
    subprocess.run(
        [FFMPEG, "-y", "-i", raw_vo_path, "-filter_complex", fc, "-map", "[vo]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", out_vo_wav],
        check=True,
    )


def distribute_words_by_energy(
    env: list[float],
    step_ms: int,
    start_sec: float,
    end_sec: float,
    words: list[str],
) -> list[dict]:
    """Allocate word timings proportionally using phoneme length + real vocal envelope density."""
    start_ms = round(start_sec * 1000)
    end_ms = round(end_sec * 1000)
    span_ms = max(120, end_ms - start_ms)

    def weight(w: str) -> float:
        clean = w.replace("ّ", "")
        return max(2.2, len(clean) * 0.9 + (1.6 if any(c in w for c in ["؟", ".", "..", "!"]) else 0.0))

    raw_weights = [weight(w) for w in words]
    total_w = sum(raw_weights)

    b0 = max(0, start_ms // step_ms)
    b1 = min(len(env), (end_ms // step_ms) + 1)
    weights_bins = [max(0.18, env[i]) for i in range(b0, b1)]
    cum = [0.0]
    for e in weights_bins:
        cum.append(cum[-1] + e)
    total_energy = cum[-1] or 1.0

    def energy_to_ms(frac: float) -> int:
        target = frac * total_energy
        for k in range(len(cum) - 1):
            if cum[k + 1] >= target:
                local = (target - cum[k]) / max(1e-6, cum[k + 1] - cum[k])
                pos_frac = (k + local) / max(1, len(weights_bins))
                return round(start_ms + pos_frac * span_ms)
        return end_ms

    captions = []
    acc_w = 0.0
    prev_ms = start_ms
    for i, w in enumerate(words):
        acc_w += raw_weights[i]
        next_ms = end_ms if i == len(words) - 1 else max(prev_ms + 90, energy_to_ms(acc_w / total_w))
        captions.append(
            {
                "text": (" " if i > 0 else "") + w,
                "startMs": prev_ms,
                "endMs": next_ms,
                "timestampMs": prev_ms,
                "confidence": 0.98,
            }
        )
        prev_ms = next_ms
    return captions


def write_captions(vo_wav_path: str, out_json: str, segments: list) -> list[dict]:
    env, step_ms = read_wav_mono_envelope(vo_wav_path, step_ms=10)
    all_captions: list[dict] = []
    for r_start, _, m_start, clauses in segments:
        offset_sec = m_start - r_start
        for c_start, c_end, words in clauses:
            all_captions.extend(
                distribute_words_by_energy(env, step_ms, c_start + offset_sec, c_end + offset_sec, words)
            )
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(all_captions, f, ensure_ascii=False, indent=2)
    return all_captions


def mix_master(
    vo_wav_path: str,
    out_master_wav: str,
    sfx_cues: list[tuple[str, int, float]],
    total_dur: float,
    music_vol: float = 0.26,
) -> None:
    """Mix VO + ducked soundtrack + SFX hits and normalize to EBU R128 -14 LUFS."""
    cmd = [FFMPEG, "-y", "-i", vo_wav_path, "-i", MUSIC_WAV]
    for name, _, _ in sfx_cues:
        cmd.extend(["-i", os.path.join(SFX_DIR, name)])

    sfx_chains = []
    sfx_inputs = []
    for idx, (_, delay_ms, vol) in enumerate(sfx_cues, start=2):
        lbl = f"sfx{idx}"
        sfx_chains.append(f"[{idx}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={delay_ms}|{delay_ms},volume={vol:.2f}[{lbl}]")
        sfx_inputs.append(f"[{lbl}]")

    if total_dur <= 30.0:
        music_chain = (
            f"[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{total_dur + 0.2:.3f},asetpts=PTS-STARTPTS,"
            f"afade=t=in:st=0:d=0.22,afade=t=out:st={max(0.5, total_dur - 1.6):.2f}:d=1.6,volume={music_vol:.2f}[music_raw]"
        )
    else:
        tail = total_dur - 28.0 + 1.5
        music_chain = (
            f"[1:a]aresample=48000,aformat=channel_layouts=stereo,asplit=2[m1][m2];"
            f"[m1]atrim=0:30.000,asetpts=PTS-STARTPTS[ma];"
            f"[m2]atrim=0:{tail:.3f},asetpts=PTS-STARTPTS[mb];"
            f"[ma][mb]acrossfade=d=2.0:c1=tri:c2=tri,atrim=0:{total_dur + 0.2:.3f},"
            f"afade=t=in:st=0:d=0.25,afade=t=out:st={total_dur - 1.8:.2f}:d=1.8,volume={music_vol:.2f}[music_raw]"
        )

    total_mix_inputs = 2 + len(sfx_cues)
    fc = (
        f"{music_chain};"
        f"[0:a]asplit=2[vo_sc][vo_main];"
        f"[music_raw][vo_sc]sidechaincompress=threshold=0.020:ratio=4.5:attack=30:release=280:makeup=1.0[music_ducked];"
        + ";".join(sfx_chains)
        + ";"
        + f"[vo_main]volume=1.12[vo_clean];"
        + f"[vo_clean][music_ducked]{''.join(sfx_inputs)}"
        + f"amix=inputs={total_mix_inputs}:normalize=0:dropout_transition=0,"
        + "loudnorm=I=-14.0:LRA=7.0:TP=-1.5:linear=true,"
        + f"apad=whole_dur={total_dur:.3f},atrim=0:{total_dur:.3f}[final]"
    )

    cmd.extend(["-filter_complex", fc, "-map", "[final]", "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", out_master_wav])
    subprocess.run(cmd, check=True)


def verify_master(master_path: str) -> None:
    dur = subprocess.check_output(
        [FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", master_path],
        text=True,
    ).strip()
    print(f"MASTER_WAV: {master_path} -> duration={dur}s")
    proc = subprocess.run(
        [FFMPEG, "-i", master_path, "-af", "loudnorm=I=-14:TP=-1.5:print_format=summary", "-f", "null", "-"],
        capture_output=True,
        text=True,
        check=True,
    )
    for line in proc.stderr.splitlines():
        if "Input " in line:
            print(" ", line)
