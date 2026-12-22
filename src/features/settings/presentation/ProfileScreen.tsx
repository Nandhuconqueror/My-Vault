import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useVault } from '../../../app/providers/VaultProvider';
import { useAppTheme } from '../../../core/theme/ThemeProvider';
import {
  AppButton,
  AppCard,
  ListRow,
  ScreenContainer,
  SectionHeader,
} from '../../../shared/components';

interface ProfileScreenProps {
  onOpenPayments: () => void;
  onOpenReminders: () => void;
  onOpenDocumentUploads: () => void;
  onOpenSettings: () => void;
  onOpenAbout: () => void;
}

export function ProfileScreen({
  onOpenPayments,
  onOpenReminders,
  onOpenDocumentUploads,
  onOpenSettings,
  onOpenAbout,
}: ProfileScreenProps) {
  const { theme } = useAppTheme();
  const { profilePhotoUri, pickAndSaveProfilePhoto, removeProfilePhoto } =
    useVault();

  return (
    <ScreenContainer includeBottomInset={false}>
      <SectionHeader title="Profile" />

      <AppCard style={styles.profileCard}>
        <View style={styles.avatarRow}>
          {profilePhotoUri ? (
            <Image
              source={{ uri: profilePhotoUri }}
              style={[
                styles.avatarImage,
                { borderColor: theme.colors.primary },
              ]}
            />
          ) : (
            <View
              style={[
                styles.defaultAvatar,
                {
                  backgroundColor: theme.colors.surfaceElevated,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.avatarHead,
                  { backgroundColor: theme.colors.textSecondary },
                ]}
              />
              <View
                style={[
                  styles.avatarBody,
                  { backgroundColor: theme.colors.textSecondary },
                ]}
              />
            </View>
          )}
          <View style={styles.profileInfo}>
            <Text
              style={[
                theme.typography.titleMedium,
                { color: theme.colors.textPrimary },
              ]}
            >
              MyVault Profile
            </Text>
            <Text
              style={[
                theme.typography.caption,
                { color: theme.colors.textSecondary },
              ]}
            >
              {profilePhotoUri
                ? 'Photo is shown on all saved document cards'
                : 'Upload a photo to display on your document cards'}
            </Text>
          </View>
        </View>

        <View style={styles.buttonRow}>
          <AppButton
            label={profilePhotoUri ? 'Change Photo' : 'Upload Photo'}
            onPress={() => {
              pickAndSaveProfilePhoto().catch(() => {});
            }}
            style={styles.flex}
          />
          {profilePhotoUri ? (
            <AppButton
              label="Remove"
              variant="secondary"
              onPress={() => {
                removeProfilePhoto().catch(() => {});
              }}
              style={styles.flex}
            />
          ) : null}
        </View>
      </AppCard>

      <SectionHeader title="Vault Menu" />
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
          title="Document Uploads"
          subtitle="Upload & view private files (e.g. Insurance)"
          onPress={onOpenDocumentUploads}
          showDivider
        />
        <ListRow
          title="Settings"
          subtitle="Theme, security, auto-lock & .mvault backup"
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

const styles = StyleSheet.create({
  profileCard: {
    gap: 14,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarImage: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
  },
  defaultAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1.5,
    justifyContent: 'flex-end',
    alignItems: 'center',
    overflow: 'hidden',
    paddingBottom: 4,
  },
  avatarHead: {
    width: 24,
    height: 24,
    borderRadius: 12,
    marginBottom: 4,
  },
  avatarBody: {
    width: 44,
    height: 24,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  profileInfo: {
    flex: 1,
    gap: 4,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flex: {
    flex: 1,
  },
});
