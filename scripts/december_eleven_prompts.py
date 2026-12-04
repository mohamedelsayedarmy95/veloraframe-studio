"""
Master ElevenLabs Eleven v4 Voiceover Cast, Audio Tags, Phonetic Egyptian Arabic Scripts,
and Exact Character Budget Validator for SaveFix December 2026 Series (SF-09 .. SF-37).

Credits budget cap: 8,754 credits remaining (target <= 8,550 chars across all 29 reels).
Voices:
  - ashraf:  Ashraf - Warm and Genial (Egyptian male, warm/charismatic/storyteller)
  - tarek:   Tarek - Pleasant and Professional (Egyptian male, crisp/sharp/energetic)
  - ghozlan: Ghozlan - Soft Clear Conversational (Egyptian female, expressive/husky/clear)
"""

import json
import re
from pathlib import Path

VOICE_LABELS = {
    "ashraf": "Ashraf - Warm and Genial",
    "tarek": "Tarek - Pleasant and Professional",
    "ghozlan": "Ghozlan - Soft Clear Conversational",
}

ALLOWED_V4_TAGS = {
    "weak", "angry", "bored", "menacing", "playful", "tired", "excited",
    "clears throat", "coughing", "chuckling", "sighing", "sniffling", "yawning",
    "laughing", "sharp exhale", "scoffing", "humming", "panting", "gasping",
    "whispering", "singing", "slowly", "softly", "pause", "voice breaking",
    "sleepy drowsy voice", "witch voice", "drunken voice",
    "keyboard typing", "echoing", "knocking on door", "bell ringing",
    "phone ringing", "dog barking", "crowd cheering", "applause",
    "rain falling", "drum roll", "heartbeat", "engine starting",
}

