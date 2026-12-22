import {
  ENCRYPTION_VERSION,
  EncryptedEnvelope,
  EncryptionService,
} from '../../../core/crypto/encryptionService';
import {
  MyVaultSecurityNative,
  getNativeSecurity,
} from '../../../core/crypto/nativeSecurityBridge';
import { LATEST_SCHEMA_VERSION } from '../../../core/database/migrations';
import { VaultService } from '../../../core/secure-storage/vaultService';

export const MVAULT_FORMAT_VERSION = 1;
export const BACKUP_KDF_ITERATIONS = 100000;

export interface MvaultFileEnvelope {
  formatVersion: number;
  kdf: 'PBKDF2WithHmacSHA256';
  kdfIterations: number;
  salt: string;
  nonce: string;
  tag: string;
  ciphertext: string;
}

interface BackupPayload {
  manifest: {
    formatVersion: number;
    schemaVersion: number;
    exportedAt: string;
  };
  cards: {
    id: string;
    cardType: number;
    nickname: string;
    issuerName: string | null;
    network: string | null;
    cardholderName: string | null;
    cardNumber: string;
    expiryMonth: number | null;
    expiryYear: number | null;
    billingCycleDay: number | null;
    isArchived: number;
    createdAt: string;
    updatedAt: string;
  }[];
  documents: {
    id: string;
    documentType: number;
    displayName: string;
    holderName: string | null;
    documentNumber: string;
    maskedNumber: string | null;
    issueDate: string | null;
    expiryDate: string | null;
    issuingAuthority: string | null;
    notes: string | null;
    createdAt: string;
    updatedAt: string;
  }[];
  attachments: {
    id: string;
    documentId: string;
    mimeType: string;
    fileSizeBytes: number;
    plainBase64: string;
    createdAt: string;
  }[];
  payments: {
    id: string;
    title: string;
    category: number;
    amountMinor: number;
    currencyCode: string;
    recurrenceType: number;
    recurrenceInterval: number;
    nextDueDate: string;
    linkedCardId: string | null;
    linkedDocumentId: string | null;
    isActive: number;
    notes: string | null;
    createdAt: string;
    updatedAt: string;
  }[];
  paymentOccurrences: {
    id: string;
    paymentId: string;
    dueDate: string;
    amountMinor: number;
    status: number;
    paidAt: string | null;
    notes: string | null;
    createdAt: string;
    updatedAt: string;
  }[];
  calendarEvents: {
    id: string;
    eventType: number;
    title: string;
    eventDate: string;
    repeatYearly: number;
    personLabel: string | null;
    notes: string | null;
    createdAt: string;
    updatedAt: string;
  }[];
  reminders: {
    id: string;
    targetType: number;
    targetId: string;
    offsetMinutes: number;
    scheduledAt: string;
    notificationId: number;
    isEnabled: number;
    createdAt: string;
    updatedAt: string;
  }[];
}

export class BackupService {
  constructor(
    private readonly vaultService: VaultService,
    private readonly encryptionService: EncryptionService = new EncryptionService(),
    private readonly security: MyVaultSecurityNative = getNativeSecurity(),
  ) {}

  private requireContext(): { dek: string } {
    const dek = this.vaultService.getDek();
    if (!dek || !this.vaultService.isUnlocked()) {
      throw new Error('Vault must be unlocked for backup or restore.');
    }
    return { dek };
  }

  private async decryptJsonEnvelope(
    json: string | null,
    dek: string,
  ): Promise<string | null> {
    if (!json) {
      return null;
    }
    const env = JSON.parse(json) as EncryptedEnvelope;
    return this.encryptionService.decryptField(env, dek);
  }

  private async encryptJsonEnvelope(
    value: string | null,
    dek: string,
  ): Promise<string | null> {
    if (!value) {
      return null;
    }
    return JSON.stringify(await this.encryptionService.encryptField(value, dek));
  }

