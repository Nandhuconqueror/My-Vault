import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useCalendarUseCases } from '../../../app/composition/useCalendarUseCases';
import { usePaymentUseCases } from '../../../app/composition/usePaymentUseCases';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  EmptyState,
  ListRow,
  ScreenContainer,
  SectionHeader,
  StatusTone,
} from '../../../shared/components';
import { isoToDisplayDate } from '../../../shared/utils/dateFormat';
import {
  OccurrenceStatus,
  PaymentOccurrenceItem,
} from '../../payments/domain/entities/Payment';
import {
  formatMinorAmount,
  getTodayIsoDate,
} from '../../payments/domain/use-cases/PaymentUseCases';
import { CalendarEventItem } from '../domain/entities/CalendarEvent';
import {
  EVENT_TYPE_LABELS,
  getNextEventOccurrenceDate,
  resolveDateInYear,
} from '../domain/use-cases/CalendarUseCases';

interface CalendarScreenProps {
  onAddEvent: (initialDate?: string) => void;
  onSelectEvent: (eventId: string) => void;
  onSelectPaymentOccurrence: (occurrenceId: string) => void;
}

interface AgendaItem {
  key: string;
  kind: 'event' | 'payment';
  id: string;
  date: string;
  title: string;
  subtitle: string;
  badgeLabel: string;
  badgeTone: StatusTone;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarScreen({
  onAddEvent,
  onSelectEvent,
  onSelectPaymentOccurrence,
}: CalendarScreenProps) {
  const { theme } = useAppTheme();
  const calendarUseCases = useCalendarUseCases();
  const paymentUseCases = usePaymentUseCases();

  const todayIso = getTodayIsoDate();
  const [viewMode, setViewMode] = useState<'month' | 'agenda'>('month');
  const [cursorYear, setCursorYear] = useState(() => new Date().getFullYear());
  const [cursorMonth, setCursorMonth] = useState(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [payments, setPayments] = useState<PaymentOccurrenceItem[]>([]);

  const loadData = useCallback(async () => {
    try {
      const [evList, payList] = await Promise.all([
        calendarUseCases.listEvents(),
        paymentUseCases.listOccurrences(),
      ]);
      setEvents(evList);
      setPayments(payList);
    } catch {
      // Handled gracefully
    }
  }, [calendarUseCases, paymentUseCases]);

  useFocusEffect(
    useCallback(() => {
      loadData().catch(() => {});
    }, [loadData]),
  );

  const itemsForMonth = useMemo(() => {
    const map = new Map<string, AgendaItem[]>();
    const addToDate = (date: string, item: AgendaItem) => {
      const existing = map.get(date) ?? [];
      existing.push(item);
      map.set(date, existing);
    };

    for (const ev of events) {
      const dateInYear = ev.repeatYearly
        ? resolveDateInYear(ev.eventDate, cursorYear)
        : ev.eventDate;
      addToDate(dateInYear, {
        key: `ev-${ev.id}`,
        kind: 'event',
        id: ev.id,
        date: dateInYear,
        title: ev.title,
        subtitle: ev.repeatYearly ? 'Repeats yearly' : dateInYear,
        badgeLabel: EVENT_TYPE_LABELS[ev.eventType],
        badgeTone: 'positive',
      });
    }

    for (const pay of payments) {
      if (pay.status === OccurrenceStatus.Skipped) {
        continue;
      }
      addToDate(pay.dueDate, {
        key: `pay-${pay.occurrenceId}`,
        kind: 'payment',
        id: pay.occurrenceId,
        date: pay.dueDate,
        title: pay.title,
        subtitle: formatMinorAmount(pay.amountMinor, pay.currencyCode),
        badgeLabel:
          pay.status === OccurrenceStatus.Paid ? 'Paid' : 'Payment Due',
        badgeTone:
          pay.status === OccurrenceStatus.Overdue
            ? 'danger'
            : pay.status === OccurrenceStatus.Paid
              ? 'positive'
              : 'warning',
      });
    }

    return map;
  }, [cursorYear, events, payments]);

  const agendaItems = useMemo(() => {
    const list: AgendaItem[] = [];
    for (const ev of events) {
      const nextDate = getNextEventOccurrenceDate(
        ev.eventDate,
        ev.repeatYearly,
        todayIso,
      );
      list.push({
        key: `ag-ev-${ev.id}`,
        kind: 'event',
        id: ev.id,
        date: nextDate,
        title: ev.title,
        subtitle: `${isoToDisplayDate(nextDate)}${ev.repeatYearly ? ' · Yearly' : ''}`,
        badgeLabel: EVENT_TYPE_LABELS[ev.eventType],
        badgeTone: 'positive',
      });
    }
    for (const pay of payments) {
      if (
        pay.status === OccurrenceStatus.Paid ||
        pay.status === OccurrenceStatus.Skipped
      ) {
        continue;
      }
      list.push({
        key: `ag-pay-${pay.occurrenceId}`,
        kind: 'payment',
        id: pay.occurrenceId,
        date: pay.dueDate,
        title: pay.title,
        subtitle: `${isoToDisplayDate(pay.dueDate)} · ${formatMinorAmount(pay.amountMinor, pay.currencyCode)}`,
        badgeLabel:
          pay.status === OccurrenceStatus.Overdue ? 'Overdue' : 'Payment',
        badgeTone:
          pay.status === OccurrenceStatus.Overdue ? 'danger' : 'warning',
      });
    }
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [events, payments, todayIso]);

  const monthCells = useMemo(() => {
    const firstWeekday = new Date(cursorYear, cursorMonth, 1).getDay();
    const daysInMonth = new Date(cursorYear, cursorMonth + 1, 0).getDate();
    const cells: ({ day: number; iso: string } | null)[] = [];

    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${cursorYear}-${String(cursorMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [cursorMonth, cursorYear]);

  const monthLabel = new Date(cursorYear, cursorMonth, 1).toLocaleDateString(
    undefined,
    { month: 'long', year: 'numeric' },
  );

  const goPrevMonth = () => {
    if (cursorMonth === 0) {
      setCursorMonth(11);
      setCursorYear(y => y - 1);
    } else {
      setCursorMonth(m => m - 1);
    }
  };

  const goNextMonth = () => {
    if (cursorMonth === 11) {
      setCursorMonth(0);
      setCursorYear(y => y + 1);
    } else {
      setCursorMonth(m => m + 1);
    }
  };

  const selectedDayItems = itemsForMonth.get(selectedDate) ?? [];

  const renderAgendaRow = (item: AgendaItem, isLast: boolean) => (
    <ListRow
      key={item.key}
      title={item.title}
      subtitle={item.subtitle}
      badgeLabel={item.badgeLabel}
      badgeTone={item.badgeTone}
      onPress={() =>
        item.kind === 'event'
          ? onSelectEvent(item.id)
          : onSelectPaymentOccurrence(item.id)
      }
      showDivider={!isLast}
    />
  );

  return (
    <ScreenContainer includeBottomInset={false}>
      <SectionHeader
        title="Calendar & Occasions"
        actionLabel="+ Add Event"
        onActionPress={() => onAddEvent(selectedDate)}
      />

      <View style={styles.modeRow}>
        <AppButton
          label="Month"
          variant={viewMode === 'month' ? 'primary' : 'secondary'}
          onPress={() => setViewMode('month')}
          style={styles.flex}
        />
        <AppButton
          label="Agenda"
          variant={viewMode === 'agenda' ? 'primary' : 'secondary'}
          onPress={() => setViewMode('agenda')}
          style={styles.flex}
        />
      </View>

      {viewMode === 'month' ? (
        <>
          <AppCard style={styles.calendarCard}>
            <View style={styles.monthHeader}>
              <AppButton
                label="‹"
                variant="secondary"
                accessibilityLabel="Previous month"
                onPress={goPrevMonth}
                style={styles.navButton}
              />
              <Text
                style={[
                  theme.typography.titleMedium,
                  { color: theme.colors.textPrimary },
                ]}
              >
                {monthLabel}
              </Text>
              <AppButton
                label="›"
                variant="secondary"
                accessibilityLabel="Next month"
                onPress={goNextMonth}
                style={styles.navButton}
              />
            </View>

            <View style={styles.weekRow}>
              {WEEKDAYS.map(w => (
                <Text
                  key={w}
                  style={[
                    styles.weekLabel,
                    theme.typography.caption,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  {w}
                </Text>
              ))}
            </View>

            <View style={styles.grid}>
              {monthCells.map((cell, idx) => {
                if (!cell) {
                  return <View key={`empty-${idx}`} style={styles.cell} />;
                }
                const isSelected = cell.iso === selectedDate;
                const isToday = cell.iso === todayIso;
                const hasItems = (itemsForMonth.get(cell.iso)?.length ?? 0) > 0;

                return (
                  <Pressable
                    key={cell.iso}
                    onPress={() => setSelectedDate(cell.iso)}
                    accessibilityRole="button"
                    accessibilityLabel={cell.iso}
                    style={[
                      styles.cell,
                      {
                        borderRadius: theme.radius.sm,
                        backgroundColor: isSelected
                          ? theme.colors.primary
                          : isToday
                            ? theme.colors.primarySoft
                            : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        theme.typography.bodyStrong,
                        {
                          color: isSelected
                            ? theme.colors.textInverse
                            : theme.colors.textPrimary,
                        },
                      ]}
                    >
                      {cell.day}
                    </Text>
                    {hasItems ? (
                      <View
                        style={[
                          styles.dot,
                          {
                            backgroundColor: isSelected
                              ? theme.colors.textInverse
                              : theme.colors.positive,
                          },
                        ]}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </AppCard>

          <SectionHeader title={`Items on ${isoToDisplayDate(selectedDate)}`} />
          {selectedDayItems.length === 0 ? (
            <EmptyState
              title="Nothing scheduled"
              description="No events or payment dues on this date."
              actionLabel="Add Event"
              onActionPress={() => onAddEvent(selectedDate)}
            />
          ) : (
            <AppCard>
              {selectedDayItems.map((item, idx) =>
                renderAgendaRow(item, idx === selectedDayItems.length - 1),
              )}
            </AppCard>
          )}
        </>
      ) : agendaItems.length === 0 ? (
        <EmptyState
          title="No upcoming events or dues"
          description="Track birthdays, anniversaries, special days, and payment due dates in one offline calendar."
          actionLabel="Add Event"
          onActionPress={() => onAddEvent(selectedDate)}
        />
      ) : (
        <AppCard>
          {agendaItems.map((item, idx) =>
            renderAgendaRow(item, idx === agendaItems.length - 1),
          )}
        </AppCard>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  modeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flex: {
    flex: 1,
  },
  calendarCard: {
    gap: 12,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navButton: {
    minWidth: 48,
    minHeight: 40,
    paddingVertical: 6,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekLabel: {
    width: '14.28%',
    textAlign: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: '14.28%',
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 2,
  },
});
