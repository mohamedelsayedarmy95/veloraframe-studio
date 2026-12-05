import { staticFile } from "remotion";
import type { WeddingProps } from "./schema";

export const WEDDING_FPS = 60;
export const WEDDING_WIDTH = 1080;
export const WEDDING_HEIGHT = 1920;

export const WEDDING_DEFAULT_PROPS: WeddingProps = {
  groomName: "يوسف",
  brideName: "مي",
  coupleDisplayName: "يوسف & مي",
  weddingDateISO: "2026-03-26",
  weddingDateArabic: "26 مارس 2026",
  venueName: "نادي الجلاء",
  venueArea: "مصر الجديدة",
  venueFullLabel: "نادي الجلاء — مصر الجديدة",
  venueCity: "القاهرة",
  openingLine: "دعوة زفاف",
  heroInvitationLine: "يتشرفان بدعوتكم لمشاركتهما فرحة العمر",
  dateKicker: "احفظوا التاريخ",
  venueKicker: "المكان",
  welcomeMessage:
    "بكل الحب والفرح، ندعوكم لمشاركتنا أجمل لحظات العمر. حضوركم يكتمل به فرحنا.",
  giftMessage: "حضوركم أجمل هدية، ودعواتكم أغلى ما نملك.",
  closingMessage: "ألف مبروك يوسف ومي",
  rsvpLabel: "نعم سأحضر",
  rsvpHint: "يسعدنا تأكيد حضوركم قبل ١٥ مارس",
  scheduleTitle: "برنامج اليوم",
  directionsLabel: "الاتجاهات إلى نادي الجلاء",
  mapCaption: "مصر الجديدة — القاهرة",
  mapActionLabel: "الاتجاهات",
  schedule: [
    { label: "استقبال الضيوف", time: "٧:٠٠ مساءً" },
    { label: "بداية الحفل", time: "٨:٠٠ مساءً" },
    { label: "العشاء والاحتفال", time: "٩:٠٠ مساءً" },
  ],
  couplePhotoPrimary: staticFile("wedding/couple-1.png"),
  couplePhotoSecondary: staticFile("wedding/couple-2.png"),
  palette: {
    ivory: "#F7F4EE",
    cream: "#FAF7F2",
    sage: "#ECEAE2",
    burgundy: "#4A1C1C",
    espresso: "#2B2118",
    gold: "#C69B4F",
  },
  durationInSeconds: 32,
};

export const WEDDING_DURATION_SECONDS = WEDDING_DEFAULT_PROPS.durationInSeconds;
export const WEDDING_DURATION_FRAMES = Math.round(WEDDING_DURATION_SECONDS * WEDDING_FPS);
