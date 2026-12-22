import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useCalendarUseCases } from '../../../app/composition/useCalendarUseCases';
import { useReminderUseCases } from '../../../app/composition/useReminderUseCases';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  ListRow,
  ScreenContainer,
  StatusBadge,
} from '../../../shared/components';
import { isoToDisplayDate } from '../../../shared/utils/dateFormat';
import { ReminderTargetType } from '../../reminders/domain/entities/Reminder';
import { CalendarEventDetail } from '../domain/entities/CalendarEvent';
import {
  EVENT_TYPE_LABELS,
  getNextEventOccurrenceDate,
} from '../domain/use-cases/CalendarUseCases';

interface EventDetailScreenProps {
  eventId: string;
  onEdit: (eventId: string) => void;
  onDeleted: () => void;
}

export function EventDetailScreen({
  eventId,
  onEdit,
  onDeleted,
}: EventDetailScreenProps) {
  const { theme } = useAppTheme();
  const calendarUseCases = useCalendarUseCases();
  const reminderUseCases = useReminderUseCases();

  const [detail, setDetail] = useState<CalendarEventDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    try {
      const item = await calendarUseCases.getEventDetail(eventId);
      setDetail(item);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load event.');
    }
  }, [calendarUseCases, eventId]);

  useFocusEffect(
    useCallback(() => {
      loadDetail().catch(() => {});
    }, [loadDetail]),
  );

  const handleDelete = () => {
    Alert.alert(
      'Delete Event',
      `Delete "${detail?.title ?? 'this event'}" and its reminders?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            reminderUseCases
              .cancelForTarget(ReminderTargetType.CalendarEvent, eventId)
              .then(() => calendarUseCases.deleteEvent(eventId))
              .then(onDeleted)
              .catch(e =>
                setError(
                  e instanceof Error ? e.message : 'Failed to delete event.',
                ),
              );
          },
        },
      ],
    );
  };

  if (error) {
    return (
      <ScreenContainer>
        <AppCard>
          <Text style={[theme.typography.body, { color: theme.colors.danger }]}>
            {error}
          </Text>
        </AppCard>
      </ScreenContainer>
    );
  }

  if (!detail) {
    return (
      <ScreenContainer>
        <AppCard>
          <Text
            style={[theme.typography.body, { color: theme.colors.textSecondary }]}
          >
            Loading event...
          </Text>
        </AppCard>
      </ScreenContainer>
    );
  }

  const nextOccurrence = getNextEventOccurrenceDate(
    detail.eventDate,
    detail.repeatYearly,
  );

  return (
    <ScreenContainer>
      <AppCard style={styles.headerCard}>
        <StatusBadge
          label={EVENT_TYPE_LABELS[detail.eventType]}
          tone="positive"
        />
        <Text
          style={[theme.typography.titleLarge, { color: theme.colors.textPrimary }]}
        >
          {detail.title}
        </Text>
        <Text
          style={[theme.typography.body, { color: theme.colors.textSecondary }]}
        >
          {detail.repeatYearly
            ? `Next: ${isoToDisplayDate(nextOccurrence)} (Repeats Yearly)`
            : isoToDisplayDate(detail.eventDate)}
        </Text>
      </AppCard>

      <AppCard>
        <ListRow
          title="Event Date"
          subtitle={isoToDisplayDate(detail.eventDate)}
          showDivider
        />
        <ListRow
          title="Person / Relationship"
          subtitle={detail.personLabel ?? 'Not set'}
          showDivider
        />
        <ListRow title="Notes" subtitle={detail.notes ?? 'None'} />
      </AppCard>

      <View style={styles.actions}>
        <AppButton
          label="Edit Event"
          onPress={() => onEdit(detail.id)}
          style={styles.flex}
        />
        <AppButton
          label="Delete"
          variant="danger"
          onPress={handleDelete}
          style={styles.flex}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerCard: {
    gap: 8,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  flex: {
    flex: 1,
  },
});
