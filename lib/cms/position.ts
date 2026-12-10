const ORDINAL_WORDS = [
  "First",
  "Second",
  "Third",
  "Fourth",
  "Fifth",
  "Sixth",
  "Seventh",
  "Eighth",
  "Ninth",
  "Tenth",
  "Eleventh",
  "Twelfth",
] as const;

export function formatOrdinal(oneBasedIndex: number): string {
  const n = Math.max(1, Math.floor(oneBasedIndex));
  if (n <= ORDINAL_WORDS.length) return ORDINAL_WORDS[n - 1];
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  const mod10 = n % 10;
  if (mod10 === 1) return `${n}st`;
  if (mod10 === 2) return `${n}nd`;
  if (mod10 === 3) return `${n}rd`;
  return `${n}th`;
}

export type PositionChoice = Readonly<{ value: string; label: string }>;

/**
 * Generates dynamic, human-readable position choices ("First", "Second", ...)
 * mapped cleanly to sequential numeric positions (10, 20, 30, ...) so sentinel
 * values like 100000 or 999999 are never shown in normal editing interfaces.
 */
export function buildPositionChoices(
  totalItems: number,
  mode: "edit" | "create",
): { options: PositionChoice[]; defaultPosition: number } {
  const slotCount = Math.max(1, mode === "create" ? totalItems + 1 : totalItems);
  const options: PositionChoice[] = [];
  for (let i = 1; i <= slotCount; i++) {
    options.push({
      value: String(i * 10),
      label: formatOrdinal(i),
    });
  }
  const defaultPosition = slotCount * 10;
  return { options, defaultPosition };
}

/**
 * Maps an item's current 0-based index in a sorted collection to its clean
 * sequential position value ("10", "20", ...) matching buildPositionChoices().
 */
export function normalizedSlotPosition(zeroBasedIndex: number): number {
  return (Math.max(0, zeroBasedIndex) + 1) * 10;
}
