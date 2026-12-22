import {
  computeReminderScheduledAt,
  formatOffsetLabel,
} from '../domain/use-cases/ReminderUseCases';

describe('ReminderUseCases helpers', () => {
  it('computes scheduled date at 09:00 local time minus offset', () => {
    const onDueDate = computeReminderScheduledAt('2026-12-25', 0);
    expect(onDueDate.getFullYear()).toBe(2026);
    expect(onDueDate.getMonth()).toBe(11);
    expect(onDueDate.getDate()).toBe(25);
    expect(onDueDate.getHours()).toBe(9);

    const threeDaysBefore = computeReminderScheduledAt('2026-12-25', 4320);
    expect(threeDaysBefore.getDate()).toBe(22);
    expect(threeDaysBefore.getHours()).toBe(9);
  });

  it('formats offset labels cleanly', () => {
    expect(formatOffsetLabel(10080)).toBe('7 days before');
    expect(formatOffsetLabel(4320)).toBe('3 days before');
    expect(formatOffsetLabel(1440)).toBe('1 day before');
    expect(formatOffsetLabel(0)).toBe('On due date');
  });
});
