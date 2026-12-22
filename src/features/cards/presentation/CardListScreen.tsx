import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { useCardUseCases } from '../../../app/composition/useCardUseCases';
import { useVault } from '../../../app/providers/VaultProvider';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  EmptyState,
  ReauthPinModal,
  ScreenContainer,
  SectionHeader,
} from '../../../shared/components';
import {
  copySensitiveValue,
  formatCardShareText,
  shareFormattedText,
} from '../../../shared/utils/shareAndCopy';
import { CardSummary, CardType } from '../domain/entities/Card';
import { CardTemplateCard } from './CardTemplateCard';

interface CardListScreenProps {
  onAddCard: () => void;
  onSelectCard: (cardId: string) => void;
}

type FilterMode = 'all' | 'credit' | 'debit';

export function CardListScreen({
  onAddCard,
  onSelectCard,
}: CardListScreenProps) {
  const { theme } = useAppTheme();
  const cardUseCases = useCardUseCases();
  const {
    metadata,
    biometricSupported,
    unlockWithBiometric,
    unlockWithPasscode,
  } = useVault();

  const [cards, setCards] = useState<CardSummary[]>([]);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [revealedCardId, setRevealedCardId] = useState<string | null>(null);
  const [revealedNumber, setRevealedNumber] = useState<string | null>(null);
  const [revealedHolder, setRevealedHolder] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [pendingAction, setPendingAction] = useState<{
    cardId: string;
    action: 'reveal' | 'copy' | 'share';
  } | null>(null);

  const loadCards = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await cardUseCases.listCards();
      setCards(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load cards.');
    } finally {
      setLoading(false);
    }
  }, [cardUseCases]);

  useFocusEffect(
    useCallback(() => {
      setRevealedCardId(null);
      setRevealedNumber(null);
      setSecondsLeft(0);
      loadCards().catch(() => {});
    }, [loadCards]),
  );

  useEffect(() => {
    if (secondsLeft <= 0) {
      if (revealedCardId) {
        setRevealedCardId(null);
        setRevealedNumber(null);
        setRevealedHolder(null);
      }
      return;
    }
    const timer = setTimeout(() => {
      setSecondsLeft(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [revealedCardId, secondsLeft]);

  const performCardAction = async (
    cardId: string,
    action: 'reveal' | 'copy' | 'share',
  ) => {
    const detail = await cardUseCases.getCardDetail(cardId);
    if (!detail) {
      return;
    }
    if (action === 'reveal') {
      setRevealedCardId(cardId);
      setRevealedNumber(detail.cardNumber);
      setRevealedHolder(detail.cardholderName);
      setSecondsLeft(15);
    } else if (action === 'copy') {
      await copySensitiveValue(detail.cardNumber);
      Alert.alert('Copied', `${detail.nickname} number copied to clipboard.`);
    } else {
      await shareFormattedText(formatCardShareText(detail));
    }
  };

  const handleSecureCardAction = async (
    cardId: string,
    action: 'reveal' | 'copy' | 'share',
  ) => {
    if (action === 'reveal' && revealedCardId === cardId && secondsLeft > 0) {
      setRevealedCardId(null);
      setRevealedNumber(null);
      setRevealedHolder(null);
      setSecondsLeft(0);
      return;
    }

    if (biometricSupported && metadata?.biometricEnabled) {
      try {
        await unlockWithBiometric();
        await performCardAction(cardId, action);
        return;
      } catch {
        // Fall back to PIN modal.
      }
    }

    setPendingAction({ cardId, action });
  };

  const filteredCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cards.filter(card => {
      if (filter === 'credit' && card.cardType !== CardType.Credit) {
        return false;
      }
      if (filter === 'debit' && card.cardType !== CardType.Debit) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        card.nickname.toLowerCase().includes(q) ||
        (card.issuerName ?? '').toLowerCase().includes(q) ||
        (card.network ?? '').toLowerCase().includes(q)
      );
    });
  }, [cards, filter, query]);

  return (
    <ScreenContainer includeBottomInset={false}>
      <SectionHeader
        title="Payment Cards"
        actionLabel="+ Add Card"
        onActionPress={onAddCard}
      />

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search by nickname, bank, or network"
        placeholderTextColor={theme.colors.textSecondary}
        accessibilityLabel="Search payment cards"
        style={[
          styles.searchInput,
          {
            color: theme.colors.textPrimary,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface,
            borderRadius: theme.radius.md,
          },
        ]}
      />

      <View style={styles.filterRow}>
        {(['all', 'credit', 'debit'] as FilterMode[]).map(mode => (
          <AppButton
            key={mode}
            label={
              mode === 'all' ? 'All' : mode === 'credit' ? 'Credit' : 'Debit'
            }
            variant={filter === mode ? 'primary' : 'secondary'}
            onPress={() => setFilter(mode)}
            style={styles.filterButton}
          />
        ))}
      </View>

      {error ? (
        <AppCard>
          <Text style={[theme.typography.body, { color: theme.colors.danger }]}>
            {error}
          </Text>
        </AppCard>
      ) : null}

      {!loading && filteredCards.length === 0 ? (
        <EmptyState
          title={cards.length === 0 ? 'No cards added yet' : 'No matching cards'}
          description={
            cards.length === 0
              ? 'Store credit and debit card references securely with masked numbers. CVV and PINs are never stored.'
              : 'Try a different search term or filter.'
          }
          actionLabel={cards.length === 0 ? 'Add Card' : undefined}
          onActionPress={cards.length === 0 ? onAddCard : undefined}
        />
      ) : (
        <View style={styles.list}>
          {filteredCards.map(card => {
            const isThisRevealed = revealedCardId === card.id && secondsLeft > 0;
            return (
              <CardTemplateCard
                key={card.id}
                nickname={card.nickname}
                cardType={card.cardType}
                issuerName={card.issuerName}
                network={card.network}
                maskedNumber={card.maskedNumber}
                revealedNumber={isThisRevealed ? revealedNumber : null}
                revealedSecondsLeft={isThisRevealed ? secondsLeft : 0}
                cardholderName={isThisRevealed ? revealedHolder : null}
                expiryMonth={card.expiryMonth}
                expiryYear={card.expiryYear}
                onPressCard={() => onSelectCard(card.id)}
                onPressEye={() => {
                  handleSecureCardAction(card.id, 'reveal').catch(() => {});
                }}
                onPressCopy={() => {
                  handleSecureCardAction(card.id, 'copy').catch(() => {});
                }}
                onPressShare={() => {
                  handleSecureCardAction(card.id, 'share').catch(() => {});
                }}
              />
            );
          })}
        </View>
      )}

      <ReauthPinModal
        visible={Boolean(pendingAction)}
        description="Enter your 6-digit passcode to continue"
        onConfirmPin={async pin => {
          await unlockWithPasscode(pin);
          const next = pendingAction!;
          setPendingAction(null);
          await performCardAction(next.cardId, next.action);
        }}
        onCancel={() => setPendingAction(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  searchInput: {
    minHeight: 48,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterButton: {
    flex: 1,
    minHeight: 40,
    paddingVertical: 8,
  },
  list: {
    gap: 14,
  },
});
