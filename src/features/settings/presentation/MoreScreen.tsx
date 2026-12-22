import React from 'react';
import {
  AppCard,
  ListRow,
  ScreenContainer,
  SectionHeader,
} from '../../../shared/components';

interface MoreScreenProps {
  onOpenPayments: () => void;
  onOpenReminders: () => void;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
}

export function MoreScreen({
  onOpenPayments,
  onOpenReminders,
  onOpenSettings,
  onOpenAbout,
}: MoreScreenProps) {
  return (
    <ScreenContainer includeBottomInset={false}>
      <SectionHeader title="More" />
      <AppCard>
        <ListRow
          title="Payments"
          subtitle="Bills, EMIs, insurance & due dates"
          onPress={onOpenPayments}
          showDivider
        />
        <ListRow
          title="Reminder Centre"
          subtitle="Upcoming, due & overdue alerts"
          onPress={onOpenReminders}
          showDivider
        />
        <ListRow
          title="Settings"
          subtitle="Theme, security & auto-lock"
          onPress={onOpenSettings}
          showDivider
        />
        <ListRow
          title="About & Privacy"
          subtitle="Offline storage & app version"
          onPress={onOpenAbout}
        />
      </AppCard>
    </ScreenContainer>
  );
}
