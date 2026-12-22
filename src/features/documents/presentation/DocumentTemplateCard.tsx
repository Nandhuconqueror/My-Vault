import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { EyeIcon } from '../../../shared/components';
import { isoToDisplayDate } from '../../../shared/utils/dateFormat';
import { DocumentType } from '../domain/entities/Document';
import { DOCUMENT_TYPE_LABELS } from '../domain/use-cases/DocumentUseCases';

interface DocumentTemplateCardProps {
  documentType: DocumentType;
  displayName: string;
  maskedNumber: string;
  revealedNumber?: string | null;
  revealedSecondsLeft?: number;
  holderName?: string | null;
  issueDate?: string | null;
  expiryDate?: string | null;
  profilePhotoUri?: string | null;
  onPressCard?: () => void;
  onPressEye: () => void;
  onPressCopy?: () => void;
  onPressShare?: () => void;
}

interface TemplateTheme {
  bg: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  headerLeft: string;
  headerRight: string;
  subtitle: string;
  eyeBg: string;
  isDark: boolean;
}

const TEMPLATE_THEMES: Record<DocumentType, TemplateTheme> = {
  [DocumentType.PAN]: {
    bg: '#D8ECFA',
    border: '#93C5FD',
    text: '#0F2942',
    muted: '#3B5B78',
    accent: '#1D4ED8',
    headerLeft: 'INCOME TAX DEPARTMENT',
    headerRight: 'GOVT. OF INDIA',
    subtitle: 'Permanent Account Number',
    eyeBg: 'rgba(15, 41, 66, 0.12)',
    isDark: false,
  },
  [DocumentType.Aadhaar]: {
    bg: '#FFF8EE',
    border: '#FDBA74',
    text: '#1F2937',
    muted: '#6B7280',
    accent: '#DC2626',
    headerLeft: 'GOVERNMENT OF INDIA',
    headerRight: 'AADHAAR',
    subtitle: 'Unique Identification Authority',
    eyeBg: 'rgba(31, 41, 55, 0.1)',
    isDark: false,
  },
  [DocumentType.DrivingLicence]: {
    bg: '#E3F2FD',
    border: '#7DD3FC',
    text: '#0C2D48',
    muted: '#475569',
    accent: '#0369A1',
    headerLeft: 'DRIVER LICENSE',
    headerRight: 'TRANSPORT',
    subtitle: 'Driving Licence',
    eyeBg: 'rgba(12, 45, 72, 0.12)',
    isDark: false,
  },
  [DocumentType.Passport]: {
    bg: '#E0F2F1',
    border: '#1E3A8A',
    text: '#0F172A',
    muted: '#475569',
    accent: '#B91C1C',
    headerLeft: 'INTERNATIONAL PASSPORT',
    headerRight: 'PASSPORT',
    subtitle: 'Travel Document',
    eyeBg: 'rgba(15, 23, 42, 0.12)',
    isDark: false,
  },
  [DocumentType.VoterId]: {
    bg: '#F7F3E9',
    border: '#E5B874',
    text: '#1F2937',
    muted: '#57534E',
    accent: '#B45309',
    headerLeft: 'ELECTION COMMISSION OF INDIA',
    headerRight: 'EPIC',
    subtitle: 'Elector Photo Identity Card',
    eyeBg: 'rgba(31, 41, 55, 0.1)',
    isDark: false,
  },
  [DocumentType.Other]: {
    bg: '#1F2937',
    border: '#374151',
    text: '#F9FAFB',
    muted: '#9CA3AF',
    accent: '#60A5FA',
    headerLeft: 'MYVAULT DOCUMENT',
    headerRight: 'LOCAL',
    subtitle: 'Personal Record',
    eyeBg: 'rgba(255, 255, 255, 0.14)',
    isDark: true,
  },
};

