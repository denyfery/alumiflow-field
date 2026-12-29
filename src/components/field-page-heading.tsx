import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSession } from '@/auth/session-provider';
import { FieldSyncStatus } from '@/components/field-sync-status';
import { useFieldI18n } from '@/i18n/use-field-i18n';
import { useFieldClock } from '@/hooks/use-field-clock';
import { useSync } from '@/sync/sync-provider';
import { useFieldTheme } from '@/ui/theme-provider';

export function FieldPageHeading({ title, account = false, onSynced }: {
  title: string; account?: boolean; onSynced?: () => void | Promise<void>;
}) {
  const { profile } = useSession();
  const { locale } = useFieldI18n();
  const { colors: c } = useFieldTheme();
  const clock = useFieldClock(useSync().revision);
  const date = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: clock.timeZone,
  }).format(clock.now);

  return <View>
    <View style={s.row}>
      <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>{title}</Text>
      {profile && <Pressable accessibilityRole="button"
        accessibilityLabel={account ? (locale === 'en' ? 'Open profile' : 'Buka profil') : (locale === 'en' ? 'Open account' : 'Buka akun')}
        onPress={() => account ? router.push('/profile') : router.replace('/settings')}
        style={({ pressed }) => [s.target, pressed && s.pressed]}>
        <View style={[s.avatar, { backgroundColor: c.primarySoft }]}>
          <Text style={[s.initial, { color: c.primary }]}>{profile.user.name.trim().charAt(0).toUpperCase()}</Text>
        </View>
      </Pressable>}
    </View>
    <FieldSyncStatus date={date} onSynced={onSynced} />
  </View>;
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  target: { minHeight: 44, minWidth: 48, alignItems: 'center', justifyContent: 'center' },
  avatar: { height: 36, width: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.65 },
});
