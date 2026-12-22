import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useCreditCardSmsSync } from '../../../app/composition/useCreditCardSmsSync';
import { usePaymentUseCases } from '../../../app/composition/usePaymentUseCases';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  EmptyState,
  ScreenContainer,
  StatusBadge,
  StatusTone,
} from '../../../shared/components';
import { isoToDisplayDate } from '../../../shared/utils/dateFormat';
import {
  OccurrenceStatus,
  PaymentOccurrenceItem,
} from '../domain/entities/Payment';
import {
  PAYMENT_CATEGORY_LABELS,
  formatMinorAmount,
} from '../domain/use-cases/PaymentUseCases';

interface PaymentsScreenProps {
  onAddPayment: () => void;
  onSelectOccurrence: (occurrenceId: string) => void;
}

type PaymentFilter = 'all' | 'upcoming' | 'due_today' | 'overdue' | 'paid';

const FILTER_OPTIONS: { key: PaymentFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'due_today', label: 'Due Today' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'paid', label: 'Paid' },
];

function getStatusBadge(status: OccurrenceStatus): {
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

export function PaymentsScreen({
  onAddPayment,
  onSelectOccurrence,
}: PaymentsScreenProps) {
  const { theme } = useAppTheme();
  const paymentUseCases = usePaymentUseCases();
  const smsSync = useCreditCardSmsSync();
  const [syncingSms, setSyncingSms] = useState(false);

  const [items, setItems] = useState<PaymentOccurrenceItem[]>([]);
  const [filter, setFilter] = useState<PaymentFilter>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await paymentUseCases.listOccurrences();
      setItems(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load payments.');
    } finally {
      setLoading(false);
    }
  }, [paymentUseCases]);

  useFocusEffect(
    useCallback(() => {
      loadPayments().catch(() => {});
    }, [loadPayments]),
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(item => {
      if (filter === 'upcoming' && item.status !== OccurrenceStatus.Upcoming) {
        return false;
      }
      if (filter === 'due_today' && item.status !== OccurrenceStatus.DueToday) {
        return false;
      }
      if (filter === 'overdue' && item.status !== OccurrenceStatus.Overdue) {
        return false;
      }
      if (filter === 'paid' && item.status !== OccurrenceStatus.Paid) {
        return false;
      }
      if (!q) {
        return true;
      }
      const cat = PAYMENT_CATEGORY_LABELS[item.category].toLowerCase();
      return item.title.toLowerCase().includes(q) || cat.includes(q);
    });
  }, [filter, items, query]);

  const handleSyncCardSms = useCallback(async () => {
    if (syncingSms) {
      return;
    }
    setSyncingSms(true);
    try {
      let granted = await smsSync.hasPermission();
      if (!granted) {
        granted = await smsSync.requestPermission();
      }
      if (!granted) {
        Alert.alert(
          'SMS Permission Required',
          'Allow SMS access to read credit card transaction alerts on this device.',
        );
        return;
      }
      const result = await smsSync.syncRecentSms(60);
      await loadPayments();
      Alert.alert(
        'Card SMS Synced',
        `Scanned ${result.scanned} SMS messages.\nAdded ${result.spendsAdded} card spend(s) and marked ${result.billsMarkedPaid} bill(s) as paid.`,
      );
    } catch (err) {
      Alert.alert(
        'Sync Failed',
        err instanceof Error ? err.message : 'Unable to sync credit card SMS.',
      );
    } finally {
      setSyncingSms(false);
    }
  }, [loadPayments, smsSync, syncingSms]);

  const pendingSummary = useMemo(() => {
    const active = items.filter(
      item =>
        item.status !== OccurrenceStatus.Paid &&
        item.status !== OccurrenceStatus.Skipped,
    );
    const totalMinor = active.reduce((sum, item) => sum + item.amountMinor, 0);
    return {
      count: active.length,
      totalMinor,
      currencyCode: active[0]?.currencyCode ?? 'INR',
    };
  }, [items]);

  const filterCounts = useMemo(
    () => ({
      all: items.length,
      upcoming: items.filter(i => i.status === OccurrenceStatus.Upcoming).length,
      due_today: items.filter(i => i.status === OccurrenceStatus.DueToday).length,
      overdue: items.filter(i => i.status === OccurrenceStatus.Overdue).length,
      paid: items.filter(i => i.status === OccurrenceStatus.Paid).length,
    }),
    [items],
  );

  return (
    <ScreenContainer style={styles.screenContent}>
      <View style={styles.topHeader}>
        <View>
          <Text
            style={[theme.typography.titleMedium, { color: theme.colors.textPrimary }]}
          >
            Payments & Dues
          </Text>
          <Text
            style={[theme.typography.caption, { color: theme.colors.textSecondary }]}
          >
            Bills, EMIs, and credit card cycles
          </Text>
        </View>
        <Pressable
          onPress={onAddPayment}
          accessibilityRole="button"
          accessibilityLabel="Add Payment"
          style={({ pressed }) => [
            styles.addPill,
            {
              backgroundColor: theme.colors.primary,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text
            style={[
              theme.typography.caption,
              styles.semiBold,
              { color: theme.colors.textInverse },
            ]}
          >
            + Add Payment
          </Text>
        </Pressable>
      </View>

      <AppCard style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryTextWrap}>
            <Text
              style={[
                theme.typography.caption,
                { color: theme.colors.textSecondary },
              ]}
            >
              Total Active Dues ({pendingSummary.count})
            </Text>
            <Text
              style={[
                theme.typography.titleLarge,
                { color: theme.colors.textPrimary },
              ]}
            >
              {formatMinorAmount(
                pendingSummary.totalMinor,
                pendingSummary.currencyCode,
              )}
            </Text>
          </View>
          <AppButton
            label={syncingSms ? 'Syncing...' : 'Sync Card SMS'}
            variant="secondary"
            onPress={() => {
              handleSyncCardSms().catch(() => {});
            }}
            style={styles.syncButton}
          />
        </View>
      </AppCard>

      <View
        style={[
          styles.searchWrap,
          {
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radius.md,
          },
        ]}
      >
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by title or category..."
          placeholderTextColor={theme.colors.textSecondary}
          accessibilityLabel="Search payments"
          style={[styles.searchInput, { color: theme.colors.textPrimary }]}
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => setQuery('')}
            accessibilityLabel="Clear search"
            style={styles.clearButton}
          >
            <Text style={[styles.clearIcon, { color: theme.colors.textSecondary }]}>
              ✕
            </Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}
      >
        {FILTER_OPTIONS.map(option => {
          const active = filter === option.key;
          const count = filterCounts[option.key];
          return (
            <Pressable
              key={option.key}
              onPress={() => setFilter(option.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [
                styles.filterPill,
                {
                  backgroundColor: active
                    ? theme.colors.primary
                    : theme.colors.surfaceElevated,
                  borderColor: active ? theme.colors.primary : theme.colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text
                style={[
                  theme.typography.caption,
                  styles.semiBold,
                  {
                    color: active
                      ? theme.colors.textInverse
                      : theme.colors.textPrimary,
                  },
                ]}
              >
                {option.label} ({count})
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {error ? (
        <AppCard>
          <Text style={[theme.typography.body, { color: theme.colors.danger }]}>
            {error}
          </Text>
        </AppCard>
      ) : null}

      {!loading && filtered.length === 0 ? (
        <EmptyState
          title={
            items.length === 0
              ? 'No payment obligations'
              : 'No matching payments'
          }
          description={
            items.length === 0
              ? 'Track credit card bills, EMIs, insurance premiums, utilities, and sync card SMS.'
              : 'Try a different filter or search term.'
          }
          actionLabel={items.length === 0 ? 'Add Payment' : undefined}
          onActionPress={items.length === 0 ? onAddPayment : undefined}
        />
      ) : (
        <View style={styles.listStack}>
          {filtered.map(item => {
            const badge = getStatusBadge(item.status);
            return (
              <Pressable
                key={item.occurrenceId}
                onPress={() => onSelectOccurrence(item.occurrenceId)}
                style={({ pressed }) => [{ opacity: pressed ? 0.86 : 1 }]}
              >
                <AppCard style={styles.paymentCard}>
                  <View style={styles.paymentCardTop}>
                    <View style={styles.paymentTitleWrap}>
                      <Text
                        style={[
                          theme.typography.bodyStrong,
                          { color: theme.colors.textPrimary },
                        ]}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      <Text
                        style={[
                          theme.typography.caption,
                          { color: theme.colors.textSecondary },
                        ]}
                      >
                        {PAYMENT_CATEGORY_LABELS[item.category]} · Due{' '}
                        {isoToDisplayDate(item.dueDate)}
                      </Text>
                    </View>
                    <StatusBadge label={badge.label} tone={badge.tone} />
                  </View>

                  <View style={styles.paymentCardBottom}>
                    <Text
                      style={[
                        theme.typography.titleMedium,
                        { color: theme.colors.primary },
                      ]}
                    >
                      {formatMinorAmount(item.amountMinor, item.currencyCode)}
                    </Text>
                    <Text
                      style={[
                        theme.typography.caption,
                        styles.semiBold,
                        { color: theme.colors.textSecondary },
                      ]}
                    >
                      View Details ›
                    </Text>
                  </View>
                </AppCard>
              </Pressable>
            );
          })}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screenContent: {
    paddingBottom: 32,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  addPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  summaryCard: {
    paddingVertical: 14,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  summaryTextWrap: {
    flex: 1,
    gap: 2,
  },
  syncButton: {
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    minHeight: 46,
    paddingHorizontal: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 8,
  },
  clearButton: {
    paddingLeft: 8,
    paddingVertical: 4,
  },
  filterScroll: {
    flexGrow: 0,
    maxHeight: 42,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  filterPill: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listStack: {
    gap: 10,
  },
  paymentCard: {
    gap: 10,
    paddingVertical: 14,
  },
  paymentCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  paymentTitleWrap: {
    flex: 1,
    gap: 2,
  },
  paymentCardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  semiBold: {
    fontWeight: '600',
  },
  clearIcon: {
    fontSize: 16,
  },
});
