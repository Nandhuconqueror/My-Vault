import {
  computeCreditCardDueDate,
  parseCreditCardSms,
} from '../domain/use-cases/CreditCardSmsParser';

describe('CreditCardSmsParser', () => {
  const fixedDateMs = new Date(2026, 11, 13, 13, 16, 0).getTime();

  it('parses SBI Credit Card spend SMS with ending digits', () => {
    const sms =
      'Rs.2,047.74 spent on your SBI Credit Card ending 0793 at JAISHREECORPORATIONP on 05/11/26. Trxn. not done by you? Report at https://sbicard.com/Dispute';
    const parsed = parseCreditCardSms(sms, 'SBICARD', fixedDateMs);
    expect(parsed).toEqual({
      kind: 'spend',
      amountMinor: 204774,
      last4: '0793',
      bankHint: 'SBI',
      merchant: 'JAISHREECORPORATIONP',
      txDateIso: '2026-12-13',
    });
  });

  it('parses SBI Credit Card UPI spend SMS with ending with digits', () => {
    const sms =
      'Rs.239.25 spent on your SBI Credit Card ending with 0793 at UdayamAgency on 13-12-26 via UPI (Ref No. 134133264140). Trxn. not done by you? Report at https://sbicard.com/Dispute';
    const parsed = parseCreditCardSms(sms, 'SBICARD', fixedDateMs);
    expect(parsed).toEqual({
      kind: 'spend',
      amountMinor: 23925,
      last4: '0793',
      bankHint: 'SBI',
      merchant: 'UdayamAgency',
      txDateIso: '2026-12-13',
    });
  });

  it('parses HDFC, ICICI, and Axis Credit Card spend SMS messages', () => {
    const hdfc = parseCreditCardSms(
      'INR 1,250.00 spent on HDFC Bank Credit Card XX4411 at Amazon Pay on 10-12-26.',
      'HDFCBK',
      fixedDateMs,
    );
    expect(hdfc).toMatchObject({
      kind: 'spend',
      amountMinor: 125000,
      last4: '4411',
      bankHint: 'HDFC',
      merchant: 'Amazon Pay',
    });

    const icici = parseCreditCardSms(
      'ICICI Bank Credit Card XX9087 debited with Rs.499.50 at Swiggy on 11-12-26.',
      'ICICIB',
      fixedDateMs,
    );
    expect(icici).toMatchObject({
      kind: 'spend',
      amountMinor: 49950,
      last4: '9087',
      bankHint: 'ICICI',
      merchant: 'Swiggy',
    });

    const axis = parseCreditCardSms(
      'Transaction of Rs.800.00 on Axis Bank Credit Card ending 3321 at Flipkart.',
      'AXISBK',
      fixedDateMs,
    );
    expect(axis).toMatchObject({
      kind: 'spend',
      amountMinor: 80000,
      last4: '3321',
      bankHint: 'AXIS',
      merchant: 'Flipkart',
    });
  });

  it('ignores Debit Card spends and Credit Limit alert messages', () => {
    const debitSms =
      'Rs.500.00 spent on your SBI Debit Card ending 1234 at ATM on 12-12-26.';
    expect(parseCreditCardSms(debitSms, 'SBIINB', fixedDateMs)).toBeNull();

    const limitAlertSms =
      'Alert! You have consumed 80% Credit Limit. Balance Limit: Rs.8,475.58. Avoid trxn. decline with Overlimit facility. Visit https://sbicard.com/ovl. T&C-SBI Card';
    expect(parseCreditCardSms(limitAlertSms, 'SBICARD', fixedDateMs)).toBeNull();
  });

  it('parses SBI Credit Card payment received SMS', () => {
    const paymentSms =
      'We have received payment of Rs.1,839.00 via BBPS & the same has been credited to your SBI Credit Card. Your available limit is Rs.47,220.38.';
    const parsed = parseCreditCardSms(paymentSms, 'SBICARD', fixedDateMs);
    expect(parsed).toEqual({
      kind: 'payment',
      amountMinor: 183900,
      last4: null,
      bankHint: 'SBI',
      merchant: null,
      txDateIso: '2026-12-13',
    });
  });

  it('computes due date before and after bill generation day', () => {
    // Bill gen on 15th, due on 5th of following month
    expect(computeCreditCardDueDate('2026-11-10', 15, 5)).toBe('2026-12-05');
    expect(computeCreditCardDueDate('2026-11-20', 15, 5)).toBe('2027-01-05');

    // Bill gen on 2nd, due on 22nd of same month
    expect(computeCreditCardDueDate('2026-11-01', 2, 22)).toBe('2026-11-22');
    expect(computeCreditCardDueDate('2026-11-05', 2, 22)).toBe('2026-12-22');
  });
});
