import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EyeIcon } from '../../../shared/components';
import { CardType } from '../domain/entities/Card';
import { formatCardNumberForDisplay } from '../domain/use-cases/CardUseCases';

interface CardTemplateCardProps {
  nickname: string;
  cardType: CardType;
  issuerName: string | null;
  network: string | null;
  maskedNumber: string;
  revealedNumber?: string | null;
  revealedSecondsLeft?: number;
  cardholderName?: string | null;
  expiryMonth: number | null;
  expiryYear: number | null;
  onPressCard?: () => void;
  onPressEye: () => void;
  onPressCopy?: () => void;
  onPressShare?: () => void;
}

export function CardTemplateCard({
  nickname,
  cardType,
  issuerName,
  network,
  maskedNumber,
  revealedNumber,
  revealedSecondsLeft = 0,
  cardholderName,
  expiryMonth,
  expiryYear,
  onPressCard,
  onPressEye,
  onPressCopy,
  onPressShare,
}: CardTemplateCardProps) {
  const isCredit = cardType === CardType.Credit;
  const bgColor = isCredit ? '#142850' : '#0F4C5C';
  const isRevealed = Boolean(revealedNumber && revealedSecondsLeft > 0);
  const displayNumber = isRevealed
    ? formatCardNumberForDisplay(revealedNumber!)
    : maskedNumber;

  const expiryText =
    expiryMonth && expiryYear
      ? `${String(expiryMonth).padStart(2, '0')}/${String(expiryYear).slice(-2)}`
      : '--/--';

  return (
    <View style={[styles.card, { backgroundColor: bgColor }]}>
      <View style={styles.topRow}>
        <View style={styles.titleBlock}>
          <Text style={styles.nickname} numberOfLines={1}>
            {nickname}
          </Text>
          <Text style={styles.issuer} numberOfLines={1}>
            {issuerName || 'Payment Card'}
          </Text>
        </View>
        <View style={styles.badges}>
          <Text style={styles.typeTag}>{isCredit ? 'CREDIT' : 'DEBIT'}</Text>
          {network ? <Text style={styles.network}>{network}</Text> : null}
        </View>
      </View>

      <View style={styles.chipRow}>
        <View style={styles.emvChip}>
          <View style={styles.emvLine} />
        </View>
        {isRevealed ? (
          <Text style={styles.countdown}>Hiding in {revealedSecondsLeft}s</Text>
        ) : null}
      </View>

      <View style={styles.numberRow}>
        <Text style={styles.cardNumber} numberOfLines={1}>
          {displayNumber}
        </Text>
        <Pressable
          onPress={onPressEye}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={
            isRevealed ? 'Hide card number' : 'Reveal full card number'
          }
          style={({ pressed }) => [
            styles.eyeButton,
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <EyeIcon color="#FFFFFF" revealed={isRevealed} />
        </Pressable>
      </View>

      <View style={styles.bottomRow}>
        <View style={styles.holderCol}>
          <Text style={styles.metaLabel}>CARD HOLDER</Text>
          <Text style={styles.metaValue} numberOfLines={1}>
            {cardholderName || '••••••••'}
          </Text>
        </View>
        <View style={styles.expiryBlock}>
          <Text style={styles.metaLabel}>VALID THRU</Text>
          <Text style={styles.metaValue}>{expiryText}</Text>
        </View>
      </View>

      <View style={styles.actionBar}>
        {onPressCopy ? (
          <Pressable
            onPress={onPressCopy}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Copy ${nickname} number`}
            style={({ pressed }) => [
              styles.detailsPill,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Text style={styles.detailsText}>Copy</Text>
          </Pressable>
        ) : null}
        {onPressShare ? (
          <Pressable
            onPress={onPressShare}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Share ${nickname} details`}
            style={({ pressed }) => [
              styles.detailsPill,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Text style={styles.detailsText}>Share</Text>
          </Pressable>
        ) : null}
        {onPressCard ? (
          <Pressable
            onPress={onPressCard}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Open ${nickname} details`}
            style={({ pressed }) => [
              styles.detailsPill,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Text style={styles.detailsText}>Details ›</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  titleBlock: {
    flex: 1,
  },
  nickname: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  issuer: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
    marginTop: 2,
  },
  badges: {
    alignItems: 'flex-end',
    gap: 2,
  },
  typeTag: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  network: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emvChip: {
    width: 36,
    height: 26,
    borderRadius: 5,
    backgroundColor: '#D4AF37',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  emvLine: {
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  countdown: {
    color: '#FDE68A',
    fontSize: 12,
    fontWeight: '600',
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardNumber: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 1.5,
  },
  eyeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: 10,
  },
  holderCol: {
    flex: 1,
  },
  expiryBlock: {
    alignItems: 'flex-end',
  },
  detailsPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  actionBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
  },
  detailsText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  metaLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 10,
    letterSpacing: 0.8,
  },
  metaValue: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
});
