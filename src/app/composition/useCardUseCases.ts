import { useMemo } from 'react';
import { SqliteCardRepository } from '../../features/cards/data/repositories/SqliteCardRepository';
import { CardUseCases } from '../../features/cards/domain/use-cases/CardUseCases';
import { useVault } from '../providers/VaultProvider';

export function useCardUseCases(): CardUseCases {
  const { vaultService } = useVault();

  return useMemo(() => {
    const repo = new SqliteCardRepository(vaultService);
    return new CardUseCases(repo);
  }, [vaultService]);
}
