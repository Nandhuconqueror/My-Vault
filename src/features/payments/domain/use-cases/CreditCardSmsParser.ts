export type CreditCardSmsKind = 'spend' | 'payment';

export interface ParsedCreditCardSms {
  kind: CreditCardSmsKind;
  amountMinor: number;
  last4: string | null;
  bankHint: string | null;
  merchant: string | null;
  txDateIso: string;
}

const KNOWN_BANKS = [
  'SBI',
  'HDFC',
  'ICICI',
  'AXIS',
  'KOTAK',
  'INDUSIND',
  'RBL',
  'YES',
  'AMEX',
  'IDFC',
  'AU',
  'HSBC',
  'CITI',
] as const;

function extractAmountMinor(body: string): number | null {
  const match = body.match(
    /(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
  );
  if (!match) {
    return null;
  }
  const normalized = match[1].replace(/,/g, '');
  const val = Number.parseFloat(normalized);
  if (!Number.isFinite(val) || val <= 0) {
    return null;
  }
  return Math.round(val * 100);
}

function extractLast4(body: string): string | null {
  const match = body.match(
    /(?:ending(?:\s+with)?\s+|xx+|x+|\*{2,}|card\s*(?:no\.?|number)?\s*[*xX]*)(\d{4})\b/i,
  );
  return match ? match[1] : null;
}

function extractBankHint(body: string, address = ''): string | null {
  const combined = `${address} ${body}`.toUpperCase();
  for (const bank of KNOWN_BANKS) {
    if (combined.includes(bank)) {
      return bank;
    }
  }
  return null;
}

function extractMerchant(body: string): string | null {
  const match = body.match(
    /\bat\s+([A-Za-z0-9 &._-]{2,40}?)(?:\s+on\s+|\s+via\s+|\.|$)/i,
  );
  return match ? match[1].trim() : null;
}

function toIsoDate(dateMs?: number): string {
  const d = dateMs ? new Date(dateMs) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseCreditCardSms(
  body: string,
  address = '',
  dateMs?: number,
): ParsedCreditCardSms | null {
  const lower = body.toLowerCase();

  // Only process Credit Card messages; ignore Debit Card or bank A/C debits.
  if (!lower.includes('credit card')) {
    return null;
  }
  if (lower.includes('debit card')) {
    return null;
  }

  const amountMinor = extractAmountMinor(body);
  if (!amountMinor) {
    return null;
  }

  const last4 = extractLast4(body);
  const bankHint = extractBankHint(body, address);
  const txDateIso = toIsoDate(dateMs);

  const isPaymentReceived =
    (lower.includes('received payment') ||
      lower.includes('payment of') ||
      lower.includes('thank you for') ||
      lower.includes('credited to your')) &&
    (lower.includes('credited') ||
      lower.includes('received') ||
      lower.includes('towards'));

  if (isPaymentReceived) {
    return {
      kind: 'payment',
      amountMinor,
      last4,
      bankHint,
      merchant: null,
      txDateIso,
    };
  }

  const isSpend =
    lower.includes('spent') ||
    lower.includes('debited') ||
    lower.includes('charged') ||
    lower.includes('transaction of') ||
    lower.includes('used at') ||
    lower.includes('purchase');

  if (!isSpend) {
    return null;
  }

  return {
    kind: 'spend',
    amountMinor,
    last4,
    bankHint,
    merchant: extractMerchant(body),
    txDateIso,
  };
}

function buildClampedDate(year: number, monthIndex: number, day: number): string {
  const targetYear = year + Math.floor(monthIndex / 12);
  const targetMonth = ((monthIndex % 12) + 12) % 12;
  const maxDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clamped = Math.min(Math.max(day, 1), maxDay);
  return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

/**
 * Computes the credit card bill due date (YYYY-MM-DD) for a transaction date
 * given the card's monthly bill generation day and payment due day.
 */
export function computeCreditCardDueDate(
  txDateIso: string,
  billGenDay?: number | null,
  dueDay?: number | null,
): string {
  const gen = billGenDay && billGenDay >= 1 && billGenDay <= 31 ? billGenDay : 15;
  const due = dueDay && dueDay >= 1 && dueDay <= 31 ? dueDay : 5;

  const [yStr, mStr, dStr] = txDateIso.split('-');
  const year = Number.parseInt(yStr, 10);
  const monthIndex = Number.parseInt(mStr, 10) - 1;
  const txDay = Number.parseInt(dStr, 10);

  // Statement month is current month if txDay <= gen, otherwise next month.
  const statementMonthOffset = txDay <= gen ? 0 : 1;
  // Due date is in the same month as statement if due > gen, else the following month.
  const dueMonthOffset = statementMonthOffset + (due > gen ? 0 : 1);

  return buildClampedDate(year, monthIndex + dueMonthOffset, due);
}
