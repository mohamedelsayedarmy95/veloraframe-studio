"""
Generates all 18 bespoke bright/high-contrast HyperFrames (GSAP 3 + SVG + RTL Cairo/NotoSansArabic)
opening Hook Plates (4.20s @ 60 FPS, 1080x1920) directly into public/savefix/hf_hooks/*.mp4.
Uses GPU hardware encoding (--gpu) cleanly and strips container metadata.
"""

import os
import shutil
import subprocess
from december_catalog import DECEMBER_REELS

ROOT = r"D:\AntiGravity\Studio\studio-engine"
HF_PROJECTS = os.path.join(ROOT, "projects", "hf_hooks")
HF_OUT_DIR = os.path.join(ROOT, "public", "savefix", "hf_hooks")
FONT_SRC = os.path.join(ROOT, "public", "fonts", "NotoSansArabic.ttf")
FFMPEG = r"C:\Users\FskaLony\AppData\Roaming\npm\ffmpeg.exe"

HOOK_TEMPLATES = {
    "hf_09_sms_ping": {
        "bg": "radial-gradient(circle at 50% 30%, #FFFFFF 0%, #EDF2F7 65%, #CBD5E1 100%)",
        "tag": "🏦 رسالة بنك فورية • الآن",
        "headline": "تم خصم <span style='color:#E11D48'>١,٤٥٠ جنيه</span><br/>كافيهات وطلبات!",
        "sub": "بتتكرر كل أسبوع ومبتفتكرش راحت فين؟",
        "badge": "-1,450 EGP LEAK",
        "accent": "#E11D48",
        "darkCard": True,
    },
    "hf_11_garage_gauge": {
        "bg": "radial-gradient(circle at 50% 35%, #FFF7ED 0%, #FFEDD5 55%, #FED7AA 100%)",
        "tag": "🚗 تحذير صيانة العربية • 87,500 كم",
        "headline": "زيت الموتور <span style='color:#DC2626'>١٥٠٪</span><br/>وتيل الفرامل <span style='color:#EA580C'>١٠٦٪</span> متأخر!",
        "sub": "نسيان الغيار يكلفك عمرة بآلاف الجنيهات",
        "badge": "CRITICAL: 3 PARTS OVERDUE",
        "accent": "#DC2626",
        "darkCard": True,
    },
    "hf_13_receipt_unroll": {
        "bg": "radial-gradient(circle at 50% 30%, #F8FAFC 0%, #E2E8F0 75%, #CBD5E1 100%)",
        "tag": "🧾 كشف ريسيتات آخر الشهر",
        "headline": "٥٧٪ شوبينج = <span style='color:#0284C7'>٥,٢١٠ جنيه</span><br/>طارت في طلبات صغيرة!",
        "sub": "مش حاسس بيهم عشان متسجلوش",
        "badge": "57% DISCRETIONARY LEAK",
        "accent": "#0284C7",
        "darkCard": True,
    },
    "hf_14_light_split": {
        "bg": "linear-gradient(180deg, #FAF8F5 0%, #F1EAE0 100%)",
        "tag": "⚡ اختبار طاقة فلوسك",
        "headline": "٤٠٪ أساسيات • ٥٩٪ متعة<br/><span style='color:#9333EA'>٠٪ لبناء مستقبلك!</span>",
        "sub": "لو مرتبك مبيبنيش حاجة، الخلل في التوزيعة",
        "badge": "GROWTH RATIO: 0%",
        "accent": "#9333EA",
        "darkCard": True,
    },
    "hf_16_clock_flip": {
        "bg": "radial-gradient(circle at 50% 28%, #0F172A 0%, #020617 100%)",
        "tag": "🌙 02:14 AM • قفل التشتيت",
        "headline": "ساعتين سحب ريلز<br/><span style='color:#00FFA3'>قانون الـ ٨٠٪ هيوقفك!</span>",
        "sub": "تيك توك مش هيفتح غير بعد عاداتك",
        "badge": "80% HABIT FOCUS LOCK",
        "accent": "#00FFA3",
        "darkCard": False,
    },
    "hf_17_payday_burn": {
        "bg": "radial-gradient(circle at 50% 35%, #ECFDF5 0%, #D1FAE5 65%, #A7F3D0 100%)",
        "tag": "💰 تحدي التوفير الذكي",
        "headline": "وفّر <span style='color:#059669'>٦٠١ جنيه</span> كل شهر<br/>من غير ما تلمس الأساسيات!",
        "sub": "بتقليل ٢٠٪ بس من الشوبينج الاختياري",
        "badge": "+601 EGP/MO SAVED",
        "accent": "#059669",
        "darkCard": True,
    },
    "hf_19_whatsapp_invite": {
        "bg": "radial-gradient(circle at 50% 35%, #F0FDF4 0%, #DCFCE7 70%, #BBF7D0 100%)",
        "tag": "💬 رسالة صحابك على الواتساب",
        "headline": "«يلا خروجة بـ ٥٠٠ جنيه النهاردة؟»<br/><span style='color:#059669'>إزاي تقول لأ بذوق؟</span>",
        "sub": "محرك Say-No بيكتبلك الرد المناسب في ثانية",
        "badge": "AI GRACEFUL DECLINE",
        "accent": "#059669",
        "darkCard": True,
    },
    "hf_21_midmonth_radar": {
        "bg": "radial-gradient(circle at 50% 30%, #FFF1F2 0%, #FFE4E6 65%, #FECDD3 100%)",
        "tag": "📅 إحنا في نص الشهر (١٥ ديسمبر)",
        "headline": "معدل حرقك <span style='color:#E11D48'>٣٣٦ جنيه / يوم</span><br/>التوقع: ٦,٥٥٤ جنيه!",
        "sub": "اعرف مرتبك هيكفي لليوم ٣٠ ولا لأ من دلوقتي",
        "badge": "336 EGP/DAY BURN RATE",
        "accent": "#E11D48",
        "darkCard": True,
    },
    "hf_22_life_score": {
        "bg": "linear-gradient(160deg, #F5F3FF 0%, #EDE9FE 55%, #DDD6FE 100%)",
        "tag": "🎯 مؤشر حياتك الشامل",
        "headline": "لو يومك ليه درجة من <span style='color:#7C3AED'>١٠٠</span><br/>هتجيب كام النهاردة؟",
        "sub": "الفلوس + العادات + الإنتاجية في رقم واحد",
        "badge": "30-DAY LIFE INDEX",
        "accent": "#7C3AED",
        "darkCard": True,
    },
    "hf_25_card_alert": {
        "bg": "radial-gradient(circle at 50% 35%, #EFF6FF 0%, #DBEAFE 65%, #BFDBFE 100%)",
        "tag": "💳 كشف الكريدت كارد",
        "headline": "نسيت قسط الكارت<br/><span style='color:#2563EB'>وفوايد البنك مستنياك؟!</span>",
        "sub": "تابع الكروت المدفوعة وصافيك ١٣,٢١٥ ج.م لحظياً",
        "badge": "CREDIT CARD CONTROL",
        "accent": "#2563EB",
        "darkCard": True,
    },
    "hf_27_brake_warning": {
        "bg": "radial-gradient(circle at 50% 30%, #FEF2F2 0%, #FEE2E2 65%, #FECACA 100%)",
        "tag": "⚠️ أمان عربيتك خط أحمر",
        "headline": "تيل الفرامل متأخر <span style='color:#DC2626'>٢,٥٠٠ كم</span><br/>والجيربوكس على ٥٣٪!",
        "sub": "صيانة وقائية أوفر ألف مرة من الأعطال المفاجئة",
        "badge": "MY GARAGE PREVENTIVE",
        "accent": "#DC2626",
        "darkCard": True,
    },
    "hf_28_budget_red_alert": {
        "bg": "radial-gradient(circle at 50% 30%, #FFFBEB 0%, #FEF3C7 65%, #FDE68A 100%)",
        "tag": "🚨 إنذار تجاوز الدخل",
        "headline": "مصاريفك <span style='color:#D97706'>٢٠,٢٥٠ جنيه</span><br/>أعلى من دخلك ١٨,٠٠٠!",
        "sub": "سيف فيكس ينبهك بالأحمر ويقترحلك التقسيمة الصح",
        "badge": "SMART BUDGET GUARD",
        "accent": "#D97706",
        "darkCard": True,
    },
    "hf_29_evening_830": {
        "bg": "radial-gradient(circle at 50% 30%, #064E3B 0%, #022C22 65%, #020617 100%)",
        "tag": "🕣 تذكير الساعة ٨:٣٠ مساءً",
        "headline": "دقيقتين كل ليلة<br/><span style='color:#00FFA3'>يبنوا سلسلة التزام ٣٠ يوم!</span>",
        "sub": "اقفل مهامك وسجّل مصروفك قبل النوم",
        "badge": "8:30 PM DAILY RITUAL",
        "accent": "#00FFA3",
        "darkCard": False,
    },
    "hf_30_time_vs_price": {
        "bg": "linear-gradient(160deg, #FAF8F5 0%, #E7E0D6 100%)",
        "tag": "⏱️ الحسبة الحقيقية للشراء",
        "headline": "٥٠٠ جنيه = <span style='color:#D97706'>يوم شغل كامل</span><br/>من عمرك وتعبك!",
        "sub": "شوف كل سعر بساعات شغلك قبل ما تدفع",
        "badge": "TIME COST ENGINE",
        "accent": "#D97706",
        "darkCard": True,
    },
    "hf_32_tools_matrix": {
        "bg": "radial-gradient(circle at 50% 30%, #F0F9FF 0%, #E0F2FE 65%, #BAE6FD 100%)",
        "tag": "🧰 قائمة ذكاء المال الشاملة",
        "headline": "<span style='color:#0284C7'>١١ أداة مالية</span> قوية<br/>في مكان واحد أوفلاين!",
        "sub": "كروت • جيوب • تصدير CSV • تحليل مزاج وصرف",
        "badge": "11 SMART FINANCE TOOLS",
        "accent": "#0284C7",
        "darkCard": True,
    },
    "hf_34_one_vs_five": {
        "bg": "linear-gradient(170deg, #F8FAFC 0%, #E2E8F0 100%)",
        "tag": "📱 نظّف تليفونك دلوقتي",
        "headline": "بدل <span style='color:#E11D48'>٥ تطبيقات</span> متفرقين<br/><span style='color:#0284C7'>عقل ذكي واحد أوفلاين!</span>",
        "sub": "فلوسك + عاداتك + عربيتك + تركيزك في SaveFix",
        "badge": "ALL-IN-ONE LIFE BRAIN OS",
        "accent": "#0284C7",
        "darkCard": True,
    },
    "hf_35_biometric_lock": {
        "bg": "radial-gradient(circle at 50% 30%, #0F172A 0%, #020617 100%)",
        "tag": "🔐 قفل بصمة + إخفاء الشاشات",
        "headline": "افتح حساباتك في المواصلات<br/><span style='color:#38BDF8'>بسرّية تامة وأوفلاين!</span>",
        "sub": "تشفير محلي ١٠٠٪ + إخفاء الأرصدة الحساسة",
        "badge": "BIOMETRIC PRIVATE VAULT",
        "accent": "#38BDF8",
        "darkCard": False,
    },
    "hf_36_jan_reset": {
        "bg": "radial-gradient(circle at 50% 30%, #FEFCE8 0%, #FEF08A 60%, #FDE047 100%)",
        "tag": "🎆 جاهز ليوم ١ يناير ٢٠٢٧؟",
        "headline": "اضبط ميزانية السنة الجديدة<br/><span style='color:#B45309'>في ١٠ ثواني بضغطة واحدة!</span>",
        "sub": "توزيع ذكي لأهدافك ومصاريفك قبل الزحمة",
        "badge": "2027 BUDGET READY",
        "accent": "#B45309",
        "darkCard": True,
    },
}


