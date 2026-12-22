import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useVault } from '../../../app/providers/VaultProvider';
import {
  PasscodeKeypad,
  ScreenContainer,
  StatusBadge,
} from '../../../shared/components';

export function UnlockScreen() {
  const {
    metadata,
    biometricSupported,
    biometricType,
    unlockWithPasscode,
    unlockWithBiometric,
  } = useVault();

  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const autoPromptedRef = useRef(false);

  const canUseBiometric = Boolean(
    biometricSupported && metadata?.biometricEnabled,
  );

  const biometricLabel =
    biometricType === 'face'
      ? 'Face ID'
      : biometricType === 'fingerprint'
        ? 'Touch ID'
        : 'Biometrics';

  const handleBiometricUnlock = useCallback(async () => {
    setError(null);
    setUnlocking(true);
    try {
      await unlockWithBiometric();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Biometric authentication failed.',
      );
    } finally {
      setUnlocking(false);
    }
  }, [unlockWithBiometric]);

  useEffect(() => {
    if (canUseBiometric && !autoPromptedRef.current) {
      autoPromptedRef.current = true;
      handleBiometricUnlock().catch(() => {});
    }
  }, [canUseBiometric, handleBiometricUnlock]);

  const handleCompletePasscode = async (code: string) => {
    setError(null);
    setUnlocking(true);
    try {
      await unlockWithPasscode(code);
      setPasscode('');
    } catch (e) {
      setPasscode('');
      setError(e instanceof Error ? e.message : 'Incorrect passcode.');
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <ScreenContainer includeTopInset scrollable={false}>
      <View style={styles.wrapper}>
        <View style={styles.badgeWrap}>
          <StatusBadge label="MyVault Locked" tone="neutral" />
        </View>
        <PasscodeKeypad
          title="Enter Passcode"
          subtitle={
            unlocking
              ? 'Verifying...'
              : 'Enter your 6-digit passcode to unlock'
          }
          value={passcode}
          error={error}
          disabled={unlocking}
          biometricLabel={canUseBiometric ? biometricLabel : null}
          onPressBiometric={canUseBiometric ? handleBiometricUnlock : undefined}
          onChange={next => {
            setError(null);
            setPasscode(next);
          }}
          onComplete={code => {
            handleCompletePasscode(code).catch(() => {});
          }}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  badgeWrap: {
    alignItems: 'center',
  },
});
