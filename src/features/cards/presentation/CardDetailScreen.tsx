import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useCardUseCases } from '../../../app/composition/useCardUseCases';
import { useVault } from '../../../app/providers/VaultProvider';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  ListRow,
  ReauthPinModal,
  ScreenContainer,
} from '../../../shared/components';
import {
  copySensitiveValue,
  formatCardShareText,
  shareFormattedText,
} from '../../../shared/utils/shareAndCopy';
import { CardDetail } from '../domain/entities/Card';
import { CardTemplateCard } from './CardTemplateCard';

interface CardDetailScreenProps {
  cardId: string;
  onEdit: (cardId: string) => void;
  onDeleted: () => void;
}

const REVEAL_TIMEOUT_SECONDS = 15;

export function CardDetailScreen({
  cardId,
  onEdit,
  onDeleted,
}: CardDetailScreenProps) {
  const { theme } = useAppTheme();
  const cardUseCases = useCardUseCases();
  const {
    metadata,
    biometricSupported,
    unlockWithBiometric,
    unlockWithPasscode,
  } = useVault();

  const [card, setCard] = useState<CardDetail | null>(null);
  const [revealedSecondsLeft, setRevealedSecondsLeft] = useState(0);
  const [pendingAction, setPendingAction] = useState<
    'reveal' | 'copy' | 'share' | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    try {
      const detail = await cardUseCases.getCardDetail(cardId);
      setCard(detail);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load card.');
    }
  }, [cardId, cardUseCases]);

  useFocusEffect(
    useCallback(() => {
      setRevealedSecondsLeft(0);
      loadDetail().catch(() => {});
    }, [loadDetail]),
  );

  useEffect(() => {
    if (revealedSecondsLeft <= 0) {
      return;
    }
    const timer = setTimeout(() => {
      setRevealedSecondsLeft(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [revealedSecondsLeft]);

  const runCardAction = async (action: 'reveal' | 'copy' | 'share') => {
    if (!card) {
      return;
    }
    if (action === 'reveal') {
      setRevealedSecondsLeft(REVEAL_TIMEOUT_SECONDS);
    } else if (action === 'copy') {
      await copySensitiveValue(card.cardNumber);
      Alert.alert('Copied', `${card.nickname} number copied to clipboard.`);
    } else {
      await shareFormattedText(formatCardShareText(card));
    }
  };

  const handleSecureAction = async (action: 'reveal' | 'copy' | 'share') => {
    if (action === 'reveal' && revealedSecondsLeft > 0) {
      setRevealedSecondsLeft(0);
      return;
    }

    if (biometricSupported && metadata?.biometricEnabled) {
      try {
        await unlockWithBiometric();
        await runCardAction(action);
        return;
      } catch {
        // Fall back to PIN modal.
      }
    }

    setPendingAction(action);
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Card',
      `Permanently delete "${card?.nickname ?? 'this card'}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            cardUseCases
              .deleteCard(cardId)
              .then(onDeleted)
              .catch(e =>
                setError(
                  e instanceof Error ? e.message : 'Failed to delete card.',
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

  if (!card) {
    return (
      <ScreenContainer>
        <AppCard>
          <Text
            style={[theme.typography.body, { color: theme.colors.textSecondary }]}
          >
            Loading card...
          </Text>
        </AppCard>
      </ScreenContainer>
    );
  }

  const isRevealed = revealedSecondsLeft > 0;
  const expiryText =
    card.expiryMonth && card.expiryYear
      ? `${String(card.expiryMonth).padStart(2, '0')}/${card.expiryYear}`
      : 'Not set';

  return (
    <ScreenContainer>
      <CardTemplateCard
        nickname={card.nickname}
        cardType={card.cardType}
        issuerName={card.issuerName}
        network={card.network}
        maskedNumber={card.maskedNumber}
        revealedNumber={isRevealed ? card.cardNumber : null}
        revealedSecondsLeft={revealedSecondsLeft}
        cardholderName={isRevealed ? card.cardholderName : null}
        expiryMonth={card.expiryMonth}
        expiryYear={card.expiryYear}
        onPressEye={() => {
          handleSecureAction('reveal').catch(() => {});
        }}
        onPressCopy={() => {
          handleSecureAction('copy').catch(() => {});
        }}
        onPressShare={() => {
          handleSecureAction('share').catch(() => {});
        }}
      />

      <AppCard>
        <ListRow
          title="Issuer / Bank"
          subtitle={card.issuerName ?? 'Not set'}
          showDivider
        />
        <ListRow
          title="Network"
          subtitle={card.network ?? 'Not set'}
          showDivider
        />
        <ListRow
          title="Cardholder Name"
          subtitle={isRevealed ? (card.cardholderName ?? 'Not set') : '••••••••'}
          showDivider
        />
        <ListRow title="Expiry" subtitle={expiryText} showDivider />
        <ListRow
          title="Bill Generate Day"
          subtitle={
            card.billingCycleDay ? `Day ${card.billingCycleDay} of month` : 'Not set'
          }
          showDivider
        />
        <ListRow
          title="Payment Due Day"
          subtitle={
            card.paymentDueDay ? `Day ${card.paymentDueDay} of month` : 'Not set'
          }
        />
      </AppCard>

      <View style={styles.actions}>
        <AppButton
          label="Edit Card"
          onPress={() => onEdit(card.id)}
          style={styles.flex}
        />
        <AppButton
          label="Delete Card"
          variant="danger"
          onPress={handleDelete}
          style={styles.flex}
        />
      </View>

      <ReauthPinModal
        visible={Boolean(pendingAction)}
        description="Enter your 6-digit passcode to continue"
        onConfirmPin={async pin => {
          await unlockWithPasscode(pin);
          const act = pendingAction!;
          setPendingAction(null);
          await runCardAction(act);
        }}
        onCancel={() => setPendingAction(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  flex: {
    flex: 1,
  },
});