  async createEncryptedBackup(backupPassword: string): Promise<string> {
    if (backupPassword.trim().length < 8) {
      throw new Error('Backup password must be at least 8 characters.');
    }
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();

    const [
      cardsRes,
      docsRes,
      attachRes,
      paymentsRes,
      occRes,
      eventsRes,
      remRes,
    ] = await Promise.all([
      db.execute('SELECT * FROM Cards;'),
      db.execute('SELECT * FROM Documents;'),
      db.execute('SELECT * FROM DocumentAttachments;'),
      db.execute('SELECT * FROM Payments;'),
      db.execute('SELECT * FROM PaymentOccurrences;'),
      db.execute('SELECT * FROM CalendarEvents;'),
      db.execute('SELECT * FROM Reminders;'),
    ]);

    const cards: BackupPayload['cards'] = [];
    for (const r of (cardsRes.rows ?? []) as Record<string, unknown>[]) {
      const cardNumber = await this.encryptionService.decryptField(
        {
          version: ENCRYPTION_VERSION,
          ciphertext: String(r.CardNumberCipher),
          nonce: String(r.CardNumberNonce),
          tag: String(r.CardNumberTag),
        },
        dek,
      );
      const cardholderName = await this.decryptJsonEnvelope(
        (r.CardholderNameCipher as string | null) ?? null,
        dek,
      );
      cards.push({
        id: String(r.Id),
        cardType: Number(r.CardType),
        nickname: String(r.Nickname),
        issuerName: (r.IssuerName as string | null) ?? null,
        network: (r.Network as string | null) ?? null,
        cardholderName,
        cardNumber,
        expiryMonth: r.ExpiryMonth !== null ? Number(r.ExpiryMonth) : null,
        expiryYear: r.ExpiryYear !== null ? Number(r.ExpiryYear) : null,
        billingCycleDay:
          r.BillingCycleDay !== null ? Number(r.BillingCycleDay) : null,
        isArchived: Number(r.IsArchived),
        createdAt: String(r.CreatedAt),
        updatedAt: String(r.UpdatedAt),
      });
    }

    const documents: BackupPayload['documents'] = [];
    for (const r of (docsRes.rows ?? []) as Record<string, unknown>[]) {
      const documentNumber = await this.encryptionService.decryptField(
        {
          version: ENCRYPTION_VERSION,
          ciphertext: String(r.DocumentNumberCipher),
          nonce: String(r.DocumentNumberNonce),
          tag: String(r.DocumentNumberTag),
        },
        dek,
      );
      const [holderName, issuingAuthority, notes] = await Promise.all([
        this.decryptJsonEnvelope(
          (r.HolderNameCipher as string | null) ?? null,
          dek,
        ),
        this.decryptJsonEnvelope(
          (r.IssuingAuthorityCipher as string | null) ?? null,
          dek,
        ),
        this.decryptJsonEnvelope((r.NotesCipher as string | null) ?? null, dek),
      ]);
      documents.push({
        id: String(r.Id),
        documentType: Number(r.DocumentType),
        displayName: String(r.DisplayName),
        holderName,
        documentNumber,
        maskedNumber: (r.MaskedNumber as string | null) ?? null,
        issueDate: (r.IssueDate as string | null) ?? null,
        expiryDate: (r.ExpiryDate as string | null) ?? null,
        issuingAuthority,
        notes,
        createdAt: String(r.CreatedAt),
        updatedAt: String(r.UpdatedAt),
      });
    }

    const attachments: BackupPayload['attachments'] = [];
    for (const r of (attachRes.rows ?? []) as Record<string, unknown>[]) {
      const plainBase64 = await this.security.decryptAttachmentToBase64(
        String(r.EncryptedFileName),
        dek,
      );
      attachments.push({
        id: String(r.Id),
        documentId: String(r.DocumentId),
        mimeType: String(r.MimeType),
        fileSizeBytes: Number(r.FileSizeBytes),
        plainBase64,
        createdAt: String(r.CreatedAt),
      });
    }

    const payments: BackupPayload['payments'] = [];
    for (const r of (paymentsRes.rows ?? []) as Record<string, unknown>[]) {
      const notes = await this.decryptJsonEnvelope(
        (r.NotesCipher as string | null) ?? null,
        dek,
      );
      payments.push({
        id: String(r.Id),
        title: String(r.Title),
        category: Number(r.Category),
        amountMinor: Number(r.AmountMinor),
        currencyCode: String(r.CurrencyCode),
        recurrenceType: Number(r.RecurrenceType),
        recurrenceInterval: Number(r.RecurrenceInterval),
        nextDueDate: String(r.NextDueDate),
        linkedCardId: (r.LinkedCardId as string | null) ?? null,
        linkedDocumentId: (r.LinkedDocumentId as string | null) ?? null,
        isActive: Number(r.IsActive),
        notes,
        createdAt: String(r.CreatedAt),
        updatedAt: String(r.UpdatedAt),
      });
    }

    const paymentOccurrences: BackupPayload['paymentOccurrences'] = [];
    for (const r of (occRes.rows ?? []) as Record<string, unknown>[]) {
      const notes = await this.decryptJsonEnvelope(
        (r.NotesCipher as string | null) ?? null,
        dek,
      );
      paymentOccurrences.push({
        id: String(r.Id),
        paymentId: String(r.PaymentId),
        dueDate: String(r.DueDate),
        amountMinor: Number(r.AmountMinor),
        status: Number(r.Status),
        paidAt: (r.PaidAt as string | null) ?? null,
        notes,
        createdAt: String(r.CreatedAt),
        updatedAt: String(r.UpdatedAt),
      });
    }

    const calendarEvents: BackupPayload['calendarEvents'] = [];
    for (const r of (eventsRes.rows ?? []) as Record<string, unknown>[]) {
      const [personLabel, notes] = await Promise.all([
        this.decryptJsonEnvelope(
          (r.PersonLabelCipher as string | null) ?? null,
          dek,
        ),
        this.decryptJsonEnvelope((r.NotesCipher as string | null) ?? null, dek),
      ]);
      calendarEvents.push({
        id: String(r.Id),
        eventType: Number(r.EventType),
        title: String(r.Title),
        eventDate: String(r.EventDate),
        repeatYearly: Number(r.RepeatYearly),
        personLabel,
        notes,
        createdAt: String(r.CreatedAt),
        updatedAt: String(r.UpdatedAt),
      });
    }

    const reminders: BackupPayload['reminders'] = (
      (remRes.rows ?? []) as Record<string, unknown>[]
    ).map(r => ({
      id: String(r.Id),
      targetType: Number(r.TargetType),
      targetId: String(r.TargetId),
      offsetMinutes: Number(r.OffsetMinutes),
      scheduledAt: String(r.ScheduledAt),
      notificationId: Number(r.NotificationId),
      isEnabled: Number(r.IsEnabled),
      createdAt: String(r.CreatedAt),
      updatedAt: String(r.UpdatedAt),
    }));

    const payload: BackupPayload = {
      manifest: {
        formatVersion: MVAULT_FORMAT_VERSION,
        schemaVersion: LATEST_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
      },
      cards,
      documents,
      attachments,
      payments,
      paymentOccurrences,
      calendarEvents,
      reminders,
    };

    const salt = await this.security.generateRandomBytes(16);
    const derivedKey = await this.security.deriveKeyPbkdf2(
      backupPassword,
      salt,
      BACKUP_KDF_ITERATIONS,
    );
    const encrypted = await this.security.encryptAesGcm(
      JSON.stringify(payload),
      derivedKey,
    );

    const envelope: MvaultFileEnvelope = {
      formatVersion: MVAULT_FORMAT_VERSION,
      kdf: 'PBKDF2WithHmacSHA256',
      kdfIterations: BACKUP_KDF_ITERATIONS,
      salt,
      nonce: encrypted.nonce,
      tag: encrypted.tag,
      ciphertext: encrypted.ciphertext,
    };

    return JSON.stringify(envelope);
  }

