import { addDays, differenceInCalendarDays, format, parseISO, startOfDay } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function addDaysISO(baseDateISO: string, days: number): string {
  const base = parseISO(baseDateISO.length === 10 ? `${baseDateISO}T00:00:00` : baseDateISO);
  return format(addDays(base, days), 'yyyy-MM-dd');
}

export function formatDateID(dateStr?: string, pattern = 'd MMM yyyy'): string {
  if (!dateStr) return '-';
  try {
    const parsed = parseISO(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
    return format(parsed, pattern, { locale: idLocale });
  } catch {
    return dateStr;
  }
}

export function formatMonthYearID(year: number, monthIndex: number): string {
  return format(new Date(year, monthIndex, 1), 'MMMM yyyy', { locale: idLocale });
}

export function formatShortMonthID(year: number, monthIndex: number): string {
  return format(new Date(year, monthIndex, 1), 'MMM', { locale: idLocale });
}

export function daysUntilDue(dueDateStr: string): number {
  const today = startOfDay(new Date());
  const due = startOfDay(parseISO(dueDateStr.length === 10 ? `${dueDateStr}T00:00:00` : dueDateStr));
  return differenceInCalendarDays(due, today);
}

export function wasReturnedLate(dueDateStr: string, returnedAtStr?: string): number {
  if (!returnedAtStr) return 0;
  const due = startOfDay(parseISO(dueDateStr.length === 10 ? `${dueDateStr}T00:00:00` : dueDateStr));
  const ret = startOfDay(parseISO(returnedAtStr.length === 10 ? `${returnedAtStr}T00:00:00` : returnedAtStr));
  const diff = differenceInCalendarDays(ret, due);
  return diff > 0 ? diff : 0;
}

export function formatRupiah(amount: number): string {
  if (!amount || amount <= 0) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function isInMonth(dateStr: string, year: number, monthIndex: number): boolean {
  try {
    const d = parseISO(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
    return d.getFullYear() === year && d.getMonth() === monthIndex;
  } catch {
    return false;
  }
}
