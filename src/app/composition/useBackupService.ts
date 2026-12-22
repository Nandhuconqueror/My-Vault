import { useMemo } from 'react';
import { BackupService } from '../../features/settings/domain/backupService';
import { useVault } from '../providers/VaultProvider';

export function useBackupService(): BackupService {
  const { vaultService } = useVault();

  return useMemo(() => new BackupService(vaultService), [vaultService]);
}
