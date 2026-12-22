import React, { useEffect, useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  DarkTheme,
  DefaultTheme,
  InitialState,
  NavigationContainer,
  useNavigation,
} from '@react-navigation/native';
import {
  NativeStackNavigationProp,
  NativeStackScreenProps,
  createNativeStackNavigator,
} from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../core/theme/ThemeProvider';
import { AddEditEventScreen } from '../../features/calendar/presentation/AddEditEventScreen';
import { CalendarScreen } from '../../features/calendar/presentation/CalendarScreen';
import { EventDetailScreen } from '../../features/calendar/presentation/EventDetailScreen';
import { AddEditCardScreen } from '../../features/cards/presentation/AddEditCardScreen';
import { CardDetailScreen } from '../../features/cards/presentation/CardDetailScreen';
import { CardListScreen } from '../../features/cards/presentation/CardListScreen';
import { DashboardScreen } from '../../features/dashboard/presentation/DashboardScreen';
import { AddEditDocumentScreen } from '../../features/documents/presentation/AddEditDocumentScreen';
import { DocumentDetailScreen } from '../../features/documents/presentation/DocumentDetailScreen';
import { DocumentListScreen } from '../../features/documents/presentation/DocumentListScreen';
import { CreateVaultScreen } from '../../features/onboarding/presentation/CreateVaultScreen';
import { SplashScreen } from '../../features/onboarding/presentation/SplashScreen';
import { UnlockScreen } from '../../features/onboarding/presentation/UnlockScreen';
import { WelcomeScreen } from '../../features/onboarding/presentation/WelcomeScreen';
import { AddEditPaymentScreen } from '../../features/payments/presentation/AddEditPaymentScreen';
import { PaymentDetailScreen } from '../../features/payments/presentation/PaymentDetailScreen';
import { PaymentsScreen } from '../../features/payments/presentation/PaymentsScreen';
import { ReminderCentreScreen } from '../../features/reminders/presentation/ReminderCentreScreen';
import { AboutScreen } from '../../features/settings/presentation/AboutScreen';
import { AddDocumentUploadScreen } from '../../features/settings/presentation/AddDocumentUploadScreen';
import { BackupRestoreScreen } from '../../features/settings/presentation/BackupRestoreScreen';
import { DocumentUploadsScreen } from '../../features/settings/presentation/DocumentUploadsScreen';
import { ProfileScreen } from '../../features/settings/presentation/ProfileScreen';
import { SettingsScreen } from '../../features/settings/presentation/SettingsScreen';
import { useVault } from '../providers/VaultProvider';
import { AnimatedTabButton, TabBarIcon } from './TabBarIcon';
import { MainTabParamList, RootStackParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function makeTabBarIcon(routeName: keyof MainTabParamList) {
  return ({ color, focused }: { color: string; focused: boolean }) => (
    <TabBarIcon routeName={routeName} color={color} focused={focused} />
  );
}

const renderTabButton = (props: React.ComponentProps<typeof AnimatedTabButton>) => (
  <AnimatedTabButton {...props} />
);

function DashboardTab() {
  const stackNav =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <DashboardScreen
      onOpenCards={() => stackNav.navigate('AddEditCard')}
      onOpenDocuments={() => stackNav.navigate('AddEditDocument')}
      onOpenCalendar={() => stackNav.navigate('AddEditEvent')}
      onOpenPayments={() => stackNav.navigate('AddEditPayment')}
      onOpenReminders={() => stackNav.navigate('Reminders')}
    />
  );
}

function CalendarTab() {
  const stackNav =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <CalendarScreen
      onAddEvent={initialDate =>
        stackNav.navigate('AddEditEvent', { initialDate })
      }
      onSelectEvent={eventId => stackNav.navigate('EventDetail', { eventId })}
      onSelectPaymentOccurrence={occurrenceId =>
        stackNav.navigate('PaymentDetail', { occurrenceId })
      }
    />
  );
}

