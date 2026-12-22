import {
  EncryptedEnvelope,
  EncryptionService,
} from '../../../../core/crypto/encryptionService';
import { VaultService } from '../../../../core/secure-storage/vaultService';
import { generateUuid } from '../../../../shared/utils/id';
import {
  CalendarEventDetail,
  CalendarEventInput,
  CalendarEventItem,
  CalendarEventType,
} from '../../domain/entities/CalendarEvent';
import { CalendarRepository } from '../../domain/repositories/CalendarRepository';

interface CalendarEventRow {
  Id: string;
  EventType: number;
  Title: string;
  EventDate: string;
  RepeatYearly: number;
  PersonLabelCipher: string | null;
  NotesCipher: string | null;
  CreatedAt: string;
  UpdatedAt: string;
}

export class SqliteCalendarRepository implements CalendarRepository {
  constructor(
    private readonly vaultService: VaultService,
    private readonly encryptionService: EncryptionService = new EncryptionService(),
  ) {}

  private requireContext(): { dek: string } {
    const dek = this.vaultService.getDek();
    if (!dek || !this.vaultService.isUnlocked()) {
      throw new Error('Vault is locked.');
    }
    return { dek };
  }

  private async encryptOptional(
    value: string | undefined,
    dek: string,
  ): Promise<string | null> {
    if (!value) {
      return null;
    }
    return JSON.stringify(
      await this.encryptionService.encryptField(value, dek),
    );
  }

  private async decryptOptional(
    cipherJson: string | null,
    dek: string,
  ): Promise<string | null> {
    if (!cipherJson) {
      return null;
    }
    const envelope = JSON.parse(cipherJson) as EncryptedEnvelope;
    return this.encryptionService.decryptField(envelope, dek);
  }

  async listAll(): Promise<CalendarEventItem[]> {
    this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const result = await db.execute(
      `SELECT Id, EventType, Title, EventDate, RepeatYearly, CreatedAt, UpdatedAt
       FROM CalendarEvents
       ORDER BY EventDate ASC;`,
    );

    const rows = (result.rows ?? []) as unknown as CalendarEventRow[];
    return rows.map(row => ({
      id: row.Id,
      eventType: row.EventType as CalendarEventType,
      title: row.Title,
      eventDate: row.EventDate,
      repeatYearly: Boolean(row.RepeatYearly),
      createdAt: row.CreatedAt,
      updatedAt: row.UpdatedAt,
    }));
  }

  async getById(id: string): Promise<CalendarEventDetail | null> {
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const result = await db.execute(
      'SELECT * FROM CalendarEvents WHERE Id = ?;',
      [id],
    );
    const row = result.rows?.[0] as unknown as CalendarEventRow | undefined;
    if (!row) {
      return null;
    }

    const [personLabel, notes] = await Promise.all([
      this.decryptOptional(row.PersonLabelCipher, dek),
      this.decryptOptional(row.NotesCipher, dek),
    ]);

    return {
      id: row.Id,
      eventType: row.EventType as CalendarEventType,
      title: row.Title,
      eventDate: row.EventDate,
      repeatYearly: Boolean(row.RepeatYearly),
      personLabel,
      notes,
      createdAt: row.CreatedAt,
      updatedAt: row.UpdatedAt,
    };
  }

  async create(input: CalendarEventInput): Promise<CalendarEventItem> {
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const id = generateUuid();
    const now = new Date().toISOString();

    const [personCipher, notesCipher] = await Promise.all([
      this.encryptOptional(input.personLabel, dek),
      this.encryptOptional(input.notes, dek),
    ]);

    await db.execute(
      `INSERT INTO CalendarEvents (
        Id, EventType, Title, EventDate, RepeatYearly,
        PersonLabelCipher, NotesCipher, CreatedAt, UpdatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        input.eventType,
        input.title,
        input.eventDate,
        input.repeatYearly ? 1 : 0,
        personCipher,
        notesCipher,
        now,
        now,
      ],
    );

    return {
      id,
      eventType: input.eventType,
      title: input.title,
      eventDate: input.eventDate,
      repeatYearly: input.repeatYearly,
      createdAt: now,
      updatedAt: now,
    };
  }

  async update(
    id: string,
    input: CalendarEventInput,
  ): Promise<CalendarEventItem> {
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const now = new Date().toISOString();

    const [personCipher, notesCipher] = await Promise.all([
      this.encryptOptional(input.personLabel, dek),
      this.encryptOptional(input.notes, dek),
    ]);

    await db.execute(
      `UPDATE CalendarEvents
       SET EventType = ?, Title = ?, EventDate = ?, RepeatYearly = ?,
           PersonLabelCipher = ?, NotesCipher = ?, UpdatedAt = ?
       WHERE Id = ?;`,
      [
        input.eventType,
        input.title,
        input.eventDate,
        input.repeatYearly ? 1 : 0,
        personCipher,
        notesCipher,
        now,
        id,
      ],
    );

    return {
      id,
      eventType: input.eventType,
      title: input.title,
      eventDate: input.eventDate,
      repeatYearly: input.repeatYearly,
      createdAt: now,
      updatedAt: now,
    };
  }

  async delete(id: string): Promise<void> {
    this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    await db.execute('DELETE FROM CalendarEvents WHERE Id = ?;', [id]);
  }
}
