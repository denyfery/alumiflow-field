import type { MobileSurvey, MobileInstallation } from '@/types/api';

const DAY_MS = 86_400_000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export type FieldTask = {
  key: string;
  id: number;
  kind: 'survey' | 'installation';
  number: string;
  title: string | null;
  date: string;
  time: string;
  status: string;
  customer: MobileSurvey['customer'] | MobileInstallation['customer'];
  address: string | null;
  createdAt?: string | null;
  closedAt?: string | null;
};

export function deviceTimeZone() {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta';
}

export function calendarKey(date: Date, timeZone = deviceTimeZone()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const part = (key: string) => parts.find(value => value.type === key)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function scheduleDate(value: string | null | undefined, timeZone?: string) {
  if (!value) return '';
  if (DATE_ONLY.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : calendarKey(date, timeZone);
}

export function formatFieldTime(value: string | null | undefined) {
  return value?.match(/^\d{2}[:.]\d{2}/)?.[0].replace(':', '.') ?? '';
}

export function isActiveTask(task: { status: string }) {
  return task.status !== 'completed' && task.status !== 'cancelled';
}

export function overdueDays(task: FieldTask, today: string) {
  if (!isActiveTask(task) || !task.date || task.date >= today) return 0;
  return Math.round((Date.parse(today) - Date.parse(task.date)) / DAY_MS);
}

export function overdueTone(days: number) {
  return days >= 3 ? 'danger' : 'warning';
}

export function buildFieldTasks(surveys: MobileSurvey[], installations: MobileInstallation[], timeZone?: string): FieldTask[] {
  return [
    ...surveys.map((survey): FieldTask => ({
      key: `survey:${survey.id}`, id: survey.id, kind: 'survey', number: survey.survey_number,
      title: null, date: scheduleDate(survey.survey_date, timeZone), time: formatFieldTime(survey.scheduled_time),
      status: survey.status, customer: survey.customer, address: survey.address || survey.customer?.address || null,
      createdAt: survey.created_at, closedAt: survey.completed_at || survey.updated_at,
    })),
    ...installations.map((installation): FieldTask => ({
      key: `installation:${installation.id}`, id: installation.id, kind: 'installation', number: installation.job_number ?? `#${installation.id}`,
      title: installation.job_title, date: scheduleDate(installation.scheduled_date, timeZone), time: formatFieldTime(installation.start_time),
      status: installation.status, customer: installation.customer, address: installation.customer?.address ?? null,
      createdAt: installation.created_at, closedAt: installation.completed_at || installation.updated_at,
    })),
  ];
}

export function compareTaskSchedule(a: FieldTask, b: FieldTask) {
  return (a.date || '9999').localeCompare(b.date || '9999')
    || (a.time || '99').localeCompare(b.time || '99') || a.id - b.id;
}

const todayRank = (task: FieldTask) => task.status === 'in_progress' ? 0 : isActiveTask(task) ? 1 : 2;

export function groupFieldTasks(tasks: FieldTask[], today: string) {
  const groups: Record<'overdue' | 'today' | 'upcoming' | 'unscheduled' | 'done', FieldTask[]> = {
    overdue: [], today: [], upcoming: [], unscheduled: [], done: [],
  };
  for (const task of tasks) {
    if (task.date === today) groups.today.push(task);
    else if (!isActiveTask(task)) groups.done.push(task);
    else if (!task.date) groups.unscheduled.push(task);
    else if (task.date < today) groups.overdue.push(task);
    else groups.upcoming.push(task);
  }
  groups.today.sort((a, b) => todayRank(a) - todayRank(b) || compareTaskSchedule(a, b));
  groups.overdue.sort(compareTaskSchedule);
  groups.upcoming.sort(compareTaskSchedule);
  groups.unscheduled.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '') || b.id - a.id);
  groups.done.sort((a, b) => (b.closedAt || b.date).localeCompare(a.closedAt || a.date) || b.id - a.id);
  return groups;
}

export function groupRecentClosedTasks(tasks: FieldTask[], today: string, timeZone?: string) {
  const todayTime = Date.parse(today);
  const recent = tasks.flatMap(task => {
    if (isActiveTask(task)) return [];
    const date = scheduleDate(task.closedAt, timeZone) || task.date;
    const age = (todayTime - Date.parse(date)) / DAY_MS;
    return age >= 0 && age < 30 ? [{ task, date }] : [];
  }).sort((a, b) => b.date.localeCompare(a.date)
    || (Date.parse(b.task.closedAt ?? '') || 0) - (Date.parse(a.task.closedAt ?? '') || 0)
    || b.task.id - a.task.id);

  const groups = new Map<string, FieldTask[]>();
  for (const { task, date } of recent) {
    const items = groups.get(date);
    if (items) items.push(task);
    else groups.set(date, [task]);
  }
  return groups;
}
