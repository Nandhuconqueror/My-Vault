import {
  OccurrenceStatus,
  PaymentCategory,
  RecurrenceType,
} from '../domain/entities/Payment';
import {
  computeNextDueDate,
  formatMinorAmount,
  parseAmountToMinor,
  resolveOccurrenceStatus,
  validatePaymentInput,
} from '../domain/use-cases/PaymentUseCases';

describe('PaymentUseCases helpers', () => {
  it('parses and formats currency in minor units', () => {
    expect(parseAmountToMinor('1,250.50')).toBe(125050);
    expect(parseAmountToMinor('-10')).toBeNull();
    expect(formatMinorAmount(125050, 'INR')).toBe('₹1250.50');
  });

  it('computes next recurring due dates with end-of-month clamping', () => {
    expect(computeNextDueDate('2026-01-31', RecurrenceType.Monthly)).toBe(
      '2026-02-28',
    );
    expect(computeNextDueDate('2026-03-15', RecurrenceType.Quarterly)).toBe(
      '2026-06-15',
    );
    expect(computeNextDueDate('2026-03-15', RecurrenceType.HalfYearly)).toBe(
      '2026-09-15',
    );
    expect(computeNextDueDate('2026-03-15', RecurrenceType.Yearly)).toBe(
      '2027-03-15',
    );
    expect(computeNextDueDate('2026-03-15', RecurrenceType.None)).toBeNull();
  });

  it('resolves upcoming, due today, overdue, and paid statuses', () => {
    expect(
      resolveOccurrenceStatus(
        OccurrenceStatus.Upcoming,
        '2026-12-20',
        '2026-12-21',
      ),
    ).toBe(OccurrenceStatus.Overdue);
    expect(
      resolveOccurrenceStatus(
        OccurrenceStatus.Upcoming,
        '2026-12-21',
        '2026-12-21',
      ),
    ).toBe(OccurrenceStatus.DueToday);
    expect(
      resolveOccurrenceStatus(
        OccurrenceStatus.Upcoming,
        '2026-12-25',
        '2026-12-21',
      ),
    ).toBe(OccurrenceStatus.Upcoming);
    expect(
      resolveOccurrenceStatus(
        OccurrenceStatus.Paid,
        '2026-12-20',
        '2026-12-21',
      ),
    ).toBe(OccurrenceStatus.Paid);
  });

  it('validates payment inputs', () => {
    expect(
      validatePaymentInput({
        title: '',
        category: PaymentCategory.UtilityBill,
        amountMinor: 50000,
        dueDate: '2026-12-25',
        recurrenceType: RecurrenceType.Monthly,
      }),
    ).toBe('Payment title is required.');

    expect(
      validatePaymentInput({
        title: 'Electricity Bill',
        category: PaymentCategory.UtilityBill,
        amountMinor: 50000,
        dueDate: '2026-12-25',
        recurrenceType: RecurrenceType.Monthly,
      }),
    ).toBeNull();
  });
});
