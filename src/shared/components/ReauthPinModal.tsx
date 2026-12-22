import React, { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { AppButton } from './AppButton';
import { AppCard } from './AppCard';
import { PasscodeKeypad } from './PasscodeKeypad';

interface ReauthPinModalProps {
  visible: boolean;
  title?: string;
  description?: string;
  onConfirmPin: (pin: string) => Promise<void>;
  onCancel: () => void;
}

export function ReauthPinModal({
  visible,
  title = 'Enter Passcode',
  description = 'Enter your 6-digit passcode to reveal for 15 seconds',
  onConfirmPin,
  onCancel,
}: ReauthPinModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleComplete = async (code: string) => {
    setError(null);
    setChecking(true);
    try {
      await onConfirmPin(code);
      setPin('');
    } catch (e) {
      setPin('');
      setError(e instanceof Error ? e.message : 'Verification failed.');
    } finally {
      setChecking(false);
    }
  };

  const handleClose = () => {
    setPin('');
    setError(null);
    onCancel();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        <AppCard style={styles.card}>
          <PasscodeKeypad
            title={title}
            subtitle={checking ? 'Verifying...' : description}
            value={pin}
            error={error}
            disabled={checking}
            onChange={next => {
              setError(null);
              setPin(next);
            }}
            onComplete={code => {
              handleComplete(code).catch(() => {});
            }}
          />
          <AppButton
            label="Cancel"
            variant="secondary"
            onPress={handleClose}
          />
        </AppCard>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    gap: 12,
  },
});
