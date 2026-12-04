/** مدل دادهٔ تقویم — همان ساختاری که `data/calendar.json` دارد. */

export type WindowKind = 'active' | 'frozen';

export interface CalendarWindow {
  id: string;
  fa: string;
  kind: WindowKind;
  from: string;
  to: string | null;
  summary: string;
  note: string;
  rule: string;
}

export interface CalendarEvent {
  id: string;
  j: string;
  t: string;
  fa: string;
  owner: string;
  gate: boolean;
  tentative?: boolean;
}

export interface CalendarData {
  version: number;
  title: string;
  subtitle: string;
  anchor: { jy: number; jm: number; jd: number; g: string };
  horizon: { from: string; to: string };
  sourceOfTruth: string;
  note: string;
  windows: CalendarWindow[];
  tracks: Record<string, { fa: string }>;
  events: CalendarEvent[];
  rules: string[];
}
