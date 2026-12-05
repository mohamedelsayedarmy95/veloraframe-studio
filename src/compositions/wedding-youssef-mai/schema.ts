import { z } from "zod";

const HexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "palette colors are six-digit hex values");

export const WeddingScheduleItemSchema = z.object({
  label: z.string().min(1),
  time: z.string().min(1),
});

export const WeddingPaletteSchema = z.object({
  ivory: HexColorSchema,
  cream: HexColorSchema,
  sage: HexColorSchema,
  burgundy: HexColorSchema,
  espresso: HexColorSchema,
  gold: HexColorSchema,
});

/**
 * Every project fact is editable through Remotion's props panel. Photo fields accept
 * any string; the safe asset helper turns empty, whitespace, or non-image values into
 * the gradient placeholder instead of throwing.
 */
export const WeddingPropsSchema = z.object({
  groomName: z.string().min(1),
  brideName: z.string().min(1),
  coupleDisplayName: z.string().min(1),
  weddingDateISO: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  weddingDateArabic: z.string().min(1),
  venueName: z.string().min(1),
  venueArea: z.string().min(1),
  venueFullLabel: z.string().min(1),
  venueCity: z.string().min(1),
  openingLine: z.string().min(1),
  heroInvitationLine: z.string().min(1),
  dateKicker: z.string().min(1),
  venueKicker: z.string().min(1),
  welcomeMessage: z.string().min(1),
  giftMessage: z.string().min(1),
  closingMessage: z.string().min(1),
  rsvpLabel: z.string().min(1),
  rsvpHint: z.string().min(1),
  scheduleTitle: z.string().min(1),
  directionsLabel: z.string().min(1),
  mapCaption: z.string().min(1),
  mapActionLabel: z.string().min(1),
  schedule: z.array(WeddingScheduleItemSchema).min(1).max(4),
  couplePhotoPrimary: z.string(),
  couplePhotoSecondary: z.string(),
  palette: WeddingPaletteSchema,
  durationInSeconds: z.number().min(30).max(34),
});

export type WeddingScheduleItem = z.infer<typeof WeddingScheduleItemSchema>;
export type WeddingPalette = z.infer<typeof WeddingPaletteSchema>;
export type WeddingProps = z.infer<typeof WeddingPropsSchema>;

export interface WeddingSceneProps extends WeddingProps {
  readonly sceneDurationInFrames: number;
  readonly sceneOverlapInFrames: number;
}
