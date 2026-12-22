import React, { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { useVault } from '../../../app/providers/VaultProvider';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppCard,
  PasscodeKeypad,
  ScreenContainer,
  SectionHeader,
} from '../../../shared/components';

interface CreateVaultScreenProps {
  onBack: () => void;
}

export function CreateVaultScreen({ onBack }: CreateVaultScreenProps) {
  const { theme } = useAppTheme();
  const { biometricSupported, biometricType, createVault } = useVault();

  const [step, setStep] = useState<'create' | 'confirm'>('create');
  const [firstPin, setFirstPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [enableBiometric, setEnableBiometric] = useState(biometricSupported);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const biometricTitle =
    biometricType === 'face'
      ? 'Enable Face ID Unlock'
      : biometricType === 'fingerprint'
        ? 'Enable Fingerprint Unlock'
        : 'Enable Biometric Unlock';

  const handleFirstComplete = (code: string) => {
    setError(null);
    setFirstPin(code);
    setConfirmPin('');
    setStep('confirm');
  };

  const handleConfirmComplete = async (code: string) => {
    if (code !== firstPin) {
      setConfirmPin('');
      setError('Passcodes did not match. Try again.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await createVault(code, biometricSupported && enableBiometric);
    } catch (e) {
      setConfirmPin('');
      setError(e instanceof Error ? e.message : 'Failed to create vault.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer includeTopInset>
      <SectionHeader
        title="Setup MyVault"
        actionLabel={step === 'confirm' ? 'Change PIN' : 'Back'}
        onActionPress={
          step === 'confirm'
            ? () => {
                setStep('create');
                setFirstPin('');
                setConfirmPin('');
                setError(null);
              }
            : onBack
        }
      />

      {biometricSupported ? (
        <AppCard>
          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text
                style={[
                  theme.typography.bodyStrong,
                  { color: theme.colors.textPrimary },
                ]}
              >
                {biometricTitle}
              </Text>
              <Text
                style={[
                  theme.typography.caption,
                  { color: theme.colors.textSecondary },
                ]}
              >
                Unlock faster using device biometrics
              </Text>
            </View>
            <Switch
              value={enableBiometric}
              onValueChange={setEnableBiometric}
              accessibilityLabel={biometricTitle}
            />
          </View>
        </AppCard>
      ) : null}

      <View style={styles.keypadWrap}>
        {step === 'create' ? (
          <PasscodeKeypad
            title="Create 6-Digit Passcode"
            subtitle="Required for all new vaults. No cloud recovery exists."
            value={firstPin}
            error={error}
            disabled={submitting}
            onChange={next => {
              setError(null);
              setFirstPin(next);
            }}
            onComplete={handleFirstComplete}
          />
        ) : (
          <PasscodeKeypad
            title="Confirm Passcode"
            subtitle={
              submitting
                ? 'Securing your vault...'
                : 'Re-enter your 6-digit passcode'
            }
            value={confirmPin}
            error={error}
            disabled={submitting}
            onChange={next => {
              setError(null);
              setConfirmPin(next);
            }}
            onComplete={code => {
              handleConfirmComplete(code).catch(() => {});
            }}
          />
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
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
  keypadWrap: {
    paddingVertical: 12,
    alignItems: 'center',
  },
});
