import { Share } from 'react-native';
import { getNativeSecurity } from '../../core/crypto/nativeSecurityBridge';
import { CardDetail, CardType } from '../../features/cards/domain/entities/Card';
import { formatCardNumberForDisplay } from '../../features/cards/domain/use-cases/CardUseCases';
import {
  DocumentDetail,
  DocumentType,
} from '../../features/documents/domain/entities/Document';
import { isoToDisplayDate } from './dateFormat';

const DOC_SHARE_PREFIX: Record<DocumentType, string> = {
  [DocumentType.DrivingLicence]: 'DL',
  [DocumentType.PAN]: 'PAN',
  [DocumentType.Aadhaar]: 'Aadhaar',
  [DocumentType.Passport]: 'Passport',
  [DocumentType.VoterId]: 'Voter ID',
  [DocumentType.Other]: 'Document',
};

export async function copySensitiveValue(text: string): Promise<void> {
  const security = getNativeSecurity();
  if (security.copyToClipboard) {
    await security.copyToClipboard(text);
  }
}

export function formatDocumentShareText(doc: DocumentDetail): string {
  const prefix = DOC_SHARE_PREFIX[doc.documentType];
  const lines: string[] = [
    `${prefix} Name : ${doc.displayName}`,
    `${prefix} Number : ${doc.documentNumber}`,
  ];
  if (doc.holderName) {
    lines.push(`${prefix} Holder : ${doc.holderName}`);
  }
  if (doc.issueDate) {
    lines.push(`${prefix} Issue Date : ${isoToDisplayDate(doc.issueDate)}`);
  }
  if (doc.expiryDate) {
    lines.push(`${prefix} Expiry Date : ${isoToDisplayDate(doc.expiryDate)}`);
  }
  if (doc.issuingAuthority) {
    lines.push(`${prefix} Authority : ${doc.issuingAuthority}`);
  }
  return lines.join('\n');
}

export function formatCardShareText(card: CardDetail): string {
  const lines: string[] = [
    `Card Name : ${card.nickname}`,
    `Card Type : ${card.cardType === CardType.Credit ? 'Credit' : 'Debit'}`,
    `Card Number : ${formatCardNumberForDisplay(card.cardNumber)}`,
  ];
  if (card.cardholderName) {
    lines.push(`Card Holder : ${card.cardholderName}`);
  }
  if (card.issuerName) {
    lines.push(`Issuer : ${card.issuerName}`);
  }
  if (card.network) {
    lines.push(`Network : ${card.network}`);
  }
  if (card.expiryMonth && card.expiryYear) {
    lines.push(
      `Expiry : ${String(card.expiryMonth).padStart(2, '0')}/${card.expiryYear}`,
    );
  }
  return lines.join('\n');
}

export async function shareFormattedText(message: string): Promise<void> {
  await Share.share({ message });
}
