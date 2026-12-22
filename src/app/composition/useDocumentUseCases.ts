import { useMemo } from 'react';
import { SqliteDocumentRepository } from '../../features/documents/data/repositories/SqliteDocumentRepository';
import { DocumentUseCases } from '../../features/documents/domain/use-cases/DocumentUseCases';
import { useVault } from '../providers/VaultProvider';

export function useDocumentUseCases(): DocumentUseCases {
  const { vaultService } = useVault();

  return useMemo(() => {
    const repo = new SqliteDocumentRepository(vaultService);
    return new DocumentUseCases(repo);
  }, [vaultService]);
}