# Each reel has:
#   id, comp_id, date, voice_mode ('ashraf'|'tarek'|'ghozlan'|'duo'),
#   emotion_profile (brief summary of dramatic arc),
#   turns: list of (speaker_key, tts_text_with_tags, display_words_per_clause_or_list)
#     Note: consecutive turns with the SAME speaker are kept as 1 ElevenLabs speaker block
#     separated by [pause] so we don't pay extra blocks, while speaker changes use "Add speaker".
REEL_VOICE_SPECS = [
    {
        "id": "SF-09",
        "comp_id": "SaveFix-Dec03-SmsRadar",
        "date": "2026-12-03",
        "voice_mode": "duo",
        "emotion_profile": "صدمة واستغراب -> ضحك وتبرير -> حماس وشرح -> ثقة وCTA",
        "turns": [
            ("ghozlan", "[gasping] إنت اِتخَصَم مِنَّك أَلف وربعُميّة وخَمسين جِنيه وإنت مِش حاسِس؟!", ["إنت", "اتخصم", "منك", "١,٤٥٠", "جنيه", "وإنت", "مش", "حاسس؟!"]),
            ("ashraf", "[chuckling] واللهِ بَنسى أَسَجِّل يا غَزلان! طول اليوم طَلَبات وكافيهات.", ["والله", "بنسى", "أسجل!", "طول", "اليوم", "طلبات", "وكافيهات."]),
            ("ghozlan", "[playful] في سيف فِيكس، اُربُط رَسايِل البَنك بِمُوافَقتَك.. بِيسَجِّل أوفلاين وَيكشِف أي صَرف شاذ!", ["في", "SaveFix،", "اربط", "رسايل", "البنك", "بيسجل", "أوفلاين", "ويكشف", "الصرف", "الشاذ!"]),
            ("ashraf", "[excited] مَفيش قِرش هَيضيع! حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", ["مفيش", "قرش", "هيضيع..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-10",
        "comp_id": "SaveFix-Dec04-WittyAccountant",
        "date": "2026-12-04",
        "voice_mode": "ashraf",
        "emotion_profile": "سخرية مرحة وتوبيخ خفيف -> ضحكة دافية -> حماس",
        "turns": [
            ("ashraf", "[scoffing] يَعني إيه فاتِح التَّطبيق وبِتْطَنِّش تِسَجِّل مَصروف النَّهارده؟!\n[pause] [playful] المُحاسِب الذَّكي في سيف فِيكس بيفَكَّرَك بِدَم خَفيف [chuckling] وبِالمايك تِسَجِّل بِصوتَك في ثانية!\n[pause] [excited] كِفاية أَعذار.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("ashraf", ["يعني", "إيه", "تطنش", "تسجل", "مصروف", "النهاردة؟!"]),
            ("ashraf", ["المحاسب", "الذكي", "في", "SaveFix", "بيفكرك", "بدم", "خفيف", "وبالمايك", "تسجل", "في", "ثانية!"]),
            ("ashraf", ["كفاية", "أعذار..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-11",
        "comp_id": "SaveFix-Dec05-MyGarageAlert",
        "date": "2026-12-05",
        "voice_mode": "tarek",
        "emotion_profile": "تحذير وخوف على الموتور -> حسم واحترافية -> إلحاح CTA",
        "turns": [
            ("tarek", "[gasping] اِلحَق عَرَبيّتَك! غِيار الزَّيت وتيل الفَرامِل عَدّوا ميعادُهم بِأَلفين ونُص كيلو!\n[pause] [menacing] قِسم جَراچي في سيف فِيكس بيِحسِب عُمْر كُل قِطعة وَيِصَدَّر تَقرير بي دي إف قَبل ما الموتور يِقَف!\n[pause] [excited] وَفَّر تَمَن العَمرة.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("tarek", ["الحق", "عربيتك!", "الزيت", "والفرامل", "عدّوا", "٢,٥٠٠", "كم؟!"]),
            ("tarek", ["قسم", "My Garage", "في", "SaveFix", "بيتابع", "العداد", "وينبهك", "بتقرير", "PDF!"]),
            ("tarek", ["وفّر", "تمن", "العمرة..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-12",
        "comp_id": "SaveFix-Dec06-VoiceInOneSec",
        "date": "2026-12-06",
        "voice_mode": "ghozlan",
        "emotion_profile": "ملل من الكتابة -> خفة دم وبساطة -> تشجيع",
        "turns": [
            ("ghozlan", "[bored] هُوَ إنتَ لِسَّه بِتفتَح الآلة الحاسبة وتِكتِب رَقَم رَقَم بَعد كُل شَروة؟!\n[pause] [playful] في سيف فِيكس دوس ع المايك وقول جُملتَك بِصوتَك.. في ثانية بيفهَم المَبلَغ والمَكان ومَزاجَك وَقت الصَّرف!\n[pause] [excited] اِلتِزام مِن غير مَجهود.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("ghozlan", ["لسه", "بتكتب", "رقم", "رقم", "بعد", "كل", "شروة؟!"]),
            ("ghozlan", ["في", "SaveFix", "قول", "جملتك", "بالمايك", "بيفهم", "المبلغ", "والمكان", "ومزاجك", "في", "ثانية!"]),
            ("ghozlan", ["التزام", "من", "غير", "مجهود..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-13",
        "comp_id": "SaveFix-Dec07-Shopping57Leak",
        "date": "2026-12-07",
        "voice_mode": "duo",
        "emotion_profile": "صدمة رقمية -> استغراب وضحك -> حل ذكي -> دعوة سريعة",
        "turns": [
            ("tarek", "[gasping] إيه ده؟! أَربَع طَلَبات صُغَيَّرين طِلعوا خَمَس تالاف مِتين وعَشرة جِنيه آخِر الشَّهر!", ["٤", "طلبات", "صغيرين", "طلعوا", "٥,٢١٠", "جنيه", "آخر", "الشهر!"]),
            ("ghozlan", "[laughing] سَبعة وخَمسين في المِيّة شوبينج وإنتَ فاكِر نَفسَك بِتَحَوِّش؟!", ["٥٧٪", "شوبينج", "وإنت", "فاكر", "نفسك", "بتحوش؟!"]),
            ("tarek", "[playful] سيف فِيكس رَسَم الدَّايرة وَورّاني أَوفَّر سُتُّميّة وواحِد جِنيه شَهرياً مِن غير ما أَلمِس الأساسيّات!", ["SaveFix", "ورّاني", "توفير", "٦٠١", "جنيه", "شهريًا", "من", "غير", "تضحية!"]),
            ("ghozlan", "[excited] شوف خَريطة صَرفَك! حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", ["شوف", "خريطة", "صرفك..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-14",
        "comp_id": "SaveFix-Dec08-ZeroPercentGrowth",
        "date": "2026-12-08",
        "voice_mode": "ashraf",
        "emotion_profile": "صدمة أرقام صادمة -> نبرة جدية ووضوح -> أمل وحماس",
        "turns": [
            ("ashraf", "[angry] أَربِعين في المِيّة أساسيّات.. وتِسعة وخَمسين في المِيّة مُتعة.. وصِفر في المِيّة لِبِناء مُستَقبَلَك؟!\n[pause] [softly] طاقة الفُلوس في سيف فِيكس بتِقسِم صَرفَك أَربَع مَسارات وتُربُطهم بِتَقييم حَياتَك مِن مِيّة!\n[pause] [excited] اِبدأ تِبني مُستَقبَلَك.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("ashraf", ["٤٠٪", "أساسيات..", "٥٩٪", "متعة..", "و٠٪", "لبناء", "مستقبلك!"]),
            ("ashraf", ["Money Energy", "في", "SaveFix", "بتكشفلك", "نسبة", "النمو", "وتربطها", "بتقييم", "حياتك!"]),
            ("ashraf", ["ابدأ", "تبني", "مستقبلك..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-15",
        "comp_id": "SaveFix-Dec09-PrivacyCloudOff",
        "date": "2026-12-09",
        "voice_mode": "ghozlan",
        "emotion_profile": "همس وخوف من تسريب البيانات -> طمأنة هادئة -> ثقة",
        "turns": [
            ("ghozlan", "[whispering] خايف تِسَجِّل رَسايِل البَنك ع تَطبيق يِبيع بَياناتَك لِسيرفَرات بَرَّه؟!\n[pause] [softly] سيف فِيكس مَحَلّيّاً مِيّة في المِيّة أوفلاين ع تِليفونَك.. بِتَشفير وقِفل بَصمة وإخفاء الشَّاشات الحَسَّاسة!\n[pause] [excited] عَقلَك المالي مِلكَك لوَحدَك.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("ghozlan", ["خايف", "تطبيق", "مالي", "يرفع", "بياناتك", "لسيرفرات", "بره؟!"]),
            ("ghozlan", ["SaveFix", "مشفّر", "أوفلاين", "بالكامل", "على", "جهازك", "مع", "قفل", "البصمة!"]),
            ("ghozlan", ["عقلك", "ملكك", "لوحدك..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-16",
        "comp_id": "SaveFix-Dec10-FocusLockRule80",
        "date": "2026-12-10",
        "voice_mode": "duo",
        "emotion_profile": "تعب واعتراف -> حزم ساخر ممتع -> ضحكة وCTA",
        "turns": [
            ("ashraf", "[tired] كُل يوم أقول هَبدأ بُكره.. وأَفتَح ريلز ساعتين أَنسى نَفسي!", ["كل", "يوم", "أقول", "هبدأ", "بكرة..", "وأفتح", "ريلز", "ساعتين!"]),
            ("ghozlan", "[playful] فوكَس لوك في سيف فِيكس بيِقفِل التَّشتيت.. ومَبتِفتَحش غير لَمّا تِخَلَّص تَمانين في المِيّة مِن عاداتَك!", ["Focus Lock", "في", "SaveFix", "بيقفل", "التشتيت", "لحد", "٨٠٪", "من", "عاداتك!"]),
            ("ashraf", "[laughing] ولو اِحتَجت طَوارئ؟ فيه تَصريح خَمَس دَقايِق بِسَبَب! حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", ["وفيه", "Emergency Pass", "بسبب..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-17",
        "comp_id": "SaveFix-Dec11-Save601Challenge",
        "date": "2026-12-11",
        "voice_mode": "tarek",
        "emotion_profile": "تنهد وإحباط يوم القبض -> شغف بالحل -> طاقة إيجابية",
        "turns": [
            ("tarek", "[sighing] هوَّ المُرَتَّب بيطير قَبل نُص الشَّهر ومِش لاقي قِرش تَحَوِّشُه ليه؟!\n[pause] [playful] بِضَغطة في سيف فِيكس بيقَلِّل عِشرين في المِيّة مِن الكَماليّات بَس.. ويحَوِّشلَك سُتُّميّة وواحِد جِنيه شَهرياً!\n[pause] [excited] اِبدأ تَحَدّي التَّوفير دِلوَقتي.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("tarek", ["المرتب", "بيطير", "قبل", "نص", "الشهر", "ومش", "عارف", "تحوش؟!"]),
            ("tarek", ["SaveFix", "بيحلل", "الكماليات", "ويقترحلك", "توفير", "٦٠١", "جنيه", "بسهولة!"]),
            ("tarek", ["ابدأ", "تحدي", "التوفير..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-18",
        "comp_id": "SaveFix-Dec12-TuesdayTrap",
        "date": "2026-12-12",
        "voice_mode": "ghozlan",
        "emotion_profile": "فضول وضحك ساخر -> كشف المفاجأة -> حماس",
        "turns": [
            ("ghozlan", "[gasping] تِعرَف إيه أَكتَر يوم في الأُسبوع مَحفَظتَك بِتِتفِرِم فيه مِن غير ما تِحِس؟!\n[pause] [chuckling] ذاكرة الفُلوس في سيف فِيكس كَشَفِت إن تِسعة وستين في المِيّة مِن صَرفَك يوم التَّلات!\n[pause] [excited] اِمسِك النَّمَط وَوَقَّفُه.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("ghozlan", ["أكتر", "يوم", "محفظتك", "بتتفرم", "فيه", "إيه؟!"]),
            ("ghozlan", ["Money Memory", "في", "SaveFix", "بتكشف", "يوم", "الذروة", "٦٩٪", "وأكبر", "صرف!"]),
            ("ghozlan", ["امسك", "النمط", "ووقفه..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-19",
        "comp_id": "SaveFix-Dec13-SayNoRefusal",
        "date": "2026-12-13",
        "voice_mode": "duo",
        "emotion_profile": "تعب وضغط اجتماعي -> حل ذكي لطيف -> راحة وحماس",
        "turns": [
            ("tarek", "[weak] صاحبي عازِمني ع خَروجة هَتخَلَّص ميزانيّة الأُسبوع.. ومَكسوف أقول لَأ!", ["مش", "عارف", "أقول", "لأ", "على", "خروجة", "هتخلص", "ميزانيتي!"]),
            ("ghozlan", "[playful] مُحَرِّك الرَّفض الذَّكي في سيف فِيكس بيكتِبلَك اِعتِذار شِيك يِحمي طاقتَك وميزانيّتَك بِضَغطة!", ["The Say-No Engine", "في", "SaveFix", "بيكتبلك", "اعتذار", "شيك", "يحمي", "ميزانيتك!"]),
            ("tarek", "[excited] مِن غير إِحراج ولا خَسارة! حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", ["من", "غير", "إحراج..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-20",
        "comp_id": "SaveFix-Dec14-SevenCurrencies",
        "date": "2026-12-14",
        "voice_mode": "ashraf",
        "emotion_profile": "استغراب من تعدد العملات -> وضوح واحترافية -> CTA قوي",
        "turns": [
            ("ashraf", "[scoffing] بِتِقبَض بِالدّولار أو الرِّيال وبِتِصرِف بِالجِنيه وتايه في حِساباتَك؟!\n[pause] [softly] سيف فِيكس بيدعَم سَبَع عُملات عالميّة في لوحة تَحَكُّم واحده تِحسِبلَك صافي المُتاح الحَقيقي!\n[pause] [excited] مِثالي لِلفريلانسر والمُغتَرِب.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("ashraf", ["بتقبض", "بالدولار", "أو", "الريال", "وبتصرف", "بالجنيه؟!"]),
            ("ashraf", ["SaveFix", "بيدعم", "٧", "عملات", "في", "لوحة", "تحكم", "واحدة", "ذكية!"]),
            ("ashraf", ["مثالي", "للمغترب", "والفريلانسر..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-21",
        "comp_id": "SaveFix-Dec15-MidMonthSurvival",
        "date": "2026-12-15",
        "voice_mode": "duo",
        "emotion_profile": "صدمة نص الشهر -> تعب مالي -> إنقاذ فوري",
        "turns": [
            ("ghozlan", "[gasping] النَّهارده خَمَستاشَر في الشَّهر.. مَرتَّبَك هيكَمِّل للتَّلاتين ولا هتِستِلِف؟!", ["إحنا", "في", "نص", "الشهر..", "مرتبك", "هيكمل", "للتلاتين؟"]),
            ("tarek", "[tired] كُنت بتفاجئ يوم عِشرين! بَس سيف فِيكس حَسَب حَرقي تَلتُميّة ستّة وتَلاتين جِنيه يَوميّاً وحَذَّرني بَدري!", ["SaveFix", "حسبلي", "معدل", "الحرق", "٣٣٦", "جنيه", "وتوقع", "نهاية", "الشهر!"]),
            ("ghozlan", "[excited] عَدِّل الميزانيّة بِضَغطة! حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", ["عدّل", "الميزانية", "بضغطة..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-22",
        "comp_id": "SaveFix-Dec16-LifeIndexScore",
        "date": "2026-12-16",
        "voice_mode": "ghozlan",
        "emotion_profile": "تساؤل وتأمل هادئ -> إبهار ذكي -> طاقة إيجابية",
        "turns": [
            ("ghozlan", "[sighing] تِفتِكِر ليه يَومَك بيضيع حَتّى وإنتَ بِتِشتَغَل طُول الوَقت؟!\n[pause] [playful] مُؤَشِّر الحياة في سيف فِيكس بيِجمَع فُلوسَك وعاداتَك وتَركيزَك في دَرَجة مِن مِيّة وَيرسِم تَطَوُّرَك!\n[pause] [excited] حَوِّل حَياتَك لِلِعبة نَجاح.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("ghozlan", ["تفتكر", "حياتك", "تقييمها", "كام", "من", "١٠٠", "النهاردة؟!"]),
            ("ghozlan", ["Life Index", "في", "SaveFix", "بيجمع", "فلوسك", "وعاداتك", "وتركيزك", "من", "١٠٠!"]),
            ("ghozlan", ["حوّل", "حياتك", "لنجاح..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-23",
        "comp_id": "SaveFix-Dec17-CoachSaveNow",
        "date": "2026-12-17",
        "voice_mode": "tarek",
        "emotion_profile": "تحذير مالي جاد -> أمر مباشر من الكوتش -> حماس",
        "turns": [
            ("tarek", "[menacing] التَّوفير اللّي بيتأَجِّل لآخِر الشَّهر عُمرُه ما بيتجَمَّع.. الفُلوس بتِتبَخَّر!\n[pause] [playful] الكُوتش في سيف فِيكس بيقرا نُومَك وضَغطَك ويقولَّك: حَوِّل أَلفين سُتُّميّة سَبعة وعِشرين جِنيه دِلوَقتي!\n[pause] [excited] اِرفَع رَصيدَك خَمَستاشَر في المِيّة.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("tarek", ["التوفير", "اللي", "يتأجل", "لآخر", "الشهر", "عمره", "ما", "بيتجمع!"]),
            ("tarek", ["Holistic Coach", "في", "SaveFix", "بيقترحلك", "تحويل", "٢,٦٢٧", "جنيه", "فوراً!"]),
            ("tarek", ["ارفع", "رصيدك", "١٥٪..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-24",
        "comp_id": "SaveFix-Dec18-OccasionsSync",
        "date": "2026-12-18",
        "voice_mode": "duo",
        "emotion_profile": "فزع وخوف من المفاجأة -> حل مريح -> ضحكة واطمئنان",
        "turns": [
            ("ghozlan", "[gasping] عُمْر الميزانيّة باظِت في ثانية عَشان عيد ميلاد أو دُكتور أو سَفَريّة فَجأة؟!", ["الميزانية", "باظت", "عشان", "عيد", "ميلاد", "أو", "دكتور", "أو", "سفرة؟"]),
            ("ashraf", "[playful] سيف فِيكس بيِربُط التَّقويم قِراءة بَس، ويحجِز ميزانيّة مُناسَباتَك أوتوماتيك بعيد عَن صَرفَك!", ["SaveFix", "بيقرأ", "مناسباتك", "ويحجزلها", "ميزانية", "مستقلة", "أوتوماتيك!"]),
            ("ghozlan", "[chuckling] اِتبِسِط ومَحفَظتَك مِتطَمِّنة! حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", ["اتمتع", "بالمناسبة", "بأمان..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-25",
        "comp_id": "SaveFix-Dec19-CreditCardTrap",
        "date": "2026-12-19",
        "voice_mode": "ashraf",
        "emotion_profile": "همس تحذيري -> خطر الفوائد والغرامة -> سيطرة",
        "turns": [
            ("ashraf", "[whispering] أَسوأ فَخ في الكِريدِت كارد إنَّك تِحِس إنَّك دَفَعت بِبَلاش.. [menacing] وتتخَبِط في الغَرامة!\n[pause] [softly] سيف فِيكس بيتابِع كُروتَك المَدفوعة والجيوب الافتِراضيّة وَيحسِب صافي فُلوسَك لَحظة بِلَحظة!\n[pause] [excited] سَيطَر ع كُروتَك.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("ashraf", ["أسوأ", "فخ", "في", "الكريدت", "كارد", "تنسى", "ميعاد", "السداد!"]),
            ("ashraf", ["SaveFix", "بيتابع", "كروتك", "والجيوب", "الافتراضية", "وصافيك", "لحظة", "بلحظة!"]),
            ("ashraf", ["سيطر", "على", "كروتك..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-26",
        "comp_id": "SaveFix-Dec20-StressSpending",
        "date": "2026-12-20",
        "voice_mode": "ghozlan",
        "emotion_profile": "تنهيدة إرهاق نفسي -> كشف العلاقة الخفية -> حماية لطيفة",
        "turns": [
            ("ghozlan", "[sighing] خَدت بالَك إن أَغلى أُوردر أُونلاين بِتُطلُبُه وَقت ما تِكون مَضغوط ومُرهَق؟!\n[pause] [softly] سيف فِيكس بيربُط نُومَك وضَغطَك بِمُعَدَّل صَرفَك.. وينَبِّهَك لِلإرهاق قَبل أي شَروة تِندَم عَلِيها!\n[pause] [excited] اِحمي طاقتَك وفُلوسَك.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("ghozlan", ["أكتر", "أوردر", "غالي", "بتطلبه", "وقت", "الضغط", "والإرهاق!"]),
            ("ghozlan", ["SaveFix", "بيربط", "الضغط", "والطاقة", "بصرفك", "وينبهك", "قبل", "الانهيار!"]),
            ("ghozlan", ["احمي", "طاقتك", "وفلوسك..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-27",
        "comp_id": "SaveFix-Dec21-PreventiveGarage",
        "date": "2026-12-21",
        "voice_mode": "duo",
        "emotion_profile": "رعب عطل مفاجئ -> دقة هندسية -> راحة بال",
        "turns": [
            ("ashraf", "[gasping] يا ساتر! سِير الكاتينة وزِيت الفِتيس عَدّوا ميعادُهم والعَرَبيّة هَتُقَف في الطَّريق!", ["نسيت", "سير", "الكاتينة", "وزيت", "الفتيس", "والبوجيهات؟!"]),
            ("tarek", "[menacing] جَراچي في سيف فِيكس بيدّيك عَدّاد أَمان: أَخضَر مَضمون.. وأَحمَر يَعني مِتأَخَّر اِتَّصَرَّف فَوراً!", ["My Garage", "بيقيس", "أمان", "كل", "قطعة", "بالكيلو", "والنسبة!"]),
            ("ashraf", "[excited] أَمان ع الطَّريق! حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", ["أمان", "على", "الطريق..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-28",
        "comp_id": "SaveFix-Dec22-BudgetAlertRed",
        "date": "2026-12-22",
        "voice_mode": "tarek",
        "emotion_profile": "غضب واقعي من الميزانيات الوهمية -> تنبيه حازم -> نجاح",
        "turns": [
            ("tarek", "[angry] كِفاية ميزانيّات وَهميّة! إزّاي اِلتِزاماتَك عِشرين أَلف ودَخلَك تَمانتاشَر بَس؟!\n[pause] [menacing] الميزانيّة الذَّكيّة في سيف فِيكس بتِدّيك تَنبيه أَحمَر فَوراً لَو المَجموع فُوق دَخلَك وتِظبُطها بواقِعيّة!\n[pause] [excited] خِطّة تِنجَح فيها.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("tarek", ["أغلب", "الميزانيات", "بتفشل", "عشان", "مش", "واقعية!"]),
            ("tarek", ["Smart Budget", "في", "SaveFix", "بيحذرك", "لو", "خطتك", "فوق", "الدخل", "ويظبطها!"]),
            ("tarek", ["خطة", "تنجح", "فيها..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-29",
        "comp_id": "SaveFix-Dec23-Evening830Habit",
        "date": "2026-12-23",
        "voice_mode": "ghozlan",
        "emotion_profile": "سر مسائي هادئ -> تحفيز دافئ -> CTA",
        "turns": [
            ("ghozlan", "[whispering] فيه سِرّ بَسيط يِفرِق بين يوم مَشحون ويوم كُلُّه إِنجاز.. دِقيقتين بَس السّاعة تَمانية ونُص!\n[pause] [softly] مُنَبِّه المُراجعة في سيف فِيكس بيفَكَّرَك تِقفِل عاداتَك وتِبني سِلسِلة تَلاتين يوم!\n[pause] [excited] اِبدأ سِلسِلتَك اللّيلة.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("ghozlan", ["دقيقتين", "بالليل", "بيفرقوا", "في", "يومك", "كله!"]),
            ("ghozlan", ["تذكير", "٨:٣٠ م", "في", "SaveFix", "بيبني", "سلسلة", "التزامك", "٣٠", "يوم!"]),
            ("ghozlan", ["ابدأ", "سلسلتك..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-30",
        "comp_id": "SaveFix-Dec24-TimeIsMoney",
        "date": "2026-12-24",
        "voice_mode": "duo",
        "emotion_profile": "سخرية مرحة -> صدمة قيمة الوقت -> فرامل ذكية",
        "turns": [
            ("ashraf", "[playful] الشَّروة أُم خُمسُميّة جِنيه بِتبان بَسيطة.. لَحَد ما تِفتِكِر إنَّك بتِشتَغَل عَشانها يوم ونُص!", ["٥٠٠", "جنيه", "بتبان", "بسيطة", "لحد", "ما", "تحسب", "تعبها!"]),
            ("ghozlan", "[gasping] سيف فِيكس بيحَوِّل أي مَصروف قُدّامَك لِساعات مِن عُمرَك قَبل ما تِدفَع!", ["SaveFix", "بيحول", "كل", "شروة", "لساعات", "من", "عمرك", "قبل", "ما", "تدفع!"]),
            ("ashraf", "[excited] أَذكى فَرامِل لِلنَّدَم! حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", ["ذكاء", "قبل", "الشراء..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-31",
        "comp_id": "SaveFix-Dec25-YearEndLeakAudit",
        "date": "2026-12-25",
        "voice_mode": "ashraf",
        "emotion_profile": "دهشة نهاية السنة -> كشف الحساب -> سيطرة لـ ٢٠٢٧",
        "turns": [
            ("ashraf", "[gasping] السَّنة بِتِخلَص! فاكر أَكبَر تَلَت تالاف جِنيه طاروا مِن جيبَك في آخِر خَمسين يوم فين؟!\n[pause] [scoffing] ذاكرة الفُلوس في سيف فِيكس بِتِفضَح أَكبَر صَرف وَأكتَر بَند مُتِكَرَّر قَبل أَلفين سَبعة وعِشرين!\n[pause] [excited] اِقفِل السَّنة صَح.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("ashraf", ["السنة", "بتخلص..", "أكبر", "٣,٠٠٥", "جنيه", "راحوا", "فين؟!"]),
            ("ashraf", ["SaveFix", "بيكشفلك", "أكبر", "صرف", "وأكتر", "بند", "متكرر", "قبل", "٢٠٢٧!"]),
            ("ashraf", ["اقفل", "السنة", "صح..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-32",
        "comp_id": "SaveFix-Dec26-ElevenToolsDrawer",
        "date": "2026-12-26",
        "voice_mode": "tarek",
        "emotion_profile": "زهق من الزحمة -> إبهار 11 أداة -> مجاني بالكامل",
        "turns": [
            ("tarek", "[bored] هُوَ إنتَ لِسَّه بتِفتَح عَشَر تَطبيقات عَشان تِحسِب مَصاريفَك؟!\n[pause] [excited] سيف فِيكس جَمَّعلَك حِداشَر أَداة في شاشة واحده أوفلاين: كُروت، جُيوب، إِكسِل، ومُعَدَّل الحَرق.. كُل دَه مَجاناً!\n[pause] حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("tarek", ["محتاج", "١٠", "تطبيقات", "عشان", "تحسب", "فلوسك؟!"]),
            ("tarek", ["SaveFix", "جمعلك", "١١", "أداة", "مالية", "في", "شاشة", "واحدة", "أوفلاين!"]),
            ("tarek", ["كل", "ده", "مجاني..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-33",
        "comp_id": "SaveFix-Dec27-DetoxLast5Days",
        "date": "2026-12-27",
        "voice_mode": "duo",
        "emotion_profile": "تحدي ومرح -> حماس الانضباط -> دخول ٢٠٢٧ بقوة",
        "turns": [
            ("tarek", "[playful] باقي خَمَس أيّام والسَّنة تِخلَص.. ناوي تِكَمِّل سَحب ريلز لِلفَجر بَرضُه؟!", ["باقي", "٥", "أيام", "والسنة", "تخلص..", "هتكمل", "ريلز", "للفجر؟"]),
            ("ghozlan", "[excited] فَعَّل فوكَس لوك في سيف فِيكس.. واقفِل تيك توك وإنستِجرام لَحَد تَمانين في المِيّة مِن عاداتَك!", ["فعّل", "Focus Lock", "في", "SaveFix", "واكسب", "وقتك", "النهاردة!"]),
            ("tarek", "[excited] اُدخُل أَلفين سَبعة وعِشرين بِقُوّة! حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", ["ادخل", "٢٠٢٧", "بقوة..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-34",
        "comp_id": "SaveFix-Dec28-OneAppVsFive",
        "date": "2026-12-28",
        "voice_mode": "ashraf",
        "emotion_profile": "ضيق وسخرية من 5 تطبيقات -> حسم وبساطة -> CTA",
        "turns": [
            ("ashraf", "[angry] تَطبيق لِلمَصاريف، وتاني لِلعادات، وتالِت لِلتركيز، ورابِع لِلعَرَبيّة.. وفي الآخِر مِبتِفتَحش ولا واحِد!\n[pause] [playful] سيف فِيكس جَمَّعهم كُلُّهم في عَقل واحِد أوفلاين وسَريع!\n[pause] [excited] اِمسَح الزَّحمة.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("ashraf", ["تطبيق", "للمصاريف", "وتاني", "للعادات", "وتالت", "للعربية؟!"]),
            ("ashraf", ["SaveFix", "بيجمع", "المال", "والعادات", "والعربية", "في", "عقل", "واحد", "أوفلاين!"]),
            ("ashraf", ["امسح", "الزحمة..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-35",
        "comp_id": "SaveFix-Dec29-BiometricShield",
        "date": "2026-12-29",
        "voice_mode": "ghozlan",
        "emotion_profile": "همس حرج في المواصلات -> حماية تامة -> اطمئنان",
        "turns": [
            ("ghozlan", "[whispering] خايف تِفتَح تَطبيق فُلوسَك في الكافيه أو المُواصلات عَشان حَد يِلمَح رَصيدَك؟!\n[pause] [softly] في سيف فِيكس تِفَعَّل قِفل البَصمة وإخفاء الشَّاشات الحَسَّاسة.. بِتَشفير مَحَلّي بدون إِعلانات!\n[pause] [excited] خُصوصيّة كامِلة.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("ghozlan", ["خايف", "تفتح", "تطبيق", "فلوسك", "في", "الكافيه", "أو", "المواصلات؟"]),
            ("ghozlan", ["SaveFix", "بيدّيك", "قفل", "بصمة", "وإخفاء", "شاشات", "وتشفير", "محلي!"]),
            ("ghozlan", ["خصوصية", "كاملة..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-36",
        "comp_id": "SaveFix-Dec30-NewYearBudgetPrep",
        "date": "2026-12-30",
        "voice_mode": "duo",
        "emotion_profile": "تحدي ساخر للعام الجديد -> سهولة 10 ثواني -> حماسة",
        "turns": [
            ("ghozlan", "[playful] جاهِز لِيَنايِر أَلفين سَبعة وعِشرين ولا هَتدخُل بِنَفس لَخبَطة السَّنة اللّي فاتِت؟!", ["جاهز", "لـ", "يناير", "٢٠٢٧", "ولا", "نفس", "اللخبطة؟"]),
            ("tarek", "[excited] بِضَغطة واحده في سيف فِيكس بيحجِز أَهدافَك ويظبُط الميزانيّة وهَدَف التَّوفير في عَشَر ثَواني!", ["ضغطة", "واحدة", "في", "SaveFix", "بتجهزلك", "ميزانية", "وهدف", "يناير!"]),
            ("ghozlan", "[excited] عَشَر ثَواني تِفرِق سَنة! حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", ["١٠", "ثواني", "تفرق", "سنة..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
    {
        "id": "SF-37",
        "comp_id": "SaveFix-Dec31-Finale2027",
        "date": "2026-12-31",
        "voice_mode": "tarek",
        "emotion_profile": "نبرة وقورة وبداية قوية -> تلخيص شامل -> ختام العام بحماس",
        "turns": [
            ("tarek", "[slowly] النَّهارده آخِر يوم في السَّنة.. الوَقت والفُلوس اللّي ضاعوا مِحتاجين نِظام حَقيقي يِشتَغَل مَعاك!\n[pause] [softly] سيف فِيكس بيِجمَع تَكلِفة وَقتَك، وميزانيّتَك، وفوكَس لوك، وجَراچي في عَقل واحِد أوفلاين!\n[pause] [excited] كُل سَنة وإنتَ أَقوى.. حَمِّل سيف فِيكس مَجاناً مِن جوجِل بِلاي.", None),
        ],
        "display_clauses": [
            ("tarek", ["النهاردة", "آخر", "يوم", "في", "السنة..", "وقتك", "وفلوسك", "محتاجين", "نظام!"]),
            ("tarek", ["SaveFix", "بيجمع", "وقتك", "وفلوسك", "وتركيزك", "وعربيتك", "أوفلاين", "بالكامل!"]),
            ("tarek", ["كل", "سنة", "وأنت", "أقوى..", "حمّل", "SaveFix", "مجانًا", "من", "Google Play."]),
        ],
    },
]


def validate_specs() -> tuple[int, dict]:
    total_chars = 0
    voice_counts = {"ashraf": 0, "tarek": 0, "ghozlan": 0, "duo": 0}
    errors = []

    for r in REEL_VOICE_SPECS:
        voice_counts[r["voice_mode"]] += 1
        reel_chars = 0
        for spk, txt, _ in r["turns"]:
            if spk not in VOICE_LABELS:
                errors.append(f"{r['id']}: invalid speaker {spk}")
            if re.search(r"[0-9٠-٩]", txt):
                errors.append(f"{r['id']}: digits found in TTS text: {txt}")
            if re.search(r"[A-Za-z]", re.sub(r"\[[^\]]+\]", "", txt)):
                errors.append(f"{r['id']}: Latin text outside tags: {txt}")
            for tag in re.findall(r"\[([^\]]+)\]", txt):
                if tag not in ALLOWED_V4_TAGS:
                    errors.append(f"{r['id']}: unsupported tag [{tag}]")
            reel_chars += len(txt)
        total_chars += reel_chars
        print(f"{r['id']} ({r['voice_mode']:7s}): {reel_chars:3d} chars | {len(r['turns'])} block(s) | {r['emotion_profile']}")

    print(f"\nSUMMARY: {len(REEL_VOICE_SPECS)} reels | total_chars={total_chars} / 8754 budget (margin={8754 - total_chars})")
    print(f"CAST MIX: {voice_counts}")
    if errors:
        raise SystemExit("VALIDATION ERRORS:\n" + "\n".join(errors))
    if total_chars > 8650:
        raise SystemExit(f"TOTAL CHARS {total_chars} exceeds safe cap 8650!")
    return total_chars, voice_counts


if __name__ == "__main__":
    validate_specs()
    out_json = Path(r"D:\AntiGravity\Studio\studio-engine\out\voice_prompts.json")
    out_json.parent.mkdir(parents=True, exist_ok=True)
    export = []
    for r in REEL_VOICE_SPECS:
        export.append({
            "id": r["id"],
            "comp_id": r["comp_id"],
            "date": r["date"],
            "voice_mode": r["voice_mode"],
            "emotion_profile": r["emotion_profile"],
            "blocks": [{"speaker": spk, "voice_label": VOICE_LABELS[spk], "text": txt} for spk, txt, _ in r["turns"]],
        })
    out_json.write_text(json.dumps(export, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Exported validated prompts to {out_json}")
