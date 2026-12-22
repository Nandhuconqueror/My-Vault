import { useFocusEffect } from '@react-navigation/native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useDocumentUseCases } from '../../../app/composition/useDocumentUseCases';
import { useVault } from '../../../app/providers/VaultProvider';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  ListRow,
  ReauthPinModal,
  ScreenContainer,
  SectionHeader,
} from '../../../shared/components';
import { isoToDisplayDate } from '../../../shared/utils/dateFormat';
import {
  copySensitiveValue,
  formatDocumentShareText,
  shareFormattedText,
} from '../../../shared/utils/shareAndCopy';
import { DocumentAttachment, DocumentDetail } from '../domain/entities/Document';
import { DocumentTemplateCard } from './DocumentTemplateCard';

interface DocumentDetailScreenProps {
  documentId: string;
  onEdit: (documentId: string) => void;
  onDeleted: () => void;
}

const REVEAL_TIMEOUT_SECONDS = 15;

export function DocumentDetailScreen({
  documentId,
  onEdit,
  onDeleted,
}: DocumentDetailScreenProps) {
  const { theme } = useAppTheme();
  const documentUseCases = useDocumentUseCases();
  const {
    metadata,
    biometricSupported,
    profilePhotoUri,
    unlockWithBiometric,
    unlockWithPasscode,
    runWithoutBackgroundLock,
  } = useVault();

  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [revealedSecondsLeft, setRevealedSecondsLeft] = useState(0);
  const [pendingAction, setPendingAction] = useState<
    'reveal' | 'copy' | 'share' | null
  >(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    try {
      const detail = await documentUseCases.getDocumentDetail(documentId);
      setDoc(detail);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load document.');
    }
  }, [documentId, documentUseCases]);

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

  const runDocAction = async (action: 'reveal' | 'copy' | 'share') => {
    if (!doc) {
      return;
    }
    if (action === 'reveal') {
      setRevealedSecondsLeft(REVEAL_TIMEOUT_SECONDS);
    } else if (action === 'copy') {
      await copySensitiveValue(doc.documentNumber);
      Alert.alert('Copied', `${doc.displayName} number copied to clipboard.`);
    } else {
      await shareFormattedText(formatDocumentShareText(doc));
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
        await runDocAction(action);
        return;
      } catch {
        // Fall back to PIN modal.
      }
    }

    setPendingAction(action);
  };

  const handleAddAttachment = async () => {
    try {
      const added = await runWithoutBackgroundLock(() =>
        documentUseCases.pickAndAddAttachment(documentId),
      );
      if (added) {
        await loadDetail();
      }
    } catch (e) {
      Alert.alert(
        'Attachment Error',
        e instanceof Error ? e.message : 'Unable to encrypt attachment.',
      );
    }
  };

  const handleViewAttachment = async (attachment: DocumentAttachment) => {
    if (!attachment.mimeType.startsWith('image/')) {
      Alert.alert(
        'Encrypted PDF Attachment',
        `File stored encrypted at rest (${Math.ceil(attachment.fileSizeBytes / 1024)} KB). In-app PDF rendering will be added in a later enhancement; plaintext is never written to shared storage.`,
      );
      return;
    }

    try {
      const base64 = await documentUseCases.decryptAttachmentBase64(
        attachment.encryptedFileName,
      );
      setPreviewUri(`data:${attachment.mimeType};base64,${base64}`);
    } catch (e) {
      Alert.alert(
        'Decryption Error',
        e instanceof Error ? e.message : 'Unable to decrypt attachment.',
      );
    }
  };

  const handleDeleteAttachment = (attachment: DocumentAttachment) => {
    Alert.alert(
      'Delete Attachment',
      'Permanently delete this encrypted attachment?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            documentUseCases
              .deleteAttachment(attachment.id, attachment.encryptedFileName)
              .then(loadDetail)
              .catch(() => {});
          },
        },
      ],
    );
  };

  const handleDeleteDocument = () => {
    Alert.alert(
      'Delete Document',
      `Permanently delete "${doc?.displayName ?? 'this document'}" and its encrypted attachments?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            documentUseCases
              .deleteDocument(documentId)
              .then(onDeleted)
              .catch(e =>
                setError(
                  e instanceof Error ? e.message : 'Failed to delete document.',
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

  if (!doc) {
    return (
      <ScreenContainer>
        <AppCard>
          <Text
            style={[theme.typography.body, { color: theme.colors.textSecondary }]}
          >
            Loading document...
          </Text>
        </AppCard>
      </ScreenContainer>
    );
  }

  const isRevealed = revealedSecondsLeft > 0;

  return (
    <ScreenContainer>
      <DocumentTemplateCard
        documentType={doc.documentType}
        displayName={doc.displayName}
        maskedNumber={doc.maskedNumber}
        revealedNumber={isRevealed ? doc.documentNumber : null}
        revealedSecondsLeft={revealedSecondsLeft}
        holderName={isRevealed ? doc.holderName : null}
        issueDate={doc.issueDate}
        expiryDate={doc.expiryDate}
        profilePhotoUri={profilePhotoUri}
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
          title="Holder Name"
          subtitle={isRevealed ? (doc.holderName ?? 'Not set') : '••••••••'}
          showDivider
        />
        <ListRow
          title="Issue Date"
          subtitle={doc.issueDate ? isoToDisplayDate(doc.issueDate) : 'Not set'}
          showDivider
        />
        <ListRow
          title="Expiry Date"
          subtitle={
            doc.expiryDate ? isoToDisplayDate(doc.expiryDate) : 'Not set'
          }
          showDivider
        />
        <ListRow
          title="Issuing Authority"
          subtitle={doc.issuingAuthority ?? 'Not set'}
          showDivider
        />
        <ListRow title="Notes" subtitle={doc.notes ?? 'None'} />
      </AppCard>

      <SectionHeader
        title="Encrypted Attachments"
        actionLabel="+ Attach"
        onActionPress={handleAddAttachment}
      />
      {doc.attachments.length === 0 ? (
        <AppCard>
          <Text
            style={[theme.typography.body, { color: theme.colors.textSecondary }]}
          >
            No attachments yet. Images and PDFs are encrypted with AES-256-GCM
            in app-private storage.
          </Text>
        </AppCard>
      ) : (
        <AppCard style={styles.attachList}>
          {doc.attachments.map(att => (
            <View key={att.id} style={styles.attachItem}>
              <ListRow
                title={att.mimeType}
                subtitle={`${Math.max(1, Math.ceil(att.fileSizeBytes / 1024))} KB · Encrypted`}
                badgeLabel="View"
                badgeTone="positive"
                onPress={() => handleViewAttachment(att)}
              />
              <AppButton
                label="Remove Attachment"
                variant="secondary"
                onPress={() => handleDeleteAttachment(att)}
              />
            </View>
          ))}
        </AppCard>
      )}

      <View style={styles.actions}>
        <AppButton
          label="Edit Document"
          onPress={() => onEdit(doc.id)}
          style={styles.flex}
        />
        <AppButton
          label="Delete Document"
          variant="danger"
          onPress={handleDeleteDocument}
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
          await runDocAction(act);
        }}
        onCancel={() => setPendingAction(null)}
      />

      <Modal
        visible={Boolean(previewUri)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewUri(null)}
      >
        <View style={styles.modalBackdrop}>
          <AppCard style={styles.modalCard}>
            <Text
              style={[
                theme.typography.titleMedium,
                { color: theme.colors.textPrimary },
              ]}
            >
              Decrypted Preview
            </Text>
            {previewUri ? (
              <Image
                source={{ uri: previewUri }}
                style={styles.previewImage}
                resizeMode="contain"
              />
            ) : null}
            <AppButton
              label="Close Preview"
              onPress={() => setPreviewUri(null)}
            />
          </AppCard>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  attachList: {
    gap: 12,
  },
  attachItem: {
    gap: 8,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    gap: 12,
  },
  previewImage: {
    width: '100%',
    height: 320,
  },
});
