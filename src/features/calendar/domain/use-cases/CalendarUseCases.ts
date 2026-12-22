import { getTodayIsoDate } from '../../../payments/domain/use-cases/PaymentUseCases';
import {
  CalendarEventDetail,
  CalendarEventInput,
  CalendarEventItem,
  CalendarEventType,
} from '../entities/CalendarEvent';
import { CalendarRepository } from '../repositories/CalendarRepository';

export const EVENT_TYPE_LABELS: Record<CalendarEventType, string> = {
  [CalendarEventType.Birthday]: 'Birthday',
  [CalendarEventType.Anniversary]: 'Anniversary',
  [CalendarEventType.SpecialDay]: 'Special Day',
  [CalendarEventType.Renewal]: 'Renewal',
  [CalendarEventType.Other]: 'Other',
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Resolves the date on which an event occurs in a given target year,
 * clamping Feb 29 to Feb 28 in non-leap years.
 */
export function resolveDateInYear(eventDateIso: string, year: number): string {
  const [, monthStr, dayStr] = eventDateIso.split('-');
  const month = Number.parseInt(monthStr, 10);
  const day = Number.parseInt(dayStr, 10);
  const maxDay = new Date(year, month, 0).getDate();
  const clampedDay = Math.min(day, maxDay);
  return `${year}-${String(month).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

/**
 * Returns the next occurrence date (YYYY-MM-DD) on or after `todayIso` for
 * reminder scheduling.
 */
export function getNextEventOccurrenceDate(
  eventDateIso: string,
  repeatYearly: boolean,
  todayIso: string = getTodayIsoDate(),
): string {
  if (!repeatYearly) {
    return eventDateIso;
  }
  const todayYear = Number.parseInt(todayIso.slice(0, 4), 10);
  const thisYearDate = resolveDateInYear(eventDateIso, todayYear);
  if (thisYearDate >= todayIso) {
    return thisYearDate;
  }
  return resolveDateInYear(eventDateIso, todayYear + 1);
}

export function validateCalendarEventInput(
  input: CalendarEventInput,
): string | null {
  if (!input.title.trim()) {
    return 'Event title is required.';
  }
  if (!ISO_DATE_RE.test(input.eventDate.trim())) {
    return 'Event date must use YYYY-MM-DD format.';
  }
  return null;
}

export class CalendarUseCases {
  constructor(private readonly repository: CalendarRepository) {}

  async listEvents(): Promise<CalendarEventItem[]> {
    return this.repository.listAll();
  }

  async getEventDetail(id: string): Promise<CalendarEventDetail | null> {
    return this.repository.getById(id);
  }

  async createEvent(input: CalendarEventInput): Promise<CalendarEventItem> {
    const error = validateCalendarEventInput(input);
    if (error) {
      throw new Error(error);
    }
    return this.repository.create({
      ...input,
      title: input.title.trim(),
      eventDate: input.eventDate.trim(),
      personLabel: input.personLabel?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
    });
  }

  async updateEvent(
    id: string,
    input: CalendarEventInput,
  ): Promise<CalendarEventItem> {
    const error = validateCalendarEventInput(input);
    if (error) {
      throw new Error(error);
    }
    return this.repository.update(id, {
      ...input,
      title: input.title.trim(),
      eventDate: input.eventDate.trim(),
      personLabel: input.personLabel?.trim() || undefined,
      notes: input.notes?.trim() || undefined,
    });
  }

  async deleteEvent(id: string): Promise<void> {
    return this.repository.delete(id);
  }
}
