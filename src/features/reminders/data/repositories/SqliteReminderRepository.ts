import {
  MyVaultNotificationsNative,
  getNativeNotifications,
} from '../../../../core/notifications/nativeNotificationBridge';
import { VaultService } from '../../../../core/secure-storage/vaultService';
import { generateUuid } from '../../../../shared/utils/id';
import {
  ReminderDeliveryState,
  ReminderItem,
  ReminderTargetType,
} from '../../domain/entities/Reminder';
import { ReminderRepository } from '../../domain/repositories/ReminderRepository';
import {
  computeReminderScheduledAt,
  generateNotificationId,
} from '../../domain/use-cases/ReminderUseCases';

interface ReminderJoinRow {
  Id: string;
  TargetType: number;
  TargetId: string;
  OffsetMinutes: number;
  ScheduledAt: string;
  NotificationId: number;
  IsEnabled: number;
  DeliveryState: number | null;
  PaymentTitle: string | null;
  PaymentDueDate: string | null;
  EventTitle: string | null;
  EventDate: string | null;
}

export class SqliteReminderRepository implements ReminderRepository {
  constructor(
    private readonly vaultService: VaultService,
    private readonly nativeNotifications: MyVaultNotificationsNative = getNativeNotifications(),
  ) {}

  private requireDb() {
    if (!this.vaultService.isUnlocked()) {
      throw new Error('Vault is locked.');
    }
    return this.vaultService.getDatabaseManager().getConnection();
  }

  private mapRow(row: ReminderJoinRow): ReminderItem {
    const isPayment = row.TargetType === ReminderTargetType.PaymentOccurrence;
    return {
      id: row.Id,
      targetType: row.TargetType as ReminderTargetType,
      targetId: row.TargetId,
      targetTitle:
        (isPayment ? row.PaymentTitle : row.EventTitle) ?? 'Vault Reminder',
      targetDate:
        (isPayment ? row.PaymentDueDate : row.EventDate) ??
        row.ScheduledAt.slice(0, 10),
      offsetMinutes: Number(row.OffsetMinutes),
      scheduledAt: row.ScheduledAt,
      notificationId: Number(row.NotificationId),
      isEnabled: Boolean(row.IsEnabled),
      deliveryState: (row.DeliveryState ??
        ReminderDeliveryState.Scheduled) as ReminderDeliveryState,
    };
  }

  async listAll(): Promise<ReminderItem[]> {
    const db = this.requireDb();
    const result = await db.execute(
      `SELECT r.Id, r.TargetType, r.TargetId, r.OffsetMinutes, r.ScheduledAt,
              r.NotificationId, r.IsEnabled, d.State AS DeliveryState,
              p.Title AS PaymentTitle, o.DueDate AS PaymentDueDate,
              e.Title AS EventTitle, e.EventDate AS EventDate
       FROM Reminders r
       LEFT JOIN ReminderDeliveryLog d ON d.ReminderId = r.Id
       LEFT JOIN PaymentOccurrences o
         ON r.TargetType = 1 AND o.Id = r.TargetId
       LEFT JOIN Payments p ON p.Id = o.PaymentId
       LEFT JOIN CalendarEvents e
         ON r.TargetType = 2 AND e.Id = r.TargetId
       ORDER BY r.ScheduledAt ASC;`,
    );
    const rows = (result.rows ?? []) as unknown as ReminderJoinRow[];
    return rows.map(row => this.mapRow(row));
  }

  async listForTarget(
    targetType: ReminderTargetType,
    targetId: string,
  ): Promise<ReminderItem[]> {
    const db = this.requireDb();
    const result = await db.execute(
      `SELECT r.Id, r.TargetType, r.TargetId, r.OffsetMinutes, r.ScheduledAt,
              r.NotificationId, r.IsEnabled, d.State AS DeliveryState,
              NULL AS PaymentTitle, NULL AS PaymentDueDate,
              NULL AS EventTitle, NULL AS EventDate
       FROM Reminders r
       LEFT JOIN ReminderDeliveryLog d ON d.ReminderId = r.Id
       WHERE r.TargetType = ? AND r.TargetId = ? AND r.IsEnabled = 1;`,
      [targetType, targetId],
    );
    const rows = (result.rows ?? []) as unknown as ReminderJoinRow[];
    return rows.map(row => this.mapRow(row));
  }

  async cancelForTarget(
    targetType: ReminderTargetType,
    targetId: string,
  ): Promise<void> {
    const db = this.requireDb();
    const existing = await db.execute(
      'SELECT NotificationId FROM Reminders WHERE TargetType = ? AND TargetId = ?;',
      [targetType, targetId],
    );
    const rows = (existing.rows ?? []) as unknown as {
      NotificationId: number;
    }[];

    for (const row of rows) {
      await this.nativeNotifications.cancelNotification(
          Number(row.NotificationId),
      );
    }

    await db.execute(
      'DELETE FROM Reminders WHERE TargetType = ? AND TargetId = ?;',
      [targetType, targetId],
    );
  }

