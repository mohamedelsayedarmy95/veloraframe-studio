"""
Generates PROJECTS/SAVEFIX/deliverables/SaveFix_December_2026_Calendar_Pack.md
with copy-pasteable TikTok, Instagram (zero-URL), YouTube Shorts (#Shorts + link),
and Facebook descriptions + Pinned Comments + exact file paths for all 31 days (Dec 1-31).
"""

import json
import os
from december_catalog import DECEMBER_REELS

ROOT = r"D:\AntiGravity\Studio\studio-engine"
DATA_JSON = os.path.join(ROOT, "src", "savefix", "decemberSeriesData.json")
OUT_MD = os.path.join(ROOT, "PROJECTS", "SAVEFIX", "deliverables", "SaveFix_December_2026_Calendar_Pack.md")

PLAY_URL = "https://play.google.com/store/apps/details?id=com.lifeos.tracker"


def make_social_copy(reel: dict, info: dict) -> dict:
    title_ar = reel["title_ar"]
    spoken = " ".join(" ".join(c[2]) for c in reel["clauses"][:-1])
    hook_emoji = "🚗🔥" if "Garage" in reel["comp_id"] or "Brake" in reel["comp_id"] else "🧠💸" if "Time" in reel["comp_id"] or "Budget" in reel["comp_id"] or "Sms" in reel["comp_id"] else "🔒📱"

    tt_ig = f"""{title_ar} {hook_emoji}

{spoken}

مع SaveFix بتسيطر على مصاريفك وعاداتك ووقتك ١٠٠٪ أوفلاين على جهازك بدون إعلانات أو رفع بياناتك لسحابة!

اكتب SaveFix (سيف فيكس) في بحث Google Play وحمّله مجانًا دلوقتي 👇

#SaveFix #سيف_فيكس #إدارة_المصاريف #توفير_الفلوس #تنظيم_الوقت #انتاجية #FocusLock #عادات_يومية #مصر"""

    yt_title = f"{title_ar} {hook_emoji} | SaveFix سيف فيكس #Shorts"
    if len(yt_title) > 98:
        yt_title = yt_title[:95] + "..."

    yt_fb = f"""{title_ar} {hook_emoji}

{spoken}

حمّل SaveFix الآن مجانًا على Google Play:
{PLAY_URL}

#SaveFix #سيف_فيكس #إدارة_المصاريف #تنظيم_الوقت #Shorts #مصر"""

    return {
        "tt_ig": tt_ig,
        "yt_title": yt_title,
        "yt_fb": yt_fb,
        "duration": info["durationSec"],
        "comp_id": reel["comp_id"],
    }


def main():
    with open(DATA_JSON, "r", encoding="utf-8") as f:
        data_list = json.load(f)
    by_id = {x["id"]: x for x in data_list}

    lines = [
        "# سلسلة SaveFix الكاملة لشهر ديسمبر 2026 (Dec 1 – Dec 31 | 31 Reels @ 60 FPS)",
        "",
        "## قواعد النشر الحاكمة لكسر الحصار ورفع الريتش:",
        "- **TikTok (`@savefix`)**: رفع أصلي/يدوي الساعة **`11:45 PM` القاهرة (`GMT+2`)** · الخصوصية `Everyone` · **تفعيل `AI-generated content = OFF`** · **صفر روابط URL في الوصف**.",
        "- **YouTube Shorts + Facebook (`9:00 PM` القاهرة)** + **Instagram Reels (`@savefixapp` بعد فك التهدئة من 2 ديسمبر)**: فصل كابشن إنستجرام ليكون **بدون روابط خارجية نهائياً**، بينما يحتفظ YouTube Shorts (`#Shorts`) وFacebook برابط المتجر المباشر.",
        "- **التعليق المثبّت (Pinned Debate Trigger)**: يُنشر مباشرة بعد البوست لرفع نسبة التعليقات والإكمال.",
        "- **مجلد الرفع الجاهز (`< 50 MiB` بدون ميتاداتا AI)**: `C:\\Users\\FskaLony\\Downloads\\SaveFix_December_2026_Reels\\`",
        "",
        "---",
        "",
        "## أول يومين (مُنتَجان ومُجدوَلان مسبقاً على TikTok و Metricool ✅)",
        "- **2026-12-01 (`SF-07`) — «٤٥٠ جنيه في خروجة كافيه = يوم ونص شغل»** (`24.0s` | `ElevenLabs Ashraf`) -> راجع [SaveFix_CafeShock_Release_Pack.md](SaveFix_CafeShock_Release_Pack.md) (مُجدوَل: TikTok `7713730354909170996` + Metricool FB/YT).",
        "- **2026-12-02 (`SF-08`) — «الساعة ٢ بالليل والريلز سرقك»** (`24.0s` | `ElevenLabs Ashraf`) -> راجع [SaveFix_NightScroll_Release_Pack.md](SaveFix_NightScroll_Release_Pack.md) (مُجدوَل: TikTok `7713844320046157108` + Metricool FB/YT/IG comeback).",
        "",
        "---",
        "",
    ]

    for reel in DECEMBER_REELS:
        info = by_id[reel["id"]]
        cp = make_social_copy(reel, info)
        social_file = f"{reel['date']}_{reel['id']}_{reel['comp_id']}_Social.mp4"
        lines.extend([
            f"## {reel['date']} (`{reel['id']}`) — «{reel['title_ar']}»",
            f"- **Composition:** `{reel['comp_id']}` | **المدة:** `{cp['duration']:.1f}s` (`60 FPS`) | **الأسلوب:** `{reel['hook_type']}` + `ElevenLabs {info.get('voiceMode', reel['voice_mode'])}` | **3D Stage:** `{reel['stage_plate']}`",
            f"- **ملف السوشيال (`< 50 MiB`):** `D:\\AntiGravity\\Studio\\studio-engine\\out\\december_2026\\social\\{social_file}`",
            f"- **نسخة Downloads:** `C:\\Users\\FskaLony\\Downloads\\SaveFix_December_2026_Reels\\{social_file}`",
            f"- **التعليق المثبّت:** > {reel['pinned_comment']}",
            "",
            f"### وصف TikTok & Instagram Reels (بدون URL):",
            "```text",
            cp["tt_ig"],
            "```",
            "",
            f"### عنوان ووصف YouTube Shorts & Facebook:",
            f"- **العنوان:** `{cp['yt_title']}`",
            "```text",
            cp["yt_fb"],
            "```",
            "",
            "---",
            "",
        ])

    with open(OUT_MD, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"CALENDAR PACK WRITTEN: {OUT_MD} ({len(DECEMBER_REELS)} new days + SF-07/08)")


if __name__ == "__main__":
    main()
