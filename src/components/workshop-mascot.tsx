import { useFieldStyles } from '@/ui/theme-provider';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useReducedMotion } from '@/ui/use-reduced-motion';

export function WorkshopMascot({ english = false }: { english?: boolean }) {
 const styles=useFieldStyles(base_styles);

  const reduced = useReducedMotion();
  const wave = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [greeting, setGreeting] = useState(false);

  useEffect(() => () => {
    clearTimeout(timer.current);
    wave.stopAnimation();
  }, [wave]);

  useEffect(() => {
    if (reduced === false) return;
    wave.stopAnimation();
    wave.setValue(0);
  }, [reduced, wave]);

  function greet() {
    clearTimeout(timer.current);
    setGreeting(true);
    timer.current = setTimeout(() => setGreeting(false), 2800);
    if (reduced !== false) return;

    wave.stopAnimation();
    wave.setValue(0);
    Animated.sequence([1, -0.6, 0.8, 0].map(toValue =>
      Animated.timing(wave, { toValue, duration: 95, useNativeDriver: true }),
    )).start();
  }

  return <View style={styles.corner} pointerEvents="box-none">
    {greeting && <Text accessibilityLiveRegion="polite" style={styles.greeting}>
      {english ? 'Hi! Ready for today?' : 'Halo! Siap turun ke lokasi?'}
    </Text>}
    <Pressable accessibilityRole="button" accessibilityLabel={english ? 'Say hello to Alu' : 'Sapa Alu, maskot Field'}
      onPress={greet} style={({ pressed }) => [styles.target, pressed && styles.pressed]}>
      <Animated.View style={{ transform: [
        { rotate: wave.interpolate({ inputRange: [-1, 1], outputRange: ['-12deg', '12deg'] }) },
      ] }}>
        <Svg width={55} height={55} viewBox="0 0 56 56" accessible={false}>
          <Path d="M15 41v7m19-7v7M13 47h8m10 0h9M11 30l-6 5m34-8 7-5 4-8"
            fill="none" stroke="#173C4D" strokeWidth={3} strokeLinecap="round" />
          <Path d="m12 16 17-7 15 8v23l-17 7-15-9Z" fill="#B7D5DE" stroke="#173C4D" strokeWidth={2.5} />
          <Path d="m12 16 15 8 17-7m-17 7v23m-8-34 15 8m-17-5 4 2 8-3"
            fill="none" stroke="#416E81" strokeWidth={1.8} strokeLinejoin="round" />
          <Path d="m29 26 12-5v17l-12 6Z" fill="#E5F5F6" />
          <Circle cx={32} cy={31} r={1.4} fill="#173C4D" />
          <Circle cx={38} cy={28.5} r={1.4} fill="#173C4D" />
          <Path d="M33 35q2 2 4-1" fill="none" stroke="#173C4D" strokeWidth={1.4} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </Pressable>
  </View>;
}

const base_styles=StyleSheet.create({
  corner: { position: 'absolute', right: 8, bottom: 5, left: 8, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6 },
  target: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center', borderRadius: 29, backgroundColor: '#FFFFFFE8' },
  pressed: { opacity: 0.75 },
  greeting: { flexShrink: 1, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, color: '#173C4D', backgroundColor: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
