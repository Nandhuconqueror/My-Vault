export enum ReminderTargetType {
  PaymentOccurrence = 1,
  CalendarEvent = 2,
}

export enum ReminderDeliveryState {
  Scheduled = 0,
  Delivered = 1,
  Dismissed = 2,
  Cancelled = 3,
}

export interface ReminderItem {
  id: string;
  targetType: ReminderTargetType;
  targetId: string;
  targetTitle: string;
  targetDate: string;
  offsetMinutes: number;
  scheduledAt: string;
  notificationId: number;
  isEnabled: boolean;
  deliveryState: ReminderDeliveryState;
}

export interface ReminderOffsetPreset {
  offsetMinutes: number;
  label: string;
}

export const REMINDER_OFFSET_PRESETS: readonly ReminderOffsetPreset[] = [
  { offsetMinutes: 10080, label: '7 days before' },
  { offsetMinutes: 4320, label: '3 days before' },
  { offsetMinutes: 1440, label: '1 day before' },
  { offsetMinutes: 0, label: 'On due date' },
];

export const DEFAULT_REMINDER_OFFSETS: readonly number[] = [4320, 1440, 0];
