import { MyVaultSecurityNative, getNativeSecurity } from '../crypto/nativeSecurityBridge';

export interface VaultMetadata {
  kdfVersion: number;
  kdfIterations: number;
  passcodeSalt: string;
  passcodeVerifier: string;
  wrappedDek: string;
  wrappedDbKey: string;
  biometricEnabled: boolean;
  autoLockSeconds: number;
  defaultReminderOffsets?: number[];
  failedAttempts: number;
  lockoutUntilMs: number;
}

const VAULT_META_KEY = 'vault_metadata_v1';

export class VaultMetadataStore {
  private readonly security: MyVaultSecurityNative;

  constructor(security: MyVaultSecurityNative = getNativeSecurity()) {
    this.security = security;
  }

  async load(): Promise<VaultMetadata | null> {
    const raw = await this.security.getSecurePreference(VAULT_META_KEY);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as VaultMetadata;
  }

  async save(metadata: VaultMetadata): Promise<void> {
    await this.security.setSecurePreference(
      VAULT_META_KEY,
      JSON.stringify(metadata),
    );
  }

  async clearAll(): Promise<void> {
    await this.security.clearSecurePreferences();
  }
}
