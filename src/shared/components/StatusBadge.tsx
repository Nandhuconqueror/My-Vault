import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../../core/theme/ThemeProvider';

export type StatusTone = 'neutral' | 'positive' | 'warning' | 'danger';

interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
}

export function StatusBadge({ label, tone = 'neutral' }: StatusBadgeProps) {
  const { theme } = useAppTheme();

  const palette = {
    neutral: { bg: theme.colors.primarySoft, fg: theme.colors.textPrimary },
    positive: { bg: theme.colors.positiveSoft, fg: theme.colors.positive },
    warning: { bg: theme.colors.warningSoft, fg: theme.colors.warning },
    danger: { bg: theme.colors.dangerSoft, fg: theme.colors.danger },
  }[tone];

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderRadius: theme.radius.pill },
      ]}
    >
      <Text style={[theme.typography.caption, { color: palette.fg }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
});
