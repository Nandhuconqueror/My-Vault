import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { useCardUseCases } from '../../../app/composition/useCardUseCases';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  ScreenContainer,
  StatusBadge,
} from '../../../shared/components';
import { CardType } from '../domain/entities/Card';
import {
  formatCardNumberForDisplay,
  normalizeCardDigits,
} from '../domain/use-cases/CardUseCases';

interface AddEditCardScreenProps {
  cardId?: string;
  onSaved: () => void;
}

const NETWORK_OPTIONS = ['Visa', 'Mastercard', 'RuPay', 'Amex', 'Other'];

export function AddEditCardScreen({
  cardId,
  onSaved,
}: AddEditCardScreenProps) {
  const { theme } = useAppTheme();
  const navigation = useNavigation();
  const cardUseCases = useCardUseCases();

  const [cardType, setCardType] = useState<CardType>(CardType.Credit);
  const [nickname, setNickname] = useState('');
  const [issuerName, setIssuerName] = useState('');
  const [network, setNetwork] = useState('Visa');
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiryMonth, setExpiryMonth] = useState('');
  const [expiryYear, setExpiryYear] = useState('');
  const [billingCycleDay, setBillingCycleDay] = useState('');
  const [paymentDueDay, setPaymentDueDay] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cardId) {
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const existing = await cardUseCases.getCardDetail(cardId);
        if (!existing || !mounted) {
          return;
        }
        setCardType(existing.cardType);
        setNickname(existing.nickname);
        setIssuerName(existing.issuerName ?? '');
        setNetwork(existing.network ?? 'Visa');
        setCardholderName(existing.cardholderName ?? '');
        setCardNumber(formatCardNumberForDisplay(existing.cardNumber));
        setExpiryMonth(
          existing.expiryMonth ? String(existing.expiryMonth) : '',
        );
        setExpiryYear(existing.expiryYear ? String(existing.expiryYear) : '');
        setBillingCycleDay(
          existing.billingCycleDay ? String(existing.billingCycleDay) : '',
        );
        setPaymentDueDay(
          existing.paymentDueDay ? String(existing.paymentDueDay) : '',
        );
        setDirty(false);
      } catch (e) {
        if (mounted) {
          setError(
            e instanceof Error ? e.message : 'Unable to load card details.',
          );
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, [cardId, cardUseCases]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', event => {
      if (!dirty || saving) {
        return;
      }
      event.preventDefault();
      Alert.alert(
        'Discard unsaved changes?',
        'You have unsaved card changes. Leave without saving?',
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

  const handleCardNumberChange = (raw: string) => {
    setDirty(true);
    const digits = normalizeCardDigits(raw).slice(0, 19);
    setCardNumber(formatCardNumberForDisplay(digits));
  };

  const handleSave = async () => {
    setError(null);
    const parsedMonth = expiryMonth.trim()
      ? Number.parseInt(expiryMonth.trim(), 10)
      : null;
    const parsedYear = expiryYear.trim()
      ? Number.parseInt(expiryYear.trim(), 10)
      : null;
    const parsedCycle = billingCycleDay.trim()
      ? Number.parseInt(billingCycleDay.trim(), 10)
      : null;
    const parsedDue = paymentDueDay.trim()
      ? Number.parseInt(paymentDueDay.trim(), 10)
      : null;

    const payload = {
      cardType,
      nickname,
      issuerName,
      network,
      cardholderName,
      cardNumber,
      expiryMonth: parsedMonth,
      expiryYear: parsedYear,
      billingCycleDay: parsedCycle,
      paymentDueDay: parsedDue,
    };

    setSaving(true);
    try {
      if (cardId) {
        await cardUseCases.updateCard(cardId, payload);
      } else {
        await cardUseCases.createCard(payload);
      }
      setDirty(false);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save card.');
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
      <AppCard style={styles.warningCard}>
        <StatusBadge label="Security Rule" tone="warning" />
        <Text
          style={[theme.typography.caption, { color: theme.colors.textSecondary }]}
        >
          Never enter CVV/CVC, card PIN, OTP, or internet-banking passwords.
        </Text>
      </AppCard>

      <AppCard style={styles.form}>
        <Text
          style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
        >
          Card Type
        </Text>
        <View style={styles.row}>
          <AppButton
            label="Credit Card"
            variant={cardType === CardType.Credit ? 'primary' : 'secondary'}
            onPress={() => markDirty(setCardType)(CardType.Credit)}
            style={styles.flex}
          />
          <AppButton
            label="Debit Card"
            variant={cardType === CardType.Debit ? 'primary' : 'secondary'}
            onPress={() => markDirty(setCardType)(CardType.Debit)}
            style={styles.flex}
          />
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Card Nickname *
          </Text>
          <TextInput
            value={nickname}
            onChangeText={markDirty(setNickname)}
            placeholder="e.g. HDFC Millennia"
            placeholderTextColor={theme.colors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Issuer / Bank
          </Text>
          <TextInput
            value={issuerName}
            onChangeText={markDirty(setIssuerName)}
            placeholder="e.g. HDFC Bank"
            placeholderTextColor={theme.colors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Network
          </Text>
          <View style={styles.chipRow}>
            {NETWORK_OPTIONS.map(opt => (
              <AppButton
                key={opt}
                label={opt}
                variant={network === opt ? 'primary' : 'secondary'}
                onPress={() => markDirty(setNetwork)(opt)}
                style={styles.chipButton}
              />
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Cardholder Name
          </Text>
          <TextInput
            value={cardholderName}
            onChangeText={markDirty(setCardholderName)}
            placeholder="Name on card"
            placeholderTextColor={theme.colors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Card Number *
          </Text>
          <TextInput
            value={cardNumber}
            onChangeText={handleCardNumberChange}
            keyboardType="number-pad"
            placeholder="1234 5678 9012 3456"
            placeholderTextColor={theme.colors.textSecondary}
            style={inputStyle}
          />
        </View>

        <View style={styles.row}>
          <View style={[styles.field, styles.flex]}>
            <Text
              style={[
                theme.typography.bodyStrong,
                { color: theme.colors.textPrimary },
              ]}
            >
              Expiry Month
            </Text>
            <TextInput
              value={expiryMonth}
              onChangeText={markDirty(setExpiryMonth)}
              keyboardType="number-pad"
              maxLength={2}
              placeholder="MM"
              placeholderTextColor={theme.colors.textSecondary}
              style={inputStyle}
            />
          </View>
          <View style={[styles.field, styles.flex]}>
            <Text
              style={[
                theme.typography.bodyStrong,
                { color: theme.colors.textPrimary },
              ]}
            >
              Expiry Year
            </Text>
            <TextInput
              value={expiryYear}
              onChangeText={markDirty(setExpiryYear)}
              keyboardType="number-pad"
              maxLength={4}
              placeholder="YYYY"
              placeholderTextColor={theme.colors.textSecondary}
              style={inputStyle}
            />
          </View>
        </View>

        <View style={styles.row}>
          <View style={[styles.field, styles.flex]}>
            <Text
              style={[
                theme.typography.bodyStrong,
                { color: theme.colors.textPrimary },
              ]}
            >
              Bill Generate Day
            </Text>
            <TextInput
              value={billingCycleDay}
              onChangeText={markDirty(setBillingCycleDay)}
              keyboardType="number-pad"
              maxLength={2}
              placeholder="1 - 31"
              placeholderTextColor={theme.colors.textSecondary}
              style={inputStyle}
            />
          </View>
          <View style={[styles.field, styles.flex]}>
            <Text
              style={[
                theme.typography.bodyStrong,
                { color: theme.colors.textPrimary },
              ]}
            >
              Payment Due Day
            </Text>
            <TextInput
              value={paymentDueDay}
              onChangeText={markDirty(setPaymentDueDay)}
              keyboardType="number-pad"
              maxLength={2}
              placeholder="1 - 31"
              placeholderTextColor={theme.colors.textSecondary}
              style={inputStyle}
            />
          </View>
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
          label={saving ? 'Encrypting & Saving...' : 'Save Card'}
          onPress={saving ? () => {} : handleSave}
        />
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  warningCard: {
    gap: 6,
  },
  form: {
    gap: 14,
  },
  field: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  flex: {
    flex: 1,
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
});
