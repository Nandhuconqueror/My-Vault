export enum CalendarEventType {
  Birthday = 1,
  Anniversary = 2,
  SpecialDay = 3,
  Renewal = 4,
  Other = 5,
}

export interface CalendarEventItem {
  id: string;
  eventType: CalendarEventType;
  title: string;
  eventDate: string;
  repeatYearly: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEventDetail extends CalendarEventItem {
  personLabel: string | null;
  notes: string | null;
}

export interface CalendarEventInput {
  eventType: CalendarEventType;
  title: string;
  eventDate: string;
  repeatYearly: boolean;
  personLabel?: string;
  notes?: string;
}
