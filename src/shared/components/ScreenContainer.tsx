import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../core/theme/ThemeProvider';

interface ScreenContainerProps {
  children: React.ReactNode;
  scrollable?: boolean;
  includeTopInset?: boolean;
  includeBottomInset?: boolean;
  style?: ViewStyle;
}

export function ScreenContainer({
  children,
  scrollable = true,
  includeTopInset = false,
  includeBottomInset = true,
  style,
}: ScreenContainerProps) {
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();

  const topPadding = includeTopInset ? insets.top : 0;
  const bottomPadding = includeBottomInset ? insets.bottom : 0;

  if (scrollable) {
    return (
      <KeyboardAvoidingView
        style={[
          styles.flex,
          {
            backgroundColor: theme.colors.background,
            paddingTop: topPadding,
          },
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={includeTopInset ? 0 : 88}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            {
              padding: theme.spacing.md,
              paddingBottom: theme.spacing.md + bottomPadding,
              gap: theme.spacing.md,
            },
            style,
          ]}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <View
      style={[
        styles.flex,
        {
          backgroundColor: theme.colors.background,
          paddingTop: topPadding + theme.spacing.md,
          paddingBottom: bottomPadding + theme.spacing.md,
          paddingHorizontal: theme.spacing.md,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
});
