import {
  ENCRYPTION_VERSION,
  EncryptedEnvelope,
  EncryptionService,
} from '../../../../core/crypto/encryptionService';
import {
  MyVaultSecurityNative,
  getNativeSecurity,
} from '../../../../core/crypto/nativeSecurityBridge';
import { VaultService } from '../../../../core/secure-storage/vaultService';
import { generateUuid } from '../../../../shared/utils/id';
import {
  DocumentAttachment,
  DocumentDetail,
  DocumentInput,
  DocumentSummary,
  DocumentType,
} from '../../domain/entities/Document';
import { DocumentRepository } from '../../domain/repositories/DocumentRepository';
import { maskDocumentNumber } from '../../domain/use-cases/DocumentUseCases';

interface DocumentRow {
  Id: string;
  DocumentType: number;
  DisplayName: string;
  HolderNameCipher: string | null;
  DocumentNumberCipher: string;
  DocumentNumberNonce: string;
  DocumentNumberTag: string;
  MaskedNumber: string | null;
  IssueDate: string | null;
  ExpiryDate: string | null;
  IssuingAuthorityCipher: string | null;
  NotesCipher: string | null;
  CreatedAt: string;
  UpdatedAt: string;
}

interface AttachmentRow {
  Id: string;
  DocumentId: string;
  EncryptedFileName: string;
  MimeType: string;
  FileSizeBytes: number;
  EncryptionVersion: number;
  CreatedAt: string;
}

export class SqliteDocumentRepository implements DocumentRepository {
  constructor(
    private readonly vaultService: VaultService,
    private readonly encryptionService: EncryptionService = new EncryptionService(),
    private readonly security: MyVaultSecurityNative = getNativeSecurity(),
  ) {}

  private requireContext(): { dek: string } {
    const dek = this.vaultService.getDek();
    if (!dek || !this.vaultService.isUnlocked()) {
      throw new Error('Vault is locked.');
    }
    return { dek };
  }

