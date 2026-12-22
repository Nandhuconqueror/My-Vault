import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useCalendarUseCases } from '../../../app/composition/useCalendarUseCases';
import { useReminderUseCases } from '../../../app/composition/useReminderUseCases';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  ScreenContainer,
} from '../../../shared/components';
import {
  displayDateToIso,
  formatDateInput,
  isoToDisplayDate,
} from '../../../shared/utils/dateFormat';
import { getTodayIsoDate } from '../../payments/domain/use-cases/PaymentUseCases';
import {
  DEFAULT_REMINDER_OFFSETS,
  REMINDER_OFFSET_PRESETS,
  ReminderTargetType,
} from '../../reminders/domain/entities/Reminder';
import { CalendarEventType } from '../domain/entities/CalendarEvent';
import {
  EVENT_TYPE_LABELS,
  getNextEventOccurrenceDate,
} from '../domain/use-cases/CalendarUseCases';

interface AddEditEventScreenProps {
  eventId?: string;
  initialDate?: string;
  onSaved: () => void;
}

const EVENT_TYPES: CalendarEventType[] = [
  CalendarEventType.Birthday,
  CalendarEventType.Anniversary,
  CalendarEventType.SpecialDay,
  CalendarEventType.Renewal,
  CalendarEventType.Other,
];

