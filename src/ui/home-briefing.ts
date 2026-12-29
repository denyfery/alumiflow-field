import { buildFieldTasks, compareTaskSchedule, deviceTimeZone, groupFieldTasks, isActiveTask, overdueDays } from '@/ui/field-tasks';
import type { MobileInstallation, MobileSurvey } from '@/types/api';

export function homeClock(now: Date, timeZone?: string | null) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: timeZone || deviceTimeZone(),
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const part = (key: string) => parts.find(value => value.type === key)?.value ?? '';
  return { today: `${part('year')}-${part('month')}-${part('day')}`, hour: Number(part('hour')), time: `${part('hour')}:${part('minute')}` };
}

export function buildHomeBriefing(surveys: MobileSurvey[], installations: MobileInstallation[], today: string, timeZone?: string) {
  const tasks = buildFieldTasks(surveys, installations, timeZone);
  const groups = groupFieldTasks(tasks, today);
  const done = groups.today.filter(task => task.status === 'completed').length;
  const total = groups.today.filter(task => task.status !== 'cancelled').length;
  const inProgress = tasks.filter(task => task.status === 'in_progress').sort(compareTaskSchedule);
  const upcoming = groups.upcoming[0] ?? null;
  const priority = inProgress[0] ?? groups.today.find(isActiveTask) ?? groups.overdue[0] ?? upcoming;
  const maxOverdueDays = groups.overdue.reduce((days, task) => Math.max(days, overdueDays(task, today)), 0);
  return { priority, done, total, maxOverdueDays, overdueCount: groups.overdue.length, ratio: total ? done / total : 0, allComplete: total > 0 && done === total };
}
