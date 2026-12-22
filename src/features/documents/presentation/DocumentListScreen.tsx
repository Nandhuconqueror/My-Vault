import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useDocumentUseCases } from '../../../app/composition/useDocumentUseCases';
import { useVault } from '../../../app/providers/VaultProvider';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppCard,
  EmptyState,
  ReauthPinModal,
  ScreenContainer,
  SectionHeader,
} from '../../../shared/components';
import {
  copySensitiveValue,
  formatDocumentShareText,
  shareFormattedText,
} from '../../../shared/utils/shareAndCopy';
import { DocumentSummary, DocumentType } from '../domain/entities/Document';
import { DOCUMENT_TYPE_LABELS } from '../domain/use-cases/DocumentUseCases';
import { DocumentTemplateCard } from './DocumentTemplateCard';

interface DocumentListScreenProps {
  onAddDocument: () => void;
  onSelectDocument: (documentId: string) => void;
}

const FILTER_OPTIONS: { type: DocumentType | 'all'; label: string }[] = [
  { type: 'all', label: 'All' },
  { type: DocumentType.DrivingLicence, label: 'DL' },
  { type: DocumentType.PAN, label: 'PAN' },
  { type: DocumentType.Aadhaar, label: 'Aadhaar' },
  { type: DocumentType.Passport, label: 'Passport' },
  { type: DocumentType.VoterId, label: 'Voter ID' },
  { type: DocumentType.Other, label: 'Other' },
];

export function DocumentListScreen({
  onAddDocument,
  onSelectDocument,
}: DocumentListScreenProps) {
  const { theme } = useAppTheme();
  const documentUseCases = useDocumentUseCases();
  const {
    metadata,
    biometricSupported,
    profilePhotoUri,
    unlockWithBiometric,
    unlockWithPasscode,
  } = useVault();

  const [documents, setDocuments] = useState<DocumentSummary[]>([]);
  const [filter, setFilter] = useState<DocumentType | 'all'>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [revealedDocId, setRevealedDocId] = useState<string | null>(null);
  const [revealedNumber, setRevealedNumber] = useState<string | null>(null);
  const [revealedHolder, setRevealedHolder] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [pendingAction, setPendingAction] = useState<{
    docId: string;
    action: 'reveal' | 'copy' | 'share';
  } | null>(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await documentUseCases.listDocuments();
      setDocuments(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  }, [documentUseCases]);

  useFocusEffect(
    useCallback(() => {
      setRevealedDocId(null);
      setRevealedNumber(null);
      setSecondsLeft(0);
      loadDocuments().catch(() => {});
    }, [loadDocuments]),
  );

  useEffect(() => {
    if (secondsLeft <= 0) {
      if (revealedDocId) {
        setRevealedDocId(null);
        setRevealedNumber(null);
        setRevealedHolder(null);
      }
      return;
    }
    const timer = setTimeout(() => {
      setSecondsLeft(prev => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [revealedDocId, secondsLeft]);

  const performDocAction = async (
    docId: string,
    action: 'reveal' | 'copy' | 'share',
  ) => {
    const detail = await documentUseCases.getDocumentDetail(docId);
    if (!detail) {
      return;
    }
    if (action === 'reveal') {
      setRevealedDocId(docId);
      setRevealedNumber(detail.documentNumber);
      setRevealedHolder(detail.holderName);
      setSecondsLeft(15);
    } else if (action === 'copy') {
      await copySensitiveValue(detail.documentNumber);
      Alert.alert('Copied', `${detail.displayName} number copied to clipboard.`);
    } else {
      await shareFormattedText(formatDocumentShareText(detail));
    }
  };

  const handleSecureDocAction = async (
    docId: string,
    action: 'reveal' | 'copy' | 'share',
  ) => {
    if (action === 'reveal' && revealedDocId === docId && secondsLeft > 0) {
      setRevealedDocId(null);
      setRevealedNumber(null);
      setRevealedHolder(null);
      setSecondsLeft(0);
      return;
    }

    if (biometricSupported && metadata?.biometricEnabled) {
      try {
        await unlockWithBiometric();
        await performDocAction(docId, action);
        return;
      } catch {
        // Fall back to PIN modal.
      }
    }

    setPendingAction({ docId, action });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter(doc => {
      if (filter !== 'all' && doc.documentType !== filter) {
        return false;
      }
      if (!q) {
        return true;
      }
      const categoryLabel =
        DOCUMENT_TYPE_LABELS[doc.documentType].toLowerCase();
      return (
        doc.displayName.toLowerCase().includes(q) || categoryLabel.includes(q)
      );
    });
  }, [documents, filter, query]);

  return (
    <ScreenContainer includeBottomInset={false}>
      <SectionHeader
        title="Documents"
        actionLabel="+ Add Document"
        onActionPress={onAddDocument}
      />

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search by name or category"
        placeholderTextColor={theme.colors.textSecondary}
        accessibilityLabel="Search documents"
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

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}
      >
        {FILTER_OPTIONS.map(option => {
          const active = filter === option.type;
          return (
            <Pressable
              key={String(option.type)}
              onPress={() => setFilter(option.type)}
              accessibilityRole="button"
              style={[
                styles.chip,
                {
                  backgroundColor: active
                    ? theme.colors.primary
                    : theme.colors.surfaceElevated,
                  borderColor: active ? theme.colors.primary : theme.colors.border,
                },
              ]}
            >
              <Text
                style={[
                  theme.typography.caption,
                  {
                    color: active
                      ? theme.colors.textInverse
                      : theme.colors.textPrimary,
                  },
                ]}
              >
                {option.label}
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
            documents.length === 0
              ? 'No documents added yet'
              : 'No matching documents'
          }
          description={
            documents.length === 0
              ? 'Organize Driving Licence, PAN, Aadhaar, Passport, and custom documents with encrypted local storage.'
              : 'Try a different search term or category filter.'
          }
          actionLabel={documents.length === 0 ? 'Add Document' : undefined}
          onActionPress={documents.length === 0 ? onAddDocument : undefined}
        />
      ) : (
        <View style={styles.list}>
          {filtered.map(doc => {
            const isThisRevealed = revealedDocId === doc.id && secondsLeft > 0;
            return (
              <DocumentTemplateCard
                key={doc.id}
                documentType={doc.documentType}
                displayName={doc.displayName}
                maskedNumber={doc.maskedNumber}
                revealedNumber={isThisRevealed ? revealedNumber : null}
                revealedSecondsLeft={isThisRevealed ? secondsLeft : 0}
                holderName={isThisRevealed ? revealedHolder : null}
                issueDate={doc.issueDate}
                expiryDate={doc.expiryDate}
                profilePhotoUri={profilePhotoUri}
                onPressCard={() => onSelectDocument(doc.id)}
                onPressEye={() => {
                  handleSecureDocAction(doc.id, 'reveal').catch(() => {});
                }}
                onPressCopy={() => {
                  handleSecureDocAction(doc.id, 'copy').catch(() => {});
                }}
                onPressShare={() => {
                  handleSecureDocAction(doc.id, 'share').catch(() => {});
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
          await performDocAction(next.docId, next.action);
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
  filterScroll: {
    flexGrow: 0,
  },
  filterRow: {
    gap: 8,
    alignItems: 'center',
  },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    gap: 14,
  },
});
