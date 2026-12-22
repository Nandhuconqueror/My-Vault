import { CardDetail, CardInput, CardSummary } from '../entities/Card';
import { CardRepository } from '../repositories/CardRepository';

export function normalizeCardDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function formatCardNumberForDisplay(digits: string): string {
  const clean = normalizeCardDigits(digits);
  return clean.replace(/(.{4})/g, '$1 ').trim();
}

export function maskCardNumber(digits: string): string {
  const clean = normalizeCardDigits(digits);
  if (clean.length <= 4) {
    return clean ? `•••• ${clean}` : '••••';
  }
  const last4 = clean.slice(-4);
  return `•••• •••• •••• ${last4}`;
}

export function validateCardInput(input: CardInput): string | null {
  if (!input.nickname.trim()) {
    return 'Card nickname is required.';
  }

  const digits = normalizeCardDigits(input.cardNumber);
  if (digits.length < 12 || digits.length > 19) {
    return 'Card number must be between 12 and 19 digits.';
  }

  if (input.expiryMonth !== undefined && input.expiryMonth !== null) {
    if (
      !Number.isInteger(input.expiryMonth) ||
      input.expiryMonth < 1 ||
      input.expiryMonth > 12
    ) {
      return 'Expiry month must be between 1 and 12.';
    }
  }

  if (input.expiryYear !== undefined && input.expiryYear !== null) {
    if (
      !Number.isInteger(input.expiryYear) ||
      input.expiryYear < 2000 ||
      input.expiryYear > 2100
    ) {
      return 'Expiry year must be a valid 4-digit year.';
    }
  }

  if (
    (input.expiryMonth !== undefined && input.expiryMonth !== null) !==
    (input.expiryYear !== undefined && input.expiryYear !== null)
  ) {
    return 'Enter both expiry month and expiry year.';
  }

  if (input.billingCycleDay !== undefined && input.billingCycleDay !== null) {
    if (
      !Number.isInteger(input.billingCycleDay) ||
      input.billingCycleDay < 1 ||
      input.billingCycleDay > 31
    ) {
      return 'Bill generate day must be between 1 and 31.';
    }
  }

  if (input.paymentDueDay !== undefined && input.paymentDueDay !== null) {
    if (
      !Number.isInteger(input.paymentDueDay) ||
      input.paymentDueDay < 1 ||
      input.paymentDueDay > 31
    ) {
      return 'Payment due day must be between 1 and 31.';
    }
  }

  return null;
}

export class CardUseCases {
  constructor(private readonly repository: CardRepository) {}

  async listCards(): Promise<CardSummary[]> {
    return this.repository.listAll();
  }

  async getCardDetail(id: string): Promise<CardDetail | null> {
    return this.repository.getById(id);
  }

  async createCard(input: CardInput): Promise<CardSummary> {
    const error = validateCardInput(input);
    if (error) {
      throw new Error(error);
    }
    return this.repository.create({
      ...input,
      nickname: input.nickname.trim(),
      issuerName: input.issuerName?.trim() || undefined,
      network: input.network?.trim() || undefined,
      cardholderName: input.cardholderName?.trim() || undefined,
      cardNumber: normalizeCardDigits(input.cardNumber),
    });
  }

  async updateCard(id: string, input: CardInput): Promise<CardSummary> {
    const error = validateCardInput(input);
    if (error) {
      throw new Error(error);
    }
    return this.repository.update(id, {
      ...input,
      nickname: input.nickname.trim(),
      issuerName: input.issuerName?.trim() || undefined,
      network: input.network?.trim() || undefined,
      cardholderName: input.cardholderName?.trim() || undefined,
      cardNumber: normalizeCardDigits(input.cardNumber),
    });
  }

  async deleteCard(id: string): Promise<void> {
    return this.repository.delete(id);
  }
}
