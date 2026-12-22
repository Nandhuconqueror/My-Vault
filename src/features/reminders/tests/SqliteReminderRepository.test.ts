import { MyVaultNotificationsNative } from '../../../core/notifications/nativeNotificationBridge';
import { VaultService } from '../../../core/secure-storage/vaultService';
import { SqliteReminderRepository } from '../data/repositories/SqliteReminderRepository';
import { ReminderTargetType } from '../domain/entities/Reminder';

jest.mock('@op-engineering/op-sqlite', () => ({
  open: jest.fn(),
}));

describe('SqliteReminderRepository', () => {
  it('cancels existing alarms before replacing schedules and avoids duplicates', async () => {
    const reminderRows: Record<string, unknown>[] = [];
    const logRows: Record<string, unknown>[] = [];

    const executeFn = jest.fn(async (sql: string, params: unknown[] = []) => {
      if (sql.startsWith('SELECT NotificationId FROM Reminders WHERE TargetType')) {
        return {
          rows: reminderRows
            .filter(r => r.TargetType === params[0] && r.TargetId === params[1])
            .map(r => ({ NotificationId: r.NotificationId })),
        };
      }
      if (sql.startsWith('DELETE FROM Reminders WHERE TargetType')) {
        for (let i = reminderRows.length - 1; i >= 0; i -= 1) {
          if (
            reminderRows[i].TargetType === params[0] &&
            reminderRows[i].TargetId === params[1]
          ) {
            reminderRows.splice(i, 1);
          }
        }
        return { rows: [] };
      }
      if (sql.startsWith('INSERT INTO Reminders')) {
        reminderRows.push({
          Id: params[0],
          TargetType: params[1],
          TargetId: params[2],
          OffsetMinutes: params[3],
          ScheduledAt: params[4],
          NotificationId: params[5],
          IsEnabled: 1,
        });
        return { rows: [] };
      }
      if (sql.startsWith('INSERT INTO ReminderDeliveryLog')) {
        logRows.push({
          Id: params[0],
          ReminderId: params[1],
          ScheduledAt: params[2],
          LastReconciledAt: params[3],
          State: params[4],
        });
        return { rows: [] };
      }
      if (sql.includes('FROM Reminders r') && sql.includes('r.ScheduledAt > ?')) {
        return {
          rows: reminderRows.map(r => ({
            Id: r.Id,
            TargetType: r.TargetType,
            TargetId: r.TargetId,
            ScheduledAt: r.ScheduledAt,
            NotificationId: r.NotificationId,
          })),
        };
      }
      return { rows: [] };
    });

    const mockDb = {
      execute: executeFn,
      transaction: jest.fn(async (fn: (tx: unknown) => Promise<void>) =>
        fn({ execute: executeFn }),
      ),
    };

    const mockNativeNotifications: MyVaultNotificationsNative = {
      scheduleNotification: jest.fn(async () => {}),
      cancelNotification: jest.fn(async () => {}),
      areNotificationsEnabled: jest.fn(async () => true),
      requestNotificationPermission: jest.fn(async () => true),
      openNotificationSettings: jest.fn(async () => {}),
    };

    const mockVaultService = {
      isUnlocked: () => true,
      getDatabaseManager: () => ({
        getConnection: () => mockDb,
      }),
    } as unknown as VaultService;

    const repo = new SqliteReminderRepository(
      mockVaultService,
      mockNativeNotifications,
    );

    // Future date (2099) so all offsets are in the future.
    await repo.replaceForTarget(
      ReminderTargetType.PaymentOccurrence,
      'occ-1',
      '2099-05-10',
      [1440, 0, 1440],
    );

    expect(reminderRows).toHaveLength(2);
    expect(mockNativeNotifications.scheduleNotification).toHaveBeenCalledTimes(
      2,
    );

    const firstNotifIds = reminderRows.map(r => r.NotificationId);

    // Replace again -> must cancel the 2 previous alarms first.
    await repo.replaceForTarget(
      ReminderTargetType.PaymentOccurrence,
      'occ-1',
      '2099-05-10',
      [0],
    );

    expect(mockNativeNotifications.cancelNotification).toHaveBeenCalledWith(
      firstNotifIds[0],
    );
    expect(mockNativeNotifications.cancelNotification).toHaveBeenCalledWith(
      firstNotifIds[1],
    );
    expect(reminderRows).toHaveLength(1);

    const reconciled = await repo.reconcileAll();
    expect(reconciled).toBe(1);
  });
});
