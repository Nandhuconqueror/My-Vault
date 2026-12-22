import {
  ENCRYPTION_VERSION,
  EncryptedEnvelope,
  EncryptionService,
} from '../../../../core/crypto/encryptionService';
import { VaultService } from '../../../../core/secure-storage/vaultService';
import { generateUuid } from '../../../../shared/utils/id';
import {
  CardDetail,
  CardInput,
  CardSummary,
  CardType,
} from '../../domain/entities/Card';
import { CardRepository } from '../../domain/repositories/CardRepository';
import { maskCardNumber } from '../../domain/use-cases/CardUseCases';

interface CardRow {
  Id: string;
  CardType: number;
  Nickname: string;
  IssuerName: string | null;
  Network: string | null;
  CardholderNameCipher: string | null;
  CardNumberCipher: string;
  CardNumberNonce: string;
  CardNumberTag: string;
  ExpiryMonth: number | null;
  ExpiryYear: number | null;
  BillingCycleDay: number | null;
  PaymentDueDay: number | null;
  IsArchived: number;
  CreatedAt: string;
  UpdatedAt: string;
}

export class SqliteCardRepository implements CardRepository {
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

  private async decryptCardNumber(
    row: CardRow,
    dek: string,
  ): Promise<string> {
    return this.encryptionService.decryptField(
      {
        version: ENCRYPTION_VERSION,
        ciphertext: String(row.CardNumberCipher),
        nonce: String(row.CardNumberNonce),
        tag: String(row.CardNumberTag),
      },
      dek,
    );
  }

  private async decryptCardholderName(
    cipherJson: string | null,
    dek: string,
  ): Promise<string | null> {
    if (!cipherJson) {
      return null;
    }
    const envelope = JSON.parse(cipherJson) as EncryptedEnvelope;
    return this.encryptionService.decryptField(envelope, dek);
  }

  async listAll(): Promise<CardSummary[]> {
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const result = await db.execute(
      `SELECT Id, CardType, Nickname, IssuerName, Network,
              CardNumberCipher, CardNumberNonce, CardNumberTag,
              ExpiryMonth, ExpiryYear, BillingCycleDay, PaymentDueDay, IsArchived,
              CreatedAt, UpdatedAt
       FROM Cards
       WHERE IsArchived = 0
       ORDER BY UpdatedAt DESC;`,
    );

    const rows = (result.rows ?? []) as unknown as CardRow[];
    const summaries: CardSummary[] = [];

    for (const row of rows) {
      const fullNumber = await this.decryptCardNumber(row, dek);
      summaries.push({
        id: row.Id,
        cardType: row.CardType as CardType,
        nickname: row.Nickname,
        issuerName: row.IssuerName ?? null,
        network: row.Network ?? null,
        maskedNumber: maskCardNumber(fullNumber),
        expiryMonth: row.ExpiryMonth ?? null,
        expiryYear: row.ExpiryYear ?? null,
        billingCycleDay: row.BillingCycleDay ?? null,
        paymentDueDay: row.PaymentDueDay ?? null,
        isArchived: Boolean(row.IsArchived),
        createdAt: row.CreatedAt,
        updatedAt: row.UpdatedAt,
      });
    }

    return summaries;
  }

  async getById(id: string): Promise<CardDetail | null> {
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const result = await db.execute('SELECT * FROM Cards WHERE Id = ?;', [id]);
    const row = result.rows?.[0] as unknown as CardRow | undefined;
    if (!row) {
      return null;
    }

    const [cardNumber, cardholderName] = await Promise.all([
      this.decryptCardNumber(row, dek),
      this.decryptCardholderName(row.CardholderNameCipher, dek),
    ]);

    return {
      id: row.Id,
      cardType: row.CardType as CardType,
      nickname: row.Nickname,
      issuerName: row.IssuerName ?? null,
      network: row.Network ?? null,
      cardholderName,
      cardNumber,
      maskedNumber: maskCardNumber(cardNumber),
      expiryMonth: row.ExpiryMonth ?? null,
      expiryYear: row.ExpiryYear ?? null,
      billingCycleDay: row.BillingCycleDay ?? null,
      paymentDueDay: row.PaymentDueDay ?? null,
      isArchived: Boolean(row.IsArchived),
      createdAt: row.CreatedAt,
      updatedAt: row.UpdatedAt,
    };
  }

