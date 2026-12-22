import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { usePaymentUseCases } from '../../../app/composition/usePaymentUseCases';
import { useReminderUseCases } from '../../../app/composition/useReminderUseCases';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  ListRow,
  ScreenContainer,
  StatusBadge,
  StatusTone,
} from '../../../shared/components';
import { ReminderTargetType } from '../../reminders/domain/entities/Reminder';
import { isoToDisplayDate } from '../../../shared/utils/dateFormat';
import { OccurrenceStatus, PaymentDetail } from '../domain/entities/Payment';
import {
  PAYMENT_CATEGORY_LABELS,
  RECURRENCE_LABELS,
  formatMinorAmount,
} from '../domain/use-cases/PaymentUseCases';

interface PaymentDetailScreenProps {
  occurrenceId: string;
  onEdit: (occurrenceId: string) => void;
  onDone: () => void;
}

function statusBadgeInfo(status: OccurrenceStatus): {
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case OccurrenceStatus.DueToday:
      return { label: 'Due Today', tone: 'warning' };
    case OccurrenceStatus.Overdue:
      return { label: 'Overdue', tone: 'danger' };
    case OccurrenceStatus.Paid:
      return { label: 'Paid', tone: 'positive' };
    case OccurrenceStatus.Skipped:
      return { label: 'Skipped', tone: 'neutral' };
    default:
      return { label: 'Upcoming', tone: 'neutral' };
  }
}

export function PaymentDetailScreen({
  occurrenceId,
  onEdit,
  onDone,
}: PaymentDetailScreenProps) {
  const { theme } = useAppTheme();
  const paymentUseCases = usePaymentUseCases();
  const reminderUseCases = useReminderUseCases();

  const [detail, setDetail] = useState<PaymentDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    try {
      const item = await paymentUseCases.getDetailByOccurrenceId(occurrenceId);
      setDetail(item);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load payment.');
    }
  }, [occurrenceId, paymentUseCases]);

  useFocusEffect(
    useCallback(() => {
      loadDetail().catch(() => {});
    }, [loadDetail]),
  );

  const handleMarkPaid = () => {
    paymentUseCases
      .markPaid(occurrenceId)
      .then(() =>
        reminderUseCases.cancelForTarget(
          ReminderTargetType.PaymentOccurrence,
          occurrenceId,
        ),
      )
      .then(onDone)
      .catch(e =>
        setError(e instanceof Error ? e.message : 'Failed to mark as paid.'),
      );
  };

  const handleSkip = () => {
    paymentUseCases
      .skipOccurrence(occurrenceId)
      .then(() =>
        reminderUseCases.cancelForTarget(
          ReminderTargetType.PaymentOccurrence,
          occurrenceId,
        ),
      )
      .then(onDone)
      .catch(e =>
        setError(e instanceof Error ? e.message : 'Failed to skip occurrence.'),
      );
  };

  const handleDelete = () => {
    if (!detail) {
      return;
    }
    Alert.alert(
      'Delete Payment',
      `Delete "${detail.title}" and all its occurrences?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            paymentUseCases
              .deletePayment(detail.paymentId)
              .then(onDone)
              .catch(e =>
                setError(
                  e instanceof Error ? e.message : 'Failed to delete payment.',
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
            Loading payment...
          </Text>
        </AppCard>
      </ScreenContainer>
    );
  }

  const badge = statusBadgeInfo(detail.status);
  const isCompleted =
    detail.status === OccurrenceStatus.Paid ||
    detail.status === OccurrenceStatus.Skipped;

  return (
    <ScreenContainer style={styles.scrollContent}>
      <AppCard style={styles.headerCard}>
        <View style={styles.heroTopRow}>
          <StatusBadge label={badge.label} tone={badge.tone} />
          <Text
            style={[
              theme.typography.caption,
              styles.semiBold,
              { color: theme.colors.textSecondary },
            ]}
          >
            {PAYMENT_CATEGORY_LABELS[detail.category]}
          </Text>
        </View>
        <Text
          style={[theme.typography.titleMedium, { color: theme.colors.textPrimary }]}
        >
          {detail.title}
        </Text>
        <Text style={[styles.heroAmount, { color: theme.colors.primary }]}>
          {formatMinorAmount(detail.amountMinor, detail.currencyCode)}
        </Text>
        <Text
          style={[theme.typography.caption, { color: theme.colors.textSecondary }]}
        >
          Due on {isoToDisplayDate(detail.dueDate)} ·{' '}
          {RECURRENCE_LABELS[detail.recurrenceType]}
        </Text>
      </AppCard>

      <AppCard>
        <ListRow
          title="Category"
          subtitle={PAYMENT_CATEGORY_LABELS[detail.category]}
          showDivider
        />
        <ListRow
          title="Due Date"
          subtitle={isoToDisplayDate(detail.dueDate)}
          showDivider
        />
        <ListRow
          title="Recurrence"
          subtitle={RECURRENCE_LABELS[detail.recurrenceType]}
          showDivider
        />
        <ListRow
          title="Paid At"
          subtitle={
            detail.paidAt
              ? isoToDisplayDate(detail.paidAt.slice(0, 10))
              : 'Not paid yet'
          }
          showDivider
        />
        <ListRow title="Notes" subtitle={detail.notes ?? 'None'} />
      </AppCard>

      <View style={styles.actionStack}>
        {!isCompleted ? (
          <AppButton
            label="Mark as Paid"
            onPress={handleMarkPaid}
            style={styles.fullButton}
          />
        ) : null}

        <View style={styles.actions}>
          <AppButton
            label="Edit Payment"
            variant="secondary"
            onPress={() => onEdit(detail.occurrenceId)}
            style={styles.flex}
          />
          {!isCompleted ? (
            <AppButton
              label="Skip This Due"
              variant="secondary"
              onPress={handleSkip}
              style={styles.flex}
            />
          ) : null}
        </View>

        <Pressable
          onPress={handleDelete}
          accessibilityRole="button"
          accessibilityLabel="Delete Payment"
          style={({ pressed }) => [
            styles.deleteOutlineBtn,
            {
              borderColor: theme.colors.danger,
              borderRadius: theme.radius.md,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.danger }]}
          >
            Delete Payment
          </Text>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 32,
  },
  headerCard: {
    gap: 8,
    paddingVertical: 18,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  semiBold: {
    fontWeight: '600',
  },
  heroAmount: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  actionStack: {
    gap: 12,
  },
  fullButton: {
    width: '100%',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  deleteOutlineBtn: {
    minHeight: 48,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
});
