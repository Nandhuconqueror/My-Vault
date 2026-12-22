import {
  EncryptedEnvelope,
  EncryptionService,
} from '../../../../core/crypto/encryptionService';
import { VaultService } from '../../../../core/secure-storage/vaultService';
import { generateUuid } from '../../../../shared/utils/id';
import {
  OccurrenceStatus,
  PaymentCategory,
  PaymentDashboardCounts,
  PaymentDetail,
  PaymentInput,
  PaymentOccurrenceItem,
  RecurrenceType,
} from '../../domain/entities/Payment';
import { PaymentRepository } from '../../domain/repositories/PaymentRepository';
import {
  computeNextDueDate,
  resolveOccurrenceStatus,
} from '../../domain/use-cases/PaymentUseCases';

interface OccurrenceJoinRow {
  OccurrenceId: string;
  PaymentId: string;
  Title: string;
  Category: number;
  AmountMinor: number;
  CurrencyCode: string;
  DueDate: string;
  RecurrenceType: number;
  Status: number;
  PaidAt: string | null;
  LinkedCardId: string | null;
  NotesCipher: string | null;
  CreatedAt: string;
  UpdatedAt: string;
}

export class SqlitePaymentRepository implements PaymentRepository {
  constructor(
    private readonly vaultService: VaultService,
    private readonly encryptionService: EncryptionService = new EncryptionService(),
  ) {}

  private requireContext(): { dek: string } {
    const dek = this.vaultService.getDek();
    if (!dek || !this.vaultService.isUnlocked()) {
      throw new Error('Vault is locked.');
    }
    return { dek };
  }

  private mapRow(row: OccurrenceJoinRow): PaymentOccurrenceItem {
    return {
      occurrenceId: row.OccurrenceId,
      paymentId: row.PaymentId,
      title: row.Title,
      category: row.Category as PaymentCategory,
      amountMinor: Number(row.AmountMinor),
      currencyCode: row.CurrencyCode,
      dueDate: row.DueDate,
      recurrenceType: row.RecurrenceType as RecurrenceType,
      status: resolveOccurrenceStatus(
        row.Status as OccurrenceStatus,
        row.DueDate,
      ),
      paidAt: row.PaidAt ?? null,
      linkedCardId: row.LinkedCardId ?? null,
    };
  }

  async listOccurrences(): Promise<PaymentOccurrenceItem[]> {
    this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const result = await db.execute(
      `SELECT o.Id AS OccurrenceId, o.PaymentId, p.Title, p.Category,
              o.AmountMinor, p.CurrencyCode, o.DueDate, p.RecurrenceType,
              o.Status, o.PaidAt, p.LinkedCardId
       FROM PaymentOccurrences o
       INNER JOIN Payments p ON p.Id = o.PaymentId
       WHERE p.IsActive = 1
       ORDER BY o.DueDate ASC, o.CreatedAt DESC;`,
    );

    const rows = (result.rows ?? []) as unknown as OccurrenceJoinRow[];
    return rows.map(row => this.mapRow(row));
  }

  async getDetailByOccurrenceId(
    occurrenceId: string,
  ): Promise<PaymentDetail | null> {
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const result = await db.execute(
      `SELECT o.Id AS OccurrenceId, o.PaymentId, p.Title, p.Category,
              o.AmountMinor, p.CurrencyCode, o.DueDate, p.RecurrenceType,
              o.Status, o.PaidAt, p.LinkedCardId, p.NotesCipher,
              o.CreatedAt, o.UpdatedAt
       FROM PaymentOccurrences o
       INNER JOIN Payments p ON p.Id = o.PaymentId
       WHERE o.Id = ?;`,
      [occurrenceId],
    );

    const row = result.rows?.[0] as unknown as OccurrenceJoinRow | undefined;
    if (!row) {
      return null;
    }

    let notes: string | null = null;
    if (row.NotesCipher) {
      const envelope = JSON.parse(row.NotesCipher) as EncryptedEnvelope;
      notes = await this.encryptionService.decryptField(envelope, dek);
    }

    return {
      ...this.mapRow(row),
      notes,
      createdAt: row.CreatedAt,
      updatedAt: row.UpdatedAt,
    };
  }

  async getDashboardCounts(): Promise<PaymentDashboardCounts> {
    const items = await this.listOccurrences();
    let upcoming = 0;
    let dueToday = 0;
    let overdue = 0;

    for (const item of items) {
      if (item.status === OccurrenceStatus.Upcoming) {
        upcoming += 1;
      } else if (item.status === OccurrenceStatus.DueToday) {
        dueToday += 1;
      } else if (item.status === OccurrenceStatus.Overdue) {
        overdue += 1;
      }
    }

    return { upcoming, dueToday, overdue };
  }

