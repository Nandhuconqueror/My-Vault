import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { VaultMetadata } from '../../core/secure-storage/vaultMetadataStore';
import { VaultService } from '../../core/secure-storage/vaultService';
import { SqliteReminderRepository } from '../../features/reminders/data/repositories/SqliteReminderRepository';

export type VaultStatus = 'loading' | 'uninitialized' | 'locked' | 'unlocked';

interface VaultContextValue {
  status: VaultStatus;
  metadata: VaultMetadata | null;
  biometricSupported: boolean;
  biometricType: 'face' | 'fingerprint' | 'biometric' | 'none';
  profilePhotoUri: string | null;
  vaultService: VaultService;
  createVault: (passcode: string, enableBiometric: boolean) => Promise<void>;
  unlockWithPasscode: (passcode: string) => Promise<void>;
  unlockWithBiometric: () => Promise<void>;
  lock: () => void;
  updateAutoLockSeconds: (seconds: number) => Promise<void>;
  updateBiometricEnabled: (enabled: boolean) => Promise<void>;
  updateDefaultReminderOffsets: (offsets: number[]) => Promise<void>;
  pickAndSaveProfilePhoto: () => Promise<void>;
  removeProfilePhoto: () => Promise<void>;
  runWithoutBackgroundLock: <T>(fn: () => Promise<T>) => Promise<T>;
  resetVault: () => Promise<void>;
  recordActivity: () => void;
}

