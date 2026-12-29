import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useFieldTheme } from '@/ui/theme-provider';

export function FieldBrandMark({ size = 36 }: { size?: number }) {
  const { colors } = useFieldTheme();
  const markSize = Math.round(size * 2 / 3);

  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={{
    width: size, height: size, borderRadius: Math.round(size / 4),
    backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
  }}>
    <Svg width={markSize} height={markSize} viewBox="0 0 24 24">
      <Path d="M3 20 10 4h4l7 16M6 14h12M10 20h4" fill="none" stroke={colors.onPrimary}
        strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  </View>;
}
