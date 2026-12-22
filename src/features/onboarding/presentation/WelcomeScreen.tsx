import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  ListRow,
  ScreenContainer,
  StatusBadge,
} from '../../../shared/components';

interface WelcomeScreenProps {
  onGetStarted: () => void;
}

export function WelcomeScreen({ onGetStarted }: WelcomeScreenProps) {
  const { theme } = useAppTheme();

  return (
    <ScreenContainer includeTopInset>
      <View style={styles.hero}>
        <StatusBadge label="Offline Personal Vault" tone="positive" />
        <Text
          style={[
            theme.typography.titleLarge,
            styles.title,
            { color: theme.colors.textPrimary },
          ]}
        >
          Welcome to MyVault
        </Text>
        <Text
          style={[theme.typography.body, { color: theme.colors.textSecondary }]}
        >
          Organize your payment cards, identity documents, payment due dates,
          and personal occasions securely on your device.
        </Text>
      </View>

      <AppCard>
        <ListRow
          title="Encrypted On-Device Storage"
          subtitle="SQLCipher database + AES-256-GCM field encryption protected by Android Keystore"
          showDivider
        />
        <ListRow
          title="No Cloud or Server Dependency"
          subtitle="Your data stays on this phone. Uninstalling removes local data."
          showDivider
        />
        <ListRow
          title="No CVV, PIN, or OTP Storage"
          subtitle="MyVault never collects banking passwords or card security codes."
        />
      </AppCard>

      <AppButton label="Create Vault" onPress={onGetStarted} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: 8,
    marginTop: 12,
  },
  title: {
    marginTop: 4,
  },
});
