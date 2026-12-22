import {
  OccurrenceStatus,
  PaymentCategory,
  PaymentDashboardCounts,
  PaymentDetail,
  PaymentInput,
  PaymentOccurrenceItem,
  RecurrenceType,
} from '../entities/Payment';
import { PaymentRepository } from '../repositories/PaymentRepository';

export const PAYMENT_CATEGORY_LABELS: Record<PaymentCategory, string> = {
  [PaymentCategory.CreditCardBill]: 'Credit Card Bill',
  [PaymentCategory.LoanEmi]: 'Loan / EMI',
  [PaymentCategory.InsurancePremium]: 'Insurance',
  [PaymentCategory.UtilityBill]: 'Utility Bill',
  [PaymentCategory.Subscription]: 'Subscription',
  [PaymentCategory.Other]: 'Other',
};

export const RECURRENCE_LABELS: Record<RecurrenceType, string> = {
  [RecurrenceType.None]: 'One-time',
  [RecurrenceType.Monthly]: 'Monthly',
  [RecurrenceType.Quarterly]: 'Quarterly',
  [RecurrenceType.HalfYearly]: 'Half-Yearly',
  [RecurrenceType.Yearly]: 'Yearly',
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function getTodayIsoDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function resolveOccurrenceStatus(
  storedStatus: OccurrenceStatus,
  dueDate: string,
  todayIso: string = getTodayIsoDate(),
): OccurrenceStatus {
  if (
    storedStatus === OccurrenceStatus.Paid ||
    storedStatus === OccurrenceStatus.Skipped
  ) {
    return storedStatus;
  }
  if (dueDate < todayIso) {
    return OccurrenceStatus.Overdue;
  }
  if (dueDate === todayIso) {
    return OccurrenceStatus.DueToday;
  }
  return OccurrenceStatus.Upcoming;
}

export function computeNextDueDate(
  dueDate: string,
  recurrenceType: RecurrenceType,
): string | null {
  if (recurrenceType === RecurrenceType.None) {
    return null;
  }

  const [yearStr, monthStr, dayStr] = dueDate.split('-');
  const year = Number.parseInt(yearStr, 10);
  const monthIndex = Number.parseInt(monthStr, 10) - 1;
  const day = Number.parseInt(dayStr, 10);

  const monthsToAdd =
    recurrenceType === RecurrenceType.Monthly
      ? 1
      : recurrenceType === RecurrenceType.Quarterly
        ? 3
        : recurrenceType === RecurrenceType.HalfYearly
          ? 6
          : 12;

  const targetMonthTotal = year * 12 + monthIndex + monthsToAdd;
  const targetYear = Math.floor(targetMonthTotal / 12);
  const targetMonthIndex = targetMonthTotal % 12;
  const maxDayInTargetMonth = new Date(
    targetYear,
    targetMonthIndex + 1,
    0,
  ).getDate();
  const clampedDay = Math.min(day, maxDayInTargetMonth);

  return `${targetYear}-${String(targetMonthIndex + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export function parseAmountToMinor(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }
  const value = Number.parseFloat(cleaned);
  if (!Number.isFinite(value) || value < 0) {
    return null;
  }
  return Math.round(value * 100);
}

export function formatMinorAmount(
  amountMinor: number,
  currencyCode = 'INR',
): string {
  const major = (amountMinor / 100).toFixed(2);
  if (currencyCode === 'INR') {
    return `₹${major}`;
  }
  return `${currencyCode} ${major}`;
}

export function validatePaymentInput(input: PaymentInput): string | null {
  if (!input.title.trim()) {
    return 'Payment title is required.';
  }
  if (!Number.isInteger(input.amountMinor) || input.amountMinor < 0) {
    return 'Amount must be a valid non-negative value.';
  }
  if (!ISO_DATE_RE.test(input.dueDate.trim())) {
    return 'Due date must use YYYY-MM-DD format.';
  }
  return null;
}

export class PaymentUseCases {
  constructor(private readonly repository: PaymentRepository) {}

  async listOccurrences(): Promise<PaymentOccurrenceItem[]> {
    return this.repository.listOccurrences();
  }

  async getDetailByOccurrenceId(
    occurrenceId: string,
  ): Promise<PaymentDetail | null> {
    return this.repository.getDetailByOccurrenceId(occurrenceId);
  }

  async getDashboardCounts(): Promise<PaymentDashboardCounts> {
    return this.repository.getDashboardCounts();
  }

  async createPayment(input: PaymentInput): Promise<PaymentOccurrenceItem> {
    const error = validatePaymentInput(input);
    if (error) {
      throw new Error(error);
    }
    return this.repository.create({
      ...input,
      title: input.title.trim(),
      currencyCode: input.currencyCode ?? 'INR',
      dueDate: input.dueDate.trim(),
      notes: input.notes?.trim() || undefined,
    });
  }

  async updatePayment(
    paymentId: string,
    occurrenceId: string,
    input: PaymentInput,
  ): Promise<void> {
    const error = validatePaymentInput(input);
    if (error) {
      throw new Error(error);
    }
    return this.repository.update(paymentId, occurrenceId, {
      ...input,
      title: input.title.trim(),
      currencyCode: input.currencyCode ?? 'INR',
      dueDate: input.dueDate.trim(),
      notes: input.notes?.trim() || undefined,
    });
  }

  async markPaid(occurrenceId: string): Promise<void> {
    return this.repository.markOccurrencePaid(occurrenceId);
  }

  async skipOccurrence(occurrenceId: string): Promise<void> {
    return this.repository.markOccurrenceSkipped(occurrenceId);
  }

  async deletePayment(paymentId: string): Promise<void> {
    return this.repository.deletePayment(paymentId);
  }
}
