import { CalendarEventType } from '../domain/entities/CalendarEvent';
import {
  getNextEventOccurrenceDate,
  resolveDateInYear,
  validateCalendarEventInput,
} from '../domain/use-cases/CalendarUseCases';

describe('CalendarUseCases helpers', () => {
  it('resolves yearly recurring dates including leap-day clamping', () => {
    expect(resolveDateInYear('2024-02-29', 2026)).toBe('2026-02-28');
    expect(resolveDateInYear('2024-02-29', 2028)).toBe('2028-02-29');

    expect(
      getNextEventOccurrenceDate('1995-05-10', true, '2026-12-21'),
    ).toBe('2027-05-10');
    expect(
      getNextEventOccurrenceDate('1995-12-25', true, '2026-12-21'),
    ).toBe('2026-12-25');
    expect(
      getNextEventOccurrenceDate('2026-01-10', false, '2026-12-21'),
    ).toBe('2026-01-10');
  });

  it('validates calendar event input', () => {
    expect(
      validateCalendarEventInput({
        eventType: CalendarEventType.Birthday,
        title: '',
        eventDate: '2026-12-25',
        repeatYearly: true,
      }),
    ).toBe('Event title is required.');

    expect(
      validateCalendarEventInput({
        eventType: CalendarEventType.Anniversary,
        title: 'Wedding Anniversary',
        eventDate: '25-12-2026',
        repeatYearly: true,
      }),
    ).toBe('Event date must use YYYY-MM-DD format.');

    expect(
      validateCalendarEventInput({
        eventType: CalendarEventType.Birthday,
        title: 'Birthday',
        eventDate: '2026-12-25',
        repeatYearly: true,
      }),
    ).toBeNull();
  });
});
