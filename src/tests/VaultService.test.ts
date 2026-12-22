import { MyVaultSecurityNative } from '../core/crypto/nativeSecurityBridge';
import { DatabaseManager } from '../core/database/databaseManager';
import { VaultMetadataStore } from '../core/secure-storage/vaultMetadataStore';
import {
  VaultService,
  computeLockoutSeconds,
} from '../core/secure-storage/vaultService';

jest.mock('@op-engineering/op-sqlite', () => ({
  open: jest.fn(),
}));

function createInMemorySecurity(): {
  security: MyVaultSecurityNative;
  prefs: Map<string, string>;
} {
  const prefs = new Map<string, string>();
  let counter = 0;

  const security: MyVaultSecurityNative = {
    generateRandomBytes: jest.fn(async len => `rand_${len}_${++counter}`),
    deriveKeyPbkdf2: jest.fn(
      async (passcode, salt, iter) => `kdf_${passcode}_${salt}_${iter}`,
    ),
    wrapKeyWithKeystore: jest.fn(async k => `wrapped(${k})`),
    unwrapKeyWithKeystore: jest.fn(async w =>
      w.replace(/^wrapped\(/, '').replace(/\)$/, ''),
    ),
    encryptAesGcm: jest.fn(async () => ({
      ciphertext: 'c',
      nonce: 'n',
      tag: 't',
    })),
    decryptAesGcm: jest.fn(async () => 'p'),
    setScreenSecurity: jest.fn(async () => {}),
    isBiometricAvailable: jest.fn(async () => false),
    authenticateBiometric: jest.fn(async () => false),
    setSecurePreference: jest.fn(async (k, v) => {
      prefs.set(k, v);
    }),
    getSecurePreference: jest.fn(async k => prefs.get(k) ?? null),
    clearSecurePreferences: jest.fn(async () => {
      prefs.clear();
    }),
    pickAndEncryptAttachment: jest.fn(async () => null),
    decryptAttachmentToBase64: jest.fn(async () => ''),
    deleteEncryptedAttachment: jest.fn(async () => {}),
    writeEncryptedAttachmentFromBase64: jest.fn(async () => 'new.enc'),
    exportBackupFile: jest.fn(async () => true),
    importBackupFile: jest.fn(async () => null),
  };

  return { security, prefs };
}

function createMockDbManager(): DatabaseManager {
  let open = false;
  const mockConnection = {
    execute: jest.fn(async () => ({ rows: [] })),
    close: jest.fn(() => {
      open = false;
    }),
    delete: jest.fn(() => {
      open = false;
    }),
  };

  return {
    openEncrypted: jest.fn(async () => {
      open = true;
      return mockConnection as never;
    }),
    getConnection: jest.fn(() => mockConnection as never),
    isOpen: jest.fn(() => open),
    close: jest.fn(() => {
      open = false;
    }),
    deleteDatabaseFile: jest.fn(() => {
      open = false;
    }),
  } as unknown as DatabaseManager;
}

describe('VaultService', () => {
  it('creates vault without storing raw passcode and locks/unlocks cleanly', async () => {
    const { security, prefs } = createInMemorySecurity();
    const dbManager = createMockDbManager();
    const vault = new VaultService(
      security,
      new VaultMetadataStore(security),
      dbManager,
    );

    expect(await vault.hasVault()).toBe(false);
    await vault.createVault('123456', false);

    expect(vault.isUnlocked()).toBe(true);
    expect(vault.getDek()).toBeTruthy();

    const storedRaw = Array.from(prefs.values()).join(' ');
    expect(storedRaw).not.toContain('"123456"');

    vault.lock();
    expect(vault.isUnlocked()).toBe(false);
    expect(vault.getDek()).toBeNull();

    await vault.unlockWithPasscode('123456');
    expect(vault.isUnlocked()).toBe(true);
    expect(vault.getDek()).toBeTruthy();
  });

  it('rate-limits failed unlock attempts with increasing delay', async () => {
    expect(computeLockoutSeconds(1)).toBe(0);
    expect(computeLockoutSeconds(2)).toBe(0);
    expect(computeLockoutSeconds(3)).toBe(5);
    expect(computeLockoutSeconds(4)).toBe(10);

    const { security } = createInMemorySecurity();
    const dbManager = createMockDbManager();
    const vault = new VaultService(
      security,
      new VaultMetadataStore(security),
      dbManager,
    );

    await vault.createVault('123456', false);
    vault.lock();

    await expect(vault.unlockWithPasscode('000000')).rejects.toThrow(
      'Incorrect passcode.',
    );
    await expect(vault.unlockWithPasscode('000000')).rejects.toThrow(
      'Incorrect passcode.',
    );
    await expect(vault.unlockWithPasscode('000000')).rejects.toThrow(
      'Try again in 5s.',
    );
    await expect(vault.unlockWithPasscode('123456')).rejects.toThrow(
      'Too many failed attempts',
    );
  });

  it('resets vault completely', async () => {
    const { security, prefs } = createInMemorySecurity();
    const dbManager = createMockDbManager();
    const vault = new VaultService(
      security,
      new VaultMetadataStore(security),
      dbManager,
    );

    await vault.createVault('123456', false);
    await vault.resetVault();

    expect(vault.isUnlocked()).toBe(false);
    expect(vault.getDek()).toBeNull();
    expect(prefs.size).toBe(0);
    expect(await vault.hasVault()).toBe(false);
  });
});
