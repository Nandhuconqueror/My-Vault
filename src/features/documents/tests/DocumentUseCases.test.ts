import { DocumentType } from '../domain/entities/Document';
import {
  maskDocumentNumber,
  validateDocumentInput,
} from '../domain/use-cases/DocumentUseCases';

describe('DocumentUseCases helpers', () => {
  it('masks document numbers preserving only last 4 characters', () => {
    expect(maskDocumentNumber('ABCDE1234F')).toBe('•••• 234F');
    expect(maskDocumentNumber('1234 5678 9012')).toBe('•••• 9012');
  });

  it('validates PAN, Aadhaar, and ISO dates', () => {
    expect(
      validateDocumentInput({
        documentType: DocumentType.PAN,
        displayName: 'My PAN',
        documentNumber: 'INVALID',
      }),
    ).toBe('PAN must be 10 characters (e.g. ABCDE1234F).');

    expect(
      validateDocumentInput({
        documentType: DocumentType.PAN,
        displayName: 'My PAN',
        documentNumber: 'ABCDE1234F',
      }),
    ).toBeNull();

    expect(
      validateDocumentInput({
        documentType: DocumentType.Aadhaar,
        displayName: 'My Aadhaar',
        documentNumber: '12345',
      }),
    ).toBe('Aadhaar number must be 12 digits.');

    expect(
      validateDocumentInput({
        documentType: DocumentType.DrivingLicence,
        displayName: 'DL',
        documentNumber: 'TN0120200001234',
        expiryDate: '20-12-2030',
      }),
    ).toBe('Expiry date must use YYYY-MM-DD format.');
  });
});
