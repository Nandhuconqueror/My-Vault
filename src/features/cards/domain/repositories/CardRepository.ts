import { CardDetail, CardInput, CardSummary } from '../entities/Card';

export interface CardRepository {
  listAll(): Promise<CardSummary[]>;
  getById(id: string): Promise<CardDetail | null>;
  create(input: CardInput): Promise<CardSummary>;
  update(id: string, input: CardInput): Promise<CardSummary>;
  delete(id: string): Promise<void>;
}
