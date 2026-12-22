import { EncryptionService } from '../../../core/crypto/encryptionService';
import { MyVaultSecurityNative } from '../../../core/crypto/nativeSecurityBridge';
import { VaultService } from '../../../core/secure-storage/vaultService';
import { BackupService, MVAULT_FORMAT_VERSION } from '../domain/backupService';

jest.mock('@op-engineering/op-sqlite', () => ({
  open: jest.fn(),
}));

describe('BackupService', () => {
  function createHarness() {
    const executedSql: string[] = [];
    const mockDb = {
      execute: jest.fn(async (sql: string) => {
        executedSql.push(sql);
        if (sql === 'SELECT * FROM Cards;') {
          return {
            rows: [
              {
                Id: 'card-1',
                CardType: 1,
                Nickname: 'My Card',
                IssuerName: 'Bank',
                Network: 'Visa',
                CardholderNameCipher: null,
                CardNumberCipher: Array.from('dek_1:4111222233334444')
                  .map(c => c.charCodeAt(0).toString(16).padStart(2, '0'))
                  .join(''),
                CardNumberNonce: 'n',
                CardNumberTag: 't',
                ExpiryMonth: 12,
                ExpiryYear: 2028,
                BillingCycleDay: 5,
                IsArchived: 0,
                CreatedAt: '2026-12-21T00:00:00Z',
                UpdatedAt: '2026-12-21T00:00:00Z',
              },
            ],
          };
        }
        return { rows: [] };
      }),
      transaction: jest.fn(async (fn: (tx: unknown) => Promise<void>) =>
        fn({
          execute: jest.fn(async (sql: string) => {
            executedSql.push(sql);
            return { rows: [] };
          }),
        }),
      ),
    };

    const mockSecurity: MyVaultSecurityNative = {
      generateRandomBytes: jest.fn(async () => 'random_salt_16'),
      deriveKeyPbkdf2: jest.fn(
        async (pass, salt) => `derived_${pass}_${salt}`,
      ),
      wrapKeyWithKeystore: jest.fn(async k => k),
      unwrapKeyWithKeystore: jest.fn(async k => k),
      encryptAesGcm: jest.fn(async (plaintext, key) => ({
        ciphertext: Array.from(`${key}:${plaintext}`)
          .map(c => c.charCodeAt(0).toString(16).padStart(2, '0'))
          .join(''),
        nonce: 'n',
        tag: 't',
      })),
      decryptAesGcm: jest.fn(async (cipher, nonce, tag, key) => {
        if (nonce !== 'n' || tag !== 't') {
          throw new Error('AEADBadTagException');
        }
        const decoded =
          cipher
            .match(/.{2}/g)
            ?.map(hex => String.fromCharCode(Number.parseInt(hex, 16)))
            .join('') ?? '';
        if (!decoded.startsWith(`${key}:`)) {
          throw new Error('AEADBadTagException: wrong password');
        }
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
      writeEncryptedAttachmentFromBase64: jest.fn(async () => 'restored.enc'),
      exportBackupFile: jest.fn(async () => true),
      importBackupFile: jest.fn(async () => null),
    };

    const mockVault = {
      getDek: () => 'dek_1',
      isUnlocked: () => true,
      getDatabaseManager: () => ({
        getConnection: () => mockDb,
      }),
    } as unknown as VaultService;

    return {
      service: new BackupService(
        mockVault,
        new EncryptionService(mockSecurity),
        mockSecurity,
      ),
      executedSql,
    };
  }

  it('exports .mvault without plaintext and restores with valid password', async () => {
    const { service, executedSql } = createHarness();

    const mvaultJson = await service.createEncryptedBackup('StrongPass123');
    expect(mvaultJson).not.toContain('4111222233334444');
    expect(mvaultJson).not.toContain('dek_1');

    const parsed = JSON.parse(mvaultJson);
    expect(parsed.formatVersion).toBe(MVAULT_FORMAT_VERSION);

    executedSql.length = 0;
    await service.restoreFromEncryptedBackup(mvaultJson, 'StrongPass123');
    expect(executedSql.some(s => s.startsWith('INSERT INTO Cards'))).toBe(true);
  });

  it('rejects wrong password or tampered .mvault before touching database', async () => {
    const { service, executedSql } = createHarness();
    const mvaultJson = await service.createEncryptedBackup('StrongPass123');

    executedSql.length = 0;
    await expect(
      service.restoreFromEncryptedBackup(mvaultJson, 'WrongPass999'),
    ).rejects.toThrow('Incorrect backup password or tampered .mvault file.');
    expect(executedSql).toHaveLength(0);

    const tampered = JSON.parse(mvaultJson);
    tampered.tag = 'tampered_tag';
    await expect(
      service.restoreFromEncryptedBackup(
        JSON.stringify(tampered),
        'StrongPass123',
      ),
    ).rejects.toThrow('Incorrect backup password or tampered .mvault file.');
    expect(executedSql).toHaveLength(0);
  });
});
