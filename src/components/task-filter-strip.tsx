import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useFieldTheme } from '@/ui/theme-provider';
import { useReducedMotion } from '@/ui/use-reduced-motion';
import type { TaskFilter } from '@/ui/task-filter-session';

type FilterOption = { value: TaskFilter; label: string; count?: number };

export function TaskFilterStrip({ options, selected, onSelect }: {
  options: FilterOption[]; selected: TaskFilter; onSelect: (filter: TaskFilter) => void;
}) {
  const { colors: c } = useFieldTheme();
  const reduced = useReducedMotion();
  const scroll = useRef<ScrollView>(null);
  const metrics = useRef({ width: 0, contentWidth: 0, offset: 0 });
  const positions = useRef<Partial<Record<TaskFilter, { x: number; width: number }>>>({});
  const [showFade, setShowFade] = useState(false);
  const updateFade = () => {
    const { width, contentWidth, offset } = metrics.current;
    setShowFade(width > 0 && offset + width < contentWidth - 2);
  };
  const revealSelected = useCallback(() => {
    const chip = positions.current[selected];
    const { width, contentWidth, offset } = metrics.current;
    if (!chip || !width || !contentWidth) return;
    const right = chip.x + chip.width;
    const atEnd = offset + width >= contentWidth - 2;
    const target = chip.x < offset ? chip.x : right > offset + width - (atEnd ? 0 : 16) ? right - width + 16 : offset;
    const x = Math.max(0, Math.min(contentWidth - width, target));
    if (Math.abs(x - offset) > 1) scroll.current?.scrollTo({ x, animated: reduced === false });
  }, [selected, reduced]);

  useEffect(() => { revealSelected(); }, [revealSelected]);

  return <View>
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} scrollEventThrottle={16}
      contentContainerStyle={s.chips}
      onLayout={event => { metrics.current.width = event.nativeEvent.layout.width; updateFade(); revealSelected(); }}
      onContentSizeChange={width => { metrics.current.contentWidth = width; updateFade(); revealSelected(); }}
      onScroll={event => { metrics.current.offset = event.nativeEvent.contentOffset.x; updateFade(); }}>
      {options.map(({ value, label, count }) => {
        const active = selected === value;
        return <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: active }}
          hitSlop={{ top: 4, bottom: 4, left: 0, right: 0 }}
          onLayout={event => {
            positions.current[value] = event.nativeEvent.layout;
            if (active) revealSelected();
          }}
          onPress={() => onSelect(value)}
          style={({ pressed }) => [s.chip, {
            backgroundColor: active ? c.primarySoft : c.surface,
            borderColor: active ? c.primaryBorder : c.border,
          }, pressed && s.pressed]}>
          <Text numberOfLines={1} style={[s.label, { color: active ? c.primary : count === 0 ? c.textSoft : c.textMuted },
            active && s.selected]}>{label}{count === undefined ? '' : ` ${count > 99 ? '99+' : count}`}</Text>
        </Pressable>;
      })}
    </ScrollView>
    {showFade && <View pointerEvents="none" style={s.fade}>
      <Svg width="100%" height="100%">
        <Defs><LinearGradient id="taskFiltersEdge" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0" stopColor={c.background} stopOpacity={0} />
          <Stop offset="1" stopColor={c.background} />
        </LinearGradient></Defs>
        <Rect width="100%" height="100%" fill="url(#taskFiltersEdge)" />
      </Svg>
    </View>}
  </View>;
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 4, borderWidth: 1, borderRadius: 20 },
  label: { fontSize: 13, fontWeight: '600' },
  selected: { fontWeight: '800' },
  fade: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 16 },
  pressed: { opacity: 0.7 },
});
