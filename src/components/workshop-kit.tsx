import { useKeyboardVisible } from '@/ui/use-keyboard-visible';
import Reanimated from 'react-native-reanimated';
import { useLoginNavbarMotion } from '@/ui/login-handoff-motion';
import { useFieldTheme } from '@/ui/theme-provider';
import { useFieldStyles } from '@/ui/theme-provider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Linking, Pressable, StyleSheet, Text, View, Alert } from 'react-native';
import { router, usePathname } from 'expo-router';
import { FieldIcon, type FieldIconName } from '@/components/field-icon';
import { useFieldI18n } from '@/i18n/use-field-i18n';
import { useReducedMotion } from '@/ui/use-reduced-motion';
import { fieldTheme as f } from '@/ui/theme';
export function FieldReveal({children}:{children:React.ReactNode}){
 const reduced=useReducedMotion();const value=useRef(new Animated.Value(1)).current;
 useEffect(()=>{if(reduced!==false)return;value.setValue(0);const a=Animated.timing(value,{toValue:1,duration:240,easing:Easing.out(Easing.cubic),useNativeDriver:true});a.start();return()=>a.stop()},[reduced,value]);
 return <Animated.View style={{opacity:value,transform:[{translateY:value.interpolate({inputRange:[0,1],outputRange:[8,0]})}]}}>{children}</Animated.View>
}
export function BottomNavigation() {
  const { colors: c } = useFieldTheme();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const keyboardVisible = useKeyboardVisible();
  const arrival = useLoginNavbarMotion(path === '/home');
  const reduceMotion = useReducedMotion();
  const { locale } = useFieldI18n();
  const en = locale === 'en';
  const tabs = [
    { url: '/home', label: en ? 'Home' : 'Beranda', icon: 'home' },
    { url: '/tasks', label: en ? 'Tasks' : 'Tugas', icon: 'clipboard' },
    { url: '/guide', label: en ? 'Guide' : 'Panduan', icon: 'book' },
    { url: '/settings', label: en ? 'Account' : 'Akun', icon: 'user' },
  ] as const;
  if (keyboardVisible || (!tabs.some(tab => tab.url === path) && path !== '/profile')) return null;
  return <Reanimated.View style={[arrival, navStyles.bar, {
    paddingBottom: Math.max(6, insets.bottom), borderTopColor: c.border, backgroundColor: c.background,
  }]}>
    {tabs.map(({ url, label, icon }) => {
      const selected = url === path || (url === '/settings' && path === '/profile');
      return <BottomNavTab key={url} label={label} icon={icon} selected={selected}
        motion={reduceMotion === false} onPress={() => { if (!selected) router.replace(url); }} />;
    })}
  </Reanimated.View>;
}

function BottomNavTab({ label, icon, selected, motion, onPress }: {
  label: string; icon: FieldIconName; selected: boolean; motion: boolean; onPress: () => void;
}) {
  const { colors: c } = useFieldTheme();
  const progress = useRef(new Animated.Value(selected ? 1 : 0)).current;
  useEffect(() => {
    if (!motion) {
      progress.setValue(selected ? 1 : 0);
      return;
    }
    const animation = Animated.timing(progress, { toValue: selected ? 1 : 0, duration: 130, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [motion, progress, selected]);
  const color = selected ? c.primary : c.textMuted;
  return <Pressable accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={label}
    onPress={onPress} style={({ pressed }) => [navStyles.target, pressed && navStyles.pressed]}>
    <Animated.View pointerEvents="none" style={[navStyles.pill, {
      backgroundColor: c.primarySoft, opacity: progress,
      transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }],
    }]} />
    <FieldIcon name={icon} filled={selected} size={22} color={color} />
    <Text style={[navStyles.text, { color, fontWeight: selected ? '600' : '400' }]} numberOfLines={1}>{label}</Text>
  </Pressable>;
}

const navStyles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 4 },
  target: { flex: 1, minWidth: 0, minHeight: 52, paddingVertical: 4, alignItems: 'center', justifyContent: 'center', gap: 4 },
  pill: { position: 'absolute', top: 1, bottom: 1, left: 4, right: 4, borderRadius: 15 },
  text: { fontSize: 12 },
  pressed: { opacity: 0.65 },
});

