export enum PaymentCategory {
  CreditCardBill = 1,
  LoanEmi = 2,
  InsurancePremium = 3,
  UtilityBill = 4,
  Subscription = 5,
  Other = 6,
}

export enum RecurrenceType {
  None = 0,
  Monthly = 1,
  Quarterly = 2,
  HalfYearly = 3,
  Yearly = 4,
}

export enum OccurrenceStatus {
  Upcoming = 0,
  DueToday = 1,
  Overdue = 2,
  Paid = 3,
  Skipped = 4,
}

export interface PaymentOccurrenceItem {
  occurrenceId: string;
  paymentId: string;
  title: string;
  category: PaymentCategory;
  amountMinor: number;
  currencyCode: string;
  dueDate: string;
  recurrenceType: RecurrenceType;
  status: OccurrenceStatus;
  paidAt: string | null;
  linkedCardId: string | null;
}

export interface PaymentDetail extends PaymentOccurrenceItem {
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentInput {
  title: string;
  category: PaymentCategory;
  amountMinor: number;
  currencyCode?: string;
  dueDate: string;
  recurrenceType: RecurrenceType;
  linkedCardId?: string | null;
  notes?: string;
}

export interface PaymentDashboardCounts {
  upcoming: number;
  dueToday: number;
  overdue: number;
}
