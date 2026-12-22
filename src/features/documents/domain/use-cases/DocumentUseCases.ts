import {
  DocumentAttachment,
  DocumentDetail,
  DocumentInput,
  DocumentSummary,
  DocumentType,
} from '../entities/Document';
import { DocumentRepository } from '../repositories/DocumentRepository';

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  [DocumentType.DrivingLicence]: 'Driving Licence',
  [DocumentType.PAN]: 'PAN',
  [DocumentType.Aadhaar]: 'Aadhaar',
  [DocumentType.Passport]: 'Passport',
  [DocumentType.VoterId]: 'Voter ID',
  [DocumentType.Other]: 'Other',
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function maskDocumentNumber(raw: string): string {
  const clean = raw.replace(/\s+/g, '');
  if (clean.length <= 4) {
    return clean ? `•••• ${clean}` : '••••';
  }
  return `•••• ${clean.slice(-4)}`;
}

export function validateDocumentInput(input: DocumentInput): string | null {
  if (!input.displayName.trim()) {
    return 'Document display name is required.';
  }

  const normalizedNumber = input.documentNumber.trim();
  if (!normalizedNumber) {
    return 'Document number is required.';
  }

  if (input.documentType === DocumentType.PAN) {
    const pan = normalizedNumber.toUpperCase();
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
      return 'PAN must be 10 characters (e.g. ABCDE1234F).';
    }
  }

  if (input.documentType === DocumentType.Aadhaar) {
    const digits = normalizedNumber.replace(/\D/g, '');
    if (digits.length !== 12) {
      return 'Aadhaar number must be 12 digits.';
    }
  }

  if (input.issueDate && !ISO_DATE_RE.test(input.issueDate)) {
    return 'Issue date must use YYYY-MM-DD format.';
  }

  if (input.expiryDate && !ISO_DATE_RE.test(input.expiryDate)) {
    return 'Expiry date must use YYYY-MM-DD format.';
  }

  return null;
}

export class DocumentUseCases {
  constructor(private readonly repository: DocumentRepository) {}

  async listDocuments(): Promise<DocumentSummary[]> {
    return this.repository.listAll();
  }

  async getDocumentDetail(id: string): Promise<DocumentDetail | null> {
    return this.repository.getById(id);
  }

  async createDocument(input: DocumentInput): Promise<DocumentSummary> {
    const error = validateDocumentInput(input);
    if (error) {
      throw new Error(error);
    }
    return this.repository.create({
      ...input,
      displayName: input.displayName.trim(),
      holderName: input.holderName?.trim() || undefined,
      documentNumber: input.documentNumber.trim(),
      issueDate: input.issueDate?.trim() || null,
      expiryDate: input.expiryDate?.trim() || null,
      issuingAuthority: input.issuingAuthority?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
    });
  }

  async updateDocument(
    id: string,
    input: DocumentInput,
  ): Promise<DocumentSummary> {
    const error = validateDocumentInput(input);
    if (error) {
      throw new Error(error);
    }
    return this.repository.update(id, {
      ...input,
      displayName: input.displayName.trim(),
      holderName: input.holderName?.trim() || undefined,
      documentNumber: input.documentNumber.trim(),
      issueDate: input.issueDate?.trim() || null,
      expiryDate: input.expiryDate?.trim() || null,
      issuingAuthority: input.issuingAuthority?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
    });
  }

  async deleteDocument(id: string): Promise<void> {
    return this.repository.delete(id);
  }

  async pickAndAddAttachment(
    documentId: string,
  ): Promise<DocumentAttachment | null> {
    return this.repository.pickAndAddAttachment(documentId);
  }

  async decryptAttachmentBase64(encryptedFileName: string): Promise<string> {
    return this.repository.decryptAttachmentBase64(encryptedFileName);
  }

  async deleteAttachment(
    attachmentId: string,
    encryptedFileName: string,
  ): Promise<void> {
    return this.repository.deleteAttachment(attachmentId, encryptedFileName);
  }
}
