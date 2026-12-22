import { NavigationContainer } from '@react-navigation/native';
import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { VaultProvider } from '../app/providers/VaultProvider';
import { ThemeProvider } from '../core/theme/ThemeProvider';
import { DashboardScreen } from '../features/dashboard/presentation/DashboardScreen';

jest.mock('react-native', () => {
  const rn = jest.requireActual('react-native');
  rn.NativeModules.MyVaultSecurity = {
    generateRandomBytes: jest.fn(async () => 'rand'),
    deriveKeyPbkdf2: jest.fn(async () => 'kdf'),
    wrapKeyWithKeystore: jest.fn(async () => 'wrapped'),
    unwrapKeyWithKeystore: jest.fn(async () => 'unwrapped'),
    encryptAesGcm: jest.fn(async () => ({ ciphertext: 'c', nonce: 'n', tag: 't' })),
    decryptAesGcm: jest.fn(async () => 'p'),
    setScreenSecurity: jest.fn(async () => {}),
    isBiometricAvailable: jest.fn(async () => false),
    authenticateBiometric: jest.fn(async () => false),
    setSecurePreference: jest.fn(async () => {}),
    getSecurePreference: jest.fn(async () => null),
    clearSecurePreferences: jest.fn(async () => {}),
  };
  rn.NativeModules.MyVaultNotifications = {
    scheduleNotification: jest.fn(async () => {}),
    cancelNotification: jest.fn(async () => {}),
    areNotificationsEnabled: jest.fn(async () => true),
    requestNotificationPermission: jest.fn(async () => true),
    openNotificationSettings: jest.fn(async () => {}),
  };
  return rn;
});

jest.mock('@op-engineering/op-sqlite', () => ({
  open: jest.fn(() => ({
    execute: jest.fn(async () => ({ rows: [] })),
    transaction: jest.fn(async (fn: (tx: unknown) => Promise<void>) =>
      fn({ execute: jest.fn(async () => ({ rows: [] })) }),
    ),
    close: jest.fn(),
    delete: jest.fn(),
  })),
}));

describe('DashboardScreen', () => {
  it('renders summary tiles and quick actions without sensitive data', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 390, height: 844 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          }}
        >
          <ThemeProvider>
            <VaultProvider>
              <NavigationContainer>
                <DashboardScreen
                  onOpenCards={jest.fn()}
                  onOpenDocuments={jest.fn()}
                  onOpenPayments={jest.fn()}
                  onOpenCalendar={jest.fn()}
                  onOpenReminders={jest.fn()}
                />
              </NavigationContainer>
            </VaultProvider>
          </ThemeProvider>
        </SafeAreaProvider>,
      );
    });

    const textContent = renderer.root
      .findAllByType(Text)
      .map(node => String(node.props.children))
      .join(' ');

    expect(textContent).toContain('MyVault');
    expect(textContent).toContain('Upcoming');
    expect(textContent).toContain('Due Today');
    expect(textContent).toContain('Overdue');
    expect(textContent).toContain('Add Card');
    expect(textContent).toContain('Add Document');
  });
});