  async replaceForTarget(
    targetType: ReminderTargetType,
    targetId: string,
    targetDateIso: string,
    offsetMinutesList: number[],
  ): Promise<void> {
    const db = this.requireDb();
    await this.cancelForTarget(targetType, targetId);

    const uniqueOffsets = Array.from(new Set(offsetMinutesList));
    if (uniqueOffsets.length === 0) {
      return;
    }

    const now = new Date().toISOString();
    const nowMs = Date.now();
    const toSchedule: {
      reminderId: string;
      notificationId: number;
      triggerAtMs: number;
    }[] = [];

    await db.transaction(async tx => {
      for (const offset of uniqueOffsets) {
        const scheduledDate = computeReminderScheduledAt(targetDateIso, offset);
        const reminderId = generateUuid();
        const notificationId = generateNotificationId();
        const scheduledIso = scheduledDate.toISOString();

        await tx.execute(
          `INSERT INTO Reminders (
            Id, TargetType, TargetId, OffsetMinutes, ScheduledAt,
            NotificationId, IsEnabled, CreatedAt, UpdatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?);`,
          [
            reminderId,
            targetType,
            targetId,
            offset,
            scheduledIso,
            notificationId,
            now,
            now,
          ],
        );

        await tx.execute(
          `INSERT INTO ReminderDeliveryLog (
            Id, ReminderId, ScheduledAt, LastReconciledAt, State
          ) VALUES (?, ?, ?, ?, ?);`,
          [
            generateUuid(),
            reminderId,
            scheduledIso,
            now,
            ReminderDeliveryState.Scheduled,
          ],
        );

        if (scheduledDate.getTime() > nowMs) {
          toSchedule.push({
            reminderId,
            notificationId,
            triggerAtMs: scheduledDate.getTime(),
          });
        }
      }
    });

    for (const item of toSchedule) {
      await this.nativeNotifications.scheduleNotification(
        item.notificationId,
        item.triggerAtMs,
        item.reminderId,
        targetType,
        targetId,
      );
    }
  }

  async dismissReminder(reminderId: string): Promise<void> {
    const db = this.requireDb();
    const result = await db.execute(
      'SELECT NotificationId FROM Reminders WHERE Id = ?;',
      [reminderId],
    );
    const row = result.rows?.[0] as unknown as
      | { NotificationId: number }
      | undefined;

    if (row) {
      await this.nativeNotifications.cancelNotification(
        Number(row.NotificationId),
      );
    }

    const now = new Date().toISOString();
    await db.transaction(async tx => {
      await tx.execute(
        'UPDATE Reminders SET IsEnabled = 0, UpdatedAt = ? WHERE Id = ?;',
        [now, reminderId],
      );
      await tx.execute(
        'UPDATE ReminderDeliveryLog SET State = ?, LastReconciledAt = ? WHERE ReminderId = ?;',
        [ReminderDeliveryState.Dismissed, now, reminderId],
      );
    });
  }

  async snoozeReminder(
    reminderId: string,
    snoozeMinutes: number,
  ): Promise<void> {
    const db = this.requireDb();
    const result = await db.execute(
      'SELECT NotificationId, TargetType, TargetId FROM Reminders WHERE Id = ?;',
      [reminderId],
    );
    const row = result.rows?.[0] as unknown as
      | { NotificationId: number; TargetType: number; TargetId: string }
      | undefined;
    if (!row) {
      return;
    }

    const notificationId = Number(row.NotificationId);
    await this.nativeNotifications.cancelNotification(notificationId);

    const newTriggerMs = Date.now() + snoozeMinutes * 60 * 1000;
    const newScheduledIso = new Date(newTriggerMs).toISOString();
    const now = new Date().toISOString();

    await db.transaction(async tx => {
      await tx.execute(
        'UPDATE Reminders SET ScheduledAt = ?, IsEnabled = 1, UpdatedAt = ? WHERE Id = ?;',
        [newScheduledIso, now, reminderId],
      );
      await tx.execute(
        'UPDATE ReminderDeliveryLog SET ScheduledAt = ?, State = ?, LastReconciledAt = ? WHERE ReminderId = ?;',
        [newScheduledIso, ReminderDeliveryState.Scheduled, now, reminderId],
      );
    });

    await this.nativeNotifications.scheduleNotification(
      notificationId,
      newTriggerMs,
      reminderId,
      Number(row.TargetType),
      row.TargetId,
    );
  }

  async reconcileAll(): Promise<number> {
    const db = this.requireDb();
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    const result = await db.execute(
      `SELECT r.Id, r.TargetType, r.TargetId, r.ScheduledAt, r.NotificationId
       FROM Reminders r
       LEFT JOIN ReminderDeliveryLog d ON d.ReminderId = r.Id
       WHERE r.IsEnabled = 1
         AND (d.State IS NULL OR d.State = ?)
         AND r.ScheduledAt > ?;`,
      [ReminderDeliveryState.Scheduled, nowIso],
    );

    const rows = (result.rows ?? []) as unknown as {
      Id: string;
      TargetType: number;
      TargetId: string;
      ScheduledAt: string;
      NotificationId: number;
    }[];

    for (const row of rows) {
      const notificationId = Number(row.NotificationId);
      const triggerAtMs = new Date(row.ScheduledAt).getTime();
      if (triggerAtMs <= nowMs) {
        continue;
      }
      await this.nativeNotifications.cancelNotification(notificationId);
      await this.nativeNotifications.scheduleNotification(
        notificationId,
        triggerAtMs,
        row.Id,
        Number(row.TargetType),
        row.TargetId,
      );
      await db.execute(
        'UPDATE ReminderDeliveryLog SET LastReconciledAt = ? WHERE ReminderId = ?;',
        [nowIso, row.Id],
      );
    }

    return rows.length;
  }
}
