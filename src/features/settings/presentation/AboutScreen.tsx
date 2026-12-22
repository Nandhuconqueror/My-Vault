import React from 'react';
import { Text } from 'react-native';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppCard,
  ListRow,
  ScreenContainer,
  SectionHeader,
} from '../../../shared/components';

export function AboutScreen() {
  const { theme } = useAppTheme();

  return (
    <ScreenContainer>
      <SectionHeader title="About MyVault" />
      <AppCard>
        <ListRow title="Application" subtitle="MyVault" showDivider />
        <ListRow title="Version" subtitle="1.0.0 (Release Candidate)" showDivider />
        <ListRow
          title="Storage Model"
          subtitle="100% offline-first on-device vault"
          badgeLabel="Local"
          badgeTone="positive"
          showDivider
        />
        <ListRow
          title="Encryption"
          subtitle="SQLCipher + AES-256-GCM + Android Keystore"
          badgeLabel="Active"
          badgeTone="positive"
        />
      </AppCard>

      <SectionHeader title="Privacy & Security Notice" />
      <AppCard>
        <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
          MyVault stores your cards, documents, encrypted attachments, payment
          reminders, and personal occasions locally on your device. No cloud
          account, analytics, or remote server is used in the MVP. CVV, PIN,
          OTP, and banking passwords are never collected. Notifications use
          generic text so sensitive details never appear on your lock screen.
        </Text>
      </AppCard>
    </ScreenContainer>
  );
}