  async restoreFromEncryptedBackup(
    mvaultJson: string,
    backupPassword: string,
  ): Promise<void> {
    const { dek } = this.requireContext();

    let envelope: MvaultFileEnvelope;
    try {
      envelope = JSON.parse(mvaultJson) as MvaultFileEnvelope;
    } catch {
      throw new Error('Invalid .mvault backup file format.');
    }

    if (
      envelope.formatVersion !== MVAULT_FORMAT_VERSION ||
      !envelope.salt ||
      !envelope.nonce ||
      !envelope.tag ||
      !envelope.ciphertext
    ) {
      throw new Error('Unsupported or corrupted .mvault backup file.');
    }

    let payload: BackupPayload;
    try {
      const derivedKey = await this.security.deriveKeyPbkdf2(
        backupPassword,
        envelope.salt,
        envelope.kdfIterations || BACKUP_KDF_ITERATIONS,
      );
      const plainJson = await this.security.decryptAesGcm(
        envelope.ciphertext,
        envelope.nonce,
        envelope.tag,
        derivedKey,
      );
      payload = JSON.parse(plainJson) as BackupPayload;
    } catch {
      throw new Error('Incorrect backup password or tampered .mvault file.');
    }

    const db = this.vaultService.getDatabaseManager().getConnection();

    // Prepare encrypted fields & attachments before mutating database.
    const preparedCards = await Promise.all(
      payload.cards.map(async c => ({
        ...c,
        numEnv: await this.encryptionService.encryptField(c.cardNumber, dek),
        holderCipher: await this.encryptJsonEnvelope(c.cardholderName, dek),
      })),
    );

    const preparedDocs = await Promise.all(
      payload.documents.map(async d => ({
        ...d,
        numEnv: await this.encryptionService.encryptField(
          d.documentNumber,
          dek,
        ),
        holderCipher: await this.encryptJsonEnvelope(d.holderName, dek),
        authCipher: await this.encryptJsonEnvelope(d.issuingAuthority, dek),
        notesCipher: await this.encryptJsonEnvelope(d.notes, dek),
      })),
    );

    const preparedAttachments = await Promise.all(
      payload.attachments.map(async a => ({
        ...a,
        encryptedFileName:
          await this.security.writeEncryptedAttachmentFromBase64(
            a.plainBase64,
            dek,
          ),
      })),
    );

    const preparedPayments = await Promise.all(
      payload.payments.map(async p => ({
        ...p,
        notesCipher: await this.encryptJsonEnvelope(p.notes, dek),
      })),
    );

    const preparedOccurrences = await Promise.all(
      payload.paymentOccurrences.map(async o => ({
        ...o,
        notesCipher: await this.encryptJsonEnvelope(o.notes, dek),
      })),
    );

    const preparedEvents = await Promise.all(
      payload.calendarEvents.map(async e => ({
        ...e,
        personCipher: await this.encryptJsonEnvelope(e.personLabel, dek),
        notesCipher: await this.encryptJsonEnvelope(e.notes, dek),
      })),
    );

    await db.transaction(async tx => {
      await tx.execute('DELETE FROM ReminderDeliveryLog;');
      await tx.execute('DELETE FROM Reminders;');
      await tx.execute('DELETE FROM PaymentOccurrences;');
      await tx.execute('DELETE FROM Payments;');
      await tx.execute('DELETE FROM CalendarEvents;');
      await tx.execute('DELETE FROM DocumentAttachments;');
      await tx.execute('DELETE FROM Documents;');
      await tx.execute('DELETE FROM Cards;');

      for (const c of preparedCards) {
        await tx.execute(
          `INSERT INTO Cards (
            Id, CardType, Nickname, IssuerName, Network, CardholderNameCipher,
            CardNumberCipher, CardNumberNonce, CardNumberTag,
            ExpiryMonth, ExpiryYear, BillingCycleDay, IsArchived, CreatedAt, UpdatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            c.id,
            c.cardType,
            c.nickname,
            c.issuerName,
            c.network,
            c.holderCipher,
            c.numEnv.ciphertext,
            c.numEnv.nonce,
            c.numEnv.tag,
            c.expiryMonth,
            c.expiryYear,
            c.billingCycleDay,
            c.isArchived,
            c.createdAt,
            c.updatedAt,
          ],
        );
      }

      for (const d of preparedDocs) {
        await tx.execute(
          `INSERT INTO Documents (
            Id, DocumentType, DisplayName, HolderNameCipher,
            DocumentNumberCipher, DocumentNumberNonce, DocumentNumberTag,
            MaskedNumber, IssueDate, ExpiryDate, IssuingAuthorityCipher, NotesCipher,
            CreatedAt, UpdatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            d.id,
            d.documentType,
            d.displayName,
            d.holderCipher,
            d.numEnv.ciphertext,
            d.numEnv.nonce,
            d.numEnv.tag,
            d.maskedNumber,
            d.issueDate,
            d.expiryDate,
            d.authCipher,
            d.notesCipher,
            d.createdAt,
            d.updatedAt,
          ],
        );
      }

      for (const a of preparedAttachments) {
        await tx.execute(
          `INSERT INTO DocumentAttachments (
            Id, DocumentId, EncryptedFileName, MimeType, FileSizeBytes, EncryptionVersion, CreatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
          [
            a.id,
            a.documentId,
            a.encryptedFileName,
            a.mimeType,
            a.fileSizeBytes,
            ENCRYPTION_VERSION,
            a.createdAt,
          ],
        );
      }

      for (const p of preparedPayments) {
        await tx.execute(
          `INSERT INTO Payments (
            Id, Title, Category, AmountMinor, CurrencyCode, RecurrenceType,
            RecurrenceInterval, NextDueDate, LinkedCardId, LinkedDocumentId,
            IsActive, NotesCipher, CreatedAt, UpdatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            p.id,
            p.title,
            p.category,
            p.amountMinor,
            p.currencyCode,
            p.recurrenceType,
            p.recurrenceInterval,
            p.nextDueDate,
            p.linkedCardId,
            p.linkedDocumentId,
            p.isActive,
            p.notesCipher,
            p.createdAt,
            p.updatedAt,
          ],
        );
      }

      for (const o of preparedOccurrences) {
        await tx.execute(
          `INSERT INTO PaymentOccurrences (
            Id, PaymentId, DueDate, AmountMinor, Status, PaidAt, NotesCipher, CreatedAt, UpdatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            o.id,
            o.paymentId,
            o.dueDate,
            o.amountMinor,
            o.status,
            o.paidAt,
            o.notesCipher,
            o.createdAt,
            o.updatedAt,
          ],
        );
      }

      for (const e of preparedEvents) {
        await tx.execute(
          `INSERT INTO CalendarEvents (
            Id, EventType, Title, EventDate, RepeatYearly,
            PersonLabelCipher, NotesCipher, CreatedAt, UpdatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            e.id,
            e.eventType,
            e.title,
            e.eventDate,
            e.repeatYearly,
            e.personCipher,
            e.notesCipher,
            e.createdAt,
            e.updatedAt,
          ],
        );
      }

      for (const r of payload.reminders) {
        await tx.execute(
          `INSERT INTO Reminders (
            Id, TargetType, TargetId, OffsetMinutes, ScheduledAt,
            NotificationId, IsEnabled, CreatedAt, UpdatedAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            r.id,
            r.targetType,
            r.targetId,
            r.offsetMinutes,
            r.scheduledAt,
            r.notificationId,
            r.isEnabled,
            r.createdAt,
            r.updatedAt,
          ],
        );
      }
    });
  }

  async exportToFile(backupPassword: string): Promise<boolean> {
    const content = await this.createEncryptedBackup(backupPassword);
    const today = new Date().toISOString().slice(0, 10);
    return this.security.exportBackupFile(
      `MyVault_Backup_${today}.mvault`,
      content,
    );
  }

  async importFromFile(backupPassword: string): Promise<boolean> {
    const raw = await this.security.importBackupFile();
    if (!raw) {
      return false;
    }
    await this.restoreFromEncryptedBackup(raw, backupPassword);
    return true;
  }
}
