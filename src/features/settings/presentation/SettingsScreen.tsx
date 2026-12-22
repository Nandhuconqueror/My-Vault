import React, { useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import { useCreditCardSmsSync } from '../../../app/composition/useCreditCardSmsSync';
import { useReminderUseCases } from '../../../app/composition/useReminderUseCases';
import { useVault } from '../../../app/providers/VaultProvider';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import { ThemeMode } from '../../../core/theme/tokens';
import {
  AppButton,
  AppCard,
  ListRow,
  ScreenContainer,
  SectionHeader,
} from '../../../shared/components';
import {
  DEFAULT_REMINDER_OFFSETS,
  REMINDER_OFFSET_PRESETS,
} from '../../reminders/domain/entities/Reminder';

const THEME_MODES: { mode: ThemeMode; label: string }[] = [
  { mode: 'system', label: 'System' },
  { mode: 'light', label: 'Light' },
  { mode: 'dark', label: 'Dark' },
];

const AUTO_LOCK_OPTIONS: { seconds: number; label: string }[] = [
  { seconds: 30, label: '30s' },
  { seconds: 60, label: '1m' },
  { seconds: 180, label: '3m' },
  { seconds: 300, label: '5m' },
];

interface SettingsScreenProps {
  onOpenBackupRestore?: () => void;
}

export function SettingsScreen({ onOpenBackupRestore }: SettingsScreenProps) {
  const { theme, mode, setMode } = useAppTheme();
  const {
    metadata,
    biometricSupported,
    lock,
    updateAutoLockSeconds,
    updateBiometricEnabled,
    updateDefaultReminderOffsets,
    resetVault,
  } = useVault();
  const reminderUseCases = useReminderUseCases();
  const smsSync = useCreditCardSmsSync();
  const [reconcileMessage, setReconcileMessage] = useState<string | null>(null);
  const [smsSyncMessage, setSmsSyncMessage] = useState<string | null>(null);
  const [syncingSms, setSyncingSms] = useState(false);

  const activeOffsets =
    metadata?.defaultReminderOffsets ?? [...DEFAULT_REMINDER_OFFSETS];

  const toggleDefaultOffset = (offsetMinutes: number) => {
    const next = activeOffsets.includes(offsetMinutes)
      ? activeOffsets.filter(o => o !== offsetMinutes)
      : [...activeOffsets, offsetMinutes];
    updateDefaultReminderOffsets(next).catch(() => {});
  };

  const handleReconcile = async () => {
    try {
      const count = await reminderUseCases.reconcileAll();
      setReconcileMessage(`Reconciled ${count} scheduled reminder(s).`);
    } catch {
      setReconcileMessage('Unable to reconcile reminders.');
    }
  };

  const handleSmsSync = async () => {
    if (syncingSms) {
      return;
    }
    setSyncingSms(true);
    try {
      let granted = await smsSync.hasPermission();
      if (!granted) {
        granted = await smsSync.requestPermission();
      }
      if (!granted) {
        setSmsSyncMessage('SMS permission denied. Enable SMS access to sync card alerts.');
        return;
      }
      const result = await smsSync.syncRecentSms(60);
      setSmsSyncMessage(
        `Scanned ${result.scanned} SMS: +${result.spendsAdded} spend(s), ${result.billsMarkedPaid} bill(s) marked paid.`,
      );
    } catch {
      setSmsSyncMessage('Unable to sync credit card SMS.');
    } finally {
      setSyncingSms(false);
    }
  };

  const handleResetVault = () => {
    Alert.alert(
      'Reset Vault',
      'This will permanently delete your encrypted database, wrapped keys, attachments, and scheduled reminders.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Confirm Permanent Reset',
              'There is no cloud backup in the MVP. Are you sure you want to erase MyVault?',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Erase Vault',
                  style: 'destructive',
                  onPress: () => {
                    resetVault().catch(() => {});
                  },
                },
              ],
            );
          },
        },
      ],
    );
  };

  return (
    <ScreenContainer>
      <SectionHeader title="Appearance" />
      <AppCard>
        <Text
          style={[
            theme.typography.body,
            styles.helper,
            { color: theme.colors.textSecondary },
          ]}
        >
          Choose how MyVault adapts to your device theme.
        </Text>
        <View style={styles.optionRow}>
          {THEME_MODES.map(option => (
            <AppButton
              key={option.mode}
              label={option.label}
              variant={mode === option.mode ? 'primary' : 'secondary'}
              onPress={() => setMode(option.mode)}
              style={styles.optionButton}
            />
          ))}
        </View>
      </AppCard>

      <SectionHeader title="Security & Auto-Lock" />
      <AppCard style={styles.securityCard}>
        {biometricSupported ? (
          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text
                style={[
                  theme.typography.bodyStrong,
                  { color: theme.colors.textPrimary },
                ]}
              >
                Biometric Unlock
              </Text>
              <Text
                style={[
                  theme.typography.caption,
                  { color: theme.colors.textSecondary },
                ]}
              >
                Require biometrics or passcode to unlock
              </Text>
            </View>
            <Switch
              value={Boolean(metadata?.biometricEnabled)}
              onValueChange={val => {
                updateBiometricEnabled(val).catch(() => {});
              }}
              accessibilityLabel="Toggle biometric unlock"
            />
          </View>
        ) : null}

        <Text
          style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
        >
          Auto-Lock Inactivity Timeout
        </Text>
        <View style={styles.optionRow}>
          {AUTO_LOCK_OPTIONS.map(option => (
            <AppButton
              key={option.seconds}
              label={option.label}
              variant={
                metadata?.autoLockSeconds === option.seconds
                  ? 'primary'
                  : 'secondary'
              }
              onPress={() => {
                updateAutoLockSeconds(option.seconds).catch(() => {});
              }}
              style={styles.optionButton}
            />
          ))}
        </View>

        <ListRow
          title="Database & Screen Protection"
          subtitle="SQLCipher + AES-256-GCM + Android Keystore + FLAG_SECURE"
          badgeLabel="Active"
          badgeTone="positive"
        />

        <AppButton label="Lock Vault Now" variant="secondary" onPress={lock} />
      </AppCard>

      <SectionHeader title="Notification Preferences" />
      <AppCard style={styles.securityCard}>
        <Text
          style={[theme.typography.bodyStrong, { color: theme.colors.textPrimary }]}
        >
          Default Reminder Offsets
        </Text>
        <View style={styles.chipRow}>
          {REMINDER_OFFSET_PRESETS.map(preset => (
            <AppButton
              key={preset.offsetMinutes}
              label={preset.label}
              variant={
                activeOffsets.includes(preset.offsetMinutes)
                  ? 'primary'
                  : 'secondary'
              }
              onPress={() => toggleDefaultOffset(preset.offsetMinutes)}
              style={styles.chipButton}
            />
          ))}
        </View>

        <AppButton
          label="Reconcile Scheduled Reminders"
          variant="secondary"
          onPress={handleReconcile}
        />
        {reconcileMessage ? (
          <Text
            style={[theme.typography.caption, { color: theme.colors.positive }]}
          >
            {reconcileMessage}
          </Text>
        ) : null}

        <AppButton
          label={syncingSms ? 'Syncing Credit Card SMS...' : 'Credit Card SMS Sync'}
          variant="secondary"
          onPress={() => {
            handleSmsSync().catch(() => {});
          }}
        />
        {smsSyncMessage ? (
          <Text
            style={[theme.typography.caption, { color: theme.colors.positive }]}
          >
            {smsSyncMessage}
          </Text>
        ) : null}

        <AppButton
          label="Open Android Notification Settings"
          variant="secondary"
          onPress={() => {
            reminderUseCases.openSettings().catch(() => {});
          }}
        />
      </AppCard>

      <SectionHeader title="Backup & Restore" />
      <AppCard>
        <ListRow
          title="Encrypted Backup (.mvault)"
          subtitle="Export or restore a password-protected local backup"
          badgeLabel="Offline"
          badgeTone="positive"
          onPress={onOpenBackupRestore}
        />
      </AppCard>

      <SectionHeader title="Danger Zone" />
      <AppCard>
        <AppButton
          label="Reset Vault"
          variant="danger"
          onPress={handleResetVault}
        />
      </AppCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  helper: {
    marginBottom: 12,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  optionButton: {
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
  securityCard: {
    gap: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchText: {
    flex: 1,
    gap: 2,
  },
});