export function JobContacts({address,mapsUrl,whatsapp,phone,variant='outlined'}:{variant?:'outlined'|'inline';address?:string|null;mapsUrl?:string|null;whatsapp?:string|null;phone?:string|null}){
 const s=useFieldStyles(base_s);
 const theme=useFieldTheme();

 const {locale}=useFieldI18n();const en=locale==='en';let digits=(whatsapp||phone||'').replace(/\D/g,'');if(digits.startsWith('0'))digits=`62${digits.slice(1)}`;
 const map=mapsUrl||(address?`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`:null);
 const open=(url:string)=>Linking.openURL(url).catch(()=>Alert.alert(en?'Could not open app':'Aplikasi tidak dapat dibuka',en?'Check the address or phone number.':'Periksa alamat atau nomor pelanggan.'));
 return <View style={[s.contactRow,variant==='inline'&&s.inlineContacts]}><Pressable accessibilityRole="button" disabled={!map} onPress={()=>map&&open(map)} style={({pressed})=>[s.contact,variant==='inline'&&s.inlineContact,!map&&s.disabled,pressed&&s.pressed]}><FieldIcon name="map-pin" color={theme.colors.primary}/><Text style={s.contactText}>{en?'Route':'Rute'}</Text></Pressable>{variant==='inline'&&<View accessible={false} style={[s.contactDivider,{backgroundColor:theme.colors.border}]} />}<Pressable accessibilityRole="button" disabled={!digits} onPress={()=>digits&&open(`https://wa.me/${digits}`)} style={({pressed})=>[s.contact,variant==='inline'&&s.inlineContact,!digits&&s.disabled,pressed&&s.pressed]}><FieldIcon name="whatsapp" color={theme.colors.primary}/><Text style={s.contactText}>WhatsApp</Text></Pressable></View>
}
export function WorkSteps({step}:{step:0|1|2}){
 const s=useFieldStyles(base_s);
const {locale}=useFieldI18n();return <View style={s.steps}>{(locale==='en'?['Start','Photos','Handover']:['Mulai','Foto','Serah terima']).map((text,i)=><View key={text} style={s.step}><View style={[s.circle,i<=step&&s.activeCircle]}>{i<step?<FieldIcon name="check" size={14} color="white"/>:i===step?<View style={s.dot}/>:null}</View><Text style={[s.stepText,i===step&&{fontWeight:'800',color:f.colors.text}]}>{text}</Text></View>)}</View>}
const base_s=StyleSheet.create({contactDivider:{width:1,height:22,alignSelf:'center'},inlineContacts:{gap:12},inlineContact:{borderWidth:0,borderRadius:0,minHeight:48},pressed:{opacity:.65},contactRow:{flexDirection:'row',gap:10},contact:{flex:1,minHeight:48,borderWidth:1,borderColor:f.colors.primary,borderRadius:9,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,paddingHorizontal:6},contactText:{flexShrink:1,fontSize:14,fontWeight:'700',color:f.colors.primary},disabled:{opacity:.38},steps:{flexDirection:'row',paddingVertical:14,borderBottomWidth:1,borderBottomColor:f.colors.border},step:{flex:1,alignItems:'center',gap:6},circle:{width:26,height:26,borderRadius:13,borderWidth:2,borderColor:f.colors.borderStrong,alignItems:'center',justifyContent:'center'},activeCircle:{backgroundColor:f.colors.primary,borderColor:f.colors.primary},dot:{width:10,height:10,borderRadius:5,backgroundColor:'white'},stepText:{fontSize:13,color:f.colors.textMuted}});
