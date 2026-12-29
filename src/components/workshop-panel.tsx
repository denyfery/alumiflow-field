import { useFieldStyles } from '@/ui/theme-provider';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { WorkshopBlueprint } from '@/components/workshop-blueprint';
import { WorkshopMascot } from '@/components/workshop-mascot';
import { useReducedMotion } from '@/ui/use-reduced-motion';

const landscape = require('../../assets/ui/field-landscape.png');
const logo = require('../../assets/branding/icon-full.png');

let departure: { y: number; expires: number } | null = null;

export function prepareWorkshopHandoff(y: number | undefined) {
  departure = y === undefined ? null : { y, expires: Date.now() + 30000 };
}

export function WorkshopLandscape({ onPosition, destination = false, english = false }: {
  onPosition?: (y: number) => void;
  destination?: boolean;
  english?: boolean;
}) {
 const styles=useFieldStyles(base_styles);

  const reduced = useReducedMotion();
  const anchor = useRef<View>(null);
  const offset = useRef(new Animated.Value(0)).current;
  const [paneOpen, setPaneOpen] = useState(false);
  const [position, setPosition] = useState<number | null>(null);

  useEffect(() => {
    if (!destination || position === null || reduced === null || !departure) return;
    const origin = departure;
    departure = null;
    if (origin.expires < Date.now()) return;
    if (reduced) return;

    offset.setValue(origin.y - position);
    const animation = Animated.timing(offset, {
      toValue: 0,
      duration: 520,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => {
      animation.stop();
      offset.setValue(0);
    };
  }, [destination, offset, position, reduced]);

  return <View ref={anchor} collapsable={false} pointerEvents="box-none"
    style={destination && styles.destination}
    onLayout={() => {
      anchor.current?.measureInWindow((_x, y) => {
        if (destination) setPosition(y);
        onPosition?.(y);
      });
    }}>
    <Animated.View style={{ transform: [{ translateY: offset }] }}>
      {destination ? <View style={styles.homeArt}>
        <Image source={landscape} resizeMode="cover" style={styles.landscape} />
        <View style={styles.mullion} />
        <WorkshopMascot english={english} />
      </View> : <WorkshopBlueprint english={english} open={paneOpen} onToggle={() => setPaneOpen(current => !current)} />}
    </Animated.View>
  </View>;
}

export function WorkshopPanel({ label, title, description, compact = false, action, onLandscapePosition }: {
  label: string;
  title: string;
  description: string;
  compact?: boolean;
  action?: ReactNode;
  onLandscapePosition?: (y: number) => void;
}) {
 const styles=useFieldStyles(base_styles);

  const reduced = useReducedMotion();
  const offset = useRef(new Animated.Value(0)).current;
  const animated = useRef(false);

  useEffect(() => {
    if (!compact || reduced !== false || animated.current) return;
    animated.current = true;
    offset.setValue(8);
    const animation = Animated.timing(offset, {
      toValue: 0,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => {
      animation.stop();
      offset.setValue(0);
    };
  }, [compact, offset, reduced]);

  const brandHeader = <View style={[styles.rail, compact ? styles.homeRail : styles.loginRail]}>
    <Image source={logo} style={styles.logo} resizeMode="contain" accessible accessibilityLabel="AlumiFlow" />
    <Text style={styles.field}>FIELD</Text>
    {action && <View style={styles.action}>{action}</View>}
  </View>;

  if (compact) return <View style={styles.homeHeader}>
    {brandHeader}
    <Animated.View style={[styles.homeCopy, { transform: [{ translateY: offset }] }]}>
      <Text style={styles.homeLabel}>{label}</Text>
      <Text accessibilityRole="header" style={styles.homeTitle}>{title}</Text>
      <Text style={styles.homeDescription}>{description}</Text>
    </Animated.View>
  </View>;

  return <>
    {brandHeader}
    <View style={styles.panel}>
      <View style={styles.copy}>
        <Text style={styles.label}>{label}</Text>
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
      </View>
      <WorkshopLandscape onPosition={onLandscapePosition} />
    </View>
  </>;
}

const base_styles=StyleSheet.create({
  panel: { overflow: 'hidden', borderRadius: 18, borderWidth: 1, borderColor: '#275459', backgroundColor: '#143D41' },
  rail: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  loginRail: { minHeight: 44, paddingHorizontal: 4 },
  logo: { width: 120, height: 37 },
  field: { borderLeftWidth: 1, borderLeftColor: '#CADAE0', paddingLeft: 8, color: '#07516A', fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  action: { marginLeft: 'auto' },
  copy: { padding: 15, gap: 4 },
  label: { color: '#B8DCDE', fontSize: 11, fontWeight: '800', letterSpacing: 1.4 },
  title: { color: '#FFFFFF', fontSize: 29, fontWeight: '900', letterSpacing: -0.7 },
  homeHeader: { gap: 10 },
  homeRail: { minHeight: 44 },
  homeCopy: { gap: 2 },
  homeLabel: { color: '#4A626C', fontSize: 13, fontWeight: '600' },
  homeTitle: { color: '#142B37', fontSize: 27, fontWeight: '800', letterSpacing: -0.5 },
  homeDescription: { color: '#4A626C', fontSize: 14 },
  description: { color: '#D2E5EB', fontSize: 14, lineHeight: 20 },
  destination: { zIndex: 2 },
  homeArt: { height: 92, overflow: 'hidden', backgroundColor: '#DCEEF0', borderRadius: 14, borderWidth: 1, borderColor: '#71909C', borderTopWidth: 4 },
  landscape: { width: '100%', height: '100%' },
  mullion: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: 2, backgroundColor: '#294B5966' },
});
