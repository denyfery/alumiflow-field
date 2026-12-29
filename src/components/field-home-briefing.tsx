import { FieldSyncStatus } from '@/components/field-sync-status';
import { FieldWorkspaceHeader } from '@/components/field-workspace-header';
import { measureScene, useLoginStoryboard } from '@/ui/login-storyboard';
import { AluMascot } from '@/components/alu-mascot';
import Animated from 'react-native-reanimated';
import { useLoginArrivalMotion } from '@/ui/login-handoff-motion';
import { useCallback, useEffect, useState, useRef } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { useSession } from '@/auth/session-provider';
import { listSurveys } from '@/database/repositories/surveys';
import { listInstallations } from '@/database/repositories/installations';
import { useSync } from '@/sync/sync-provider';
import { useFieldI18n } from '@/i18n/use-field-i18n';
import { useFieldTheme } from '@/ui/theme-provider';
import { useFieldClock } from '@/hooks/use-field-clock';
import { buildHomeBriefing } from '@/ui/home-briefing';
import { overdueTone, type FieldTask } from '@/ui/field-tasks';
import type { MobileInstallation, MobileSurvey } from '@/types/api';
import { FieldIcon } from '@/components/field-icon';
import { FieldErrorCard } from '@/components/field-ui';
import { FieldTaskCard } from '@/components/field-task-card';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function FieldHomeBriefing() {
  const { profile } = useSession();
  const sync = useSync();
  const storyboard = useLoginStoryboard();
  const priorityRef = useRef<View>(null), mascotRef = useRef<View>(null);
  const { locale } = useFieldI18n();
  const en = locale === 'en';
  const { colors: c } = useFieldTheme();
  const [data, setData] = useState<{ surveys: MobileSurvey[]; installations: MobileInstallation[] }>({ surveys: [], installations: [] });
  const [loading, setLoading] = useState(true);
  const measureTargets = useCallback(() => {
    if(loading) return;
    void Promise.all([measureScene(priorityRef), measureScene(mascotRef)]).then(([priority,slot]) => { if(priority&&slot) storyboard.locate(priority,slot); });
  }, [storyboard.locate, loading]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if(!loading) { const frame=requestAnimationFrame(measureTargets); return()=>cancelAnimationFrame(frame); } }, [loading, measureTargets]);
  const clock = useFieldClock(sync.revision);
  const read = useCallback(async () => {
    if (!profile) return;
    const [surveys, installations] = await Promise.all([
      profile.workspaces.includes('surveys') ? listSurveys(profile) : Promise.resolve([]),
      profile.workspaces.includes('installations') ? listInstallations(profile) : Promise.resolve([]),
    ]);
    return { surveys, installations };
  }, [profile]);
  useFocusEffect(useCallback(() => {
    let active = true;
    read().then(value => { if (active && value) { setData(value); setError(null); } })
      .catch(() => { if (active) setError(en ? 'Could not load assignments. Try sync again.' : 'Tugas belum dapat dimuat. Coba sinkronkan kembali.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [read, sync.revision, en]));
  // Keep data from a previous account from flashing while the new local snapshot loads.
  useEffect(() => { setData({ surveys: [], installations: [] }); setLoading(true); }, [profile?.user.id, profile?.company.id]);

  const board = buildHomeBriefing(data.surveys, data.installations, clock.today, clock.timeZone);
  const motion = useLoginArrivalMotion(board.ratio, c.primary, c.measureGold);
  if (!profile) return null;
  const unavailable = Boolean(error) && data.surveys.length === 0 && data.installations.length === 0;
  const task = board.priority;
  const firstName = profile.user.name.trim().split(/\s+/)[0];
  const greeting = clock.hour < 11 ? (en ? 'Good morning' : 'Pagi') : clock.hour < 15 ? (en ? 'Good afternoon' : 'Siang') : clock.hour < 18 ? (en ? 'Good afternoon' : 'Sore') : (en ? 'Good evening' : 'Malam');
  const open = (assignment: FieldTask) => router.push({ pathname: assignment.kind === 'survey' ? '/surveys/[id]' : '/installations/[id]', params: { id: String(assignment.id) } });
  const canCreate = profile.user.role === 'owner' && profile.workspaces.includes('surveys')
    && ['surveys.view', 'surveys.update', 'surveys.create', 'customers.view'].every(permission => profile.permissions.includes(permission));
  const lateTone = overdueTone(board.maxOverdueDays);
  const issues = data.installations.flatMap(value => value.status === 'completed' ? [] : value.issues.filter(issue => issue.status === 'open').map(issue => ({ installation: value, issue })));
  const issueTarget = issues[0]?.installation.id;
  const title = board.allComplete && !board.priority ? (en ? 'All done for today.' : 'Pekerjaan hari ini selesai.')
    : board.priority ? (en ? 'One job, one step forward.' : 'Satu pekerjaan, satu langkah maju.')
    : (en ? 'Your schedule, at a glance.' : 'Pantau jadwal, siap untuk pekerjaan berikutnya.');
  const reload = async () => { const value = await read(); if (value) { setData(value); setError(null); } };
  const syncAgain = async () => { await sync.syncNow(); await reload(); };

  return <SafeAreaView edges={['top', 'left', 'right']} style={[s.safe, { backgroundColor: c.background }]}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
      <View style={[s.briefing, { zIndex: 2 }]}>
        <Animated.View style={[s.headerFrame, motion.greetingStyle]}>
          <FieldWorkspaceHeader companyName={profile.company.display_name} userName={profile.user.name} english={en}/>
        </Animated.View>
        <FieldSyncStatus onSynced={reload} />
        <View style={s.welcome}>
          <Animated.View style={[s.welcomeCopy, motion.greetingStyle]}>
            <Text style={[s.date, { color: c.textMuted }]}>{new Intl.DateTimeFormat(en ? 'en-GB' : 'id-ID', { weekday: 'long', day: 'numeric', month: 'long', timeZone: clock.timeZone }).format(clock.now)}</Text>
            <Text accessibilityRole="header" style={[s.greeting, { color: c.text }]}>{greeting}, {firstName}</Text>
            <Text style={[s.subtitle, { color: c.textMuted }]}>{title}</Text>
          </Animated.View>
          <Animated.View ref={mascotRef} collapsable={false} onLayout={measureTargets} style={[s.homeMascot, motion.mascotStyle]}>
            <AluMascot size={120} compact pose="thumbsUp" busy={motion.fromLogin} english={en} message={en ? 'Ready for the next step? Let’s check your tasks.' : 'Siap lanjut kerja? Yuk, cek tugas Anda berikutnya.'} onOpenTasks={() => router.replace('/tasks')} onOpenGuide={() => router.replace('/guide')}/>
          </Animated.View>
        </View>
        {loading ? <View accessibilityLabel={en ? 'Loading daily summary' : 'Memuat ringkasan hari ini'} style={[s.skeletonSummary, { backgroundColor: c.border }]} /> : unavailable ? <Text style={[s.subtitle, { color: c.textMuted }]}>{en ? 'Daily summary unavailable. Try refreshing below.' : 'Ringkasan belum tersedia. Coba muat ulang di bawah.'}</Text> : <Animated.View style={[s.progressRow, board.total === 0 && s.progressEmpty, { backgroundColor: c.primarySoft }, motion.summaryStyle]}>
          <View style={s.grow}><Text style={[s.eyebrow, { color: c.textMuted }]}>{en ? 'TODAY' : 'HARI INI'}</Text>
            {board.total > 0 ? <View style={s.fractionRow}>
              <Text style={[s.fraction, { color: c.text }]}>{`${board.done} / ${board.total}`}</Text>
              <Text style={[s.fractionLabel, { color: c.textMuted }]}>{en ? 'jobs completed' : 'pekerjaan selesai'}</Text>
            </View> : <Text style={[s.meta, { color: c.textMuted }]}>{en ? 'Nothing scheduled today' : 'Belum ada jadwal hari ini'}</Text>}
          </View>
          {board.total > 0 && <View accessibilityRole="progressbar" accessibilityLabel={en ? 'Today’s progress' : 'Progres hari ini'} accessibilityValue={{ min: 0, max: board.total || 1, now: board.done, text: `${Math.round(board.ratio * 100)}%` }} style={s.ring}>
            <Svg width={66} height={66} viewBox="0 0 66 66"><Circle cx={33} cy={33} r={28} stroke={c.borderStrong} strokeWidth={2} fill="none" />
              <AnimatedCircle cx={33} cy={33} r={28} strokeWidth={3} fill="none" strokeDasharray={[176,176]} strokeLinecap="round" rotation={-90} origin="33,33" animatedProps={motion.ringProps} /></Svg>
            <Text style={[s.percent, { color: c.textMuted }]}>{Math.round(board.ratio * 100)}%</Text>
          </View>}
        </Animated.View>}
      </View>
      <View style={s.main}>
        {board.overdueCount > 0 && <Pressable accessibilityRole="button"
          onPress={() => router.replace({ pathname: '/tasks', params: { section: 'overdue' } })}
          style={({ pressed }) => [s.banner, { backgroundColor: lateTone === 'danger' ? c.dangerSoft : c.warningSoft }, pressed && s.pressed]}>
          <FieldIcon name="alert" size={20} color={c[lateTone]} />
          <Text style={[s.bannerText, { color: c[lateTone] }]}>{en
            ? `${board.overdueCount} overdue ${board.overdueCount === 1 ? 'task' : 'tasks'}`
            : `${board.overdueCount} pekerjaan terlambat`}</Text>
          <FieldIcon name="arrow-right" size={20} color={c[lateTone]} />
        </Pressable>}
        <View ref={priorityRef} collapsable={false} onLayout={measureTargets}>
        <FieldErrorCard error={error} />
        {loading ? <View accessibilityLabel={en ? 'Loading priority' : 'Memuat pekerjaan prioritas'} style={s.skeleton}>{[45, 70, 95, 70].map((width, i) => <View key={i} style={[s.skeletonLine, { width: `${width}%`, backgroundColor: c.surfaceMuted }]} />)}</View>
          : unavailable ? <View style={s.empty}><Pressable accessibilityRole="button" onPress={() => { void syncAgain().catch(() => undefined); }} style={s.create}><Text style={[s.link, { color: c.primary }]}>{en ? 'Try again' : 'Coba lagi'}</Text></Pressable></View>
          : task ? <Animated.View style={[s.focus, motion.focusStyle]}>
            <Text accessibilityRole="header" style={[s.eyebrow, { color: c.textMuted }]}>{en ? 'PRIORITY NOW' : 'PRIORITAS SEKARANG'}</Text>
            <FieldTaskCard task={task} today={clock.today} en={en} onOpen={() => open(task)} />
          </Animated.View> : <Animated.View style={[s.empty,motion.focusStyle]}>
            <FieldIcon name={board.allComplete ? 'check' : 'calendar'} size={28} color={c.textMuted} />
            <Text accessibilityRole="header" style={[s.emptyTitle, { color: c.text }]}>{board.allComplete ? (en ? 'You’re done for today.' : 'Tuntas untuk hari ini.') : (en ? 'No active tasks.' : 'Tidak ada pekerjaan aktif.')}</Text>
            <Text style={[s.meta, { color: c.textMuted }]}>{board.allComplete ? (en ? 'All scheduled jobs are complete. Your next assignments will appear here.' : 'Semua pekerjaan terjadwal sudah selesai. Tugas berikutnya akan muncul di sini.') : (en ? 'Check Tasks for your next schedule.' : 'Cek semua tugas untuk jadwal berikutnya.')}</Text>
          </Animated.View>}
        </View>
        {issueTarget !== undefined && <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/installations/[id]', params: { id: String(issueTarget) } })} style={[s.attention, { borderTopColor: c.border }]}>
          <View style={[s.syncDot, { backgroundColor: c.warning }]} /><Text style={[s.attentionText, { color: c.textMuted }]}>{issues.length} {en ? 'open issues' : 'kendala belum selesai'}</Text><Text style={[s.link, { color: c.primary }]}>{en ? 'View' : 'Lihat'}</Text>
        </Pressable>}
        <Animated.View style={[s.footer,motion.footerStyle]}>
          <Pressable accessibilityRole="button" onPress={() => router.push('/tasks')} style={({ pressed }) => [s.tasksLink, { borderTopColor: c.border }, pressed && s.pressed]}>
            <View style={s.grow}><Text style={[s.meta, { color: c.textMuted }]}>{en ? 'Need your full schedule?' : 'Perlu melihat jadwal lain?'}</Text><Text style={[s.link, { color: c.primary }]}>{en ? 'Open all tasks' : 'Buka semua tugas'}</Text></View><FieldIcon name="arrow-right" color={c.primary} />
          </Pressable>
          {canCreate && <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/surveys', params: { create: '1' } })} style={({ pressed }) => [s.create, pressed && s.pressed]}><Text style={[s.link, { color: c.primary }]}>{en ? '+ Create survey' : '+ Buat survei'}</Text></Pressable>}
        </Animated.View>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const s = StyleSheet.create({
  safe: { flex: 1 }, scroll: { flexGrow: 1, width: '100%', maxWidth: 680, alignSelf: 'center' },
  headerFrame: { marginHorizontal: -4 },
  briefing: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 0 },
  welcome: { flexDirection: 'row', alignItems: 'center', minHeight: 120, marginTop: 8 }, welcomeCopy: { flex: 1, minWidth: 0, paddingVertical: 10, paddingRight: 2 }, homeMascot: { width: 112, height: 120, alignItems: 'center', justifyContent: 'center' }, date: { fontSize: 13, lineHeight: 19, marginBottom: 3 }, greeting: { fontSize: 27, fontWeight: '800', letterSpacing: -0.8, lineHeight: 34 },
  subtitle: { fontSize: 12, lineHeight: 18, marginTop: 2 }, progressRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 0, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 12, minHeight: 110 }, grow: { flex: 1, minWidth: 0 },
  progressEmpty: { minHeight: 72 },
  eyebrow: { fontSize: 12, fontWeight: '600', lineHeight: 18, letterSpacing: 0.5 }, fractionRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
  fraction: { fontSize: 28, lineHeight: 36, fontWeight: '700', letterSpacing: -0.7, fontVariant: ['tabular-nums'] }, fractionLabel: { fontSize: 12, lineHeight: 19 },
  syncDot: { width: 7, height: 7, borderRadius: 4 },
  ring: { width: 66, height: 66, alignItems: 'center', justifyContent: 'center' }, percent: { position: 'absolute', fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  main: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 22, paddingBottom: 8 }, focus: { gap: 8 },
  meta: { fontSize: 13.5, lineHeight: 20 },
  banner: { minHeight: 48, borderRadius: 12, padding: 12, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  bannerText: { flex: 1, fontSize: 14, fontWeight: '700' },
  footer: { marginTop: 'auto', paddingTop: 6 }, tasksLink: { minHeight: 66, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 12 }, link: { fontSize: 14, lineHeight: 21, fontWeight: '700' }, create: { minHeight: 48, justifyContent: 'center' },
  empty: { gap: 12, paddingTop: 24, paddingBottom: 32 }, emptyTitle: { fontSize: 23, lineHeight: 30, fontWeight: '700', letterSpacing: -0.4 }, attention: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, paddingVertical: 12, minHeight: 48, borderTopWidth: StyleSheet.hairlineWidth }, attentionText: { flex: 1, fontSize: 13, lineHeight: 19 },
  skeletonSummary: { height: 86, borderRadius: 12, marginTop: 18, opacity: 0.45 }, skeleton: { gap: 18, paddingTop: 8, paddingBottom: 32 }, skeletonLine: { height: 24, borderRadius: 6 }, pressed: { opacity: 0.65 },
});
