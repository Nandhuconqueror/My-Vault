import { DB, open } from '@op-engineering/op-sqlite';
import { runMigrations } from './migrations';

const DATABASE_NAME = 'myvault.db';

export class DatabaseManager {
  private db: DB | null = null;

  async openEncrypted(dbKeyBase64: string): Promise<DB> {
    if (this.db) {
      return this.db;
    }
    if (!dbKeyBase64) {
      throw new Error('Cannot open database: encryption key is missing.');
    }

    const connection = open({
      name: DATABASE_NAME,
      encryptionKey: dbKeyBase64,
    });

    await connection.execute('PRAGMA foreign_keys = ON;');
    await runMigrations(connection);
    this.db = connection;
    return connection;
  }

  getConnection(): DB {
    if (!this.db) {
      throw new Error('Vault database is locked or not initialized.');
    }
    return this.db;
  }

  isOpen(): boolean {
    return this.db !== null;
  }

  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  deleteDatabaseFile(): void {
    if (this.db) {
      this.db.delete();
      this.db = null;
    }
  }
}