function AddEditEventRoute({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'AddEditEvent'>) {
  return (
    <AddEditEventScreen
      eventId={route.params?.eventId}
      initialDate={route.params?.initialDate}
      onSaved={() => navigation.goBack()}
    />
  );
}

function EventDetailRoute({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'EventDetail'>) {
  return (
    <EventDetailScreen
      eventId={route.params.eventId}
      onEdit={id => navigation.navigate('AddEditEvent', { eventId: id })}
      onDeleted={() => navigation.goBack()}
    />
  );
}

function PaymentsRoute({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Payments'>) {
  return (
    <PaymentsScreen
      onAddPayment={() => navigation.navigate('AddEditPayment')}
      onSelectOccurrence={occurrenceId =>
        navigation.navigate('PaymentDetail', { occurrenceId })
      }
    />
  );
}

function AddEditPaymentRoute({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'AddEditPayment'>) {
  return (
    <AddEditPaymentScreen
      occurrenceId={route.params?.occurrenceId}
      onSaved={() => navigation.goBack()}
    />
  );
}

function PaymentDetailRoute({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'PaymentDetail'>) {
  return (
    <PaymentDetailScreen
      occurrenceId={route.params.occurrenceId}
      onEdit={id => navigation.navigate('AddEditPayment', { occurrenceId: id })}
      onDone={() => navigation.goBack()}
    />
  );
}

function RemindersRoute({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Reminders'>) {
  return (
    <ReminderCentreScreen
      onOpenPaymentOccurrence={occurrenceId =>
        navigation.navigate('PaymentDetail', { occurrenceId })
      }
      onOpenCalendarEvent={eventId =>
        navigation.navigate('EventDetail', { eventId })
      }
    />
  );
}

function DocumentsTab() {
  const stackNav =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <DocumentListScreen
      onAddDocument={() => stackNav.navigate('AddEditDocument')}
      onSelectDocument={documentId =>
        stackNav.navigate('DocumentDetail', { documentId })
      }
    />
  );
}

function AddEditDocumentRoute({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'AddEditDocument'>) {
  return (
    <AddEditDocumentScreen
      documentId={route.params?.documentId}
      onSaved={() => navigation.goBack()}
    />
  );
}

function DocumentDetailRoute({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'DocumentDetail'>) {
  return (
    <DocumentDetailScreen
      documentId={route.params.documentId}
      onEdit={id => navigation.navigate('AddEditDocument', { documentId: id })}
      onDeleted={() => navigation.goBack()}
    />
  );
}

function CardsTab() {
  const stackNav =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <CardListScreen
      onAddCard={() => stackNav.navigate('AddEditCard')}
      onSelectCard={cardId => stackNav.navigate('CardDetail', { cardId })}
    />
  );
}

function AddEditCardRoute({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'AddEditCard'>) {
  return (
    <AddEditCardScreen
      cardId={route.params?.cardId}
      onSaved={() => navigation.goBack()}
    />
  );
}

function CardDetailRoute({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'CardDetail'>) {
  return (
    <CardDetailScreen
      cardId={route.params.cardId}
      onEdit={id => navigation.navigate('AddEditCard', { cardId: id })}
      onDeleted={() => navigation.goBack()}
    />
  );
}

function SettingsRoute({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Settings'>) {
  return (
    <SettingsScreen
      onOpenBackupRestore={() => navigation.navigate('BackupRestore')}
    />
  );
}

function DocumentUploadsRoute({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'DocumentUploads'>) {
  return (
    <DocumentUploadsScreen
      onAddNew={() => navigation.navigate('AddDocumentUpload')}
      onEditUpload={uploadId =>
        navigation.navigate('AddDocumentUpload', { uploadId })
      }
    />
  );
}

function AddDocumentUploadRoute({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'AddDocumentUpload'>) {
  return (
    <AddDocumentUploadScreen
      uploadId={route.params?.uploadId}
      onSaved={() => navigation.goBack()}
    />
  );
}

function ProfileTab() {
  const stackNav =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <ProfileScreen
      onOpenPayments={() => stackNav.navigate('Payments')}
      onOpenReminders={() => stackNav.navigate('Reminders')}
      onOpenDocumentUploads={() => stackNav.navigate('DocumentUploads')}
      onOpenSettings={() => stackNav.navigate('Settings')}
      onOpenAbout={() => stackNav.navigate('About')}
    />
  );
}

function MainTabs() {
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: true,
        headerStyle: { backgroundColor: theme.colors.background },
        headerTintColor: theme.colors.textPrimary,
        headerTitleStyle: { fontWeight: '700', fontSize: 19 },
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: theme.colors.tabBarBackground,
          borderTopColor: theme.colors.border,
          borderTopWidth: 1,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          height: 70 + insets.bottom,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 10),
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: theme.isDark ? 0.3 : 0.07,
          shadowRadius: 12,
          elevation: 14,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 2,
        },
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.tabBarInactive,
        tabBarIcon: makeTabBarIcon(route.name),
        tabBarButton: renderTabButton,
      })}
    >
      <Tab.Screen
        name="Home"
        component={DashboardTab}
        options={{ headerShown: false }}
      />
      <Tab.Screen name="Cards" component={CardsTab} />
      <Tab.Screen name="Documents" component={DocumentsTab} />
      <Tab.Screen name="Calendar" component={CalendarTab} />
      <Tab.Screen name="Profile" component={ProfileTab} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { theme } = useAppTheme();
  const { status, recordActivity } = useVault();
  const [onboardingStep, setOnboardingStep] = useState<'welcome' | 'create'>(
    'welcome',
  );
  const [savedNavState, setSavedNavState] = useState<InitialState | undefined>(
    undefined,
  );
  const [navReady, setNavReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    import('../../core/crypto/nativeSecurityBridge')
      .then(({ getNativeSecurity }) =>
        getNativeSecurity().getSecurePreference('myvault_nav_state_v1'),
      )
      .then(raw => {
        if (mounted && raw) {
          setSavedNavState(JSON.parse(raw) as InitialState);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) {
          setNavReady(true);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (status === 'loading' || !navReady) {
    return <SplashScreen />;
  }

  if (status === 'uninitialized') {
    return onboardingStep === 'welcome' ? (
      <WelcomeScreen onGetStarted={() => setOnboardingStep('create')} />
    ) : (
      <CreateVaultScreen onBack={() => setOnboardingStep('welcome')} />
    );
  }

  if (status === 'locked') {
    return <UnlockScreen />;
  }

  const navigationTheme = theme.isDark
    ? {
        ...DarkTheme,
        colors: {
          ...DarkTheme.colors,
          primary: theme.colors.primary,
          background: theme.colors.background,
          card: theme.colors.surface,
          text: theme.colors.textPrimary,
          border: theme.colors.border,
        },
      }
    : {
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          primary: theme.colors.primary,
          background: theme.colors.background,
          card: theme.colors.surface,
          text: theme.colors.textPrimary,
          border: theme.colors.border,
        },
      };

  return (
    <View
      style={styles.flex}
      onTouchStart={recordActivity}
    >
      <StatusBar barStyle={theme.isDark ? 'light-content' : 'dark-content'} />
      <NavigationContainer
        theme={navigationTheme}
        initialState={savedNavState}
        onStateChange={state => {
          recordActivity();
          if (state) {
            setSavedNavState(state);
            import('../../core/crypto/nativeSecurityBridge')
              .then(({ getNativeSecurity }) =>
                getNativeSecurity().setSecurePreference(
                  'myvault_nav_state_v1',
                  JSON.stringify(state),
                ),
              )
              .catch(() => {});
          }
        }}
      >
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: theme.colors.background },
            headerTintColor: theme.colors.textPrimary,
            headerTitleStyle: { fontWeight: '700', fontSize: 18 },
            headerShadowVisible: false,
          }}
        >
          <Stack.Screen
            name="MainTabs"
            component={MainTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="AddEditCard"
            component={AddEditCardRoute}
            options={({ route }) => ({
              title: route.params?.cardId ? 'Edit Card' : 'Add Card',
            })}
          />
          <Stack.Screen
            name="CardDetail"
            component={CardDetailRoute}
            options={{ title: 'Card Details' }}
          />
          <Stack.Screen
            name="AddEditDocument"
            component={AddEditDocumentRoute}
            options={({ route }) => ({
              title: route.params?.documentId ? 'Edit Document' : 'Add Document',
            })}
          />
          <Stack.Screen
            name="DocumentDetail"
            component={DocumentDetailRoute}
            options={{ title: 'Document Details' }}
          />
          <Stack.Screen name="Payments" component={PaymentsRoute} />
          <Stack.Screen
            name="AddEditPayment"
            component={AddEditPaymentRoute}
            options={({ route }) => ({
              title: route.params?.occurrenceId
                ? 'Edit Payment'
                : 'Add Payment',
            })}
          />
          <Stack.Screen
            name="PaymentDetail"
            component={PaymentDetailRoute}
            options={{ title: 'Payment Details' }}
          />
          <Stack.Screen
            name="AddEditEvent"
            component={AddEditEventRoute}
            options={({ route }) => ({
              title: route.params?.eventId ? 'Edit Event' : 'Add Event',
            })}
          />
          <Stack.Screen
            name="EventDetail"
            component={EventDetailRoute}
            options={{ title: 'Event Details' }}
          />
          <Stack.Screen
            name="Reminders"
            component={RemindersRoute}
            options={{ title: 'Reminder Centre' }}
          />
          <Stack.Screen name="Settings" component={SettingsRoute} />
          <Stack.Screen
            name="BackupRestore"
            component={BackupRestoreScreen}
            options={{ title: 'Backup & Restore' }}
          />
          <Stack.Screen
            name="DocumentUploads"
            component={DocumentUploadsRoute}
            options={{ title: 'Document Uploads' }}
          />
          <Stack.Screen
            name="AddDocumentUpload"
            component={AddDocumentUploadRoute}
            options={({ route }) => ({
              title: route.params?.uploadId
                ? 'Edit Document Upload'
                : 'Add Document Upload',
            })}
          />
          <Stack.Screen
            name="About"
            component={AboutScreen}
            options={{ title: 'About & Privacy' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
