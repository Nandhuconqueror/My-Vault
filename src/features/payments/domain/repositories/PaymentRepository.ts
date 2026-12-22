import {
  PaymentDashboardCounts,
  PaymentDetail,
  PaymentInput,
  PaymentOccurrenceItem,
} from '../entities/Payment';

export interface PaymentRepository {
  listOccurrences(): Promise<PaymentOccurrenceItem[]>;
  getDetailByOccurrenceId(occurrenceId: string): Promise<PaymentDetail | null>;
  getDashboardCounts(): Promise<PaymentDashboardCounts>;
  create(input: PaymentInput): Promise<PaymentOccurrenceItem>;
  update(
    paymentId: string,
    occurrenceId: string,
    input: PaymentInput,
  ): Promise<void>;
  markOccurrencePaid(occurrenceId: string): Promise<void>;
  markOccurrenceSkipped(occurrenceId: string): Promise<void>;
  deletePayment(paymentId: string): Promise<void>;
}
