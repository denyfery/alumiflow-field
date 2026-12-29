import { FieldBrandMark } from '@/components/field-brand-mark';
import { useFieldStyles } from '@/ui/theme-provider';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { fieldTheme } from '@/ui/theme';
import { useFieldTheme } from '@/ui/theme-provider';

export function ScreenState({ message }: { message: string }) {
 const styles=useFieldStyles(base_styles);

  const theme = useFieldTheme();

  return (
    <View style={styles.container}>
      <FieldBrandMark size={44} />
      <ActivityIndicator size="small" color={theme.colors.primary} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const base_styles=StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: fieldTheme.colors.background },
  text: { fontSize: 14, color: fieldTheme.colors.textMuted, textAlign: 'center', lineHeight: 20 },
});
