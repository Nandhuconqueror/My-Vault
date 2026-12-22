import { CardType } from '../domain/entities/Card';
import {
  formatCardNumberForDisplay,
  maskCardNumber,
  normalizeCardDigits,
  validateCardInput,
} from '../domain/use-cases/CardUseCases';

describe('CardUseCases helpers', () => {
  it('normalizes, formats, and masks card numbers', () => {
    expect(normalizeCardDigits('4111-1111 1111 1234')).toBe(
      '4111111111111234',
    );
    expect(formatCardNumberForDisplay('4111111111111234')).toBe(
      '4111 1111 1111 1234',
    );
    expect(maskCardNumber('4111111111111234')).toBe('•••• •••• •••• 1234');
  });

  it('validates nickname, digits, expiry, and billing cycle', () => {
    expect(
      validateCardInput({
        cardType: CardType.Credit,
        nickname: '',
        cardNumber: '4111111111111234',
      }),
    ).toBe('Card nickname is required.');

    expect(
      validateCardInput({
        cardType: CardType.Debit,
        nickname: 'Salary',
        cardNumber: '12345',
      }),
    ).toBe('Card number must be between 12 and 19 digits.');

    expect(
      validateCardInput({
        cardType: CardType.Credit,
        nickname: 'Rewards',
        cardNumber: '4111111111111234',
        expiryMonth: 13,
        expiryYear: 2028,
      }),
    ).toBe('Expiry month must be between 1 and 12.');

    expect(
      validateCardInput({
        cardType: CardType.Credit,
        nickname: 'Rewards',
        cardNumber: '4111111111111234',
        expiryMonth: 12,
        expiryYear: 2028,
        billingCycleDay: 15,
      }),
    ).toBeNull();
  });
});
