export const control =
  'inline-flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold disabled:opacity-50 focus-visible:outline-orange-700';
export const secondary = control + ' border border-stone-200 bg-white text-stone-800 hover:bg-stone-50';
export const primary = control + ' bg-orange-700 text-white hover:bg-orange-800';
export const field =
  'min-h-11 w-full min-w-0 rounded-xl border border-stone-200 bg-white px-3 text-base focus:outline-orange-700';
export const panel = 'flex min-w-0 flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 sm:p-4';
export const slots = (type: string) =>
  type === 'both' ? 'Lunch + Dinner' : type === 'dinner' ? 'Dinner' : type === 'lunch' ? 'Lunch' : type || 'Meal';
export const isoDay = (date: Date) => new Date(date.getTime() + 19800000).toISOString().slice(0, 10);
export function dayLabel(date?: string, withTime = false) {
  if (!date || !Number.isFinite(Date.parse(date))) return '—';
  return new Date(date).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
    timeZone: withTime ? 'Asia/Kolkata' : 'UTC',
    ...(withTime ? ({ hour: 'numeric', minute: '2-digit' } as const) : {}),
  });
}
export function dateInput(value?: string | Date) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0,10) : '';
}
