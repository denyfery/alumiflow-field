import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { resolveServerAssetUrl } from '@/api/assets';
import { FieldIcon } from '@/components/field-icon';
import { useFieldTheme } from '@/ui/theme-provider';
import type { MobileSurveyPhoto } from '@/types/api';

type Props = {
  photos: MobileSurveyPhoto[]; english: boolean; busy: boolean; editable: boolean;
  onRemove: (key: string) => void;
};

export function SurveyPhotoGallery({ photos, english, busy, editable, onRemove }: Props) {
  const { colors } = useFieldTheme();
  return <View style={styles.grid}>{photos.map((photo, index) => {
    const key = photo.mobile_uuid ?? `server:${photo.id}`;
    const uri = photo.local_uri ?? resolveServerAssetUrl(photo.url);
    const status = photo.sync_status ?? 'uploaded';
    const label = status === 'uploaded' ? (english ? 'Synced' : 'Tersinkron')
      : status === 'uploading' ? (english ? 'Uploading…' : 'Mengunggah…')
      : status === 'failed' ? (english ? 'Waiting for retry' : 'Menunggu coba ulang')
      : (english ? 'Saved on device' : 'Tersimpan di perangkat');
    return <View key={key} style={[styles.photo, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      {uri ? <Image accessibilityLabel={`${english ? 'Survey photo' : 'Foto survei'} ${index + 1}`} source={{ uri }} style={styles.image} resizeMode="cover" />
        : <View style={[styles.image, styles.placeholder]}><FieldIcon name="camera" color={colors.textMuted} /></View>}
      <View style={styles.caption}><Text style={[styles.label, { color: colors.text }]}>{english ? 'Photo' : 'Foto'} {index + 1}</Text>
        <Text style={[styles.status, { color: status === 'failed' ? colors.danger : colors.textMuted }]}>{label}</Text></View>
      {editable && <Pressable accessibilityRole="button" accessibilityLabel={`${english ? 'Delete photo' : 'Hapus foto'} ${index + 1}`}
        disabled={busy} onPress={() => onRemove(key)} style={[styles.remove, { borderTopColor: colors.border, opacity: busy ? 0.5 : 1 }]}>
        <FieldIcon name="trash" color={colors.danger} size={16} /><Text style={[styles.label, { color: colors.danger }]}>{english ? 'Delete' : 'Hapus'}</Text>
      </Pressable>}
    </View>;
  })}</View>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  photo: { flexBasis: '46%', flexGrow: 1, maxWidth: '100%', minWidth: 130, borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  image: { width: '100%', height: 126 }, placeholder: { alignItems: 'center', justifyContent: 'center' },
  caption: { padding: 10, gap: 4 }, label: { fontSize: 13, fontWeight: '600' }, status: { fontSize: 12, lineHeight: 17 },
  remove: { minHeight: 48, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1 },
});
