import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../../core/theme/ThemeProvider';
import { AppButton } from './AppButton';
import { AppCard } from './AppCard';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onActionPress?: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onActionPress,
}: EmptyStateProps) {
  const { theme } = useAppTheme();

  return (
    <AppCard style={styles.card}>
      <View style={styles.content}>
        <Text
          style={[
            theme.typography.titleMedium,
            styles.centered,
            { color: theme.colors.textPrimary },
          ]}
        >
          {title}
        </Text>
        <Text
          style={[
            theme.typography.body,
            styles.centered,
            { color: theme.colors.textSecondary },
          ]}
        >
          {description}
        </Text>
        {actionLabel && onActionPress ? (
          <AppButton
            label={actionLabel}
            onPress={onActionPress}
            style={styles.button}
          />
        ) : null}
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: 28,
  },
  content: {
    alignItems: 'center',
    gap: 8,
  },
  centered: {
    textAlign: 'center',
  },
  button: {
    marginTop: 12,
    minWidth: 180,
  },
});
