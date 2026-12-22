const DISPLAY_DATE_RE = /^\d{2}-\d{2}-\d{4}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Formats user typing into dd-MM-yyyy, automatically inserting '-' after
 * the 2nd and 4th digits. Handles backspace smoothly.
 */
export function formatDateInput(raw: string, previous = ''): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  const isDeleting = raw.length < previous.length;

  if (digits.length <= 2) {
    if (!isDeleting && digits.length === 2) {
      return `${digits}-`;
    }
    return digits;
  }

  if (digits.length <= 4) {
    const base = `${digits.slice(0, 2)}-${digits.slice(2)}`;
    if (!isDeleting && digits.length === 4) {
      return `${base}-`;
    }
    return base;
  }

  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
}

/**
 * Converts YYYY-MM-DD (storage format) to dd-MM-yyyy (UI display format).
 */
export function isoToDisplayDate(iso: string | null | undefined): string {
  if (!iso) {
    return '';
  }
  const trimmed = iso.trim();
  if (DISPLAY_DATE_RE.test(trimmed)) {
    return trimmed;
  }
  if (!ISO_DATE_RE.test(trimmed)) {
    return trimmed;
  }
  const [y, m, d] = trimmed.split('-');
  return `${d}-${m}-${y}`;
}

/**
 * Converts dd-MM-yyyy (UI input format) to YYYY-MM-DD (storage format).
 * Returns null if the input is invalid.
 */
export function displayDateToIso(display: string): string | null {
  const trimmed = display.trim();
  if (!trimmed) {
    return null;
  }
  if (ISO_DATE_RE.test(trimmed)) {
    return trimmed;
  }
  if (!DISPLAY_DATE_RE.test(trimmed)) {
    return null;
  }
  const [dStr, mStr, yStr] = trimmed.split('-');
  const day = Number.parseInt(dStr, 10);
  const month = Number.parseInt(mStr, 10);
  const year = Number.parseInt(yStr, 10);

  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900) {
    return null;
  }
  const check = new Date(year, month - 1, day);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null;
  }
  return `${yStr}-${mStr}-${dStr}`;
}
