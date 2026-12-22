import { EncryptionService } from '../../../core/crypto/encryptionService';
import { MyVaultSecurityNative } from '../../../core/crypto/nativeSecurityBridge';
import { VaultService } from '../../../core/secure-storage/vaultService';
import { SqliteCalendarRepository } from '../data/repositories/SqliteCalendarRepository';
import { CalendarEventType } from '../domain/entities/CalendarEvent';

jest.mock('@op-engineering/op-sqlite', () => ({
  open: jest.fn(),
}));

describe('SqliteCalendarRepository', () => {
  it('encrypts personLabel and notes before inserting into SQLite', async () => {
    const rows: Record<string, unknown>[] = [];

    const mockDb = {
      execute: jest.fn(async (sql: string, params: unknown[] = []) => {
        if (sql.startsWith('INSERT INTO CalendarEvents')) {
          rows.push({
            Id: params[0],
            EventType: params[1],
            Title: params[2],
            EventDate: params[3],
            RepeatYearly: params[4],
            PersonLabelCipher: params[5],
            NotesCipher: params[6],
            CreatedAt: params[7],
            UpdatedAt: params[8],
          });
          return { rows: [] };
        }
        if (sql.startsWith('SELECT * FROM CalendarEvents WHERE Id = ?')) {
          return { rows: rows.filter(r => r.Id === params[0]) };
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
        nonce: 'n',
        tag: 't',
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

    const repo = new SqliteCalendarRepository(
      mockVaultService,
      new EncryptionService(mockSecurity),
    );

    const created = await repo.create({
      eventType: CalendarEventType.Birthday,
      title: 'Sister Birthday',
      eventDate: '1998-06-15',
      repeatYearly: true,
      personLabel: 'Priya',
      notes: 'Buy flowers',
    });

    expect(String(rows[0].PersonLabelCipher)).not.toContain('Priya');
    expect(String(rows[0].NotesCipher)).not.toContain('Buy flowers');

    const detail = await repo.getById(created.id);
    expect(detail?.personLabel).toBe('Priya');
    expect(detail?.notes).toBe('Buy flowers');
  });
});
