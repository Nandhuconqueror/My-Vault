import { NativeModules, Platform } from 'react-native';

export interface MyVaultNotificationsNative {
  scheduleNotification(
    notificationId: number,
    triggerAtMs: number,
    reminderId: string,
    targetType: number,
    targetId: string,
  ): Promise<void>;
  cancelNotification(notificationId: number): Promise<void>;
  areNotificationsEnabled(): Promise<boolean>;
  requestNotificationPermission(): Promise<boolean>;
  openNotificationSettings(): Promise<void>;
}

const nativeModule = NativeModules.MyVaultNotifications as
  | MyVaultNotificationsNative
  | undefined;

export function getNativeNotifications(): MyVaultNotificationsNative {
  if (!nativeModule) {
    throw new Error(
      `MyVaultNotifications native module is unavailable on ${Platform.OS}.`,
    );
  }
  return nativeModule;
}
