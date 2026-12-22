import { MyVaultSecurityNative, getNativeSecurity } from '../crypto/nativeSecurityBridge';

export class BiometricService {
  private readonly security: MyVaultSecurityNative;

  constructor(security: MyVaultSecurityNative = getNativeSecurity()) {
    this.security = security;
  }

  async isAvailable(): Promise<boolean> {
    return this.security.isBiometricAvailable();
  }

  async getType(): Promise<'face' | 'fingerprint' | 'biometric' | 'none'> {
    if (this.security.getBiometricType) {
      return this.security.getBiometricType();
    }
    const available = await this.isAvailable();
    return available ? 'biometric' : 'none';
  }

  async authenticate(
    title = 'Unlock MyVault',
    subtitle = 'Verify your identity to access your local vault',
  ): Promise<boolean> {
    return this.security.authenticateBiometric(title, subtitle);
  }
}
