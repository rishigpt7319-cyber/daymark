export const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString('en-IN')}`;
export const minusRupees = (paise: number) => `\u2212${rupees(paise)}`;

export function datePill(iso: string): string {
  const d = new Date(`${iso}T12:00:00+05:30`);
  const part = (o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('en-GB', { ...o, timeZone: 'Asia/Kolkata' });
  return `${part({ weekday: 'short' })}, ${part({ day: 'numeric' })} ${part({ month: 'short' })}`.toUpperCase();
}

export const timeLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });

export function daysLeft(today: string, end: string): number {
  const ms = Date.parse(`${end}T00:00:00+05:30`) - Date.parse(`${today}T00:00:00+05:30`);
  return Math.max(0, Math.round(ms / 86_400_000));
}

export const endsLabel = (end: string) =>
  `Ends ${new Date(`${end}T12:00:00+05:30`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}`;
