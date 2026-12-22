import {
  MyVaultNotificationsNative,
  getNativeNotifications,
} from '../../../../core/notifications/nativeNotificationBridge';
import {
  REMINDER_OFFSET_PRESETS,
  ReminderItem,
  ReminderTargetType,
} from '../entities/Reminder';
import { ReminderRepository } from '../repositories/ReminderRepository';

/**
 * Computes the local trigger timestamp (09:00 local time on the due/event date,
 * minus the configured offset in minutes).
 */
export function computeReminderScheduledAt(
  targetDateIso: string,
  offsetMinutes: number,
): Date {
  const [y, m, d] = targetDateIso.split('-').map(n => Number.parseInt(n, 10));
  const base = new Date(y, m - 1, d, 9, 0, 0, 0);
  return new Date(base.getTime() - offsetMinutes * 60 * 1000);
}

export function formatOffsetLabel(offsetMinutes: number): string {
  const found = REMINDER_OFFSET_PRESETS.find(
    p => p.offsetMinutes === offsetMinutes,
  );
  if (found) {
    return found.label;
  }
  if (offsetMinutes === 0) {
    return 'On due date';
  }
  const days = Math.round(offsetMinutes / 1440);
  if (days >= 1) {
    return `${days}d before`;
  }
  return `${offsetMinutes}m before`;
}

export function generateNotificationId(): number {
  return Math.floor(100000 + Math.random() * 2000000000);
}

export class ReminderUseCases {
  constructor(
    private readonly repository: ReminderRepository,
    private readonly nativeNotifications: MyVaultNotificationsNative = getNativeNotifications(),
  ) {}

  async listReminders(): Promise<ReminderItem[]> {
    return this.repository.listAll();
  }

  async getOffsetsForTarget(
    targetType: ReminderTargetType,
    targetId: string,
  ): Promise<number[]> {
    const existing = await this.repository.listForTarget(targetType, targetId);
    return existing.map(r => r.offsetMinutes);
  }

  async syncForTarget(
    targetType: ReminderTargetType,
    targetId: string,
    targetDateIso: string,
    offsetMinutesList: number[],
  ): Promise<void> {
    return this.repository.replaceForTarget(
      targetType,
      targetId,
      targetDateIso,
      offsetMinutesList,
    );
  }

  async cancelForTarget(
    targetType: ReminderTargetType,
    targetId: string,
  ): Promise<void> {
    return this.repository.cancelForTarget(targetType, targetId);
  }

  async dismiss(reminderId: string): Promise<void> {
    return this.repository.dismissReminder(reminderId);
  }

  async snooze(reminderId: string, snoozeMinutes = 60): Promise<void> {
    return this.repository.snoozeReminder(reminderId, snoozeMinutes);
  }

  async reconcileAll(): Promise<number> {
    return this.repository.reconcileAll();
  }

  async areNotificationsEnabled(): Promise<boolean> {
    return this.nativeNotifications.areNotificationsEnabled();
  }

  async requestPermission(): Promise<boolean> {
    return this.nativeNotifications.requestNotificationPermission();
  }

  async openSettings(): Promise<void> {
    return this.nativeNotifications.openNotificationSettings();
  }

  async scheduleTestNotification(): Promise<void> {
    const triggerAtMs = Date.now() + 5000;
    await this.nativeNotifications.scheduleNotification(
      999001,
      triggerAtMs,
      'test-reminder',
      ReminderTargetType.PaymentOccurrence,
      '',
    );
  }
}
