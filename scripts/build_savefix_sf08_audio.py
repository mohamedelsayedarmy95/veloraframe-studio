import os
from audio_master_lib import ROOT, build_vo_timeline, mix_master, verify_master, write_captions

RAW_VO = os.path.join(ROOT, "public", "savefix", "generated", "savefix_sf08_vo_raw.mp3")
OUT_VO_24S = os.path.join(ROOT, "public", "savefix", "generated", "savefix_sf08_vo_24s.wav")
OUT_MASTER = os.path.join(ROOT, "public", "savefix", "generated", "savefix_sf08_master.wav")
OUT_CAPTIONS = os.path.join(ROOT, "public", "savefix", "generated", "savefix_sf08_captions.json")

TOTAL_DUR = 24.000

# Exact scene placement for SF-08 (4 scenes x 3 bars = 12 bars @ 120 BPM = 24.000s):
#  S1 (night-scroll-hook):    0.00 ->  6.00s | VO starts t=0.14s -> ends 5.80s
#  S2 (burnout-focus-stage):  6.00 -> 12.00s | VO starts t=6.29s -> ends 11.77s
#  S3 (sayno-coach-stage):   12.00 -> 18.00s | VO starts t=12.39s -> ends 16.03s
#  S4 (sf08-emblem-cta):     18.00 -> 24.00s | VO starts t=18.32s -> ends 21.69s
SEGMENTS = [
    (
        0.000,
        5.820,
        0.140,
        [
            (0.000, 1.130, ["الساعة", "اتنين", "بالليل.."]),
            (1.490, 3.010, ["ولسه", "بتسحب", "في", "ريلز", "ع", "الفاضي؟"]),
            (3.660, 5.660, ["عشان", "كده", "بتصحى", "وطاقتك", "مسحوبة!"]),
        ],
    ),
    (
        5.950,
        11.720,
        6.120,
        [
            (6.110, 8.940, ["فوكس", "لوك", "في", "SaveFix", "بيقفل", "تطبيقات", "التشتيت.."]),
            (9.160, 11.630, ["لحد", "ما", "تخلّص", "٨٠٪", "من", "عاداتك!"]),
        ],
    ),
    (
        11.800,
        15.720,
        12.220,
        [
            (11.960, 15.610, ["ويراقب", "إجهادك", "ويدّيك", "رد", "ذوق", "يحمي", "وقتك", "قبل", "ما", "تنهار."]),
        ],
    ),
    (
        15.850,
        19.644,
        18.120,
        [
            (16.040, 17.090, ["نفسك", "في", "بكرة", "أهدى؟"]),
            (17.360, 19.450, ["حمّل", "SaveFix", "مجانًا", "من", "Google Play"]),
        ],
    ),
]

SFX_CUES = [
    ("anomaly_ping.wav", 3450, 0.34),       # 3.45s: S1 burnout exhaustion cue
    ("shatter_impact.wav", 5900, 0.36),     # 5.90s: S1->S2 glitchSlice into Stage3D
    ("lock_slam.wav", 9650, 0.44),          # 9.65s: S2 Focus Lock 80% threshold engage
    ("card_flip_whoosh.wav", 11920, 0.38),  # 11.92s: S2->S3 lightSweep to Say-No stage
    ("tap.wav", 14200, 0.32),               # 14.20s: S3 Say-No Draft CTA tap
    ("orbit_reassemble.wav", 17920, 0.42),  # 17.92s: S3->S4 noiseDissolve particle swarm -> emblem
    ("bloom.wav", 20050, 0.34),             # 20.05s: S4 Google Play badge bloom
]


if __name__ == "__main__":
    build_vo_timeline(RAW_VO, OUT_VO_24S, SEGMENTS, TOTAL_DUR)
    caps = write_captions(OUT_VO_24S, OUT_CAPTIONS, SEGMENTS)
    print(f"SF08_CAPTIONS: {len(caps)} word tokens written to {OUT_CAPTIONS}")
    mix_master(OUT_VO_24S, OUT_MASTER, SFX_CUES, TOTAL_DUR, music_vol=0.26)
    verify_master(OUT_MASTER)
