import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { useCardUseCases } from '../../../app/composition/useCardUseCases';
import { usePaymentUseCases } from '../../../app/composition/usePaymentUseCases';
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
import { CardSummary } from '../../cards/domain/entities/Card';
import {
  DEFAULT_REMINDER_OFFSETS,
  REMINDER_OFFSET_PRESETS,
  ReminderTargetType,
} from '../../reminders/domain/entities/Reminder';
import { PaymentCategory, RecurrenceType } from '../domain/entities/Payment';
import {
  PAYMENT_CATEGORY_LABELS,
  RECURRENCE_LABELS,
  getTodayIsoDate,
  parseAmountToMinor,
} from '../domain/use-cases/PaymentUseCases';

interface AddEditPaymentScreenProps {
  occurrenceId?: string;
  onSaved: () => void;
}

const CATEGORIES: PaymentCategory[] = [
  PaymentCategory.CreditCardBill,
  PaymentCategory.LoanEmi,
  PaymentCategory.InsurancePremium,
  PaymentCategory.UtilityBill,
  PaymentCategory.Subscription,
  PaymentCategory.Other,
];

const RECURRENCES: RecurrenceType[] = [
  RecurrenceType.None,
  RecurrenceType.Monthly,
  RecurrenceType.Quarterly,
  RecurrenceType.HalfYearly,
  RecurrenceType.Yearly,
];

export function AddEditPaymentScreen({
  occurrenceId,
  onSaved,
}: AddEditPaymentScreenProps) {
  const { theme } = useAppTheme();
  const navigation = useNavigation();
  const paymentUseCases = usePaymentUseCases();
  const cardUseCases = useCardUseCases();
  const reminderUseCases = useReminderUseCases();

  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PaymentCategory>(
    PaymentCategory.CreditCardBill,
  );
  const [amountInput, setAmountInput] = useState('');
  const [dueDate, setDueDate] = useState(() =>
    isoToDisplayDate(getTodayIsoDate()),
  );
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>(
    RecurrenceType.Monthly,
  );
  const [linkedCardId, setLinkedCardId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [selectedOffsets, setSelectedOffsets] = useState<number[]>([
    ...DEFAULT_REMINDER_OFFSETS,
  ]);
  const [cards, setCards] = useState<CardSummary[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    cardUseCases
      .listCards()
      .then(list => {
        if (mounted) {
          setCards(list);
        }
      })
      .catch(() => {});

    if (occurrenceId) {
      paymentUseCases
        .getDetailByOccurrenceId(occurrenceId)
        .then(detail => {
          if (!detail || !mounted) {
            return;
          }
          setPaymentId(detail.paymentId);
          setTitle(detail.title);
          setCategory(detail.category);
          setAmountInput((detail.amountMinor / 100).toFixed(2));
          setDueDate(isoToDisplayDate(detail.dueDate));
          setRecurrenceType(detail.recurrenceType);
          setLinkedCardId(detail.linkedCardId);
          setNotes(detail.notes ?? '');
          setDirty(false);
        })
        .catch(() => {});

      reminderUseCases
        .getOffsetsForTarget(ReminderTargetType.PaymentOccurrence, occurrenceId)
        .then(offsets => {
          if (mounted) {
            setSelectedOffsets(offsets);
          }
        })
        .catch(() => {});
    }

    return () => {
      mounted = false;
    };
  }, [cardUseCases, occurrenceId, paymentUseCases, reminderUseCases]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', event => {
      if (!dirty || saving) {
        return;
      }
      event.preventDefault();
      Alert.alert(
        'Discard unsaved changes?',
        'You have unsaved payment changes. Leave without saving?',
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
    const amountMinor = parseAmountToMinor(amountInput);
    if (amountMinor === null) {
      setError('Enter a valid non-negative amount (e.g. 1250 or 1250.50).');
      return;
    }
    const isoDueDate = displayDateToIso(dueDate);
    if (!isoDueDate) {
      setError('Due date must be a valid dd-MM-yyyy date.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title,
        category,
        amountMinor,
        currencyCode: 'INR',
        dueDate: isoDueDate,
        recurrenceType,
        linkedCardId,
        notes,
      };
      if (occurrenceId && paymentId) {
        await paymentUseCases.updatePayment(paymentId, occurrenceId, payload);
        await reminderUseCases.syncForTarget(
          ReminderTargetType.PaymentOccurrence,
          occurrenceId,
          isoDueDate,
          selectedOffsets,
        );
      } else {
        const created = await paymentUseCases.createPayment(payload);
        await reminderUseCases.syncForTarget(
          ReminderTargetType.PaymentOccurrence,
          created.occurrenceId,
          isoDueDate,
          selectedOffsets,
        );
      }
      setDirty(false);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save payment.');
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
        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Title *
          </Text>
          <TextInput
            value={title}
            onChangeText={markDirty(setTitle)}
            placeholder="e.g. HDFC Credit Card Bill"
            placeholderTextColor={theme.colors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Category
          </Text>
          <View style={styles.chipRow}>
            {CATEGORIES.map(cat => (
              <AppButton
                key={cat}
                label={PAYMENT_CATEGORY_LABELS[cat]}
                variant={category === cat ? 'primary' : 'secondary'}
                onPress={() => markDirty(setCategory)(cat)}
                style={styles.chipButton}
              />
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Amount (INR) *
          </Text>
          <TextInput
            value={amountInput}
            onChangeText={markDirty(setAmountInput)}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={theme.colors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Due Date (dd-MM-yyyy) *
          </Text>
          <TextInput
            value={dueDate}
            onChangeText={val => {
              setDirty(true);
              setDueDate(prev => formatDateInput(val, prev));
            }}
            keyboardType="number-pad"
            maxLength={10}
            placeholder="dd-MM-yyyy"
            placeholderTextColor={theme.colors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Recurrence
          </Text>
          <View style={styles.chipRow}>
            {RECURRENCES.map(rec => (
              <AppButton
                key={rec}
                label={RECURRENCE_LABELS[rec]}
                variant={recurrenceType === rec ? 'primary' : 'secondary'}
                onPress={() => markDirty(setRecurrenceType)(rec)}
                style={styles.chipButton}
              />
            ))}
          </View>
        </View>

        {cards.length > 0 ? (
          <View style={styles.field}>
            <Text
              style={[
                theme.typography.bodyStrong,
                { color: theme.colors.textPrimary },
              ]}
            >
              Link Card (Optional)
            </Text>
            <View style={styles.chipRow}>
              <AppButton
                label="None"
                variant={linkedCardId === null ? 'primary' : 'secondary'}
                onPress={() => markDirty(setLinkedCardId)(null)}
                style={styles.chipButton}
              />
              {cards.map(c => (
                <AppButton
                  key={c.id}
                  label={c.nickname}
                  variant={linkedCardId === c.id ? 'primary' : 'secondary'}
                  onPress={() => markDirty(setLinkedCardId)(c.id)}
                  style={styles.chipButton}
                />
              ))}
            </View>
          </View>
        ) : null}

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
          label={saving ? 'Saving...' : 'Save Payment'}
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
