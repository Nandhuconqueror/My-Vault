import { ReminderItem, ReminderTargetType } from '../entities/Reminder';

export interface ReminderRepository {
  listAll(): Promise<ReminderItem[]>;
  listForTarget(
    targetType: ReminderTargetType,
    targetId: string,
  ): Promise<ReminderItem[]>;
  replaceForTarget(
    targetType: ReminderTargetType,
    targetId: string,
    targetDateIso: string,
    offsetMinutesList: number[],
  ): Promise<void>;
  cancelForTarget(
    targetType: ReminderTargetType,
    targetId: string,
  ): Promise<void>;
  dismissReminder(reminderId: string): Promise<void>;
  snoozeReminder(reminderId: string, snoozeMinutes: number): Promise<void>;
  reconcileAll(): Promise<number>;
}
