import {
  ENCRYPTION_VERSION,
  EncryptionService,
  constantTimeEqual,
} from '../core/crypto/encryptionService';
import { MyVaultSecurityNative } from '../core/crypto/nativeSecurityBridge';

function createMockSecurity(): MyVaultSecurityNative {
  return {
    generateRandomBytes: jest.fn(async len => `rand_${len}`),
    deriveKeyPbkdf2: jest.fn(async (p, s) => `pbkdf_${p}_${s}`),
    wrapKeyWithKeystore: jest.fn(async k => `wrapped_${k}`),
    unwrapKeyWithKeystore: jest.fn(async w => w.replace('wrapped_', '')),
    encryptAesGcm: jest.fn(async (plaintext, key) => ({
      ciphertext: `enc:${key}:${plaintext}`,
      nonce: 'nonce_12bytes',
      tag: 'tag_16bytes',
    })),
    decryptAesGcm: jest.fn(async (ciphertext, nonce, tag, key) => {
      if (nonce !== 'nonce_12bytes' || tag !== 'tag_16bytes') {
        throw new Error('AEADBadTagException');
      }
      const prefix = `enc:${key}:`;
      if (!ciphertext.startsWith(prefix)) {
        throw new Error('AEADBadTagException: wrong key');
      }
      return ciphertext.slice(prefix.length);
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
}

describe('EncryptionService', () => {
  it('encrypts and decrypts a field with a versioned envelope', async () => {
    const service = new EncryptionService(createMockSecurity());
    const envelope = await service.encryptField('4111111111111234', 'dek_1');
    expect(envelope.version).toBe(ENCRYPTION_VERSION);

    const decrypted = await service.decryptField(envelope, 'dek_1');
    expect(decrypted).toBe('4111111111111234');
  });

  it('rejects wrong key and tampered tag', async () => {
    const service = new EncryptionService(createMockSecurity());
    const envelope = await service.encryptField('secret', 'dek_1');

    await expect(service.decryptField(envelope, 'wrong_dek')).rejects.toThrow();
    await expect(
      service.decryptField({ ...envelope, tag: 'tampered' }, 'dek_1'),
    ).rejects.toThrow();
  });

  it('rejects operations when vault is locked', async () => {
    const service = new EncryptionService(createMockSecurity());
    await expect(service.encryptField('secret', '')).rejects.toThrow(
      'Vault is locked',
    );
  });

  it('compares strings in constant time', () => {
    expect(constantTimeEqual('abc123', 'abc123')).toBe(true);
    expect(constantTimeEqual('abc123', 'abc124')).toBe(false);
    expect(constantTimeEqual('abc', 'abcd')).toBe(false);
  });
});
