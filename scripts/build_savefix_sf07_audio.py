import os
from audio_master_lib import ROOT, build_vo_timeline, mix_master, verify_master, write_captions

RAW_VO = os.path.join(ROOT, "public", "savefix", "generated", "savefix_sf07_vo_raw.mp3")
OUT_VO_24S = os.path.join(ROOT, "public", "savefix", "generated", "savefix_sf07_vo_24s.wav")
OUT_MASTER = os.path.join(ROOT, "public", "savefix", "generated", "savefix_sf07_master.wav")
OUT_CAPTIONS = os.path.join(ROOT, "public", "savefix", "generated", "savefix_sf07_captions.json")

TOTAL_DUR = 24.000

# Exact scene placement for SF-07 (4 scenes x 3 bars = 12 bars @ 120 BPM = 24.000s):
#  S1 (cafe-human-hook):  0.00 ->  6.00s | VO starts t=0.20s -> ends 5.69s
#  S2 (timecost-xray):    6.00 -> 12.00s | VO starts t=6.20s -> ends 11.58s
#  S3 (voice-focus-grid): 12.00 -> 18.00s | VO starts t=12.20s -> ends 17.53s
#  S4 (sf07-emblem-cta):  18.00 -> 24.00s | VO starts t=18.25s -> ends 22.30s
SEGMENTS = [
    (
        0.000,
        5.750,
        0.200,
        [
            (0.000, 2.430, ["٤٥٠", "جنيه", "في", "خروجة", "كافيه؟!"]),
            (3.073, 3.843, ["ده", "مش", "رقم.."]),
            (4.255, 5.489, ["ده", "يوم", "ونص", "من", "شغلك!"]),
        ],
    ),
    (
        5.820,
        11.660,
        6.020,
        [
            (6.066, 8.911, ["في", "SaveFix،", "كل", "مصروف", "بيتحسب", "بساعات", "حياتك"]),
            (9.201, 11.450, ["ويتوقّعلك", "نهاية", "الشهر", "قبل", "ما", "تحس"]),
        ],
    ),
    (
        11.720,
        17.440,
        12.040,
        [
            (11.893, 13.223, ["سجّل", "بصوتك", "في", "ثانية"]),
            (13.601, 17.220, ["واقفل", "التطبيقات", "المشتتة", "بـ Focus Lock", "لحد", "ما", "تخلص", "عاداتك"]),
        ],
    ),
    (
        17.480,
        21.708,
        18.080,
        [
            (17.658, 18.982, ["اسأل", "نفسك", "قبل", "ما", "تدفع.."]),
            (19.362, 21.708, ["حمّل", "SaveFix", "مجانًا", "من", "Google Play"]),
        ],
    ),
]

SFX_CUES = [
    ("anomaly_ping.wav", 2950, 0.36),       # 2.95s: S1 receipt Time Cost shock ping
    ("shatter_impact.wav", 5900, 0.34),     # 5.90s: S1->S2 glitchSlice from cafe into Stage3D
    ("tap.wav", 9300, 0.32),                # 9.30s: S2 Cashflow Forecast highlight
    ("card_flip_whoosh.wav", 11920, 0.38),  # 11.92s: S2->S3 lightSweep onto grid
    ("voice_mic_chime.wav", 12250, 0.34),   # 12.25s: S3 Quick Voice Capture mic pulse
    ("lock_slam.wav", 14800, 0.42),         # 14.80s: S3 Focus Lock 80% threshold slam
    ("orbit_reassemble.wav", 17920, 0.42),  # 17.92s: S3->S4 noiseDissolve particle swarm -> emblem
    ("bloom.wav", 20050, 0.34),             # 20.05s: S4 Google Play badge bloom
]


if __name__ == "__main__":
    build_vo_timeline(RAW_VO, OUT_VO_24S, SEGMENTS, TOTAL_DUR)
    caps = write_captions(OUT_VO_24S, OUT_CAPTIONS, SEGMENTS)
    print(f"SF07_CAPTIONS: {len(caps)} word tokens written to {OUT_CAPTIONS}")
    mix_master(OUT_VO_24S, OUT_MASTER, SFX_CUES, TOTAL_DUR, music_vol=0.26)
    verify_master(OUT_MASTER)