  private async encryptOptionalField(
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

  private async decryptOptionalField(
    cipherJson: string | null,
    dek: string,
  ): Promise<string | null> {
    if (!cipherJson) {
      return null;
    }
    const envelope = JSON.parse(cipherJson) as EncryptedEnvelope;
    return this.encryptionService.decryptField(envelope, dek);
  }

  async listAll(): Promise<DocumentSummary[]> {
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const result = await db.execute(
      `SELECT Id, DocumentType, DisplayName, DocumentNumberCipher,
              DocumentNumberNonce, DocumentNumberTag, IssueDate, ExpiryDate,
              CreatedAt, UpdatedAt
       FROM Documents
       ORDER BY UpdatedAt DESC;`,
    );

    const rows = (result.rows ?? []) as unknown as DocumentRow[];
    const summaries: DocumentSummary[] = [];

    for (const row of rows) {
      const fullNumber = await this.encryptionService.decryptField(
        {
          version: ENCRYPTION_VERSION,
          ciphertext: String(row.DocumentNumberCipher),
          nonce: String(row.DocumentNumberNonce),
          tag: String(row.DocumentNumberTag),
        },
        dek,
      );

      summaries.push({
        id: row.Id,
        documentType: row.DocumentType as DocumentType,
        displayName: row.DisplayName,
        maskedNumber: maskDocumentNumber(fullNumber),
        issueDate: row.IssueDate ?? null,
        expiryDate: row.ExpiryDate ?? null,
        createdAt: row.CreatedAt,
        updatedAt: row.UpdatedAt,
      });
    }

    return summaries;
  }

  async getById(id: string): Promise<DocumentDetail | null> {
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const docResult = await db.execute('SELECT * FROM Documents WHERE Id = ?;', [
      id,
    ]);
    const row = docResult.rows?.[0] as unknown as DocumentRow | undefined;
    if (!row) {
      return null;
    }

    const [
      documentNumber,
      holderName,
      issuingAuthority,
      notes,
      attachResult,
    ] = await Promise.all([
      this.encryptionService.decryptField(
        {
          version: ENCRYPTION_VERSION,
          ciphertext: String(row.DocumentNumberCipher),
          nonce: String(row.DocumentNumberNonce),
          tag: String(row.DocumentNumberTag),
        },
        dek,
      ),
      this.decryptOptionalField(row.HolderNameCipher, dek),
      this.decryptOptionalField(row.IssuingAuthorityCipher, dek),
      this.decryptOptionalField(row.NotesCipher, dek),
      db.execute(
        'SELECT * FROM DocumentAttachments WHERE DocumentId = ? ORDER BY CreatedAt DESC;',
        [id],
      ),
    ]);

    const attachmentRows = (attachResult.rows ??
      []) as unknown as AttachmentRow[];

    return {
      id: row.Id,
      documentType: row.DocumentType as DocumentType,
      displayName: row.DisplayName,
      holderName,
      documentNumber,
      maskedNumber: maskDocumentNumber(documentNumber),
      issueDate: row.IssueDate ?? null,
      expiryDate: row.ExpiryDate ?? null,
      issuingAuthority,
      notes,
      attachments: attachmentRows.map(a => ({
        id: a.Id,
        documentId: a.DocumentId,
        encryptedFileName: a.EncryptedFileName,
        mimeType: a.MimeType,
        fileSizeBytes: Number(a.FileSizeBytes),
        encryptionVersion: Number(a.EncryptionVersion),
        createdAt: a.CreatedAt,
      })),
      createdAt: row.CreatedAt,
      updatedAt: row.UpdatedAt,
    };
  }

  async create(input: DocumentInput): Promise<DocumentSummary> {
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();

    const id = generateUuid();
    const now = new Date().toISOString();
    const masked = maskDocumentNumber(input.documentNumber);

    const [numberEnvelope, holderCipher, authorityCipher, notesCipher] =
      await Promise.all([
        this.encryptionService.encryptField(input.documentNumber, dek),
        this.encryptOptionalField(input.holderName, dek),
        this.encryptOptionalField(input.issuingAuthority, dek),
        this.encryptOptionalField(input.notes, dek),
      ]);

    await db.execute(
      `INSERT INTO Documents (
        Id, DocumentType, DisplayName, HolderNameCipher,
        DocumentNumberCipher, DocumentNumberNonce, DocumentNumberTag,
        MaskedNumber, IssueDate, ExpiryDate, IssuingAuthorityCipher, NotesCipher,
        CreatedAt, UpdatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        input.documentType,
        input.displayName,
        holderCipher,
        numberEnvelope.ciphertext,
        numberEnvelope.nonce,
        numberEnvelope.tag,
        masked,
        input.issueDate ?? null,
        input.expiryDate ?? null,
        authorityCipher,
        notesCipher,
        now,
        now,
      ],
    );

    return {
      id,
      documentType: input.documentType,
      displayName: input.displayName,
      maskedNumber: masked,
      issueDate: input.issueDate ?? null,
      expiryDate: input.expiryDate ?? null,
      createdAt: now,
      updatedAt: now,
    };
  }

  async update(id: string, input: DocumentInput): Promise<DocumentSummary> {
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const now = new Date().toISOString();
    const masked = maskDocumentNumber(input.documentNumber);

    const [numberEnvelope, holderCipher, authorityCipher, notesCipher] =
      await Promise.all([
        this.encryptionService.encryptField(input.documentNumber, dek),
        this.encryptOptionalField(input.holderName, dek),
        this.encryptOptionalField(input.issuingAuthority, dek),
        this.encryptOptionalField(input.notes, dek),
      ]);

    await db.execute(
      `UPDATE Documents
       SET DocumentType = ?, DisplayName = ?, HolderNameCipher = ?,
           DocumentNumberCipher = ?, DocumentNumberNonce = ?, DocumentNumberTag = ?,
           MaskedNumber = ?, IssueDate = ?, ExpiryDate = ?,
           IssuingAuthorityCipher = ?, NotesCipher = ?, UpdatedAt = ?
       WHERE Id = ?;`,
      [
        input.documentType,
        input.displayName,
        holderCipher,
        numberEnvelope.ciphertext,
        numberEnvelope.nonce,
        numberEnvelope.tag,
        masked,
        input.issueDate ?? null,
        input.expiryDate ?? null,
        authorityCipher,
        notesCipher,
        now,
        id,
      ],
    );

    return {
      id,
      documentType: input.documentType,
      displayName: input.displayName,
      maskedNumber: masked,
      issueDate: input.issueDate ?? null,
      expiryDate: input.expiryDate ?? null,
      createdAt: now,
      updatedAt: now,
    };
  }

  async delete(id: string): Promise<void> {
    this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const attachResult = await db.execute(
      'SELECT EncryptedFileName FROM DocumentAttachments WHERE DocumentId = ?;',
      [id],
    );
    const files = (attachResult.rows ?? []) as unknown as {
      EncryptedFileName: string;
    }[];

    await db.execute('DELETE FROM Documents WHERE Id = ?;', [id]);

    for (const file of files) {
      await this.security.deleteEncryptedAttachment(file.EncryptedFileName);
    }
  }

  async pickAndAddAttachment(
    documentId: string,
  ): Promise<DocumentAttachment | null> {
    const { dek } = this.requireContext();
    const picked = await this.security.pickAndEncryptAttachment(dek);
    if (!picked) {
      return null;
    }

    const db = this.vaultService.getDatabaseManager().getConnection();
    const id = generateUuid();
    const now = new Date().toISOString();

    await db.execute(
      `INSERT INTO DocumentAttachments (
        Id, DocumentId, EncryptedFileName, MimeType, FileSizeBytes, EncryptionVersion, CreatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?);`,
      [
        id,
        documentId,
        picked.encryptedFileName,
        picked.mimeType,
        picked.fileSizeBytes,
        ENCRYPTION_VERSION,
        now,
      ],
    );

    return {
      id,
      documentId,
      encryptedFileName: picked.encryptedFileName,
      mimeType: picked.mimeType,
      fileSizeBytes: picked.fileSizeBytes,
      encryptionVersion: ENCRYPTION_VERSION,
      createdAt: now,
    };
  }

  async decryptAttachmentBase64(encryptedFileName: string): Promise<string> {
    const { dek } = this.requireContext();
    return this.security.decryptAttachmentToBase64(encryptedFileName, dek);
  }

  async deleteAttachment(
    attachmentId: string,
    encryptedFileName: string,
  ): Promise<void> {
    this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    await db.execute('DELETE FROM DocumentAttachments WHERE Id = ?;', [
      attachmentId,
    ]);
    await this.security.deleteEncryptedAttachment(encryptedFileName);
  }
}
