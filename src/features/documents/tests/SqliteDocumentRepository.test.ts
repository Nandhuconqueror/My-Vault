import { EncryptionService } from '../../../core/crypto/encryptionService';
import { MyVaultSecurityNative } from '../../../core/crypto/nativeSecurityBridge';
import { VaultService } from '../../../core/secure-storage/vaultService';
import { SqliteDocumentRepository } from '../data/repositories/SqliteDocumentRepository';
import { DocumentType } from '../domain/entities/Document';

jest.mock('@op-engineering/op-sqlite', () => ({
  open: jest.fn(),
}));

describe('SqliteDocumentRepository', () => {
  it('encrypts document fields and attachments and cleans up files on delete', async () => {
    const docRows: Record<string, unknown>[] = [];
    const attachRows: Record<string, unknown>[] = [];

    const mockDb = {
      execute: jest.fn(async (sql: string, params: unknown[] = []) => {
        if (sql.startsWith('INSERT INTO Documents')) {
          docRows.push({
            Id: params[0],
            DocumentType: params[1],
            DisplayName: params[2],
            HolderNameCipher: params[3],
            DocumentNumberCipher: params[4],
            DocumentNumberNonce: params[5],
            DocumentNumberTag: params[6],
            MaskedNumber: params[7],
            IssueDate: params[8],
            ExpiryDate: params[9],
            IssuingAuthorityCipher: params[10],
            NotesCipher: params[11],
            CreatedAt: params[12],
            UpdatedAt: params[13],
          });
          return { rows: [] };
        }
        if (sql.startsWith('INSERT INTO DocumentAttachments')) {
          attachRows.push({
            Id: params[0],
            DocumentId: params[1],
            EncryptedFileName: params[2],
            MimeType: params[3],
            FileSizeBytes: params[4],
            EncryptionVersion: params[5],
            CreatedAt: params[6],
          });
          return { rows: [] };
        }
        if (sql.startsWith('SELECT * FROM Documents WHERE Id = ?')) {
          return { rows: docRows.filter(r => r.Id === params[0]) };
        }
        if (sql.startsWith('SELECT * FROM DocumentAttachments WHERE DocumentId = ?')) {
          return { rows: attachRows.filter(r => r.DocumentId === params[0]) };
        }
        if (sql.startsWith('SELECT EncryptedFileName FROM DocumentAttachments')) {
          return { rows: attachRows.filter(r => r.DocumentId === params[0]) };
        }
        if (sql.startsWith('DELETE FROM Documents')) {
          return { rows: [] };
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
      pickAndEncryptAttachment: jest.fn(async () => ({
        encryptedFileName: 'opaque-uuid.enc',
        mimeType: 'image/jpeg',
        fileSizeBytes: 2048,
      })),
      decryptAttachmentToBase64: jest.fn(async () => 'base64data'),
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

    const repo = new SqliteDocumentRepository(
      mockVaultService,
      new EncryptionService(mockSecurity),
      mockSecurity,
    );

    const created = await repo.create({
      documentType: DocumentType.PAN,
      displayName: 'Personal PAN',
      holderName: 'Nandha Kumar',
      documentNumber: 'ABCDE1234F',
    });

    expect(created.maskedNumber).toBe('•••• 234F');
    expect(String(docRows[0].DocumentNumberCipher)).not.toContain('ABCDE1234F');
    expect(String(docRows[0].HolderNameCipher)).not.toContain('Nandha Kumar');

    const att = await repo.pickAndAddAttachment(created.id);
    expect(att?.encryptedFileName).toBe('opaque-uuid.enc');

    const detail = await repo.getById(created.id);
    expect(detail?.documentNumber).toBe('ABCDE1234F');
    expect(detail?.attachments).toHaveLength(1);

    await repo.delete(created.id);
    expect(mockSecurity.deleteEncryptedAttachment).toHaveBeenCalledWith(
      'opaque-uuid.enc',
    );
  });
});
