import {
  MyVaultSmsNative,
  getNativeSms,
} from '../../../../core/notifications/nativeSmsBridge';
import { VaultService } from '../../../../core/secure-storage/vaultService';
import { CardSummary, CardType } from '../../../cards/domain/entities/Card';
import { SqliteCardRepository } from '../../../cards/data/repositories/SqliteCardRepository';
import {
  DEFAULT_REMINDER_OFFSETS,
  ReminderTargetType,
} from '../../../reminders/domain/entities/Reminder';
import { SqliteReminderRepository } from '../../../reminders/data/repositories/SqliteReminderRepository';
import { SqlitePaymentRepository } from '../../data/repositories/SqlitePaymentRepository';
import {
  OccurrenceStatus,
  PaymentCategory,
  RecurrenceType,
} from '../entities/Payment';
import {
  computeCreditCardDueDate,
  parseCreditCardSms,
} from './CreditCardSmsParser';

export interface SmsSyncResult {
  scanned: number;
  spendsAdded: number;
  billsMarkedPaid: number;
}

function matchCreditCard(
  cards: CardSummary[],
  last4: string | null,
  bankHint: string | null,
): CardSummary | null {
  const creditCards = cards.filter(c => c.cardType === CardType.Credit);
  if (creditCards.length === 0) {
    return null;
  }

  if (last4) {
    const byLast4 = creditCards.find(c => c.maskedNumber.endsWith(last4));
    if (byLast4) {
      return byLast4;
    }
  }

  if (bankHint) {
    const hintUpper = bankHint.toUpperCase();
    const byBank = creditCards.find(
      c =>
        (c.issuerName ?? '').toUpperCase().includes(hintUpper) ||
        c.nickname.toUpperCase().includes(hintUpper),
    );
    if (byBank) {
      return byBank;
    }
  }

  return null;
}

export class CreditCardSmsSyncService {
  constructor(
    private readonly vaultService: VaultService,
    private readonly smsBridge: MyVaultSmsNative = getNativeSms(),
  ) {}

  async hasPermission(): Promise<boolean> {
    return this.smsBridge.hasSmsPermission();
  }

  async requestPermission(): Promise<boolean> {
    return this.smsBridge.requestSmsPermission();
  }

  async syncRecentSms(lookbackDays = 60): Promise<SmsSyncResult> {
    if (!this.vaultService.isUnlocked()) {
      throw new Error('Vault must be unlocked to sync SMS.');
    }

    const granted = await this.smsBridge.hasSmsPermission();
    if (!granted) {
      throw new Error('SMS permission is required to scan credit card messages.');
    }

    const db = this.vaultService.getDatabaseManager().getConnection();
    const sinceMs = Date.now() - lookbackDays * 24 * 60 * 60 * 1000;
    const messages = await this.smsBridge.readRecentSms(sinceMs);

    const cardRepo = new SqliteCardRepository(this.vaultService);
    const paymentRepo = new SqlitePaymentRepository(this.vaultService);
    const reminderRepo = new SqliteReminderRepository(this.vaultService);

    const cards = await cardRepo.listAll();
    const defaultOffsets =
      this.vaultService.getMetadata()?.defaultReminderOffsets ?? [
        ...DEFAULT_REMINDER_OFFSETS,
      ];

    let spendsAdded = 0;
    let billsMarkedPaid = 0;

    for (const msg of messages) {
      const smsKey = msg.id
        ? `sms_${msg.id}`
        : `sms_${msg.dateMs}_${msg.address}`;

      const seenRes = await db.execute(
        'SELECT SmsKey FROM ProcessedSmsIds WHERE SmsKey = ?;',
        [smsKey],
      );
      if ((seenRes.rows?.length ?? 0) > 0) {
        continue;
      }

      const parsed = parseCreditCardSms(msg.body, msg.address, msg.dateMs);
      if (!parsed) {
        continue;
      }

      const matchedCard = matchCreditCard(
        cards,
        parsed.last4,
        parsed.bankHint,
      );
      if (!matchedCard) {
        continue;
      }

      if (parsed.kind === 'spend') {
        const dueDate = computeCreditCardDueDate(
          parsed.txDateIso,
          matchedCard.billingCycleDay,
          matchedCard.paymentDueDay,
        );

        const allOccurrences = await paymentRepo.listOccurrences();
        const activeForCard = allOccurrences.find(
          o =>
            o.linkedCardId === matchedCard.id &&
            o.dueDate === dueDate &&
            o.status !== OccurrenceStatus.Paid &&
            o.status !== OccurrenceStatus.Skipped,
        );

        if (activeForCard) {
          const newTotal = activeForCard.amountMinor + parsed.amountMinor;
          await db.transaction(async tx => {
            const now = new Date().toISOString();
            await tx.execute(
              'UPDATE PaymentOccurrences SET AmountMinor = ?, UpdatedAt = ? WHERE Id = ?;',
              [newTotal, now, activeForCard.occurrenceId],
            );
            await tx.execute(
              'UPDATE Payments SET AmountMinor = ?, UpdatedAt = ? WHERE Id = ?;',
              [newTotal, now, activeForCard.paymentId],
            );
          });
        } else {
          const created = await paymentRepo.create({
            title: `${matchedCard.nickname} Bill`,
            category: PaymentCategory.CreditCardBill,
            amountMinor: parsed.amountMinor,
            currencyCode: 'INR',
            dueDate,
            recurrenceType: RecurrenceType.Monthly,
            linkedCardId: matchedCard.id,
          });
          await reminderRepo.replaceForTarget(
            ReminderTargetType.PaymentOccurrence,
            created.occurrenceId,
            dueDate,
            defaultOffsets,
          );
        }
        spendsAdded += 1;
      } else if (parsed.kind === 'payment') {
        const allOccurrences = await paymentRepo.listOccurrences();
        const activeForCard = allOccurrences.find(
          o =>
            o.linkedCardId === matchedCard.id &&
            o.status !== OccurrenceStatus.Paid &&
            o.status !== OccurrenceStatus.Skipped,
        );
        if (activeForCard) {
          await paymentRepo.markOccurrencePaid(activeForCard.occurrenceId);
          await reminderRepo.cancelForTarget(
            ReminderTargetType.PaymentOccurrence,
            activeForCard.occurrenceId,
          );
          billsMarkedPaid += 1;
        }
      }

      await db.execute(
        'INSERT OR IGNORE INTO ProcessedSmsIds (SmsKey, ProcessedAt) VALUES (?, ?);',
        [smsKey, new Date().toISOString()],
      );
    }

    return {
      scanned: messages.length,
      spendsAdded,
      billsMarkedPaid,
    };
  }
}
