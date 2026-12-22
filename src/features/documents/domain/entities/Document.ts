export enum DocumentType {
  DrivingLicence = 1,
  PAN = 2,
  Aadhaar = 3,
  Passport = 4,
  VoterId = 5,
  Other = 6,
}

export interface DocumentAttachment {
  id: string;
  documentId: string;
  encryptedFileName: string;
  mimeType: string;
  fileSizeBytes: number;
  encryptionVersion: number;
  createdAt: string;
}

export interface DocumentSummary {
  id: string;
  documentType: DocumentType;
  displayName: string;
  maskedNumber: string;
  issueDate: string | null;
  expiryDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentDetail extends DocumentSummary {
  holderName: string | null;
  documentNumber: string;
  issuingAuthority: string | null;
  notes: string | null;
  attachments: DocumentAttachment[];
}

export interface DocumentInput {
  documentType: DocumentType;
  displayName: string;
  holderName?: string;
  documentNumber: string;
  issueDate?: string | null;
  expiryDate?: string | null;
  issuingAuthority?: string;
  notes?: string;
}
