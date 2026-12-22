import { NativeModules, Platform } from 'react-native';

export interface RawSmsMessage {
  id: string;
  address: string;
  body: string;
  dateMs: number;
}

export interface MyVaultSmsNative {
  hasSmsPermission(): Promise<boolean>;
  requestSmsPermission(): Promise<boolean>;
  readRecentSms(sinceTimestampMs: number): Promise<RawSmsMessage[]>;
}

const nativeModule = NativeModules.MyVaultSms as MyVaultSmsNative | undefined;

export function getNativeSms(): MyVaultSmsNative {
  if (!nativeModule) {
    throw new Error(`MyVaultSms native module is unavailable on ${Platform.OS}.`);
  }
  return nativeModule;
}
