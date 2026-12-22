import {
  MyVaultSecurityNative,
  getNativeSecurity,
} from '../../../core/crypto/nativeSecurityBridge';
import { VaultService } from '../../../core/secure-storage/vaultService';
import { generateUuid } from '../../../shared/utils/id';

export interface ProfileUploadItem {
  id: string;
  documentName: string;
  encryptedFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  createdAt: string;
}

interface ProfileUploadRow {
  Id: string;
  DocumentName: string;
  EncryptedFileName: string;
  MimeType: string;
  FileSizeBytes: number;
  CreatedAt: string;
}

export class ProfileUploadsService {
  constructor(
    private readonly vaultService: VaultService,
    private readonly security: MyVaultSecurityNative = getNativeSecurity(),
  ) {}

  private requireContext(): { dek: string } {
    const dek = this.vaultService.getDek();
    if (!dek || !this.vaultService.isUnlocked()) {
      throw new Error('Vault is locked.');
    }
    return { dek };
  }

  async listUploads(): Promise<ProfileUploadItem[]> {
    this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const result = await db.execute(
      'SELECT * FROM ProfileUploads ORDER BY CreatedAt DESC;',
    );
    const rows = (result.rows ?? []) as unknown as ProfileUploadRow[];
    return rows.map(r => ({
      id: r.Id,
      documentName: r.DocumentName,
      encryptedFileName: r.EncryptedFileName,
      mimeType: r.MimeType,
      fileSizeBytes: Number(r.FileSizeBytes),
      createdAt: r.CreatedAt,
    }));
  }

  async getById(id: string): Promise<ProfileUploadItem | null> {
    this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const result = await db.execute(
      'SELECT * FROM ProfileUploads WHERE Id = ?;',
      [id],
    );
    const r = result.rows?.[0] as unknown as ProfileUploadRow | undefined;
    if (!r) {
      return null;
    }
    return {
      id: r.Id,
      documentName: r.DocumentName,
      encryptedFileName: r.EncryptedFileName,
      mimeType: r.MimeType,
      fileSizeBytes: Number(r.FileSizeBytes),
      createdAt: r.CreatedAt,
    };
  }

  async updateUploadName(id: string, documentName: string): Promise<void> {
    const cleanName = documentName.trim();
    if (!cleanName) {
      throw new Error('Enter a document name (e.g. Insurance).');
    }
    this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    await db.execute(
      'UPDATE ProfileUploads SET DocumentName = ? WHERE Id = ?;',
      [cleanName, id],
    );
  }

  async replaceUploadFile(
    id: string,
    oldEncryptedFileName: string,
    documentName: string,
  ): Promise<boolean> {
    const cleanName = documentName.trim();
    if (!cleanName) {
      throw new Error('Enter a document name (e.g. Insurance).');
    }
    const { dek } = this.requireContext();
    const picked = await this.security.pickAndEncryptAttachment(dek);
    if (!picked) {
      return false;
    }
    const db = this.vaultService.getDatabaseManager().getConnection();
    await db.execute(
      `UPDATE ProfileUploads
       SET DocumentName = ?, EncryptedFileName = ?, MimeType = ?, FileSizeBytes = ?
       WHERE Id = ?;`,
      [
        cleanName,
        picked.encryptedFileName,
        picked.mimeType,
        picked.fileSizeBytes,
        id,
      ],
    );
    await this.security.deleteEncryptedAttachment(oldEncryptedFileName);
    return true;
  }

  async pickAndSaveUpload(
    documentName: string,
  ): Promise<ProfileUploadItem | null> {
    const cleanName = documentName.trim();
    if (!cleanName) {
      throw new Error('Enter a document name (e.g. Insurance).');
    }
    const { dek } = this.requireContext();
    const picked = await this.security.pickAndEncryptAttachment(dek);
    if (!picked) {
      return null;
    }

    const db = this.vaultService.getDatabaseManager().getConnection();
    const id = generateUuid();
    const now = new Date().toISOString();

    await db.execute(
      `INSERT INTO ProfileUploads (
        Id, DocumentName, EncryptedFileName, MimeType, FileSizeBytes, CreatedAt
      ) VALUES (?, ?, ?, ?, ?, ?);`,
      [
        id,
        cleanName,
        picked.encryptedFileName,
        picked.mimeType,
        picked.fileSizeBytes,
        now,
      ],
    );

    return {
      id,
      documentName: cleanName,
      encryptedFileName: picked.encryptedFileName,
      mimeType: picked.mimeType,
      fileSizeBytes: picked.fileSizeBytes,
      createdAt: now,
    };
  }

  async decryptUploadBase64(encryptedFileName: string): Promise<string> {
    const { dek } = this.requireContext();
    return this.security.decryptAttachmentToBase64(encryptedFileName, dek);
  }

  async shareUpload(item: ProfileUploadItem): Promise<void> {
    const { dek } = this.requireContext();
    if (this.security.shareDecryptedAttachment) {
      await this.security.shareDecryptedAttachment(
        item.encryptedFileName,
        item.mimeType,
        item.documentName,
        dek,
      );
    }
  }

  async deleteUpload(id: string, encryptedFileName: string): Promise<void> {
    this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    await db.execute('DELETE FROM ProfileUploads WHERE Id = ?;', [id]);
    await this.security.deleteEncryptedAttachment(encryptedFileName);
  }
}