export function AddEditEventScreen({
  eventId,
  initialDate,
  onSaved,
}: AddEditEventScreenProps) {
  const { theme } = useAppTheme();
  const navigation = useNavigation();
  const calendarUseCases = useCalendarUseCases();
  const reminderUseCases = useReminderUseCases();

  const [eventType, setEventType] = useState<CalendarEventType>(
    CalendarEventType.Birthday,
  );
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(() =>
    isoToDisplayDate(initialDate ?? getTodayIsoDate()),
  );
  const [repeatYearly, setRepeatYearly] = useState(true);
  const [personLabel, setPersonLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedOffsets, setSelectedOffsets] = useState<number[]>([
    ...DEFAULT_REMINDER_OFFSETS,
  ]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!eventId) {
      return;
    }
    let mounted = true;
    calendarUseCases
      .getEventDetail(eventId)
      .then(detail => {
        if (!detail || !mounted) {
          return;
        }
        setEventType(detail.eventType);
        setTitle(detail.title);
        setEventDate(isoToDisplayDate(detail.eventDate));
        setRepeatYearly(detail.repeatYearly);
        setPersonLabel(detail.personLabel ?? '');
        setNotes(detail.notes ?? '');
        setDirty(false);
      })
      .catch(() => {});

    reminderUseCases
      .getOffsetsForTarget(ReminderTargetType.CalendarEvent, eventId)
      .then(offsets => {
        if (mounted) {
          setSelectedOffsets(offsets);
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [calendarUseCases, eventId, reminderUseCases]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', event => {
      if (!dirty || saving) {
        return;
      }
      event.preventDefault();
      Alert.alert(
        'Discard unsaved changes?',
        'You have unsaved event changes. Leave without saving?',
        [
          { text: 'Keep Editing', style: 'cancel' },
          {
            text: 'Discard',
            style: 'destructive',
            onPress: () => navigation.dispatch(event.data.action),
          },
        ],
      );
    });
    return unsubscribe;
  }, [dirty, navigation, saving]);

  const markDirty =
    <T,>(setter: React.Dispatch<React.SetStateAction<T>>) =>
    (value: T) => {
      setDirty(true);
      setter(value);
    };

  const toggleOffset = (offsetMinutes: number) => {
    setDirty(true);
    setSelectedOffsets(prev =>
      prev.includes(offsetMinutes)
        ? prev.filter(o => o !== offsetMinutes)
        : [...prev, offsetMinutes],
    );
  };

  const handleSave = async () => {
    setError(null);
    const isoEventDate = displayDateToIso(eventDate);
    if (!isoEventDate) {
      setError('Event date must be a valid dd-MM-yyyy date.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        eventType,
        title,
        eventDate: isoEventDate,
        repeatYearly,
        personLabel,
        notes,
      };
      const saved = eventId
        ? await calendarUseCases.updateEvent(eventId, payload)
        : await calendarUseCases.createEvent(payload);

      const nextOccurrence = getNextEventOccurrenceDate(
        saved.eventDate,
        saved.repeatYearly,
      );
      await reminderUseCases.syncForTarget(
        ReminderTargetType.CalendarEvent,
        saved.id,
        nextOccurrence,
        selectedOffsets,
      );

      setDirty(false);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save event.');
      setSaving(false);
    }
  };

  const inputStyle = [
    styles.input,
    {
      color: theme.colors.textPrimary,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surfaceElevated,
      borderRadius: theme.radius.sm,
    },
  ];

  return (
    <ScreenContainer>
      <AppCard style={styles.form}>
        <Text
          style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
        >
          Event Type
        </Text>
        <View style={styles.chipRow}>
          {EVENT_TYPES.map(type => (
            <AppButton
              key={type}
              label={EVENT_TYPE_LABELS[type]}
              variant={eventType === type ? 'primary' : 'secondary'}
              onPress={() => markDirty(setEventType)(type)}
              style={styles.chipButton}
            />
          ))}
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Title *
          </Text>
          <TextInput
            value={title}
            onChangeText={markDirty(setTitle)}
            placeholder="e.g. Mom's Birthday"
            placeholderTextColor={theme.colors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Date (dd-MM-yyyy) *
          </Text>
          <TextInput
            value={eventDate}
            onChangeText={val => {
              setDirty(true);
              setEventDate(prev => formatDateInput(val, prev));
            }}
            keyboardType="number-pad"
            maxLength={10}
            placeholder="dd-MM-yyyy"
            placeholderTextColor={theme.colors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text
              style={[
                theme.typography.bodyStrong,
                { color: theme.colors.textPrimary },
              ]}
            >
              Repeat Yearly
            </Text>
            <Text
              style={[
                theme.typography.caption,
                { color: theme.colors.textSecondary },
              ]}
            >
              Automatically recur every year on this date
            </Text>
          </View>
          <Switch
            value={repeatYearly}
            onValueChange={markDirty(setRepeatYearly)}
            accessibilityLabel="Repeat yearly"
          />
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Person / Relationship (Optional)
          </Text>
          <TextInput
            value={personLabel}
            onChangeText={markDirty(setPersonLabel)}
            placeholder="e.g. Family, Friend"
            placeholderTextColor={theme.colors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Reminders (09:00 local time)
          </Text>
          <View style={styles.chipRow}>
            {REMINDER_OFFSET_PRESETS.map(preset => (
              <AppButton
                key={preset.offsetMinutes}
                label={preset.label}
                variant={
                  selectedOffsets.includes(preset.offsetMinutes)
                    ? 'primary'
                    : 'secondary'
                }
                onPress={() => toggleOffset(preset.offsetMinutes)}
                style={styles.chipButton}
              />
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Notes
          </Text>
          <TextInput
            value={notes}
            onChangeText={markDirty(setNotes)}
            placeholder="Optional notes"
            placeholderTextColor={theme.colors.textSecondary}
            multiline
            style={[inputStyle, styles.multiline]}
          />
        </View>

        {error ? (
          <Text
            accessibilityRole="alert"
            style={[theme.typography.bodyStrong, { color: theme.colors.danger }]}
          >
            {error}
          </Text>
        ) : null}

        <AppButton
          label={saving ? 'Saving...' : 'Save Event'}
          onPress={saving ? () => {} : handleSave}
        />
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: 14,
  },
  field: {
    gap: 6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipButton: {
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchText: {
    flex: 1,
    gap: 2,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  multiline: {
    minHeight: 80,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
});