const VaultContext = createContext<VaultContextValue | null>(null);

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const serviceRef = useRef<VaultService | null>(null);
  if (!serviceRef.current) {
    serviceRef.current = new VaultService();
  }
  const service = serviceRef.current;

  const [status, setStatus] = useState<VaultStatus>('loading');
  const [metadata, setMetadata] = useState<VaultMetadata | null>(null);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricType, setBiometricType] = useState<
    'face' | 'fingerprint' | 'biometric' | 'none'
  >('none');
  const [profilePhotoUri, setProfilePhotoUri] = useState<string | null>(null);
  const inactivityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressBackgroundLockRef = useRef(false);

  const clearInactivityTimer = useCallback(() => {
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
      inactivityTimerRef.current = null;
    }
  }, []);

  const lock = useCallback(() => {
    clearInactivityTimer();
    service.lock();
    setStatus(prev => (prev === 'uninitialized' ? prev : 'locked'));
  }, [clearInactivityTimer, service]);

  const scheduleAutoLock = useCallback(
    (seconds: number) => {
      clearInactivityTimer();
      if (seconds <= 0) {
        return;
      }
      inactivityTimerRef.current = setTimeout(() => {
        lock();
      }, seconds * 1000);
    },
    [clearInactivityTimer, lock],
  );

  const recordActivity = useCallback(() => {
    if (status === 'unlocked' && metadata) {
      scheduleAutoLock(metadata.autoLockSeconds);
    }
  }, [metadata, scheduleAutoLock, status]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [exists, bioAvailable, bioType] = await Promise.all([
          service.hasVault(),
          service.isBiometricSupported(),
          service.getBiometricType(),
          new Promise<void>(resolve => {
            setTimeout(() => resolve(), 1300);
          }),
        ]);
        if (!mounted) {
          return;
        }
        setBiometricSupported(bioAvailable);
        setBiometricType(bioType);
        setMetadata(service.getMetadata());
        const savedPhoto = await (
          await import('../../core/crypto/nativeSecurityBridge')
        )
          .getNativeSecurity()
          .getSecurePreference('myvault_profile_photo_v1')
          .catch(() => null);
        if (mounted && savedPhoto) {
          setProfilePhotoUri(savedPhoto);
        }
        setStatus(exists ? 'locked' : 'uninitialized');
      } catch {
        if (mounted) {
          setStatus('uninitialized');
        }
      }
    })();

    return () => {
      mounted = false;
      clearInactivityTimer();
    };
  }, [clearInactivityTimer, service]);

  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        if (
          (nextState === 'background' || nextState === 'inactive') &&
          status === 'unlocked' &&
          !suppressBackgroundLockRef.current
        ) {
          lock();
        }
      },
    );
    return () => subscription.remove();
  }, [lock, status]);

  const createVault = useCallback(
    async (passcode: string, enableBiometric: boolean) => {
      const created = await service.createVault(passcode, enableBiometric);
      setMetadata(created);
      setStatus('unlocked');
      scheduleAutoLock(created.autoLockSeconds);
    },
    [scheduleAutoLock, service],
  );

  const unlockWithPasscode = useCallback(
    async (passcode: string) => {
      const updated = await service.unlockWithPasscode(passcode);
      setMetadata(updated);
      setStatus('unlocked');
      scheduleAutoLock(updated.autoLockSeconds);
      new SqliteReminderRepository(service).reconcileAll().catch(() => {});
    },
    [scheduleAutoLock, service],
  );

  const unlockWithBiometric = useCallback(async () => {
    const updated = await service.unlockWithBiometric();
    setMetadata(updated);
    setStatus('unlocked');
    scheduleAutoLock(updated.autoLockSeconds);
    new SqliteReminderRepository(service).reconcileAll().catch(() => {});
  }, [scheduleAutoLock, service]);

  const updateAutoLockSeconds = useCallback(
    async (seconds: number) => {
      const updated = await service.updateAutoLockSeconds(seconds);
      setMetadata(updated);
      if (status === 'unlocked') {
        scheduleAutoLock(updated.autoLockSeconds);
      }
    },
    [scheduleAutoLock, service, status],
  );

  const updateBiometricEnabled = useCallback(
    async (enabled: boolean) => {
      const updated = await service.updateBiometricEnabled(enabled);
      setMetadata(updated);
    },
    [service],
  );

  const updateDefaultReminderOffsets = useCallback(
    async (offsets: number[]) => {
      const updated = await service.updateDefaultReminderOffsets(offsets);
      setMetadata(updated);
    },
    [service],
  );

  const runWithoutBackgroundLock = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T> => {
      suppressBackgroundLockRef.current = true;
      clearInactivityTimer();
      try {
        return await fn();
      } finally {
        suppressBackgroundLockRef.current = false;
        if (metadata) {
          scheduleAutoLock(metadata.autoLockSeconds);
        }
      }
    },
    [clearInactivityTimer, metadata, scheduleAutoLock],
  );

  const pickAndSaveProfilePhoto = useCallback(async () => {
    await runWithoutBackgroundLock(async () => {
      const { getNativeSecurity } = await import(
        '../../core/crypto/nativeSecurityBridge'
      );
      const security = getNativeSecurity();
      const dataUri = await security.pickProfilePhotoDataUri?.();
      if (dataUri) {
        await security.setSecurePreference('myvault_profile_photo_v1', dataUri);
        setProfilePhotoUri(dataUri);
      }
    });
  }, [runWithoutBackgroundLock]);

  const removeProfilePhoto = useCallback(async () => {
    const { getNativeSecurity } = await import(
      '../../core/crypto/nativeSecurityBridge'
    );
    const security = getNativeSecurity();
    await security.setSecurePreference('myvault_profile_photo_v1', '');
    setProfilePhotoUri(null);
  }, []);

  const resetVault = useCallback(async () => {
    clearInactivityTimer();
    try {
      const remRepo = new SqliteReminderRepository(service);
      const allReminders = await remRepo.listAll();
      for (const rem of allReminders) {
        await remRepo.dismissReminder(rem.id);
      }
    } catch {
      // Proceed with reset even if DB is already closed/empty.
    }
    await service.resetVault();
    setMetadata(null);
    setProfilePhotoUri(null);
    setStatus('uninitialized');
  }, [clearInactivityTimer, service]);

  const value = useMemo<VaultContextValue>(
    () => ({
      status,
      metadata,
      biometricSupported,
      biometricType,
      profilePhotoUri,
      vaultService: service,
      createVault,
      unlockWithPasscode,
      unlockWithBiometric,
      lock,
      updateAutoLockSeconds,
      updateBiometricEnabled,
      updateDefaultReminderOffsets,
      pickAndSaveProfilePhoto,
      removeProfilePhoto,
      runWithoutBackgroundLock,
      resetVault,
      recordActivity,
    }),
    [
      biometricSupported,
      biometricType,
      createVault,
      lock,
      metadata,
      pickAndSaveProfilePhoto,
      profilePhotoUri,
      recordActivity,
      removeProfilePhoto,
      resetVault,
      runWithoutBackgroundLock,
      service,
      status,
      unlockWithBiometric,
      unlockWithPasscode,
      updateAutoLockSeconds,
      updateBiometricEnabled,
      updateDefaultReminderOffsets,
    ],
  );

  return (
    <VaultContext.Provider value={value}>{children}</VaultContext.Provider>
  );
}

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext);
  if (!ctx) {
    throw new Error('useVault must be used within VaultProvider.');
  }
  return ctx;
}
