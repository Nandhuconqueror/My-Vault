import { BiometricService } from '../biometric/biometricService';
import { constantTimeEqual } from '../crypto/encryptionService';
import {
  MyVaultSecurityNative,
  getNativeSecurity,
} from '../crypto/nativeSecurityBridge';
import { DatabaseManager } from '../database/databaseManager';
import { VaultMetadata, VaultMetadataStore } from './vaultMetadataStore';

export const KDF_VERSION = 1;
export const KDF_ITERATIONS = 100000;
export const DEFAULT_AUTO_LOCK_SECONDS = 60;

export function computeLockoutSeconds(failedAttempts: number): number {
  if (failedAttempts < 3) {
    return 0;
  }
  const exponent = Math.min(failedAttempts - 3, 6);
  return Math.min(5 * Math.pow(2, exponent), 300);
}

export class VaultService {
  private readonly security: MyVaultSecurityNative;
  private readonly metadataStore: VaultMetadataStore;
  private readonly databaseManager: DatabaseManager;
  private readonly biometricService: BiometricService;

  private activeDek: string | null = null;
  private activeMetadata: VaultMetadata | null = null;

  constructor(
    security: MyVaultSecurityNative = getNativeSecurity(),
    metadataStore?: VaultMetadataStore,
    databaseManager: DatabaseManager = new DatabaseManager(),
    biometricService?: BiometricService,
  ) {
    this.security = security;
    this.metadataStore = metadataStore ?? new VaultMetadataStore(security);
    this.databaseManager = databaseManager;
    this.biometricService = biometricService ?? new BiometricService(security);
  }

  async hasVault(): Promise<boolean> {
    const meta = await this.metadataStore.load();
    this.activeMetadata = meta;
    return meta !== null;
  }

  getMetadata(): VaultMetadata | null {
    return this.activeMetadata;
  }

  getDek(): string | null {
    return this.activeDek;
  }

  isUnlocked(): boolean {
    return this.activeDek !== null && this.databaseManager.isOpen();
  }

  getDatabaseManager(): DatabaseManager {
    return this.databaseManager;
  }

  async isBiometricSupported(): Promise<boolean> {
    return this.biometricService.isAvailable();
  }

  async getBiometricType(): Promise<'face' | 'fingerprint' | 'biometric' | 'none'> {
    return this.biometricService.getType();
  }