def build_html(hook_id: str, cfg: dict) -> str:
    card_bg = "rgba(11, 18, 34, 0.94)" if cfg["darkCard"] else "rgba(255, 255, 255, 0.10)"
    card_txt = "#F8FAFC"
    sub_txt = "#CBD5E1"
    return f"""<!DOCTYPE html>
<html lang="ar">
<head>
<meta charset="UTF-8" />
<style>
  @font-face {{
    font-family: 'NotoSansArabic';
    src: url('./fonts/NotoSansArabic.ttf') format('truetype');
    font-weight: 100 900;
  }}
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    width: 1080px;
    height: 1920px;
    overflow: hidden;
    font-family: 'NotoSansArabic', sans-serif;
    background: {cfg["bg"]};
  }}
  .stage {{
    position: relative;
    width: 1080px;
    height: 1920px;
    background: {cfg["bg"]};
  }}
  .ring {{
    position: absolute;
    left: 50%;
    top: 46%;
    width: 820px;
    height: 820px;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    border: 2px dashed {cfg["accent"]}44;
  }}
  .top-pill {{
    position: absolute;
    top: 230px;
    left: 50%;
    transform: translateX(-50%);
    padding: 16px 34px;
    border-radius: 999px;
    background: {card_bg};
    border: 2px solid {cfg["accent"]}88;
    color: {cfg["accent"]};
    font-size: 30px;
    font-weight: 800;
    letter-spacing: 0.5px;
    box-shadow: 0 18px 42px rgba(0,0,0,0.16);
    white-space: nowrap;
  }}
  .hero-card {{
    position: absolute;
    left: 68px;
    right: 68px;
    top: 470px;
    background: {card_bg};
    backdrop-filter: blur(18px);
    border-radius: 42px;
    padding: 58px 48px;
    direction: rtl;
    text-align: right;
    color: {card_txt};
    border: 2.5px solid {cfg["accent"]}66;
    box-shadow: 0 38px 90px rgba(2,6,23,0.28), 0 0 60px {cfg["accent"]}22;
  }}
  .tag {{
    font-size: 32px;
    font-weight: 800;
    color: {cfg["accent"]};
    margin-bottom: 22px;
  }}
  .headline {{
    font-size: 62px;
    font-weight: 900;
    line-height: 1.38;
    margin-bottom: 26px;
  }}
  .sub {{
    font-size: 34px;
    font-weight: 600;
    color: {sub_txt};
    line-height: 1.5;
  }}
  .arrow-cta {{
    position: absolute;
    left: 50%;
    bottom: 430px;
    transform: translateX(-50%);
    padding: 18px 40px;
    border-radius: 22px;
    background: {cfg["accent"]};
    color: #030712;
    font-size: 32px;
    font-weight: 900;
    direction: rtl;
    box-shadow: 0 16px 40px {cfg["accent"]}55;
    white-space: nowrap;
  }}
</style>
</head>
<body>
<div data-composition-id="root" data-width="1080" data-height="1920" data-fps="60" data-start="0" data-duration="4.5">
  <div class="stage">
    <div id="bgRing" class="ring"></div>
    <div id="topPill" class="top-pill">{cfg["badge"]}</div>
    <div id="heroCard" class="hero-card">
      <div id="tagLine" class="tag">{cfg["tag"]}</div>
      <div id="mainHead" class="headline">{cfg["headline"]}</div>
      <div id="subLine" class="sub">{cfg["sub"]}</div>
    </div>
    <div id="ctaTag" class="arrow-cta">شوف الحل جوه SaveFix ⬇️</div>
  </div>
</div>
<script src="https://cdn.jsdelivr.net/npm/gsap@3/dist/gsap.min.js"></script>
<script>
  const tl = gsap.timeline({{ paused: true }});
  tl.from("#bgRing", {{ scale: 0.65, opacity: 0, duration: 0.8, ease: "power3.out" }}, 0);
  tl.to("#bgRing", {{ rotation: 72, duration: 4.5, ease: "none" }}, 0);
  tl.from("#topPill", {{ y: -90, opacity: 0, scale: 0.85, duration: 0.45, ease: "back.out(1.7)" }}, 0.08);
  tl.from("#heroCard", {{ y: 120, opacity: 0, scale: 0.9, duration: 0.55, ease: "back.out(1.5)" }}, 0.16);
  tl.from("#tagLine", {{ x: 40, opacity: 0, duration: 0.35, ease: "power2.out" }}, 0.40);
  tl.from("#mainHead", {{ y: 30, opacity: 0, duration: 0.45, ease: "power3.out" }}, 0.50);
  tl.from("#subLine", {{ y: 20, opacity: 0, duration: 0.4, ease: "power2.out" }}, 0.80);
  tl.from("#ctaTag", {{ y: 60, opacity: 0, scale: 0.88, duration: 0.45, ease: "back.out(1.6)" }}, 1.35);
  tl.to("#heroCard", {{ scale: 1.025, duration: 0.22, yoyo: true, repeat: 1 }}, 2.05);
  tl.to("#ctaTag", {{ y: -10, duration: 0.35, yoyo: true, repeat: 2, ease: "sine.inOut" }}, 2.4);
  window.__timelines = {{ root: tl }};
</script>
</body>
</html>"""


