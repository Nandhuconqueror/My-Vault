import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import { useBackupService } from '../../../app/composition/useBackupService';
import { useReminderUseCases } from '../../../app/composition/useReminderUseCases';
import { useVault } from '../../../app/providers/VaultProvider';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
} from '../../../shared/components';

export function BackupRestoreScreen() {
  const { theme } = useAppTheme();
  const backupService = useBackupService();
  const reminderUseCases = useReminderUseCases();
  const { runWithoutBackgroundLock } = useVault();

  const [exportPassword, setExportPassword] = useState('');
  const [confirmExportPassword, setConfirmExportPassword] = useState('');
  const [importPassword, setImportPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleExport = async () => {
    setError(null);
    setStatusMessage(null);
    if (exportPassword.trim().length < 8) {
      setError('Backup password must be at least 8 characters.');
      return;
    }
    if (exportPassword !== confirmExportPassword) {
      setError('Backup passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const saved = await runWithoutBackgroundLock(() =>
        backupService.exportToFile(exportPassword),
      );
      if (saved) {
        setExportPassword('');
        setConfirmExportPassword('');
        setStatusMessage('Encrypted .mvault backup exported successfully.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to export backup.');
    } finally {
      setBusy(false);
    }
  };

  const handleImport = () => {
    setError(null);
    setStatusMessage(null);
    if (!importPassword.trim()) {
      setError('Enter the backup password for the .mvault file.');
      return;
    }

    Alert.alert(
      'Restore from .mvault Backup',
      'Restoring will replace your current cards, documents, payments, and events with the contents of the backup file.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Choose File & Restore',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              const restored = await runWithoutBackgroundLock(() =>
                backupService.importFromFile(importPassword),
              );
              if (restored) {
                await reminderUseCases.reconcileAll();
                setImportPassword('');
                setStatusMessage(
                  'Backup restored and reminders reconciled successfully.',
                );
              }
            } catch (e) {
              setError(
                e instanceof Error
                  ? e.message
                  : 'Failed to restore .mvault backup.',
              );
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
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
        <StatusBadge label="Important" tone="warning" />
        <Text
          style={[theme.typography.body, { color: theme.colors.textSecondary }]}
        >
          Backups are encrypted with your backup password using PBKDF2 +
          AES-256-GCM. If you forget the backup password, the .mvault file
          cannot be recovered.
        </Text>
      </AppCard>

      {error ? (
        <AppCard>
          <Text
            accessibilityRole="alert"
            style={[theme.typography.bodyStrong, { color: theme.colors.danger }]}
          >
            {error}
          </Text>
        </AppCard>
      ) : null}

      {statusMessage ? (
        <AppCard>
          <Text
            style={[
              theme.typography.bodyStrong,
              { color: theme.colors.positive },
            ]}
          >
            {statusMessage}
          </Text>
        </AppCard>
      ) : null}

      <SectionHeader title="Export Encrypted Backup" />
      <AppCard style={styles.card}>
        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Backup Password (min 8 characters)
          </Text>
          <TextInput
            value={exportPassword}
            onChangeText={setExportPassword}
            secureTextEntry
            placeholder="Enter backup password"
            placeholderTextColor={theme.colors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            style={inputStyle}
          />
        </View>
        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Confirm Backup Password
          </Text>
          <TextInput
            value={confirmExportPassword}
            onChangeText={setConfirmExportPassword}
            secureTextEntry
            placeholder="Re-enter backup password"
            placeholderTextColor={theme.colors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            style={inputStyle}
          />
        </View>
        <AppButton
          label={busy ? 'Processing...' : 'Export .mvault File'}
          onPress={busy ? () => {} : handleExport}
        />
      </AppCard>

      <SectionHeader title="Restore Encrypted Backup" />
      <AppCard style={styles.card}>
        <View style={styles.field}>
          <Text
            style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
          >
            Backup Password
          </Text>
          <TextInput
            value={importPassword}
            onChangeText={setImportPassword}
            secureTextEntry
            placeholder="Enter backup password"
            placeholderTextColor={theme.colors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            style={inputStyle}
          />
        </View>
        <AppButton
          label={busy ? 'Processing...' : 'Select .mvault File & Restore'}
          variant="secondary"
          onPress={busy ? () => {} : handleImport}
        />
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  warningCard: {
    gap: 8,
  },
  card: {
    gap: 12,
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
