import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useReminderUseCases } from '../../../app/composition/useReminderUseCases';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  EmptyState,
  ListRow,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
} from '../../../shared/components';
import {
  ReminderDeliveryState,
  ReminderItem,
  ReminderTargetType,
} from '../domain/entities/Reminder';
import { formatOffsetLabel } from '../domain/use-cases/ReminderUseCases';

interface ReminderCentreScreenProps {
  onOpenPaymentOccurrence?: (occurrenceId: string) => void;
  onOpenCalendarEvent?: (eventId: string) => void;
}

type ReminderFilter = 'active' | 'dismissed' | 'all';

export function ReminderCentreScreen({
  onOpenPaymentOccurrence,
  onOpenCalendarEvent,
}: ReminderCentreScreenProps) {
  const { theme } = useAppTheme();
  const reminderUseCases = useReminderUseCases();

  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [filter, setFilter] = useState<ReminderFilter>('active');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [loading, setLoading] = useState(true);

  const loadReminders = useCallback(async () => {
    setLoading(true);
    try {
      const [list, enabled] = await Promise.all([
        reminderUseCases.listReminders(),
        reminderUseCases.areNotificationsEnabled(),
      ]);
      setReminders(list);
      setNotificationsEnabled(enabled);
    } catch {
      // Handled gracefully
    } finally {
      setLoading(false);
    }
  }, [reminderUseCases]);

  useFocusEffect(
    useCallback(() => {
      loadReminders().catch(() => {});
    }, [loadReminders]),
  );

  const filtered = useMemo(() => {
    return reminders.filter(item => {
      const isDismissed =
        !item.isEnabled ||
        item.deliveryState === ReminderDeliveryState.Dismissed;
      if (filter === 'active') {
        return !isDismissed;
      }
      if (filter === 'dismissed') {
        return isDismissed;
      }
      return true;
    });
  }, [filter, reminders]);

  const handleTestNotification = async () => {
    try {
      await reminderUseCases.requestPermission();
      await reminderUseCases.scheduleTestNotification();
      Alert.alert(
        'Test Scheduled',
        'A privacy-safe reminder ("You have a MyVault reminder.") will appear in 5 seconds.',
      );
    } catch (e) {
      Alert.alert(
        'Notification Error',
        e instanceof Error ? e.message : 'Unable to schedule test reminder.',
      );
    }
  };

  const handleSnooze = (id: string) => {
    reminderUseCases
      .snooze(id, 60)
      .then(loadReminders)
      .catch(() => {});
  };

  const handleDismiss = (id: string) => {
    reminderUseCases
      .dismiss(id)
      .then(loadReminders)
      .catch(() => {});
  };

  return (
    <ScreenContainer>
      <SectionHeader
        title="Reminder Centre"
        actionLabel="Test (5s)"
        onActionPress={handleTestNotification}
      />

      {!notificationsEnabled ? (
        <AppCard style={styles.banner}>
          <StatusBadge label="Notifications Disabled" tone="warning" />
          <Text
            style={[theme.typography.body, { color: theme.colors.textSecondary }]}
          >
            System notifications are disabled for MyVault. You can still view
            reminders here or enable notifications in Android settings.
          </Text>
          <AppButton
            label="Open Notification Settings"
            variant="secondary"
            onPress={() => {
              reminderUseCases.openSettings().catch(() => {});
            }}
          />
        </AppCard>
      ) : null}

      <View style={styles.filterRow}>
        {(['active', 'dismissed', 'all'] as ReminderFilter[]).map(key => (
          <AppButton
            key={key}
            label={
              key === 'active'
                ? 'Active'
                : key === 'dismissed'
                  ? 'Dismissed'
                  : 'All'
            }
            variant={filter === key ? 'primary' : 'secondary'}
            onPress={() => setFilter(key)}
            style={styles.filterButton}
          />
        ))}
      </View>

      {!loading && filtered.length === 0 ? (
        <EmptyState
          title="No reminders here"
          description="Reminders configured on payments and occasions will appear here with privacy-safe local notifications."
        />
      ) : (
        <View style={styles.list}>
          {filtered.map(item => {
            const isActive =
              item.isEnabled &&
              item.deliveryState !== ReminderDeliveryState.Dismissed;
            const scheduledLabel = item.scheduledAt
              .replace('T', ' ')
              .slice(0, 16);

            return (
              <AppCard key={item.id} style={styles.itemCard}>
                <ListRow
                  title={item.targetTitle}
                  subtitle={`${formatOffsetLabel(item.offsetMinutes)} · Scheduled ${scheduledLabel}`}
                  badgeLabel={isActive ? 'Scheduled' : 'Dismissed'}
                  badgeTone={isActive ? 'neutral' : 'positive'}
                  onPress={
                    item.targetType === ReminderTargetType.PaymentOccurrence &&
                    onOpenPaymentOccurrence
                      ? () => onOpenPaymentOccurrence(item.targetId)
                      : item.targetType === ReminderTargetType.CalendarEvent &&
                          onOpenCalendarEvent
                        ? () => onOpenCalendarEvent(item.targetId)
                        : undefined
                  }
                />
                {isActive ? (
                  <View style={styles.actionRow}>
                    <AppButton
                      label="Snooze 1h"
                      variant="secondary"
                      onPress={() => handleSnooze(item.id)}
                      style={styles.flex}
                    />
                    <AppButton
                      label="Dismiss"
                      variant="secondary"
                      onPress={() => handleDismiss(item.id)}
                      style={styles.flex}
                    />
                  </View>
                ) : null}
              </AppCard>
            );
          })}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  banner: {
    gap: 10,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterButton: {
    flex: 1,
  },
  list: {
    gap: 12,
  },
  itemCard: {
    gap: 8,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flex: {
    flex: 1,
  },
});