def main():
    os.makedirs(HF_PROJECTS, exist_ok=True)
    os.makedirs(HF_OUT_DIR, exist_ok=True)

    needed = {r["hook_id"] for r in DECEMBER_REELS if r["hook_type"] == "hf"}
    print(f"Rendering {len(needed)} bespoke HyperFrames 60 FPS hook plates...")

    for hook_id in sorted(needed):
        cfg = HOOK_TEMPLATES[hook_id]
        proj = os.path.join(HF_PROJECTS, hook_id)
        fonts_dir = os.path.join(proj, "fonts")
        os.makedirs(fonts_dir, exist_ok=True)
        shutil.copy2(FONT_SRC, os.path.join(fonts_dir, "NotoSansArabic.ttf"))
        with open(os.path.join(proj, "index.html"), "w", encoding="utf-8") as f:
            f.write(build_html(hook_id, cfg))

        raw_mp4 = os.path.join(proj, f"{hook_id}_raw.mp4")
        clean_mp4 = os.path.join(HF_OUT_DIR, f"{hook_id}.mp4")
        if os.path.exists(clean_mp4) and os.path.getsize(clean_mp4) > 500_000:
            print(f"=== HyperFrames Skip (already built): {hook_id} ===")
            continue
        print(f"=== HyperFrames GPU Render: {hook_id} ===")
        for attempt in range(3):
            try:
                subprocess.run(
                    f'npx --yes hyperframes render -f 60 -q delivery -w 4 --gpu -o "{raw_mp4}"',
                    cwd=proj,
                    shell=True,
                    check=True,
                )
                break
            except subprocess.CalledProcessError:
                if attempt == 2:
                    raise
                print(f"   Retrying {hook_id} (attempt {attempt + 2}/3)...")
        # Strip metadata cleanly
        subprocess.run(
            [FFMPEG, "-y", "-i", raw_mp4, "-map_metadata", "-1", "-c", "copy", clean_mp4],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        print(f"   -> Saved clean 60 FPS plate: {clean_mp4}")

    print("ALL HYPERFRAMES HOOK PLATES COMPLETE!")


if __name__ == "__main__":
    main()
