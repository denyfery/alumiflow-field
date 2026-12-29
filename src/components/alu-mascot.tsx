import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FieldIcon } from '@/components/field-icon';
import { useEffect, useState } from 'react';
import { AppState, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withSequence, withTiming, withRepeat, Easing } from 'react-native-reanimated';
import { useReducedMotion } from '@/ui/use-reduced-motion';
import { useFieldTheme } from '@/ui/theme-provider';

const poses = { wave: 0, ready: 1, point: 2 } as const;
const sheet = require('../../assets/ui/alu-workmate-poses.png');
type Props = { size?: number; pose?: keyof typeof poses | 'thumbsUp'; message?: string; compact?: boolean; busy?: boolean; english?: boolean; onOpenTasks?: () => void; onOpenGuide?: () => void };

/** One cached transparent image, three clipped poses, and brief transforms only on interaction. */
export function AluMascot({ size = 112, pose = 'wave', message, compact = false, busy = false, english = false, onOpenTasks, onOpenGuide }: Props) {
  const { colors: c } = useFieldTheme();
  const reduced = useReducedMotion();
  const [talking, setTalking] = useState(false);
  const insets = useSafeAreaInsets();
  const {height} = useWindowDimensions();
  const gesture = useSharedValue(0);
  const idle = useSharedValue(1);
  useEffect(() => {
    const update = (active: boolean) => { cancelAnimation(idle); idle.value = 1; if(active && pose === 'thumbsUp' && !busy && !talking && reduced === false) idle.value = withRepeat(withTiming(1.025, {duration:1800,easing:Easing.inOut(Easing.sin)}), -1, true); };
    update(AppState.currentState === 'active');
    const subscription = AppState.addEventListener('change', state => update(state === 'active'));
    return () => { subscription.remove(); cancelAnimation(idle); idle.value = 1; };
  }, [pose, busy, talking, reduced, idle]);
  const nod = () => {
    cancelAnimation(gesture);
    if (reduced !== false) { gesture.value = 0; return; }
    gesture.value = withSequence(withTiming(1, { duration: 90 }), withTiming(-0.25, { duration: 100 }), withTiming(0, { duration: 120 }));
  };
  useEffect(() => { if (pose === 'ready') nod(); }, [pose]);
  useEffect(() => { if (reduced !== false) { cancelAnimation(gesture); gesture.value = 0; } }, [reduced, gesture]);
  useEffect(() => () => { cancelAnimation(gesture); }, [gesture]);
  const movement = useAnimatedStyle(() => ({ transform: [{ scale: idle.value }, { rotate: `${gesture.value * 4}deg` }, { translateY: -gesture.value * 3 }] }));
  const frame = talking && !busy ? poses.wave : pose === 'thumbsUp' ? 0 : poses[pose];
  const speech = message ?? (english ? 'Need a hand? Open your tasks or read the field guide.' : 'Butuh bantuan? Buka tugas Anda atau lihat panduan kerja lapangan.');
  return <View style={s.host}>
    <Pressable accessibilityRole="button" accessibilityLabel={english ? 'Alu, your field workmate. Open help and shortcuts.' : 'Alu, rekan lapangan. Buka bantuan dan pintasan.'}
      accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => {
        setTalking(true); nod();
      }} style={({ pressed }) => [{ width: size, height: size, minWidth: 48, minHeight: 48 }, pressed && { opacity: 0.85 }]}>
      <Animated.View style={[{ width: size, height: size }, movement]}><View pointerEvents="none" style={{ width: size, height: size, overflow: 'hidden' }}>
        <Image source={pose === 'thumbsUp' ? require('../../assets/ui/alu-home-thumbsup.png') : sheet} resizeMode="contain" accessible={false} fadeDuration={0} style={{ position: 'absolute', top: 0, left: pose === 'thumbsUp' ? 0 : -frame * size, width: pose === 'thumbsUp' ? size : size * 3, height: size }} />
      </View></Animated.View>
    </Pressable>
    <Modal visible={talking} transparent animationType={reduced === false ? 'fade' : 'none'} onRequestClose={() => setTalking(false)} statusBarTranslucent>
      <View style={s.modal}>
        <Pressable accessibilityRole="button" accessibilityLabel={english ? 'Close Alu help' : 'Tutup bantuan Alu'} onPress={() => setTalking(false)} style={[StyleSheet.absoluteFill,s.backdrop]}/>
        <View accessibilityViewIsModal onAccessibilityEscape={() => setTalking(false)} style={[s.panel,{backgroundColor:c.surface,maxHeight:height*0.82,paddingBottom:Math.max(24,insets.bottom+12)}]}>
          <ScrollView bounces={false} contentContainerStyle={s.panelContent}>
            <View style={s.panelHeader}>
              <Image source={require('../../assets/ui/alu-home-thumbsup.png')} accessible={false} resizeMode="contain" style={s.panelMascot}/>
              <View style={s.grow}><Text accessibilityRole="header" style={[s.panelTitle,{color:c.text}]}>{english ? 'Hi, I’m Alu.' : 'Hai, saya Alu.'}</Text><Text style={[s.panelSubtitle,{color:c.textMuted}]}>{english ? 'Your field workmate' : 'Rekan kerja lapangan Anda'}</Text></View>
              <Pressable accessibilityRole="button" onPress={() => setTalking(false)} style={s.close}><Text style={[s.closeText,{color:c.primary}]}>{english ? 'Close' : 'Tutup'}</Text></Pressable>
            </View>
            <Text style={[s.body,{color:c.text}]}>{speech}</Text>
            <Text style={[s.description,{color:c.textMuted}]}>{english ? 'Choose what you need. Your tasks and the guide are ready to help you get started.' : 'Pilih yang Anda butuhkan. Tugas berisi daftar pekerjaan Anda, sedangkan panduan menjelaskan cara menggunakan aplikasi.'}</Text>
            {onOpenTasks && <Pressable accessibilityRole="button" onPress={() => {setTalking(false);onOpenTasks();}} style={({pressed}) => [s.action,{backgroundColor:c.primary},pressed&&s.pressed]}><FieldIcon name="clipboard" color={c.onPrimary}/><Text style={[s.actionText,{color:c.onPrimary}]}>{english ? 'Open my tasks' : 'Buka tugas saya'}</Text><FieldIcon name="arrow-right" color={c.onPrimary}/></Pressable>}
            {onOpenGuide && <Pressable accessibilityRole="button" onPress={() => {setTalking(false);onOpenGuide();}} style={({pressed}) => [s.action,{borderWidth:1,borderColor:c.borderStrong},pressed&&s.pressed]}><FieldIcon name="book" color={c.primary}/><Text style={[s.actionText,{color:c.text}]}>{english ? 'Open field guide' : 'Buka panduan'}</Text><FieldIcon name="arrow-right" color={c.primary}/></Pressable>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  </View>;
}
const s = StyleSheet.create({
  host: { position: 'relative', alignItems: 'center' },
  modal: {flex:1,justifyContent:'flex-end'}, backdrop:{backgroundColor:'#000000',opacity:0.38},
  panel:{width:'100%',maxWidth:560,alignSelf:'center',borderTopLeftRadius:24,borderTopRightRadius:24,paddingTop:24},
  panelContent:{paddingHorizontal:24,gap:16}, panelHeader:{flexDirection:'row',alignItems:'center',gap:12},
  panelMascot:{width:56,height:64},grow:{flex:1,minWidth:0},panelTitle:{fontSize:22,lineHeight:28,fontWeight:'800',letterSpacing:-0.4},
  panelSubtitle:{fontSize:13,lineHeight:19,marginTop:3},close:{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center'},closeText:{fontSize:14,fontWeight:'700'},
  body:{fontSize:18,lineHeight:27,fontWeight:'600'},description:{fontSize:15,lineHeight:23},
  action:{minHeight:52,borderRadius:12,flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:16,paddingVertical:14},
  actionText:{flex:1,fontSize:16,lineHeight:23,fontWeight:'700'},pressed:{opacity:0.75},
});
