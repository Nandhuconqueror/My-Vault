import {
  DocumentAttachment,
  DocumentDetail,
  DocumentInput,
  DocumentSummary,
} from '../entities/Document';

export interface DocumentRepository {
  listAll(): Promise<DocumentSummary[]>;
  getById(id: string): Promise<DocumentDetail | null>;
  create(input: DocumentInput): Promise<DocumentSummary>;
  update(id: string, input: DocumentInput): Promise<DocumentSummary>;
  delete(id: string): Promise<void>;
  pickAndAddAttachment(documentId: string): Promise<DocumentAttachment | null>;
  decryptAttachmentBase64(encryptedFileName: string): Promise<string>;
  deleteAttachment(
    attachmentId: string,
    encryptedFileName: string,
  ): Promise<void>;
}
