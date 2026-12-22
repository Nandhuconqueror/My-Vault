import { useMemo } from 'react';
import { SqlitePaymentRepository } from '../../features/payments/data/repositories/SqlitePaymentRepository';
import { PaymentUseCases } from '../../features/payments/domain/use-cases/PaymentUseCases';
import { useVault } from '../providers/VaultProvider';

export function usePaymentUseCases(): PaymentUseCases {
  const { vaultService } = useVault();

  return useMemo(() => {
    const repo = new SqlitePaymentRepository(vaultService);
    return new PaymentUseCases(repo);
  }, [vaultService]);
}
