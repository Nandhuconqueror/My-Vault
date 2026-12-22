import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../../core/theme/ThemeProvider';

interface PasscodeKeypadProps {
  title: string;
  subtitle?: string;
  value: string;
  length?: number;
  error?: string | null;
  disabled?: boolean;
  biometricLabel?: string | null;
  onPressBiometric?: () => void;
  onChange: (next: string) => void;
  onComplete: (code: string) => void;
}

interface KeyDef {
  digit: string;
  letters?: string;
}

const KEY_ROWS: KeyDef[][] = [
  [
    { digit: '1' },
    { digit: '2', letters: 'ABC' },
    { digit: '3', letters: 'DEF' },
  ],
  [
    { digit: '4', letters: 'GHI' },
    { digit: '5', letters: 'JKL' },
    { digit: '6', letters: 'MNO' },
  ],
  [
    { digit: '7', letters: 'PQRS' },
    { digit: '8', letters: 'TUV' },
    { digit: '9', letters: 'WXYZ' },
  ],
];

export function PasscodeKeypad({
  title,
  subtitle,
  value,
  length = 6,
  error,
  disabled = false,
  biometricLabel,
  onPressBiometric,
  onChange,
  onComplete,
}: PasscodeKeypadProps) {
  const { theme } = useAppTheme();

  const handleDigit = (digit: string) => {
    if (disabled || value.length >= length) {
      return;
    }
    const next = `${value}${digit}`;
    onChange(next);
    if (next.length === length) {
      onComplete(next);
    }
  };

  const handleDelete = () => {
    if (disabled || value.length === 0) {
      return;
    }
    onChange(value.slice(0, -1));
  };

  const keyBg = theme.isDark
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(15, 23, 42, 0.08)';
  const keyBorder = theme.isDark
    ? 'rgba(255, 255, 255, 0.22)'
    : 'rgba(15, 23, 42, 0.14)';

  const renderKey = (key: KeyDef) => (
    <Pressable
      key={key.digit}
      onPress={() => handleDigit(key.digit)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`Digit ${key.digit}`}
      style={({ pressed }) => [
        styles.keyCircle,
        {
          backgroundColor: keyBg,
          borderColor: keyBorder,
          opacity: pressed ? 0.55 : 1,
          transform: [{ scale: pressed ? 0.94 : 1 }],
        },
      ]}
    >
      <Text style={[styles.keyDigit, { color: theme.colors.textPrimary }]}>
        {key.digit}
      </Text>
      {key.letters ? (
        <Text
          style={[styles.keyLetters, { color: theme.colors.textSecondary }]}
        >
          {key.letters}
        </Text>
      ) : null}
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <Text
        style={[theme.typography.titleMedium, { color: theme.colors.textPrimary }]}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text
          style={[
            theme.typography.caption,
            styles.subtitle,
            { color: theme.colors.textSecondary },
          ]}
        >
          {subtitle}
        </Text>
      ) : null}

      <View style={styles.dotsRow} accessibilityLabel="Passcode dots">
        {Array.from({ length }).map((_, idx) => {
          const filled = idx < value.length;
          return (
            <View
              key={idx}
              style={[
                styles.dot,
                {
                  borderColor: theme.colors.textPrimary,
                  backgroundColor: filled
                    ? theme.colors.textPrimary
                    : 'transparent',
                },
              ]}
            />
          );
        })}
      </View>

      {error ? (
        <Text
          accessibilityRole="alert"
          style={[
            theme.typography.bodyStrong,
            styles.errorText,
            { color: theme.colors.danger },
          ]}
        >
          {error}
        </Text>
      ) : (
        <View style={styles.errorSpacer} />
      )}

      <View style={styles.pad}>
        {KEY_ROWS.map((row, rowIdx) => (
          <View key={rowIdx} style={styles.row}>
            {row.map(renderKey)}
          </View>
        ))}

        <View style={styles.row}>
          <View style={styles.sideSlot}>
            {biometricLabel && onPressBiometric ? (
              <Pressable
                onPress={onPressBiometric}
                disabled={disabled}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={biometricLabel}
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <Text
                  style={[
                    theme.typography.bodyStrong,
                    { color: theme.colors.primary },
                  ]}
                >
                  {biometricLabel}
                </Text>
              </Pressable>
            ) : null}
          </View>

          {renderKey({ digit: '0' })}

          <View style={styles.sideSlot}>
            {value.length > 0 ? (
              <Pressable
                onPress={handleDelete}
                disabled={disabled}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Delete digit"
                style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
              >
                <Text
                  style={[
                    theme.typography.bodyStrong,
                    { color: theme.colors.textPrimary },
                  ]}
                >
                  Delete
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  subtitle: {
    textAlign: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 16,
    marginVertical: 14,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.8,
  },
  errorText: {
    textAlign: 'center',
    minHeight: 22,
  },
  errorSpacer: {
    minHeight: 22,
  },
  pad: {
    gap: 16,
    marginTop: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  keyCircle: {
    width: 74,
    height: 74,
    borderRadius: 37,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyDigit: {
    fontSize: 28,
    fontWeight: '400',
    lineHeight: 32,
  },
  keyLetters: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1.4,
    marginTop: 1,
  },
  sideSlot: {
    width: 74,
    height: 74,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
