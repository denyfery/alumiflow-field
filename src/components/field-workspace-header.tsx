import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { FieldIcon } from '@/components/field-icon';
import { useFieldTheme } from '@/ui/theme-provider';

/** Company identity on Home. */
export function FieldWorkspaceHeader({ companyName, userName, english = false }: { companyName: string; userName: string; english?: boolean }) {
  const { colors: c } = useFieldTheme();
  return <View style={[s.header, { borderBottomColor: c.border }]}>
    <FieldIcon name="workshop" size={28} color={c.primary}/>
    <View style={s.identity}>
      <Text style={[s.company, { color: c.text }]}>{companyName}</Text>
      <Text style={[s.subtitle, { color: c.textMuted }]}>AlumiFlow Field</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={english ? 'Open account' : 'Buka akun'} onPress={() => router.push('/settings')} style={({ pressed }) => [s.avatarTarget, pressed && s.pressed]}>
      <View style={[s.avatar, { backgroundColor: c.primary }]}><Text style={[s.initial, { color: c.onPrimary }]}>{userName.trim().charAt(0).toUpperCase()}</Text></View>
    </Pressable>
  </View>;
}
const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 15, borderBottomWidth: 1 },
  identity: { flex: 1, minWidth: 0 }, company: { fontSize: 16, fontWeight: '800' }, subtitle: { fontSize: 13, lineHeight: 20 },
  avatarTarget: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 18, fontWeight: '800' }, pressed: { opacity: 0.65 },
});
