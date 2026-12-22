import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useCalendarUseCases } from '../../../app/composition/useCalendarUseCases';
import { usePaymentUseCases } from '../../../app/composition/usePaymentUseCases';
import { useReminderUseCases } from '../../../app/composition/useReminderUseCases';
import { useVault } from '../../../app/providers/VaultProvider';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  EmptyState,
  ListRow,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
  StatusTone,
} from '../../../shared/components';
import { isoToDisplayDate } from '../../../shared/utils/dateFormat';
import {
  OccurrenceStatus,
  PaymentOccurrenceItem,
} from '../../payments/domain/entities/Payment';
import { formatMinorAmount } from '../../payments/domain/use-cases/PaymentUseCases';
import {
  ReminderDeliveryState,
  ReminderItem,
} from '../../reminders/domain/entities/Reminder';
import { formatOffsetLabel } from '../../reminders/domain/use-cases/ReminderUseCases';

interface DashboardScreenProps {
  onOpenCards: () => void;
  onOpenDocuments: () => void;
  onOpenPayments: () => void;
  onOpenCalendar: () => void;
  onOpenReminders: () => void;
}

interface SummaryTile {
  label: string;
  count: number;
  tone: StatusTone;
  onPress: () => void;
}

export function DashboardScreen({
  onOpenCards,
  onOpenDocuments,
  onOpenPayments,
  onOpenCalendar,
  onOpenReminders,
}: DashboardScreenProps) {
  const { theme } = useAppTheme();
  const { lock } = useVault();
  const paymentUseCases = usePaymentUseCases();
  const reminderUseCases = useReminderUseCases();
  const calendarUseCases = useCalendarUseCases();

  const [counts, setCounts] = useState({
    upcoming: 0,
    dueToday: 0,
    overdue: 0,
    events: 0,
  });
  const [activeDues, setActiveDues] = useState<PaymentOccurrenceItem[]>([]);
  const [nextReminders, setNextReminders] = useState<ReminderItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      Promise.all([
        paymentUseCases.getDashboardCounts(),
        paymentUseCases.listOccurrences(),
        calendarUseCases.listEvents(),
      ])
        .then(([payCounts, occList, evList]) => {
          setCounts({ ...payCounts, events: evList.length });
          const pending = occList
            .filter(
              item =>
                item.status !== OccurrenceStatus.Paid &&
                item.status !== OccurrenceStatus.Skipped,
            )
            .slice(0, 3);
          setActiveDues(pending);
        })
        .catch(() => {});

      reminderUseCases
        .listReminders()
        .then(list => {
          const seenTargets = new Set<string>();
          const active = list
            .filter(
              r =>
                r.isEnabled &&
                r.deliveryState !== ReminderDeliveryState.Dismissed,
            )
            .filter(r => {
              const key = `${r.targetId}_${r.targetDate}`;
              if (seenTargets.has(key)) {
                return false;
              }
              seenTargets.add(key);
              return true;
            })
            .slice(0, 3);
          setNextReminders(active);
        })
        .catch(() => {});
    }, [calendarUseCases, paymentUseCases, reminderUseCases]),
  );

  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const totalPendingMinor = activeDues.reduce(
    (sum, item) => sum + item.amountMinor,
    0,
  );
  const currencyCode = activeDues[0]?.currencyCode ?? 'INR';

  const summaryTiles: SummaryTile[] = [
    {
      label: 'Due Today',
      count: counts.dueToday,
      tone: 'warning',
      onPress: onOpenPayments,
    },
    {
      label: 'Upcoming',
      count: counts.upcoming,
      tone: 'neutral',
      onPress: onOpenPayments,
    },
    {
      label: 'Overdue',
      count: counts.overdue,
      tone: 'danger',
      onPress: onOpenPayments,
    },
    {
      label: 'Events',
      count: counts.events,
      tone: 'positive',
      onPress: onOpenCalendar,
    },
  ];

  const quickActions = [
    { label: 'Add Card', icon: '💳', onPress: onOpenCards },
    { label: 'Add Document', icon: '📄', onPress: onOpenDocuments },
    { label: 'Add Payment', icon: '💰', onPress: onOpenPayments },
    { label: 'Add Event', icon: '📅', onPress: onOpenCalendar },
  ];

  return (
    <ScreenContainer
      includeTopInset
      includeBottomInset={false}
      style={styles.scrollContent}
    >
      <View style={styles.headerRow}>
        <View>
          <Text
            style={[theme.typography.titleLarge, { color: theme.colors.textPrimary }]}
          >
            MyVault
          </Text>
          <Text
            style={[theme.typography.caption, { color: theme.colors.textSecondary }]}
          >
            {todayLabel} · Offline Encrypted Vault
          </Text>
        </View>
        <AppButton
          label="Lock"
          variant="secondary"
          accessibilityLabel="Lock vault"
          onPress={lock}
          style={styles.lockButton}
        />
      </View>

      <Pressable
        onPress={onOpenPayments}
        style={({ pressed }) => [{ opacity: pressed ? 0.88 : 1 }]}
      >
        <AppCard style={styles.heroBanner}>
          <View style={styles.heroTop}>
            <View style={styles.heroTextWrap}>
              <Text
                style={[
                  theme.typography.caption,
                  { color: theme.colors.textSecondary },
                ]}
              >
                Active Bills & Card Dues
              </Text>
              <Text
                style={[
                  theme.typography.titleLarge,
                  { color: theme.colors.primary },
                ]}
              >
                {formatMinorAmount(totalPendingMinor, currencyCode)}
              </Text>
            </View>
            <StatusBadge
              label={
                counts.overdue > 0
                  ? `${counts.overdue} Overdue`
                  : counts.dueToday > 0
                    ? `${counts.dueToday} Due Today`
                    : 'All Clear'
              }
              tone={
                counts.overdue > 0
                  ? 'danger'
                  : counts.dueToday > 0
                    ? 'warning'
                    : 'positive'
              }
            />
          </View>
        </AppCard>
      </Pressable>

      <View style={styles.tileGrid}>
        {summaryTiles.map(tile => (
          <Pressable
            key={tile.label}
            onPress={tile.onPress}
            style={({ pressed }) => [
              styles.tileWrap,
              { opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <AppCard style={styles.tile}>
              <StatusBadge label={tile.label} tone={tile.tone} />
              <Text
                style={[
                  theme.typography.titleLarge,
                  styles.tileCount,
                  { color: theme.colors.textPrimary },
                ]}
              >
                {tile.count}
              </Text>
            </AppCard>
          </Pressable>
        ))}
      </View>

      <SectionHeader
        title="Upcoming Bills & Dues"
        actionLabel="See All"
        onActionPress={onOpenPayments}
      />
      {activeDues.length === 0 ? (
        <EmptyState
          title="No pending bills"
          description="Add a payment or sync your credit card SMS from Payments."
        />
      ) : (
        <AppCard>
          {activeDues.map((item, idx) => (
            <ListRow
              key={item.occurrenceId}
              title={item.title}
              subtitle={`${formatMinorAmount(item.amountMinor, item.currencyCode)} · Due ${isoToDisplayDate(item.dueDate)}`}
              badgeLabel={
                item.status === OccurrenceStatus.Overdue
                  ? 'Overdue'
                  : item.status === OccurrenceStatus.DueToday
                    ? 'Due Today'
                    : 'Upcoming'
              }
              badgeTone={
                item.status === OccurrenceStatus.Overdue
                  ? 'danger'
                  : item.status === OccurrenceStatus.DueToday
                    ? 'warning'
                    : 'neutral'
              }
              onPress={onOpenPayments}
              showDivider={idx < activeDues.length - 1}
            />
          ))}
        </AppCard>
      )}

      <SectionHeader
        title="Next Reminders"
        actionLabel="View All"
        onActionPress={onOpenReminders}
      />
      {nextReminders.length === 0 ? (
        <EmptyState
          title="No upcoming reminders"
          description="Payment due dates and personal occasions you schedule will appear here."
        />
      ) : (
        <AppCard>
          {nextReminders.map((rem, idx) => (
            <ListRow
              key={rem.id}
              title={rem.targetTitle}
              subtitle={`${formatOffsetLabel(rem.offsetMinutes)} · ${isoToDisplayDate(rem.targetDate)}`}
              badgeLabel="Scheduled"
              onPress={onOpenReminders}
              showDivider={idx < nextReminders.length - 1}
            />
          ))}
        </AppCard>
      )}

      <SectionHeader title="Quick Actions" />
      <View style={styles.actionGrid}>
        {quickActions.map(action => (
          <Pressable
            key={action.label}
            onPress={action.onPress}
            style={({ pressed }) => [
              styles.actionCardWrap,
              { opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <AppCard style={styles.actionCard}>
              <Text style={styles.actionIcon}>{action.icon}</Text>
              <Text
                style={[
                  theme.typography.bodyStrong,
                  { color: theme.colors.textPrimary },
                ]}
              >
                {action.label}
              </Text>
            </AppCard>
          </Pressable>
        ))}
      </View>

      <SectionHeader title="Vault Security" />
      <AppCard style={styles.securityBanner}>
        <ListRow
          title="On-Device Protection Active"
          subtitle="SQLCipher + AES-256-GCM + Keystore · 100% Offline"
          badgeLabel="Secured"
          badgeTone="positive"
        />
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 112,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lockButton: {
    minWidth: 78,
    minHeight: 40,
    paddingVertical: 8,
  },
  heroBanner: {
    paddingVertical: 14,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroTextWrap: {
    gap: 2,
  },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  tileWrap: {
    width: '48%',
  },
  tile: {
    gap: 8,
  },
  tileCount: {
    marginTop: 2,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCardWrap: {
    width: '48%',
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
  },
  actionIcon: {
    fontSize: 18,
  },
  securityBanner: {
    paddingVertical: 4,
  },
});