  async create(input: PaymentInput): Promise<PaymentOccurrenceItem> {
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();

    const paymentId = generateUuid();
    const occurrenceId = generateUuid();
    const now = new Date().toISOString();
    const currencyCode = input.currencyCode ?? 'INR';

    const notesCipher = input.notes
      ? JSON.stringify(await this.encryptionService.encryptField(input.notes, dek))
      : null;

    await db.transaction(async tx => {
      await tx.execute(
        `INSERT INTO Payments (
          Id, Title, Category, AmountMinor, CurrencyCode, RecurrenceType,
          RecurrenceInterval, NextDueDate, LinkedCardId, LinkedDocumentId,
          IsActive, NotesCipher, CreatedAt, UpdatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, NULL, 1, ?, ?, ?);`,
        [
          paymentId,
          input.title,
          input.category,
          input.amountMinor,
          currencyCode,
          input.recurrenceType,
          input.dueDate,
          input.linkedCardId ?? null,
          notesCipher,
          now,
          now,
        ],
      );

      await tx.execute(
        `INSERT INTO PaymentOccurrences (
          Id, PaymentId, DueDate, AmountMinor, Status, PaidAt, NotesCipher, CreatedAt, UpdatedAt
        ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?);`,
        [
          occurrenceId,
          paymentId,
          input.dueDate,
          input.amountMinor,
          OccurrenceStatus.Upcoming,
          notesCipher,
          now,
          now,
        ],
      );
    });

    return {
      occurrenceId,
      paymentId,
      title: input.title,
      category: input.category,
      amountMinor: input.amountMinor,
      currencyCode,
      dueDate: input.dueDate,
      recurrenceType: input.recurrenceType,
      status: resolveOccurrenceStatus(OccurrenceStatus.Upcoming, input.dueDate),
      paidAt: null,
      linkedCardId: input.linkedCardId ?? null,
    };
  }

  async update(
    paymentId: string,
    occurrenceId: string,
    input: PaymentInput,
  ): Promise<void> {
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const now = new Date().toISOString();

    const notesCipher = input.notes
      ? JSON.stringify(await this.encryptionService.encryptField(input.notes, dek))
      : null;

    await db.transaction(async tx => {
      await tx.execute(
        `UPDATE Payments
         SET Title = ?, Category = ?, AmountMinor = ?, CurrencyCode = ?,
             RecurrenceType = ?, NextDueDate = ?, LinkedCardId = ?,
             NotesCipher = ?, UpdatedAt = ?
         WHERE Id = ?;`,
        [
          input.title,
          input.category,
          input.amountMinor,
          input.currencyCode ?? 'INR',
          input.recurrenceType,
          input.dueDate,
          input.linkedCardId ?? null,
          notesCipher,
          now,
          paymentId,
        ],
      );

      await tx.execute(
        `UPDATE PaymentOccurrences
         SET DueDate = ?, AmountMinor = ?, NotesCipher = ?, UpdatedAt = ?
         WHERE Id = ?;`,
        [input.dueDate, input.amountMinor, notesCipher, now, occurrenceId],
      );
    });
  }

  private async completeOccurrence(
    occurrenceId: string,
    targetStatus: OccurrenceStatus.Paid | OccurrenceStatus.Skipped,
  ): Promise<void> {
    this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const now = new Date().toISOString();

    const detail = await this.getDetailByOccurrenceId(occurrenceId);
    if (!detail) {
      throw new Error('Payment occurrence not found.');
    }

    const nextDueDate = computeNextDueDate(
      detail.dueDate,
      detail.recurrenceType,
    );

    await db.transaction(async tx => {
      await tx.execute(
        `UPDATE PaymentOccurrences
         SET Status = ?, PaidAt = ?, UpdatedAt = ?
         WHERE Id = ?;`,
        [
          targetStatus,
          targetStatus === OccurrenceStatus.Paid ? now : null,
          now,
          occurrenceId,
        ],
      );

      if (nextDueDate) {
        const nextId = generateUuid();
        await tx.execute(
          `UPDATE Payments SET NextDueDate = ?, UpdatedAt = ? WHERE Id = ?;`,
          [nextDueDate, now, detail.paymentId],
        );
        await tx.execute(
          `INSERT INTO PaymentOccurrences (
            Id, PaymentId, DueDate, AmountMinor, Status, PaidAt, NotesCipher, CreatedAt, UpdatedAt
          ) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, ?);`,
          [
            nextId,
            detail.paymentId,
            nextDueDate,
            detail.amountMinor,
            OccurrenceStatus.Upcoming,
            now,
            now,
          ],
        );
      }
    });
  }

  async markOccurrencePaid(occurrenceId: string): Promise<void> {
    return this.completeOccurrence(occurrenceId, OccurrenceStatus.Paid);
  }

  async markOccurrenceSkipped(occurrenceId: string): Promise<void> {
    return this.completeOccurrence(occurrenceId, OccurrenceStatus.Skipped);
  }

  async deletePayment(paymentId: string): Promise<void> {
    this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    await db.execute('DELETE FROM Payments WHERE Id = ?;', [paymentId]);
  }
}
