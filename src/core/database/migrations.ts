import type { DB } from '@op-engineering/op-sqlite';
import { SCHEMA_V1_STATEMENTS } from './schema';

export const LATEST_SCHEMA_VERSION = 3;

export interface Migration {
  version: number;
  description: string;
  statements: readonly string[];
}

export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    description: 'Initial MyVault SQLCipher schema',
    statements: SCHEMA_V1_STATEMENTS,
  },
  {
    version: 2,
    description: 'Add ProfileUploads table for Profile Document Uploads',
    statements: [
      `CREATE TABLE IF NOT EXISTS ProfileUploads (
        Id TEXT PRIMARY KEY,
        DocumentName TEXT NOT NULL,
        EncryptedFileName TEXT NOT NULL,
        MimeType TEXT NOT NULL,
        FileSizeBytes INTEGER NOT NULL,
        CreatedAt TEXT NOT NULL
      );`,
    ],
  },
  {
    version: 3,
    description: 'Add PaymentDueDay to Cards and ProcessedSmsIds table',
    statements: [
      `ALTER TABLE Cards ADD COLUMN PaymentDueDay INTEGER;`,
      `CREATE TABLE IF NOT EXISTS ProcessedSmsIds (
        SmsKey TEXT PRIMARY KEY,
        ProcessedAt TEXT NOT NULL
      );`,
    ],
  },
];

export async function runMigrations(db: DB): Promise<number> {
  await db.execute(
    `CREATE TABLE IF NOT EXISTS SchemaMigrations (
      Version INTEGER PRIMARY KEY,
      AppliedAt TEXT NOT NULL,
      Description TEXT NOT NULL
    );`,
  );

  const currentResult = await db.execute(
    'SELECT COALESCE(MAX(Version), 0) AS CurrentVersion FROM SchemaMigrations;',
  );
  const currentVersion = Number(
    currentResult.rows?.[0]?.CurrentVersion ?? 0,
  );

  let appliedVersion = currentVersion;

  for (const migration of MIGRATIONS) {
    if (migration.version <= currentVersion) {
      continue;
    }

    await db.transaction(async tx => {
      for (const stmt of migration.statements) {
        await tx.execute(stmt);
      }
      await tx.execute(
        'INSERT INTO SchemaMigrations (Version, AppliedAt, Description) VALUES (?, ?, ?);',
        [migration.version, new Date().toISOString(), migration.description],
      );
    });

    appliedVersion = migration.version;
  }

  return appliedVersion;
}
