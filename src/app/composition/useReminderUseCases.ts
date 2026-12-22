import { useMemo } from 'react';
import { SqliteReminderRepository } from '../../features/reminders/data/repositories/SqliteReminderRepository';
import { ReminderUseCases } from '../../features/reminders/domain/use-cases/ReminderUseCases';
import { useVault } from '../providers/VaultProvider';

export function useReminderUseCases(): ReminderUseCases {
  const { vaultService } = useVault();

  return useMemo(() => {
    const repo = new SqliteReminderRepository(vaultService);
    return new ReminderUseCases(repo);
  }, [vaultService]);
}