  async createVault(
    passcode: string,
    enableBiometric: boolean,
  ): Promise<VaultMetadata> {
    const clean = passcode.trim();
    if (!/^\d{6}$/.test(clean)) {
      throw new Error('Passcode must be a 6-digit number.');
    }

    const [salt, dek, dbKey] = await Promise.all([
      this.security.generateRandomBytes(16),
      this.security.generateRandomBytes(32),
      this.security.generateRandomBytes(32),
    ]);

    const verifier = await this.security.deriveKeyPbkdf2(
      passcode,
      salt,
      KDF_ITERATIONS,
    );

    const [wrappedDek, wrappedDbKey] = await Promise.all([
      this.security.wrapKeyWithKeystore(dek),
      this.security.wrapKeyWithKeystore(dbKey),
    ]);

    const metadata: VaultMetadata = {
      kdfVersion: KDF_VERSION,
      kdfIterations: KDF_ITERATIONS,
      passcodeSalt: salt,
      passcodeVerifier: verifier,
      wrappedDek,
      wrappedDbKey,
      biometricEnabled: enableBiometric,
      autoLockSeconds: DEFAULT_AUTO_LOCK_SECONDS,
      failedAttempts: 0,
      lockoutUntilMs: 0,
    };

    await this.metadataStore.save(metadata);
    const db = await this.databaseManager.openEncrypted(dbKey);

    const now = new Date().toISOString();
    await db.execute(
      `INSERT OR REPLACE INTO VaultSettings
       (Id, KdfVersion, EncryptionVersion, WrappedDataKey, AutoLockSeconds, BiometricEnabled, CreatedAt, UpdatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        'default',
        KDF_VERSION,
        1,
        wrappedDek,
        DEFAULT_AUTO_LOCK_SECONDS,
        enableBiometric ? 1 : 0,
        now,
        now,
      ],
    );

    this.activeDek = dek;
    this.activeMetadata = metadata;
    await this.security.setScreenSecurity(true);
    return metadata;
  }

  async unlockWithPasscode(passcode: string): Promise<VaultMetadata> {
    const metadata = await this.metadataStore.load();
    if (!metadata) {
      throw new Error('Vault has not been initialized.');
    }

    const now = Date.now();
    if (metadata.lockoutUntilMs > now) {
      const waitSeconds = Math.ceil((metadata.lockoutUntilMs - now) / 1000);
      throw new Error(
        `Too many failed attempts. Try again in ${waitSeconds}s.`,
      );
    }

    const candidate = await this.security.deriveKeyPbkdf2(
      passcode,
      metadata.passcodeSalt,
      metadata.kdfIterations,
    );

    if (!constantTimeEqual(candidate, metadata.passcodeVerifier)) {
      const failedAttempts = metadata.failedAttempts + 1;
      const lockoutSeconds = computeLockoutSeconds(failedAttempts);
      const updated: VaultMetadata = {
        ...metadata,
        failedAttempts,
        lockoutUntilMs: lockoutSeconds > 0 ? now + lockoutSeconds * 1000 : 0,
      };
      await this.metadataStore.save(updated);
      this.activeMetadata = updated;

      if (lockoutSeconds > 0) {
        throw new Error(
          `Incorrect passcode. Try again in ${lockoutSeconds}s.`,
        );
      }
      throw new Error('Incorrect passcode.');
    }

    const resetMeta: VaultMetadata = {
      ...metadata,
      failedAttempts: 0,
      lockoutUntilMs: 0,
    };
    await this.metadataStore.save(resetMeta);
    await this.openWithWrappedKeys(resetMeta);
    return resetMeta;
  }

  async unlockWithBiometric(): Promise<VaultMetadata> {
    const metadata = await this.metadataStore.load();
    if (!metadata) {
      throw new Error('Vault has not been initialized.');
    }
    if (!metadata.biometricEnabled) {
      throw new Error('Biometric unlock is not enabled.');
    }

    const ok = await this.biometricService.authenticate();
    if (!ok) {
      throw new Error('Biometric authentication failed.');
    }

    const resetMeta: VaultMetadata = {
      ...metadata,
      failedAttempts: 0,
      lockoutUntilMs: 0,
    };
    await this.metadataStore.save(resetMeta);
    await this.openWithWrappedKeys(resetMeta);
    return resetMeta;
  }

  private async openWithWrappedKeys(metadata: VaultMetadata): Promise<void> {
    const [dek, dbKey] = await Promise.all([
      this.security.unwrapKeyWithKeystore(metadata.wrappedDek),
      this.security.unwrapKeyWithKeystore(metadata.wrappedDbKey),
    ]);
    await this.databaseManager.openEncrypted(dbKey);
    this.activeDek = dek;
    this.activeMetadata = metadata;
    await this.security.setScreenSecurity(true);
  }

  lock(): void {
    this.activeDek = null;
    this.databaseManager.close();
  }

  async updateAutoLockSeconds(seconds: number): Promise<VaultMetadata> {
    const metadata = await this.metadataStore.load();
    if (!metadata) {
      throw new Error('Vault has not been initialized.');
    }
    const updated: VaultMetadata = {
      ...metadata,
      autoLockSeconds: seconds,
    };
    await this.metadataStore.save(updated);
    if (this.databaseManager.isOpen()) {
      await this.databaseManager
        .getConnection()
        .execute(
          'UPDATE VaultSettings SET AutoLockSeconds = ?, UpdatedAt = ? WHERE Id = ?;',
          [seconds, new Date().toISOString(), 'default'],
        );
    }
    this.activeMetadata = updated;
    return updated;
  }

  async updateBiometricEnabled(enabled: boolean): Promise<VaultMetadata> {
    const metadata = await this.metadataStore.load();
    if (!metadata) {
      throw new Error('Vault has not been initialized.');
    }
    if (enabled) {
      const supported = await this.biometricService.isAvailable();
      if (!supported) {
        throw new Error('Biometric hardware is not available on this device.');
      }
    }
    const updated: VaultMetadata = {
      ...metadata,
      biometricEnabled: enabled,
    };
    await this.metadataStore.save(updated);
    if (this.databaseManager.isOpen()) {
      await this.databaseManager
        .getConnection()
        .execute(
          'UPDATE VaultSettings SET BiometricEnabled = ?, UpdatedAt = ? WHERE Id = ?;',
          [enabled ? 1 : 0, new Date().toISOString(), 'default'],
        );
    }
    this.activeMetadata = updated;
    return updated;
  }

  async updateDefaultReminderOffsets(offsets: number[]): Promise<VaultMetadata> {
    const metadata = await this.metadataStore.load();
    if (!metadata) {
      throw new Error('Vault has not been initialized.');
    }
    const updated: VaultMetadata = {
      ...metadata,
      defaultReminderOffsets: Array.from(new Set(offsets)),
    };
    await this.metadataStore.save(updated);
    this.activeMetadata = updated;
    return updated;
  }

  async resetVault(): Promise<void> {
    this.activeDek = null;
    this.activeMetadata = null;
    this.databaseManager.deleteDatabaseFile();
    await this.metadataStore.clearAll();
    await this.security.setScreenSecurity(false);
  }
}
