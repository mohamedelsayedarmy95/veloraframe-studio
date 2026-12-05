export interface SplitDate {
  readonly day: string;
  readonly month: string;
  readonly year: string;
  readonly isSplit: boolean;
}

/**
 * Splits the editable Arabic date line into Latin day/year and Arabic month so the
 * recommended numeral treatment survives prop edits. Non-matching labels fall back to
 * one text run instead of breaking.
 */
export function splitArabicDate(label: string): SplitDate {
  const trimmed = label.trim();
  const match = /^(\d{1,2})\s+(.+?)\s+(\d{4})$/.exec(trimmed);
  if (!match) {
    return { day: "", month: trimmed, year: "", isSplit: false };
  }
  return { day: match[1], month: match[2], year: match[3], isSplit: true };
}

const ARABIC_INDIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"] as const;

export function toArabicIndicDigits(value: string): string {
  return value.replace(/\d/g, (digit) => ARABIC_INDIC_DIGITS[Number(digit)]);
}
