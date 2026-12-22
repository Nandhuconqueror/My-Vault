import { EncryptionService } from '../../../core/crypto/encryptionService';
import { MyVaultSecurityNative } from '../../../core/crypto/nativeSecurityBridge';
import { VaultService } from '../../../core/secure-storage/vaultService';
import { SqlitePaymentRepository } from '../data/repositories/SqlitePaymentRepository';
import {
  OccurrenceStatus,
  PaymentCategory,
  RecurrenceType,
} from '../domain/entities/Payment';

jest.mock('@op-engineering/op-sqlite', () => ({
  open: jest.fn(),
}));

describe('SqlitePaymentRepository', () => {
  it('creates recurring payment and generates next occurrence when marked paid', async () => {
    const paymentRows: Record<string, unknown>[] = [];
    const occurrenceRows: Record<string, unknown>[] = [];

    const executeFn = jest.fn(async (sql: string, params: unknown[] = []) => {
      if (sql.startsWith('INSERT INTO Payments')) {
        paymentRows.push({
          Id: params[0],
          Title: params[1],
          Category: params[2],
          AmountMinor: params[3],
          CurrencyCode: params[4],
          RecurrenceType: params[5],
          NextDueDate: params[6],
          LinkedCardId: params[7],
          NotesCipher: params[8],
          IsActive: 1,
        });
        return { rows: [] };
      }
      if (sql.startsWith('INSERT INTO PaymentOccurrences')) {
        occurrenceRows.push({
          Id: params[0],
          PaymentId: params[1],
          DueDate: params[2],
          AmountMinor: params[3],
          Status: params[4],
          PaidAt: null,
          NotesCipher: params[5],
          CreatedAt: params[6],
          UpdatedAt: params[7],
        });
        return { rows: [] };
      }
      if (sql.includes('WHERE o.Id = ?')) {
        const occ = occurrenceRows.find(o => o.Id === params[0]);
        if (!occ) {
          return { rows: [] };
        }
        const pay = paymentRows.find(p => p.Id === occ.PaymentId)!;
        return {
          rows: [
            {
              OccurrenceId: occ.Id,
              PaymentId: pay.Id,
              Title: pay.Title,
              Category: pay.Category,
              AmountMinor: occ.AmountMinor,
              CurrencyCode: pay.CurrencyCode,
              DueDate: occ.DueDate,
              RecurrenceType: pay.RecurrenceType,
              Status: occ.Status,
              PaidAt: occ.PaidAt,
              LinkedCardId: pay.LinkedCardId,
              NotesCipher: pay.NotesCipher,
              CreatedAt: occ.CreatedAt,
              UpdatedAt: occ.UpdatedAt,
            },
          ],
        };
      }
      if (sql.startsWith('UPDATE PaymentOccurrences')) {
        const occ = occurrenceRows.find(o => o.Id === params[3]);
        if (occ) {
          occ.Status = params[0];
          occ.PaidAt = params[1];
        }
        return { rows: [] };
      }
      if (sql.startsWith('UPDATE Payments SET NextDueDate')) {
        const pay = paymentRows.find(p => p.Id === params[2]);
        if (pay) {
          pay.NextDueDate = params[0];
        }
        return { rows: [] };
      }
      return { rows: [] };
    });

    const mockDb = {
      execute: executeFn,
      transaction: jest.fn(async (fn: (tx: unknown) => Promise<void>) =>
        fn({ execute: executeFn }),
      ),
    };

    const mockSecurity: MyVaultSecurityNative = {
      generateRandomBytes: jest.fn(async () => 'rand'),
      deriveKeyPbkdf2: jest.fn(async () => 'kdf'),
      wrapKeyWithKeystore: jest.fn(async k => k),
      unwrapKeyWithKeystore: jest.fn(async k => k),
      encryptAesGcm: jest.fn(async (plaintext, key) => ({
        ciphertext: `enc_${key}_${plaintext.length}`,
        nonce: 'n',
        tag: 't',
      })),
      decryptAesGcm: jest.fn(async () => 'Pay via UPI'),
      setScreenSecurity: jest.fn(async () => {}),
      isBiometricAvailable: jest.fn(async () => false),
      authenticateBiometric: jest.fn(async () => false),
      setSecurePreference: jest.fn(async () => {}),
      getSecurePreference: jest.fn(async () => null),
      clearSecurePreferences: jest.fn(async () => {}),
      pickAndEncryptAttachment: jest.fn(async () => null),
      decryptAttachmentToBase64: jest.fn(async () => ''),
      deleteEncryptedAttachment: jest.fn(async () => {}),
      writeEncryptedAttachmentFromBase64: jest.fn(async () => 'new.enc'),
      exportBackupFile: jest.fn(async () => true),
      importBackupFile: jest.fn(async () => null),
    };

    const mockVaultService = {
      getDek: () => 'dek_secret',
      isUnlocked: () => true,
      getDatabaseManager: () => ({
        getConnection: () => mockDb,
      }),
    } as unknown as VaultService;

    const repo = new SqlitePaymentRepository(
      mockVaultService,
      new EncryptionService(mockSecurity),
    );

    const created = await repo.create({
      title: 'Internet Bill',
      category: PaymentCategory.UtilityBill,
      amountMinor: 99900,
      dueDate: '2026-12-21',
      recurrenceType: RecurrenceType.Monthly,
      notes: 'Pay via UPI',
    });

    expect(occurrenceRows).toHaveLength(1);
    expect(String(paymentRows[0].NotesCipher)).not.toContain('Pay via UPI');

    await repo.markOccurrencePaid(created.occurrenceId);

    expect(occurrenceRows).toHaveLength(2);
    expect(occurrenceRows[0].Status).toBe(OccurrenceStatus.Paid);
    expect(occurrenceRows[1].DueDate).toBe('2027-01-21');
    expect(occurrenceRows[1].Status).toBe(OccurrenceStatus.Upcoming);
  });
});
