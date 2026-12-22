export enum CardType {
  Credit = 1,
  Debit = 2,
}

export interface CardSummary {
  id: string;
  cardType: CardType;
  nickname: string;
  issuerName: string | null;
  network: string | null;
  maskedNumber: string;
  expiryMonth: number | null;
  expiryYear: number | null;
  billingCycleDay: number | null;
  paymentDueDay: number | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CardDetail extends CardSummary {
  cardholderName: string | null;
  cardNumber: string;
}

export interface CardInput {
  cardType: CardType;
  nickname: string;
  issuerName?: string;
  network?: string;
  cardholderName?: string;
  cardNumber: string;
  expiryMonth?: number | null;
  expiryYear?: number | null;
  billingCycleDay?: number | null;
  paymentDueDay?: number | null;
}
