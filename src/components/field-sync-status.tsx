import { router } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FieldIcon } from '@/components/field-icon';
import { useSync } from '@/sync/sync-provider';
import { fieldSyncFeedback, unsentChanges } from '@/ui/field-sync-feedback';
import { useFieldI18n } from '@/i18n/use-field-i18n';
import { useFieldTheme } from '@/ui/theme-provider';
import { useReducedMotion } from '@/ui/use-reduced-motion';

export function FieldSyncStatus({ date, onSynced }: { date?: string; onSynced?: () => void | Promise<void> }) {
  const sync = useSync();
  const { colors: c } = useFieldTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const { locale, dateLocale, t } = useFieldI18n();
  const conflict = sync.connectivity === 'online' && sync.status === 'idle' ? sync.conflicts[0] : undefined;
  const state = conflict ? {
    kind: 'pending' as const,
    text: conflict.server.survey_number + (locale === 'en' ? ' · Changes differ' : ' · Data berbeda'),
    action: locale === 'en' ? 'Review' : 'Tinjau',
  } : fieldSyncFeedback(sync, locale);
  const compact = state.kind === 'saved' || state.kind === 'syncing';

  const run = () => { void sync.syncNow().then(() => onSynced?.()).catch(() => undefined); };
  const lastSync = sync.lastSyncAt ? new Date(sync.lastSyncAt) : null;
  const lastTime = lastSync && !Number.isNaN(lastSync.getTime())
    ? new Intl.DateTimeFormat(dateLocale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(lastSync)
    : null;
  const tone = state.kind === 'error' ? c.danger : state.kind === 'pending' ? c.warning : c.textMuted;
  const background = state.kind === 'error' ? c.dangerSoft : state.kind === 'pending' ? c.warningSoft : c.surfaceMuted;

  return <>
    {(date || compact) && <View style={s.line}>
      {date && <Text style={[s.caption, { color: c.textMuted }]}>{date}</Text>}
      {date && compact && <Text accessible={false} style={[s.caption, { color: c.textMuted }]}>·</Text>}
      {compact && <Pressable accessibilityRole="button" accessibilityLabel={state.text}
        accessibilityHint={t('Open sync details and sync now')} hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
        style={({ pressed }) => [s.indicator, pressed && s.pressed]}
        onPress={() => { setOpen(true); if (state.kind !== 'syncing') run(); }}>
        {state.kind === 'syncing' ? <ActivityIndicator size={14} color={c.primary} />
          : <View style={[s.dot, { backgroundColor: c.success }]} />}
        <Text accessibilityLiveRegion="polite" style={[s.caption, { color: c.textMuted }]}>{state.text}</Text>
      </Pressable>}
    </View>}
    {!compact && <View style={[s.banner, { backgroundColor: background }]}>
      <FieldIcon name={state.kind === 'offline' ? 'cloud' : 'alert'} size={19} color={tone} />
      <Text accessibilityLiveRegion="polite" style={[s.bannerText, { color: tone }]}>{state.text}</Text>
      {'action' in state && <Pressable accessibilityRole="button" onPress={conflict
        ? () => router.push({ pathname: '/surveys/[id]', params: { id: String(conflict.server.id) } })
        : run}
        style={({ pressed }) => [s.bannerAction, pressed && s.pressed]}>
        <Text style={[s.actionText, { color: tone }]}>{state.action}</Text>
      </Pressable>}
    </View>}
    <Modal visible={open} transparent statusBarTranslucent onRequestClose={() => setOpen(false)} animationType={reduced === false ? 'fade' : 'none'}>
      <View style={s.overlay}>
        <Pressable accessible={false} style={[StyleSheet.absoluteFill, s.backdrop]} onPress={() => setOpen(false)} />
        <View accessibilityViewIsModal onAccessibilityEscape={() => setOpen(false)}
          style={[s.sheet, { backgroundColor: c.surface, paddingBottom: Math.max(18, insets.bottom + 10) }]}>
          <View style={s.sheetHeading}>
            <Text accessibilityRole="header" style={[s.sheetTitle, { color: c.text }]}>{t('Synchronization')}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t('Close sync details')} onPress={() => setOpen(false)} style={s.close}>
              <FieldIcon name="x" color={c.textMuted} />
            </Pressable>
          </View>
          <Text style={[s.sheetText, { color: c.text }]}>{lastTime ? t('Last synced {time}', { time: lastTime }) : t('Never synced')}</Text>
          <Text style={[s.sheetText, { color: c.textMuted }]}>{unsentChanges(locale, sync.pendingCount)}</Text>
          <Text accessibilityLiveRegion="polite" style={[s.caption, { color: c.textMuted }]}>{state.text}</Text>
        </View>
      </View>
    </Modal>
  </>;
}

export function FieldSyncFeedback({ children }: { children: ReactNode }) {
  const sync = useSync();
  const { colors: c } = useFieldTheme();
  const { bottom } = useSafeAreaInsets();
  const [toast, setToast] = useState(false);
  const wasInterrupted = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { locale, t } = useFieldI18n();
  const { kind } = fieldSyncFeedback(sync, locale);
  useEffect(() => {
    if (kind === 'offline' || kind === 'error') {
      wasInterrupted.current = true;
      setToast(false);
    } else if (kind === 'saved' && wasInterrupted.current && sync.connectivity === 'online') {
      wasInterrupted.current = false;
      clearTimeout(timer.current);
      setToast(true);
      timer.current = setTimeout(() => setToast(false), 2000);
    }
  }, [kind, sync.connectivity]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return <>
    {children}
    {toast && kind === 'saved' && <View pointerEvents="none" style={[s.toast, { bottom: bottom + 76, backgroundColor: c.successSoft, borderColor: c.successBorder }]}>
      <FieldIcon name="check" color={c.success} size={17} />
      <Text accessibilityLiveRegion="polite" style={[s.actionText, { color: c.text }]}>{t('Synced')}</Text>
    </View>}
  </>;
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6 },
  caption: { fontSize: 13 },
  indicator: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 },
  dot: { height: 7, width: 7, borderRadius: 4 },
  banner: { marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch', paddingLeft: 10, paddingRight: 4, paddingVertical: 3, minHeight: 46, borderRadius: 10 },
  bannerText: { fontSize: 13, flex: 1, paddingVertical: 5 },
  bannerAction: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 8 },
  actionText: { fontSize: 13, fontWeight: '700' },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.42)' },
  sheet: { width: '100%', maxWidth: 560, alignSelf: 'center', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 8, gap: 8 },
  sheetHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { fontWeight: '800', fontSize: 20 },
  sheetText: { fontSize: 15 },
  close: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  toast: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, zIndex: 10 },
  pressed: { opacity: 0.7 },
});
