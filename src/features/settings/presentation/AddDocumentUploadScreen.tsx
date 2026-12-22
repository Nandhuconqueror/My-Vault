import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useProfileUploadsService } from '../../../app/composition/useProfileUploadsService';
import { useVault } from '../../../app/providers/VaultProvider';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  ScreenContainer,
  StatusBadge,
} from '../../../shared/components';

interface AddDocumentUploadScreenProps {
  uploadId?: string;
  onSaved: () => void;
}

export function AddDocumentUploadScreen({
  uploadId,
  onSaved,
}: AddDocumentUploadScreenProps) {
  const { theme } = useAppTheme();
  const uploadsService = useProfileUploadsService();
  const { runWithoutBackgroundLock } = useVault();

  const [documentName, setDocumentName] = useState('');
  const [oldEncryptedFileName, setOldEncryptedFileName] = useState<
    string | null
  >(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!uploadId) {
      return;
    }
    uploadsService
      .getById(uploadId)
      .then(item => {
        if (item) {
          setDocumentName(item.documentName);
          setOldEncryptedFileName(item.encryptedFileName);
        }
      })
      .catch(() => {});
  }, [uploadId, uploadsService]);

  const handleSaveNameOnly = async () => {
    if (!uploadId) {
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await uploadsService.updateUploadName(uploadId, documentName);
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectAndSave = async () => {
    setError(null);
    if (!documentName.trim()) {
      setError('Enter a document name first (e.g. Insurance, Passbook).');
      return;
    }

    setBusy(true);
    try {
      if (uploadId && oldEncryptedFileName) {
        const replaced = await runWithoutBackgroundLock(() =>
          uploadsService.replaceUploadFile(
            uploadId,
            oldEncryptedFileName,
            documentName,
          ),
        );
        if (replaced) {
          onSaved();
        }
      } else {
        const added = await runWithoutBackgroundLock(() =>
          uploadsService.pickAndSaveUpload(documentName),
        );
        if (added) {
          onSaved();
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenContainer>
      <AppCard style={styles.card}>
        <StatusBadge label="Encrypted Local Storage" tone="positive" />
        <Text
          style={[theme.typography.body, { color: theme.colors.textSecondary }]}
        >
          Files uploaded here are encrypted with AES-256-GCM and stored in
          app-private storage under Profile → Document Uploads.
        </Text>

        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Document Name *
          </Text>
          <TextInput
            value={documentName}
            onChangeText={setDocumentName}
            placeholder="e.g. Insurance, Passbook, Receipt"
            placeholderTextColor={theme.colors.textSecondary}
            style={[
              styles.input,
              {
                color: theme.colors.textPrimary,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surfaceElevated,
                borderRadius: theme.radius.sm,
              },
            ]}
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

        {uploadId ? (
          <>
            <AppButton
              label={busy ? 'Saving...' : 'Save Name'}
              onPress={busy ? () => {} : handleSaveNameOnly}
            />
            <AppButton
              label={busy ? 'Uploading...' : 'Replace File & Save'}
              variant="secondary"
              onPress={busy ? () => {} : handleSelectAndSave}
            />
          </>
        ) : (
          <AppButton
            label={busy ? 'Encrypting & Saving...' : 'Select File & Save'}
            onPress={busy ? () => {} : handleSelectAndSave}
          />
        )}
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 14,
  },
  field: {
    gap: 6,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
  },
});
