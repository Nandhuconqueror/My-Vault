import { EncryptionService } from '../../../core/crypto/encryptionService';
import { MyVaultSecurityNative } from '../../../core/crypto/nativeSecurityBridge';
import { VaultService } from '../../../core/secure-storage/vaultService';
import { SqliteCardRepository } from '../data/repositories/SqliteCardRepository';
import { CardType } from '../domain/entities/Card';

jest.mock('@op-engineering/op-sqlite', () => ({
  open: jest.fn(),
}));

describe('SqliteCardRepository', () => {
  it('encrypts sensitive card fields before inserting into SQLite', async () => {
    const insertedRows: Record<string, unknown>[] = [];

    const mockDb = {
      execute: jest.fn(async (sql: string, params: unknown[] = []) => {
        if (sql.startsWith('INSERT INTO Cards')) {
          insertedRows.push({
            Id: params[0],
            CardType: params[1],
            Nickname: params[2],
            IssuerName: params[3],
            Network: params[4],
            CardholderNameCipher: params[5],
            CardNumberCipher: params[6],
            CardNumberNonce: params[7],
            CardNumberTag: params[8],
            ExpiryMonth: params[9],
            ExpiryYear: params[10],
            BillingCycleDay: params[11],
            IsArchived: 0,
            CreatedAt: params[12],
            UpdatedAt: params[13],
          });
          return { rows: [] };
        }
        if (sql.includes('FROM Cards') && sql.includes('WHERE IsArchived = 0')) {
          return { rows: insertedRows };
        }
        if (sql.startsWith('SELECT * FROM Cards WHERE Id = ?')) {
          return { rows: insertedRows.filter(r => r.Id === params[0]) };
        }
        return { rows: [] };
      }),
    };

    const mockSecurity: MyVaultSecurityNative = {
      generateRandomBytes: jest.fn(async () => 'rand'),
      deriveKeyPbkdf2: jest.fn(async () => 'kdf'),
      wrapKeyWithKeystore: jest.fn(async k => k),
      unwrapKeyWithKeystore: jest.fn(async k => k),
      encryptAesGcm: jest.fn(async (plaintext, key) => ({
        ciphertext: Array.from(`${key}:${plaintext}`)
          .map(c => c.charCodeAt(0).toString(16).padStart(2, '0'))
          .join(''),
        nonce: 'nonce_12',
        tag: 'tag_16',
      })),
      decryptAesGcm: jest.fn(async (cipher, _nonce, _tag, key) => {
        const decoded =
          cipher
            .match(/.{2}/g)
            ?.map(hex => String.fromCharCode(Number.parseInt(hex, 16)))
            .join('') ?? '';
        return decoded.slice(key.length + 1);
      }),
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

    const repo = new SqliteCardRepository(
      mockVaultService,
      new EncryptionService(mockSecurity),
    );

    const created = await repo.create({
      cardType: CardType.Credit,
      nickname: 'HDFC Millennia',
      issuerName: 'HDFC',
      network: 'Visa',
      cardholderName: 'Nandha Kumar',
      cardNumber: '4111222233334444',
      expiryMonth: 10,
      expiryYear: 2029,
      billingCycleDay: 5,
    });

    expect(created.maskedNumber).toBe('•••• •••• •••• 4444');
    expect(insertedRows).toHaveLength(1);
    expect(String(insertedRows[0].CardNumberCipher)).not.toContain('41112222');
    expect(String(insertedRows[0].CardholderNameCipher)).not.toContain(
      'Nandha Kumar',
    );

    const list = await repo.listAll();
    expect(list).toHaveLength(1);
    expect(list[0].maskedNumber).toBe('•••• •••• •••• 4444');

    const detail = await repo.getById(created.id);
    expect(detail?.cardNumber).toBe('4111222233334444');
    expect(detail?.cardholderName).toBe('Nandha Kumar');
  });
});
