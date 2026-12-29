import { LoginHeroArtwork, LoginBrandContent, loginIllustrationSize as illustrationSize } from '@/components/login-visuals';
import { FieldFormScrollView, FieldKeyboardViewport } from '@/components/field-keyboard';
import { abandonLoginExit, beginLoginHandoff, finishLoginHandoff } from '@/ui/login-handoff-state';
import { useFieldTheme } from '@/ui/theme-provider';
import { useFieldStyles } from '@/ui/theme-provider';
import {useState,useRef,useEffect} from 'react';
import {router} from 'expo-router';
import {ActivityIndicator,Keyboard,Pressable,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useSession} from '@/auth/session-provider';
import {ApiError} from '@/api/client';
import {FieldIcon} from '@/components/field-icon';
import {fieldTheme as f} from '@/ui/theme';
export default function LoginScreen(){
 const s=useFieldStyles(base_s);
 const theme=useFieldTheme();
 const {width:windowWidth}=useWindowDimensions();
 const imageWidth=Math.min(windowWidth,600);
 const heroHeight=Math.min(430,Math.max(320,imageWidth/1.08));
 const attempt=useRef<number|null>(null);
 const mounted=useRef(true);
 const submitting=useRef(false);
 const navigated=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(attempt.current!==null)abandonLoginExit(attempt.current)}},[]);

 const {login,error:sessionError}=useSession();const [email,setEmail]=useState('');const [password,setPassword]=useState('');const [showPassword,setShowPassword]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState<string|null>(null);const passwordInput=useRef<TextInput>(null);
 async function submit(){
   if(submitting.current)return;
   if(!email.trim()||!password){setError('Email dan password wajib diisi.');return}
   submitting.current=true;navigated.current=false;setBusy(true);setError(null);Keyboard.dismiss();
   const ticket=beginLoginHandoff();attempt.current=ticket;
   try{
     await login(email.trim(),password);
     if(!mounted.current)return;
     // Successful sign-in opens Home directly: no scene capture, motion ticket
     // parameters, or post-authentication animation delay.
     router.replace('/home');
     navigated.current=true;
     finishLoginHandoff(ticket);
   }catch(e){
     finishLoginHandoff(ticket);
     if(mounted.current)setError(e instanceof ApiError&&e.status===401?'Email atau password tidak sesuai.':e instanceof ApiError&&e.status===0?'Tidak dapat terhubung. Periksa koneksi lalu coba lagi.':e instanceof Error?e.message:'Belum berhasil masuk. Silakan coba lagi.');
   }finally{if(mounted.current&&!navigated.current){setBusy(false)}submitting.current=false}
 }

 return <SafeAreaView style={s.safe}><FieldKeyboardViewport><FieldFormScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
 <View style={s.brand}><LoginBrandContent/></View>
   <View style={{height:heroHeight}}>
   <LoginHeroArtwork width={imageWidth} height={heroHeight}/>
   </View>
 <View style={s.form}><Text accessibilityRole="header" style={s.title}>Masuk ke bengkel Anda</Text>
 <View style={s.field}><Text style={s.label}>Email</Text><View style={s.inputRow}><FieldIcon name="mail"/><TextInput accessibilityLabel="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} placeholder="nama@bengkel.id" placeholderTextColor={f.colors.textSoft} style={s.input} returnKeyType="next" onSubmitEditing={()=>passwordInput.current?.focus()} editable={!busy}/></View></View>
 <View style={s.field}><Text style={s.label}>Password</Text><View style={s.inputRow}><FieldIcon name="lock"/><TextInput ref={passwordInput} accessibilityLabel="Password" autoCapitalize="none" autoComplete="password" secureTextEntry={!showPassword} value={password} onChangeText={setPassword} placeholder="Masukkan password" placeholderTextColor={f.colors.textSoft} style={s.input} onSubmitEditing={()=>void submit()} returnKeyType="go" editable={!busy}/><Pressable accessibilityRole="button" accessibilityLabel={showPassword?'Sembunyikan password':'Tampilkan password'} onPress={()=>setShowPassword(v=>!v)} style={s.eye}><FieldIcon name="eye"/></Pressable></View></View>
 {(error||sessionError)&&<Text accessibilityRole="alert" style={s.error}>{error||'Sesi perlu diperbarui. Silakan masuk kembali.'}</Text>}
 <View><Pressable accessibilityRole="button" accessibilityLabel={busy?'Sedang masuk':'Masuk'} accessibilityState={{disabled:busy,busy}} disabled={busy} onPress={()=>void submit()} style={({pressed})=>[s.button,pressed&&{opacity:.7}]}>{busy?<><ActivityIndicator color={theme.colors.onPrimary}/><Text style={[s.buttonText,{color:theme.colors.onPrimary}]}>Masuk...</Text></>:<><Text style={[s.buttonText,{color:theme.colors.onPrimary}]}>Masuk</Text><FieldIcon name="arrow-right" color={theme.colors.onPrimary}/></>}</Pressable></View>
 <View style={s.assurance}><FieldIcon name="cloud" color={theme.colors.primary}/><Text style={s.hint}>Data tetap aman saat offline</Text></View><Text style={s.help}>Butuh akun? Hubungi admin bengkel.</Text>
 </View></FieldFormScrollView></FieldKeyboardViewport></SafeAreaView>
}

const base_s=StyleSheet.create({safe:{flex:1,backgroundColor:f.colors.background},body:{flexGrow:1,width:'100%',maxWidth:600,alignSelf:'center',paddingBottom:24},brand:{flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:24,paddingVertical:16},wordmark:{fontSize:23,fontWeight:'800',letterSpacing:-.6,color:f.colors.text},tag:{fontSize:11,fontWeight:'800',letterSpacing:1,color:'white',backgroundColor:f.colors.primary,borderRadius:4,paddingVertical:4,paddingHorizontal:7,marginLeft:5},hero:{width:'100%',aspectRatio:1.08,minHeight:320,maxHeight:430,overflow:'hidden',justifyContent:'flex-end',backgroundColor:'#003F35'},heroImage:{position:'absolute',top:0,left:0,width:'100%',aspectRatio:illustrationSize.width/illustrationSize.height},heroCopy:{padding:24,paddingTop:18,gap:8},heroTitle:{fontSize:32,fontWeight:'800',letterSpacing:-.5,color:'white',lineHeight:36},heroDescription:{color:'white',fontSize:15,lineHeight:22},rule:{width:34,height:4,borderRadius:2,backgroundColor:f.colors.measureGold,marginTop:4},form:{paddingHorizontal:24,paddingTop:22,gap:18},title:{fontSize:22,fontWeight:'800',letterSpacing:-.4,color:f.colors.text},field:{gap:7},label:{fontSize:14,fontWeight:'700',color:f.colors.text},inputRow:{minHeight:52,borderRadius:9,borderWidth:1,borderColor:f.colors.borderStrong,paddingLeft:12,flexDirection:'row',alignItems:'center',gap:10,backgroundColor:f.colors.surface},input:{flex:1,minWidth:0,minHeight:50,fontSize:16,color:f.colors.text},eye:{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center'},button:{minHeight:52,borderRadius:9,backgroundColor:f.colors.primary,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:12},buttonText:{color:'white',fontSize:18,fontWeight:'800'},assurance:{flexDirection:'row',gap:10,justifyContent:'center',alignItems:'center',paddingVertical:6},hint:{color:f.colors.text,fontSize:14},help:{color:f.colors.textMuted,fontSize:13,textAlign:'center',paddingTop:14,borderTopWidth:1,borderTopColor:f.colors.border},error:{color:f.colors.danger,fontSize:14,lineHeight:20}});
