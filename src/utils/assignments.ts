import { isActiveTask, scheduleDate } from '@/ui/field-tasks';

export function groupAssignments<T extends { status: string }>(
  items: T[], dateOf: (item: T) => string, todayKey: string, timeZone?: string,
) {
  const active = items.filter(isActiveTask);
  const today: T[] = [], overdue: T[] = [], upcoming: T[] = [], unscheduled: T[] = [];
  for (const item of active) {
    const date = scheduleDate(dateOf(item), timeZone);
    if (!date) unscheduled.push(item);
    else if (date < todayKey) overdue.push(item);
    else if (date === todayKey) today.push(item);
    else upcoming.push(item);
  }
  return { active, today, overdue, upcoming, unscheduled };
}
