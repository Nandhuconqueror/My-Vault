import { NativeModules, Platform } from 'react-native';

export interface AesGcmPayload {
  ciphertext: string;
  nonce: string;
  tag: string;
}

export interface EncryptedAttachmentResult {
  encryptedFileName: string;
  mimeType: string;
  fileSizeBytes: number;
}

export interface MyVaultSecurityNative {
  generateRandomBytes(length: number): Promise<string>;
  deriveKeyPbkdf2(
    passcode: string,
    saltBase64: string,
    iterations: number,
  ): Promise<string>;
  wrapKeyWithKeystore(plainKeyBase64: string): Promise<string>;
  unwrapKeyWithKeystore(wrappedBase64: string): Promise<string>;
  encryptAesGcm(plaintext: string, keyBase64: string): Promise<AesGcmPayload>;
  decryptAesGcm(
    ciphertextBase64: string,
    nonceBase64: string,
    tagBase64: string,
    keyBase64: string,
  ): Promise<string>;
  setScreenSecurity(enabled: boolean): Promise<void>;
  isBiometricAvailable(): Promise<boolean>;
  getBiometricType?(): Promise<'face' | 'fingerprint' | 'biometric' | 'none'>;
  authenticateBiometric(title: string, subtitle: string): Promise<boolean>;
  setSecurePreference(key: string, value: string): Promise<void>;
  getSecurePreference(key: string): Promise<string | null>;
  clearSecurePreferences(): Promise<void>;
  pickAndEncryptAttachment(
    dekBase64: string,
  ): Promise<EncryptedAttachmentResult | null>;
  decryptAttachmentToBase64(
    encryptedFileName: string,
    dekBase64: string,
  ): Promise<string>;
  deleteEncryptedAttachment(encryptedFileName: string): Promise<void>;
  writeEncryptedAttachmentFromBase64(
    plainBase64: string,
    dekBase64: string,
  ): Promise<string>;
  exportBackupFile(
    suggestedName: string,
    contentUtf8: string,
  ): Promise<boolean>;
  importBackupFile(): Promise<string | null>;
  pickProfilePhotoDataUri?(): Promise<string | null>;
  copyToClipboard?(text: string): Promise<void>;
  shareDecryptedAttachment?(
    encryptedFileName: string,
    mimeType: string,
    title: string,
    dekBase64: string,
  ): Promise<void>;
}

const nativeModule = NativeModules.MyVaultSecurity as
  | MyVaultSecurityNative
  | undefined;

export function getNativeSecurity(): MyVaultSecurityNative {
  if (!nativeModule) {
    throw new Error(
      `MyVaultSecurity native module is unavailable on ${Platform.OS}.`,
    );
  }
  return nativeModule;
}
