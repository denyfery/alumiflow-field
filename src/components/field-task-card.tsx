import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FieldIcon, type FieldIconName } from '@/components/field-icon';
import { FieldActionButton } from '@/components/field-ui';
import { JobContacts } from '@/components/workshop-kit';
import { overdueDays, overdueTone, type FieldTask } from '@/ui/field-tasks';
import { useFieldTheme } from '@/ui/theme-provider';

type Chip = { label: string; icon: FieldIconName; color: string; background: string };

export function FieldTaskCard({ task, today, en, onOpen }: {
  task: FieldTask; today: string; en: boolean; onOpen: () => void;
}) {
  const { colors: c } = useFieldTheme();
  const days = overdueDays(task, today);
  const tone = overdueTone(days);
  const survey = task.kind === 'survey';
  const neutral = { color: c.textMuted, background: c.surfaceMuted };
  const statuses: Record<string, Chip> = {
    in_progress: { label: en ? 'In progress' : 'Sedang dikerjakan', icon: 'play', color: c.primary, background: c.primarySoft },
    scheduled: { label: en ? 'Scheduled' : 'Dijadwalkan', icon: 'clock', ...neutral },
    draft: { label: en ? 'Draft' : 'Draf', icon: 'clipboard', ...neutral },
    on_hold: { label: en ? 'On hold' : 'Ditunda', icon: 'pause', color: c.warning, background: c.warningSoft },
    completed: { label: en ? 'Completed' : 'Selesai', icon: 'check', color: c.success, background: c.successSoft },
    cancelled: { label: en ? 'Cancelled' : 'Dibatalkan', icon: 'x', ...neutral },
  };
  const chips: Chip[] = [
    { label: survey ? (en ? 'Survey' : 'Survei') : (en ? 'Installation' : 'Pemasangan'), icon: survey ? 'clipboard' : 'briefcase', ...neutral },
    statuses[task.status] ?? { label: en ? 'Active' : 'Aktif', icon: 'clock', ...neutral },
  ];
  if (days) chips.push({
    label: days >= 30 ? (en ? '1 mo+ overdue' : 'Terlambat 1 bln+')
      : en ? `${days} ${days === 1 ? 'day' : 'days'} overdue` : `Terlambat ${days} hari`,
    icon: 'alert', color: c[tone], background: tone === 'danger' ? c.dangerSoft : c.warningSoft,
  });

  const date = task.date ? new Intl.DateTimeFormat(en ? 'en-GB' : 'id-ID', {
    weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC',
  }).format(new Date(task.date)) : (en ? 'Unscheduled' : 'Belum dijadwalkan');
  const schedule = [date, task.date && task.time].filter(Boolean).join(' · ');
  const action = task.status === 'in_progress' ? (en ? 'Continue' : 'Lanjutkan')
    : task.status === 'scheduled' ? (en ? 'Start' : 'Mulai') : (en ? 'View details' : 'Lihat detail');
  const title = task.customer?.name?.trim() || task.title?.trim() || task.number;

  return <View style={[s.card, { backgroundColor: c.surface, borderColor: c.border },
    days > 0 && { borderLeftWidth: 4, borderLeftColor: c[tone] }]}>
    <Pressable accessibilityRole="button" accessibilityHint={en ? 'Opens task details' : 'Membuka detail tugas'}
      onPress={onOpen} style={({ pressed }) => [s.body, pressed && s.pressed]}>
      <View style={s.chips}>
        {chips.map(chip => <View key={chip.icon + chip.label} style={[s.chip, { backgroundColor: chip.background }]}>
          <FieldIcon name={chip.icon} size={14} color={chip.color} />
          <Text style={[s.chipText, { color: chip.color }]}>{chip.label}</Text>
        </View>)}
      </View>
      <Text numberOfLines={2} style={[s.title, { color: c.text }]}>{title}</Text>
      <View style={s.address}>
        <FieldIcon name="map-pin" size={17} color={c.textMuted} />
        <Text numberOfLines={2} style={[s.addressText, { color: c.textMuted }]}>
          {task.address || (en ? 'Address not entered' : 'Alamat belum diisi')}
        </Text>
      </View>
      <View style={s.meta}>
        <Text style={[s.metaText, { color: c.textMuted }]}>{schedule}</Text>
        <Text style={[s.metaText, { color: c.textMuted }]}>{task.number}</Text>
      </View>
    </Pressable>
    <View style={[s.actions, { borderTopColor: c.border }]}>
      <FieldActionButton label={action} icon="arrow-right" onPress={onOpen} />
      <JobContacts variant="inline" address={task.address} mapsUrl={task.customer?.maps_url}
        whatsapp={task.customer?.whatsapp} phone={task.customer?.phone} />
    </View>
  </View>;
}

const s = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16 },
  body: { padding: 14, gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 5, paddingHorizontal: 8, borderRadius: 8, maxWidth: '100%' },
  chipText: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  title: { fontSize: 20, fontWeight: '800', letterSpacing: -0.35 },
  address: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  addressText: { flex: 1, fontSize: 14 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 3 },
  metaText: { fontSize: 12, fontVariant: ['tabular-nums'], flexShrink: 1 },
  actions: { marginHorizontal: 14, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, paddingBottom: 4, gap: 8 },
  pressed: { opacity: 0.72 },
});