export function DocumentTemplateCard({
  documentType,
  displayName,
  maskedNumber,
  revealedNumber,
  revealedSecondsLeft = 0,
  holderName,
  issueDate,
  expiryDate,
  profilePhotoUri,
  onPressCard,
  onPressEye,
  onPressCopy,
  onPressShare,
}: DocumentTemplateCardProps) {
  const tpl = TEMPLATE_THEMES[documentType];
  const isRevealed = Boolean(revealedNumber && revealedSecondsLeft > 0);
  const displayNumber = isRevealed ? revealedNumber! : maskedNumber;

  const isAadhaar = documentType === DocumentType.Aadhaar;
  const isPassport = documentType === DocumentType.Passport;
  const isPan = documentType === DocumentType.PAN;
  const isDl = documentType === DocumentType.DrivingLicence;
  const isVoter = documentType === DocumentType.VoterId;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: tpl.bg,
          borderColor: tpl.border,
          borderWidth: isPassport ? 3 : 1.5,
        },
      ]}
    >
      {isAadhaar ? (
        <View style={styles.tricolorTop}>
          <View style={styles.saffronBar} />
          <View style={styles.greenBar} />
        </View>
      ) : null}

      <View style={styles.headerRow}>
        <Text style={[styles.headerLeft, { color: tpl.text }]} numberOfLines={1}>
          {tpl.headerLeft}
        </Text>
        <Text style={[styles.headerRight, { color: tpl.accent }]}>
          {tpl.headerRight}
        </Text>
      </View>

      {isDl ? <View style={[styles.dlRule, { backgroundColor: tpl.accent }]} /> : null}

      <View style={styles.bodyRow}>
        {documentType !== DocumentType.Other ? (
          profilePhotoUri ? (
            <Image
              source={{ uri: profilePhotoUri }}
              style={[styles.avatarPhoto, { borderColor: tpl.border }]}
            />
          ) : (
            <View
              style={[
                styles.avatarBox,
                {
                  backgroundColor: isDl
                    ? '#38BDF8'
                    : 'rgba(148, 163, 184, 0.35)',
                  borderColor: tpl.border,
                },
              ]}
            >
              <View style={[styles.avatarHead, { backgroundColor: tpl.muted }]} />
              <View style={[styles.avatarBody, { backgroundColor: tpl.muted }]} />
            </View>
          )
        ) : null}

        <View style={styles.infoCol}>
          <Text style={[styles.subtitle, { color: tpl.accent }]}>
            {tpl.subtitle}
          </Text>
          <Text style={[styles.displayName, { color: tpl.text }]} numberOfLines={1}>
            {displayName}
          </Text>

          <View style={styles.numberRow}>
            <View style={styles.numberCol}>
              <Text style={[styles.metaLabel, { color: tpl.muted }]}>
                {isPan
                  ? 'PAN NUMBER'
                  : isVoter
                    ? 'EPIC NO'
                    : isPassport
                      ? 'PASSPORT NO'
                      : isDl
                        ? 'DL NO'
                        : 'NUMBER'}
              </Text>
              <Text style={[styles.docNumber, { color: tpl.text }]} numberOfLines={1}>
                {displayNumber}
              </Text>
            </View>

            <Pressable
              onPress={onPressEye}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={
                isRevealed ? 'Hide document number' : 'Reveal full document number'
              }
              style={({ pressed }) => [
                styles.eyeButton,
                { backgroundColor: tpl.eyeBg, opacity: pressed ? 0.65 : 1 },
              ]}
            >
              <EyeIcon color={tpl.text} revealed={isRevealed} />
            </Pressable>
          </View>

          {isRevealed ? (
            <Text style={[styles.countdown, { color: tpl.accent }]}>
              Hiding in {revealedSecondsLeft}s
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.footerRow}>
        <View style={styles.footerMeta}>
          <Text style={[styles.metaLabel, { color: tpl.muted }]}>HOLDER</Text>
          <Text style={[styles.metaValue, { color: tpl.text }]} numberOfLines={1}>
            {holderName || '••••••••'}
          </Text>
        </View>

        {expiryDate || issueDate ? (
          <View style={styles.footerDate}>
            <Text style={[styles.metaLabel, { color: tpl.muted }]}>
              {expiryDate ? 'EXP' : 'ISSUED'}
            </Text>
            <Text style={[styles.metaValue, { color: tpl.text }]}>
              {isoToDisplayDate(expiryDate ?? issueDate)}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.actionBar}>
        {onPressCopy ? (
          <Pressable
            onPress={onPressCopy}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Copy ${displayName} number`}
            style={({ pressed }) => [
              styles.detailsPill,
              { backgroundColor: tpl.eyeBg, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Text style={[styles.detailsText, { color: tpl.text }]}>Copy</Text>
          </Pressable>
        ) : null}

        {onPressShare ? (
          <Pressable
            onPress={onPressShare}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Share ${displayName} details`}
            style={({ pressed }) => [
              styles.detailsPill,
              { backgroundColor: tpl.eyeBg, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Text style={[styles.detailsText, { color: tpl.text }]}>Share</Text>
          </Pressable>
        ) : null}

        {onPressCard ? (
          <Pressable
            onPress={onPressCard}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Open ${displayName} details`}
            style={({ pressed }) => [
              styles.detailsPill,
              { backgroundColor: tpl.eyeBg, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Text style={[styles.detailsText, { color: tpl.text }]}>
              Details ›
            </Text>
          </Pressable>
        ) : (
          <View style={[styles.detailsPill, { backgroundColor: tpl.eyeBg }]}>
            <Text style={[styles.detailsText, { color: tpl.text }]}>
              {DOCUMENT_TYPE_LABELS[documentType]}
            </Text>
          </View>
        )}
      </View>

      {isPassport ? (
        <Text style={[styles.mrz, { color: tpl.muted }]} numberOfLines={1}>
          {'P<IND<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<'}
        </Text>
      ) : null}

      {isAadhaar ? <View style={styles.aadhaarBottomLine} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 14,
    gap: 10,
    overflow: 'hidden',
  },
  tricolorTop: {
    gap: 3,
  },
  saffronBar: {
    height: 4,
    backgroundColor: '#F97316',
    borderRadius: 2,
  },
  greenBar: {
    height: 4,
    backgroundColor: '#16A34A',
    borderRadius: 2,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  headerLeft: {
    flex: 1,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  headerRight: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  dlRule: {
    height: 2,
    borderRadius: 1,
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarPhoto: {
    width: 58,
    height: 70,
    borderRadius: 8,
    borderWidth: 1,
  },
  avatarBox: {
    width: 58,
    height: 70,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    overflow: 'hidden',
    paddingBottom: 4,
  },
  avatarHead: {
    width: 22,
    height: 22,
    borderRadius: 11,
    marginBottom: 4,
  },
  avatarBody: {
    width: 38,
    height: 22,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
  },
  infoCol: {
    flex: 1,
    gap: 4,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '700',
  },
  displayName: {
    fontSize: 16,
    fontWeight: '700',
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  numberCol: {
    flex: 1,
  },
  docNumber: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  countdown: {
    fontSize: 11,
    fontWeight: '700',
  },
  eyeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
  },
  footerMeta: {
    flex: 1,
  },
  footerDate: {
    alignItems: 'flex-end',
  },
  metaLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  metaValue: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 1,
  },
  detailsPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  actionBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
  },
  detailsText: {
    fontSize: 12,
    fontWeight: '700',
  },
  mrz: {
    fontSize: 10,
    letterSpacing: 1.2,
    marginTop: 2,
  },
  aadhaarBottomLine: {
    height: 3,
    backgroundColor: '#DC2626',
    borderRadius: 2,
  },
});
