import {
  CalendarEventDetail,
  CalendarEventInput,
  CalendarEventItem,
} from '../entities/CalendarEvent';

export interface CalendarRepository {
  listAll(): Promise<CalendarEventItem[]>;
  getById(id: string): Promise<CalendarEventDetail | null>;
  create(input: CalendarEventInput): Promise<CalendarEventItem>;
  update(id: string, input: CalendarEventInput): Promise<CalendarEventItem>;
  delete(id: string): Promise<void>;
}
