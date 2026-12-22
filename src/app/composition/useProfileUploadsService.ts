import { useMemo } from 'react';
import { ProfileUploadsService } from '../../features/settings/domain/profileUploadsService';
import { useVault } from '../providers/VaultProvider';

export function useProfileUploadsService(): ProfileUploadsService {
  const { vaultService } = useVault();

  return useMemo(() => new ProfileUploadsService(vaultService), [vaultService]);
}
