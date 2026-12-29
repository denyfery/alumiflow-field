import { useFieldStyles } from '@/ui/theme-provider';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import { useReducedMotion } from '@/ui/use-reduced-motion';

const grid = 'M20 0v156m20-156v156m20-156v156m20-156v156m20-156v156m20-156v156m20-156v156m20-156v156m20-156v156m20-156v156m20-156v156m20-156v156m20-156v156m20-156v156M0 20h300m-300 20h300m-300 20h300m-300 20h300m-300 20h300m-300 20h300m-300 20h300';
const line = '#D8EFF0';

export function WorkshopBlueprint({ english = false, open, onToggle, width, height }: {
  english?: boolean;
  open: boolean;
  onToggle: () => void;
  width?: string;
  height?: string;
}) {
 const styles=useFieldStyles(base_styles);

  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(open ? 1 : 0)).current;
  const [drawingWidth, setDrawingWidth] = useState(0);

  useEffect(() => {
    if (reduced !== false) {
      progress.setValue(open ? 1 : 0);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: 340,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [open, progress, reduced]);

  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
      accessibilityLabel={english ? 'Sliding glass panel' : 'Panel kaca geser'}
      onPress={onToggle} style={styles.control}>
      <View pointerEvents="none" style={styles.drawing} onLayout={event => setDrawingWidth(event.nativeEvent.layout.width)}>
        <Svg width="100%" height="100%" viewBox="0 0 300 156" fill="none">
          <Path d={grid} stroke={line} opacity={0.14} />
          <Path d="M49 45 226 13v90L49 135zM49 45l9 4 177-32-9-4m9 4v90l-177 32-9-4m9 4V49M66 55l152-28v70L66 125z" stroke={line} strokeWidth={1.6} />
          <Path d="m151 42 61-11v63l-61 11z" fill={line} fillOpacity={0.1} stroke={line} />
          <Path d="m162 85 34-36m-29 44 34-36m-47 17 5-1v13l-5 1zM38 47v86m-4-81 4-5 4 5m-8 76 4 5 4-5m19 16 170-31m-170 31 6-5m-6 5 7 2m163-33-7-2m7 2-5 5" stroke={line} opacity={0.7} />
          <SvgText x="34" y="93" textAnchor="end" fontSize="9" fill={line}>{height?.trim() || '2100'}</SvgText>
          <SvgText x="142" y="145" fontSize="9" fill={line}>{width?.trim() || '1800'} mm</SvgText>
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [
          { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, drawingWidth * 68 / 300] }) },
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -drawingWidth * 12 / 300] }) },
        ] }]}>
          <Svg width="100%" height="100%" viewBox="0 0 300 156" fill="none">
            <Path d="m71 56 74-13v63l-74 13z" fill={line} fillOpacity={0.13} stroke={line} strokeWidth={1.5} />
            <Path d="m84 101 38-41m-34 49 38-41M132 69l6-1v15l-6 1z" stroke={line} opacity={0.85} />
          </Svg>
        </Animated.View>
      </View>
      <Text style={styles.caption}>
        {english ? 'DETAIL A / SLIDING FRAME' : 'DETAIL A / KUSEN GESER'}
        {'  ·  '}
        {english ? (open ? 'Tap to close' : 'Tap to slide') : (open ? 'Sentuh untuk menutup' : 'Sentuh untuk menggeser')}
      </Text>
    </Pressable>
  );
}

const base_styles=StyleSheet.create({
  control: { backgroundColor: '#143D41', borderRadius: 10, overflow: 'hidden', paddingHorizontal: 8 },
  drawing: { width: '100%', maxWidth: 320, alignSelf: 'center', aspectRatio: 300 / 156 },
  caption: { color: '#D8EFF0', fontSize: 11, fontWeight: '700', paddingBottom: 9, textAlign: 'center' },
});
