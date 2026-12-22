import { AesGcmPayload, MyVaultSecurityNative, getNativeSecurity } from './nativeSecurityBridge';

export const ENCRYPTION_VERSION = 1;

export interface EncryptedEnvelope extends AesGcmPayload {
  version: number;
}

/**
 * Constant-time string comparison to reduce timing side-channels when
 * verifying derived passcode digests.
 */
/* eslint-disable no-bitwise */
export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
/* eslint-enable no-bitwise */

export class EncryptionService {
  private readonly security: MyVaultSecurityNative;

  constructor(security: MyVaultSecurityNative = getNativeSecurity()) {
    this.security = security;
  }

  async encryptField(
    plaintext: string,
    dekBase64: string,
  ): Promise<EncryptedEnvelope> {
    if (!dekBase64) {
      throw new Error('Vault is locked: encryption key unavailable.');
    }
    const payload = await this.security.encryptAesGcm(plaintext, dekBase64);
    return {
      version: ENCRYPTION_VERSION,
      ...payload,
    };
  }

  async decryptField(
    envelope: EncryptedEnvelope,
    dekBase64: string,
  ): Promise<string> {
    if (!dekBase64) {
      throw new Error('Vault is locked: decryption key unavailable.');
    }
    if (envelope.version !== ENCRYPTION_VERSION) {
      throw new Error(`Unsupported encryption version: ${envelope.version}`);
    }
    return this.security.decryptAesGcm(
      envelope.ciphertext,
      envelope.nonce,
      envelope.tag,
      dekBase64,
    );
  }
}
