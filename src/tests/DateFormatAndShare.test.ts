import { DocumentType } from '../features/documents/domain/entities/Document';
import {
  displayDateToIso,
  formatDateInput,
  isoToDisplayDate,
} from '../shared/utils/dateFormat';
import { formatDocumentShareText } from '../shared/utils/shareAndCopy';

describe('dateFormat and share formatting', () => {
  it('auto-inserts hyphens in dd-MM-yyyy input', () => {
    expect(formatDateInput('14', '1')).toBe('14-');
    expect(formatDateInput('1405', '14-0')).toBe('14-05-');
    expect(formatDateInput('14052041', '14-05-204')).toBe('14-05-2041');
  });

  it('converts between dd-MM-yyyy and YYYY-MM-DD', () => {
    expect(displayDateToIso('14-05-2041')).toBe('2041-05-14');
    expect(isoToDisplayDate('2041-05-14')).toBe('14-05-2041');
    expect(displayDateToIso('31-02-2026')).toBeNull();
  });

  it('formats DL share text with Key : Value and dd-MM-yyyy', () => {
    const text = formatDocumentShareText({
      id: '1',
      documentType: DocumentType.DrivingLicence,
      displayName: 'Personal DL',
      maskedNumber: '•••• 7890',
      documentNumber: '1234567890',
      holderName: null,
      issueDate: null,
      expiryDate: '2041-05-14',
      issuingAuthority: null,
      notes: null,
      attachments: [],
      createdAt: '',
      updatedAt: '',
    });

    expect(text).toContain('DL Name : Personal DL');
    expect(text).toContain('DL Number : 1234567890');
    expect(text).toContain('DL Expiry Date : 14-05-2041');
  });
});
