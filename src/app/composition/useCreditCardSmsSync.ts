import { useMemo } from 'react';
import { useVault } from '../providers/VaultProvider';
import { CreditCardSmsSyncService } from '../../features/payments/domain/use-cases/CreditCardSmsSyncService';

export function useCreditCardSmsSync(): CreditCardSmsSyncService {
  const { vaultService } = useVault();

  return useMemo(
    () => new CreditCardSmsSyncService(vaultService),
    [vaultService],
  );
}
