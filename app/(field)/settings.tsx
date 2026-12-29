import { FieldPageHeading } from '@/components/field-page-heading';
import { useFieldStyles } from '@/ui/theme-provider';
import {useCallback,useState} from 'react';
import {router,useFocusEffect} from 'expo-router';
import {getLocalStorageBytes,formatStorageBytes} from '@/support/local-storage';
import {Linking,Pressable,ScrollView,StyleSheet,Switch,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useSession} from '@/auth/session-provider';
import {useSync} from '@/sync/sync-provider';
import {useFieldI18n} from '@/i18n/use-field-i18n';
import {usePushNotifications} from '@/notifications/push-provider';
import {FieldIcon,type FieldIconName} from '@/components/field-icon';
import {useFieldPreferences} from '@/ui/preferences';
import {useFieldTheme} from '@/ui/theme-provider';
import {fieldTheme as f} from '@/ui/theme';
import {appVersionLabel} from '@/support/diagnostics';
export default function SettingsScreen(){
 const s=useFieldStyles(base_s);

 const {profile,logout,updateLocale}=useSession();const {connectivity,revision}=useSync();const {registrationStatus,requestPermission}=usePushNotifications();const {locale}=useFieldI18n();const en=locale==='en';const prefs=useFieldPreferences();const theme=useFieldTheme();const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 const [storageBytes,setStorageBytes]=useState<number|null>(null);
 const [storageError,setStorageError]=useState(false);
 useFocusEffect(useCallback(()=>{
   let active=true;
   setStorageError(false);
   setStorageBytes(null);
   getLocalStorageBytes(()=>!active).then(bytes=>{if(active)setStorageBytes(bytes)}).catch(()=>{if(active)setStorageError(true)});
   return()=>{active=false};
 },[revision]));
 if(!profile)return null;
 async function run(fn:()=>Promise<unknown>){if(busy)return;setError('');setBusy(true);try{await fn()}catch(e){setError(e instanceof Error?e.message:en?'Please try again.':'Silakan coba lagi.')}finally{setBusy(false)}}
 function row(icon:FieldIconName,label:string,value:string,onPress:()=>void){return <Pressable accessibilityRole="button" onPress={onPress} disabled={busy} style={({pressed})=>[s.row,pressed&&s.pressed]}><FieldIcon name={icon} color={theme.colors.text}/><Text style={s.rowLabel}>{label}</Text><Text style={s.value}>{value}</Text><FieldIcon name="chevron-right" size={17}/></Pressable>}
 return <SafeAreaView edges={['top','left','right']} style={s.safe}><ScrollView contentContainerStyle={s.body}><FieldPageHeading title={en ? 'Account' : 'Akun'} account />
 <Pressable accessibilityRole="button" onPress={() => router.push('/profile')} style={s.profile}>
   <View style={{ flex: 1 }}>
     <Text style={s.name}>{profile.user.name}</Text>
     <Text style={s.hint}>{profile.user.role === 'owner' ? (en ? 'Owner' : 'Pemilik') : profile.user.role === 'installer' ? (en ? 'Installer' : 'Tukang') : 'Surveyor'}</Text>
   </View>
   <FieldIcon name="edit" color={theme.colors.text} />
 </Pressable>
 <Text style={s.section}>{en?'Preferences':'Preferensi'}</Text>
 {row('globe',en?'Language':'Bahasa',locale==='en'?'English':'Indonesia',()=>void run(async()=>{if(connectivity!=='online')throw new Error(en?'Connect to change language.':'Sambungkan internet untuk mengubah bahasa.');await updateLocale(en?'id':'en')}))}
 <View style={s.row}><FieldIcon name="eye"/><Text style={s.rowLabel}>{en?'Appearance':'Tampilan'}</Text><View style={s.segment}>{[false,true].map(dark=><Pressable key={String(dark)} accessibilityRole="button" accessibilityState={{selected:prefs.dark===dark}} onPress={()=>void run(()=>prefs.update({dark}))} style={[s.choice,prefs.dark===dark&&s.chosen]}><Text style={s.choiceText}>{dark?(en?'Dark':'Gelap'):(en?'Light':'Terang')}</Text></Pressable>)}</View></View>
 <View style={s.row}><FieldIcon name="settings"/><View style={{flex:1}}><Text style={s.rowLabel}>{en?'Motion':'Animasi'}</Text><Text style={s.hint}>{en?'Light transitions between screens':'Gerakan ringan saat berpindah layar'}</Text></View><Switch accessibilityLabel={en?'Enable motion':'Aktifkan animasi'} value={prefs.motion} disabled={busy} trackColor={{false:theme.colors.borderStrong,true:theme.colors.primary}} onValueChange={motion=>void run(()=>prefs.update({motion}))}/></View>
 {row('bell',en?'Notifications':'Notifikasi',registrationStatus==='registered'?(en?'Active':'Aktif'):registrationStatus==='permission_required'?(en?'Enable':'Aktifkan'):(en?'Device settings':'Atur di perangkat'),()=>void run(()=>registrationStatus==='permission_required'?requestPermission():Linking.openSettings()))}
 <Text style={s.section}>{en?'Field data':'Data lapangan'}</Text>
 <View style={s.row}>
   <FieldIcon name="database" color={theme.colors.text}/>
   <View style={{flex:1}}>
     <Text style={s.rowLabel}>{en?'Local storage':'Penyimpanan lokal'}</Text>
     <Text style={s.hint}>{en?'Database, photos and app cache on this device':'Database, foto, dan cache aplikasi di perangkat'}</Text>
   </View>
   <Text accessibilityLiveRegion="polite" style={s.value}>{storageError?(en?'Unavailable':'Belum terbaca'):storageBytes===null?(en?'Calculating…':'Menghitung…'):formatStorageBytes(storageBytes,locale)}</Text>
 </View>
 <Text style={s.section}>{en?'Help':'Bantuan'}</Text>{row('book',en?'User guide':'Panduan penggunaan','',()=>router.push('/guide'))}{row('info',en?'Diagnostics':'Diagnostik','',()=>router.push('/diagnostics'))}
 {error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null}
 <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void run(async()=>{await logout();router.replace('/login')})} style={s.row}><FieldIcon name="logout" color={theme.colors.danger}/><Text style={s.logout}>{en?'Log out':'Keluar'}</Text></Pressable><Text style={s.hint}>{en?'Sync pending changes before logging out.':'Sinkronkan perubahan yang menunggu sebelum keluar.'}</Text><Text style={s.version}>AlumiFlow Field · {appVersionLabel()}</Text>
 </ScrollView></SafeAreaView>
}
const base_s=StyleSheet.create({safe:{flex:1,backgroundColor:f.colors.background},body:{paddingHorizontal:20,paddingTop:4,paddingBottom:24,width:'100%',maxWidth:680,alignSelf:'center'},profile:{flexDirection:'row',alignItems:'center',gap:13,paddingVertical:24,borderBottomWidth:1,borderBottomColor:f.colors.border},name:{fontSize:18,fontWeight:'800',color:f.colors.text},hint:{fontSize:12,lineHeight:19,color:f.colors.textMuted,marginTop:3},section:{fontSize:16,fontWeight:'800',color:f.colors.text,marginTop:25,marginBottom:5},row:{minHeight:64,borderBottomWidth:1,borderBottomColor:f.colors.border,flexDirection:'row',alignItems:'center',gap:12,paddingVertical:12},rowLabel:{flex:1,fontSize:15,fontWeight:'700',color:f.colors.text},value:{fontSize:13,color:f.colors.textMuted,flexShrink:1},segment:{flexDirection:'row',gap:2,borderWidth:1,borderColor:f.colors.border,borderRadius:9,padding:3},choice:{minHeight:42,paddingHorizontal:12,justifyContent:'center',borderRadius:7},chosen:{backgroundColor:f.colors.primarySoft},choiceText:{fontSize:13,fontWeight:'700',color:f.colors.text},logout:{color:f.colors.danger,fontSize:16,fontWeight:'700'},error:{color:f.colors.danger,fontSize:14,lineHeight:21,marginTop:14},version:{fontSize:12,color:f.colors.textMuted,textAlign:'center',paddingVertical:30},pressed:{opacity:.65}});