  async create(input: CardInput): Promise<CardSummary> {
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();

    const id = generateUuid();
    const now = new Date().toISOString();

    const numberEnvelope = await this.encryptionService.encryptField(
      input.cardNumber,
      dek,
    );
    const holderEnvelopeJson = input.cardholderName
      ? JSON.stringify(
          await this.encryptionService.encryptField(input.cardholderName, dek),
        )
      : null;

    await db.execute(
      `INSERT INTO Cards (
        Id, CardType, Nickname, IssuerName, Network,
        CardholderNameCipher, CardNumberCipher, CardNumberNonce, CardNumberTag,
        ExpiryMonth, ExpiryYear, BillingCycleDay, PaymentDueDay, IsArchived, CreatedAt, UpdatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?);`,
      [
        id,
        input.cardType,
        input.nickname,
        input.issuerName ?? null,
        input.network ?? null,
        holderEnvelopeJson,
        numberEnvelope.ciphertext,
        numberEnvelope.nonce,
        numberEnvelope.tag,
        input.expiryMonth ?? null,
        input.expiryYear ?? null,
        input.billingCycleDay ?? null,
        input.paymentDueDay ?? null,
        now,
        now,
      ],
    );

    return {
      id,
      cardType: input.cardType,
      nickname: input.nickname,
      issuerName: input.issuerName ?? null,
      network: input.network ?? null,
      maskedNumber: maskCardNumber(input.cardNumber),
      expiryMonth: input.expiryMonth ?? null,
      expiryYear: input.expiryYear ?? null,
      billingCycleDay: input.billingCycleDay ?? null,
      paymentDueDay: input.paymentDueDay ?? null,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
  }

  async update(id: string, input: CardInput): Promise<CardSummary> {
    const { dek } = this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    const now = new Date().toISOString();

    const numberEnvelope = await this.encryptionService.encryptField(
      input.cardNumber,
      dek,
    );
    const holderEnvelopeJson = input.cardholderName
      ? JSON.stringify(
          await this.encryptionService.encryptField(input.cardholderName, dek),
        )
      : null;

    await db.execute(
      `UPDATE Cards
       SET CardType = ?, Nickname = ?, IssuerName = ?, Network = ?,
           CardholderNameCipher = ?, CardNumberCipher = ?, CardNumberNonce = ?, CardNumberTag = ?,
           ExpiryMonth = ?, ExpiryYear = ?, BillingCycleDay = ?, PaymentDueDay = ?, UpdatedAt = ?
       WHERE Id = ?;`,
      [
        input.cardType,
        input.nickname,
        input.issuerName ?? null,
        input.network ?? null,
        holderEnvelopeJson,
        numberEnvelope.ciphertext,
        numberEnvelope.nonce,
        numberEnvelope.tag,
        input.expiryMonth ?? null,
        input.expiryYear ?? null,
        input.billingCycleDay ?? null,
        input.paymentDueDay ?? null,
        now,
        id,
      ],
    );

    return {
      id,
      cardType: input.cardType,
      nickname: input.nickname,
      issuerName: input.issuerName ?? null,
      network: input.network ?? null,
      maskedNumber: maskCardNumber(input.cardNumber),
      expiryMonth: input.expiryMonth ?? null,
      expiryYear: input.expiryYear ?? null,
      billingCycleDay: input.billingCycleDay ?? null,
      paymentDueDay: input.paymentDueDay ?? null,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };
  }

  async delete(id: string): Promise<void> {
    this.requireContext();
    const db = this.vaultService.getDatabaseManager().getConnection();
    await db.execute('DELETE FROM Cards WHERE Id = ?;', [id]);
  }
}
