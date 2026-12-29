import { FieldBrandMark } from '@/components/field-brand-mark';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { useFieldTheme } from '@/ui/theme-provider';
import { FieldIcon } from '@/components/field-icon';

export const loginIllustration = require('../../assets/ui/field-workshop-surveyor.png');
export const loginIllustrationSize = Image.resolveAssetSource(loginIllustration);

/** Shared by Login and its transient ghost so the artwork never changes at handoff. */
export function LoginHeroArtwork({width,height}:{width:number;height:number}) {
  return <View style={[s.hero,{height}]}>
    <Image source={loginIllustration} style={{position:'absolute',top:0,left:0,width,height:width*loginIllustrationSize.height/loginIllustrationSize.width}} resizeMode="contain" accessible={false}/>
    <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%"><Defs><LinearGradient id="loginIllustrationShade" x1="0%" y1="0%" x2="0%" y2="100%"><Stop offset="0" stopColor="#003F35" stopOpacity="0"/><Stop offset="0.46" stopColor="#003F35" stopOpacity="0"/><Stop offset="0.72" stopColor="#003F35" stopOpacity="0.64"/><Stop offset="1" stopColor="#003F35" stopOpacity="1"/></LinearGradient></Defs><Rect width="100%" height="100%" fill="url(#loginIllustrationShade)"/></Svg>
    <View style={s.heroCopy}><Text style={s.heroTitle}>Siap kerja{'\n'}di lapangan.</Text><Text style={s.heroDescription}>Ukur, catat, dan pasang. Satu alur.</Text><View style={{height:8}}/></View>
  </View>;
}

export function LoginBrandContent() {
  const {colors:c}=useFieldTheme();
  return <><FieldBrandMark /><Text style={[s.wordmark,{color:c.text}]}>AlumiFlow</Text><Text style={[s.tag,{backgroundColor:c.primary,color:c.onPrimary}]}>FIELD</Text></>;
}

/** Non-editable visual clone; receives a mask length, never a password or token. */
export function LoginFormGhost({email,passwordLength}:{email:string;passwordLength:number}) {
  const {colors:c}=useFieldTheme();
  return <><Text style={[s.title,{color:c.text}]}>Masuk ke bengkel Anda</Text>{(['Email','Password'] as const).map(label=><View key={label} style={s.field}><Text style={[s.label,{color:c.text}]}>{label}</Text><View style={[s.inputRow,{borderColor:c.borderStrong,backgroundColor:c.surface}]}><FieldIcon name={label==='Email'?'mail':'lock'}/><Text numberOfLines={1} style={[s.inputText,{color:c.text}]}>{label==='Email'?email:'•'.repeat(Math.min(32,passwordLength))}</Text>{label==='Password'&&<View style={s.eye}><FieldIcon name="eye"/></View>}</View></View>)}<View style={s.buttonSpacer}/><View style={s.assurance}><FieldIcon name="cloud" color={c.primary}/><Text style={{fontSize:14,color:c.text}}>Data tetap aman saat offline</Text></View><Text style={[s.help,{color:c.textMuted,borderTopColor:c.border}]}>Butuh akun? Hubungi admin bengkel.</Text></>;
}
const s=StyleSheet.create({hero:{width:'100%',overflow:'hidden',justifyContent:'flex-end',backgroundColor:'#003F35'},heroCopy:{padding:24,paddingTop:18,gap:8},heroTitle:{fontSize:32,fontWeight:'800',letterSpacing:-0.5,color:'white',lineHeight:36},heroDescription:{color:'white',fontSize:15,lineHeight:22},wordmark:{fontSize:23,fontWeight:'800',letterSpacing:-0.6},tag:{fontSize:11,fontWeight:'800',letterSpacing:1,borderRadius:4,paddingVertical:4,paddingHorizontal:7,marginLeft:5},title:{fontSize:22,fontWeight:'800',letterSpacing:-0.4},field:{gap:7},label:{fontSize:14,fontWeight:'700'},inputRow:{minHeight:52,borderRadius:9,borderWidth:1,paddingLeft:12,flexDirection:'row',alignItems:'center',gap:10},inputText:{flex:1,minWidth:0,fontSize:16},eye:{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center'},buttonSpacer:{height:52},assurance:{flexDirection:'row',gap:10,justifyContent:'center',alignItems:'center',paddingVertical:6},help:{fontSize:13,textAlign:'center',paddingTop:14,borderTopWidth:1}});
