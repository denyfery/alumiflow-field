import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '@/auth/session-provider';
import { FieldIcon } from '@/components/field-icon';
import { FieldTaskCard } from '@/components/field-task-card';
import { EmptyState, FieldActionButton, FieldErrorCard } from '@/components/field-ui';
import { FieldPageHeading } from '@/components/field-page-heading';
import { TaskFilterStrip } from '@/components/task-filter-strip';
import { useTaskFilter, type TaskFilter } from '@/ui/task-filter-session';
import { listInstallations } from '@/database/repositories/installations';
import { listSurveys } from '@/database/repositories/surveys';
import { useFieldClock } from '@/hooks/use-field-clock';
import { useFieldI18n } from '@/i18n/use-field-i18n';
import { useSync } from '@/sync/sync-provider';
import type { MobileInstallation, MobileSurvey } from '@/types/api';
import { buildFieldTasks, groupFieldTasks, groupRecentClosedTasks, isActiveTask, overdueDays, overdueTone, type FieldTask } from '@/ui/field-tasks';
import { useFieldTheme } from '@/ui/theme-provider';

type Snapshot = { userId: number; companyId: number; surveys: MobileSurvey[]; installations: MobileInstallation[] };

export function FieldWorkBoard() {
  const { colors: c } = useFieldTheme();
  const { profile } = useSession();
  const sync = useSync();
  const clock = useFieldClock(sync.revision);
  const { locale } = useFieldI18n();
  const en = locale === 'en';
  const { section } = useLocalSearchParams<{ section?: string }>();
  const scroll = useRef<ScrollView>(null);
  const overdueTop = useRef<number | null>(null);
  const jumpPending = useRef(false);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [filter, setFilter] = useTaskFilter();
  const [collapsed, setCollapsed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isCurrent: () => boolean = () => true) => {
    if (!profile) return;
    try {
      const [surveys, installations] = await Promise.all([
        profile.workspaces.includes('surveys') ? listSurveys(profile) : Promise.resolve([]),
        profile.workspaces.includes('installations') ? listInstallations(profile) : Promise.resolve([]),
      ]);
      if (isCurrent()) {
        setSnapshot({ userId: profile.user.id, companyId: profile.company.id, surveys, installations });
        setError(null);
      }
    } catch {
      if (isCurrent()) setError(en ? 'Could not load tasks. Pull down to try again.' : 'Tugas belum dapat dimuat. Tarik ke bawah untuk mencoba lagi.');
    }
  }, [profile, en]);

  useFocusEffect(useCallback(() => {
    let active = true;
    void load(() => active);
    return () => { active = false; };
  }, [load, sync.revision]));

  const scrollToOverdue = useCallback(() => {
    if (!jumpPending.current || overdueTop.current === null) return;
    scroll.current?.scrollTo({ y: Math.max(0, overdueTop.current - 10), animated: false });
    jumpPending.current = false;
  }, []);

  useEffect(() => {
    if (section !== 'overdue') return;
    jumpPending.current = true;
    setFilter('active');
    setCollapsed(false);
    const frame = requestAnimationFrame(scrollToOverdue);
    return () => cancelAnimationFrame(frame);
  }, [section, scrollToOverdue, setFilter]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await sync.syncNow();
    } finally {
      await load();
      setRefreshing(false);
    }
  };

  if (!profile) return null;
  const data = snapshot?.userId === profile.user.id && snapshot.companyId === profile.company.id ? snapshot : undefined;
  const tasks = buildFieldTasks(data?.surveys ?? [], data?.installations ?? [], clock.timeZone);
  const groups = groupFieldTasks(tasks, clock.today);
  const current = [...groups.overdue, ...groups.today, ...groups.upcoming, ...groups.unscheduled].filter(isActiveTask);
  const history = groupRecentClosedTasks(tasks, clock.today, clock.timeZone);
  const filters = [
    { value: 'active' as const, label: en ? 'Active' : 'Aktif', count: data && current.length },
    { value: 'survey' as const, label: en ? 'Survey' : 'Survei', count: data && current.filter(task => task.kind === 'survey').length },
    { value: 'installation' as const, label: en ? 'Installation' : 'Pemasangan', count: data && current.filter(task => task.kind === 'installation').length },
    { value: 'done' as const, label: en ? 'Completed' : 'Selesai', count: data && [...history.values()].reduce((total, day) => total + day.length, 0) },
  ];
  const visible = (items: FieldTask[]) => items.filter(task => isActiveTask(task) && (filter === 'active' || filter === task.kind));
  const overdue = visible(groups.overdue);
  const today = visible(groups.today);
  const upcoming = visible(groups.upcoming);
  const unscheduled = visible(groups.unscheduled);
  const visibleCount = filter === 'done' ? history.size : overdue.length + today.length + upcoming.length + unscheduled.length;
  const historyDate = new Intl.DateTimeFormat(en ? 'en-GB' : 'id-ID', {
    weekday: 'short', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
  const changeFilter = (value: TaskFilter) => {
    if (value === filter) return;
    jumpPending.current = false;
    setFilter(value);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const canCreate = profile.user.role === 'owner' && profile.workspaces.includes('surveys')
    && ['surveys.view', 'surveys.update', 'surveys.create', 'customers.view'].every(permission => profile.permissions.includes(permission));
  const open = (task: FieldTask) => router.push({
    pathname: task.kind === 'survey' ? '/surveys/[id]' : '/installations/[id]', params: { id: String(task.id) },
  });

  const renderSection = (title: string, items: FieldTask[], options: { late?: boolean; empty?: string } = {}) => {
    if (!items.length && !options.empty) return null;
    const oldestDays = options.late && items[0] ? overdueDays(items[0], clock.today) : 0;
    const foldable = oldestDays > 0 && items.length > 3;
    const color = oldestDays ? c[overdueTone(oldestDays)] : c.text;
    const heading = <View style={[s.sectionTop, foldable && s.foldable]}>
      {oldestDays > 0 && <FieldIcon name="alert" color={color} size={19} />}
      <Text accessibilityRole={foldable ? undefined : 'header'} style={[s.sectionTitle, { color }]}>
        {title}{items.length > 0 ? ` · ${items.length}` : ''}
      </Text>
      {oldestDays > 0 && <Text style={[s.oldest, { color: c.textMuted }]}>
        {en ? `Oldest ${oldestDays} ${oldestDays === 1 ? 'day' : 'days'}` : `Terlama ${oldestDays} hari`}
      </Text>}
      {foldable && <FieldIcon name={collapsed ? 'chevron-down' : 'chevron-up'} color={color} size={18} />}
    </View>;
    return <View key={title} style={s.section} onLayout={options.late && filter === 'active' ? event => {
      overdueTop.current = event.nativeEvent.layout.y;
      scrollToOverdue();
    } : undefined}>
      {foldable ? <Pressable accessibilityRole="button" accessibilityState={{ expanded: !collapsed }}
        onPress={() => setCollapsed(value => !value)}>{heading}</Pressable> : heading}
      {options.empty && !items.length && <Text style={[s.todayEmpty, { color: c.textMuted }]}>{options.empty}</Text>}
      {(!foldable || !collapsed) && items.map(task => <FieldTaskCard key={task.key} task={task} today={clock.today} en={en} onOpen={() => open(task)} />)}
    </View>;
  };

  return <SafeAreaView edges={['top', 'left', 'right']} style={[s.safe, { backgroundColor: c.background }]}>
    <ScrollView ref={scroll} contentContainerStyle={s.body} showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void refresh().catch(() => undefined); }} tintColor={c.primary} colors={[c.primary]} />}>
      <FieldPageHeading title={en ? 'My tasks' : 'Tugas saya'} onSynced={() => load()} />
      <TaskFilterStrip options={filters} selected={filter} onSelect={changeFilter} />
      <FieldErrorCard error={error} />
      {!data && !error ? <Text style={[s.muted, { color: c.textMuted }]}>{en ? 'Loading tasks…' : 'Memuat tugas…'}</Text> : null}
      {data && (filter === 'done' ? [...history].map(([date, items]) =>
        renderSection(historyDate.format(new Date(date)), items))
        : <>
          {renderSection(en ? 'Overdue' : 'Terlambat', overdue, { late: true })}
          {renderSection(en ? 'Work today' : 'Kerja hari ini', today, {
            empty: en ? 'Nothing scheduled today.' : 'Tidak ada jadwal hari ini.',
          })}
          {renderSection(en ? 'Upcoming' : 'Mendatang', upcoming)}
          {renderSection(en ? 'Unscheduled' : 'Belum dijadwalkan', unscheduled)}
        </>)}
      {data && !visibleCount && !error && <EmptyState title={en ? 'No tasks' : 'Belum ada tugas'}
        message={en ? 'Pull down to refresh.' : 'Tarik ke bawah untuk memuat ulang.'} />}
      {canCreate && <FieldActionButton variant="secondary" label={en ? '+ Create survey' : '+ Buat survei'}
        onPress={() => router.push({ pathname: '/surveys', params: { create: '1' } })} />}
    </ScrollView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  body: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 24, gap: 10, width: '100%', maxWidth: 680, alignSelf: 'center' },
  muted: { fontSize: 13, flexShrink: 1 },
  section: { gap: 6, paddingTop: 4 },
  sectionTop: { minHeight: 28, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  foldable: { minHeight: 48 },
  sectionTitle: { flex: 1, minWidth: 115, fontSize: 17, fontWeight: '800' },
  oldest: { fontSize: 12, flexShrink: 1, textAlign: 'right' },
  todayEmpty: { fontSize: 13, paddingBottom: 4 },
});
