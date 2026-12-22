import { useMemo } from 'react';
import { SqliteCalendarRepository } from '../../features/calendar/data/repositories/SqliteCalendarRepository';
import { CalendarUseCases } from '../../features/calendar/domain/use-cases/CalendarUseCases';
import { useVault } from '../providers/VaultProvider';

export function useCalendarUseCases(): CalendarUseCases {
  const { vaultService } = useVault();

  return useMemo(() => {
    const repo = new SqliteCalendarRepository(vaultService);
    return new CalendarUseCases(repo);
  }, [vaultService]);
}
