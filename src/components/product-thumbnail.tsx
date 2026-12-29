import {useReducedMotion} from '@/ui/use-reduced-motion';
import {useState} from 'react';
import {Image,Modal,Pressable,Text,View} from 'react-native';
import {useFieldTheme} from '@/ui/theme-provider';
import {resolveServerAssetUrl} from '@/api/assets';
export function ProductThumbnail({uri,name}:{uri?:string|null;name:string}){
 const reduced=useReducedMotion();
 const [open,setOpen]=useState(false);const [failed,setFailed]=useState(false);const theme=useFieldTheme();if(!uri||failed)return null;
 return <><Pressable accessibilityRole="button" accessibilityLabel={`${name}, perbesar foto produk`} onPress={()=>setOpen(true)}><Image source={{uri:uri.startsWith('file:')?uri:resolveServerAssetUrl(uri)??uri}} onError={()=>setFailed(true)} style={{width:64,height:64,borderRadius:9,backgroundColor:theme.colors.surfaceMuted}}/></Pressable><Modal visible={open} transparent onRequestClose={()=>setOpen(false)} animationType={reduced===false?"fade":"none"}><View style={{flex:1,backgroundColor:'#101B18F2',padding:24,justifyContent:'center'}}><Pressable accessibilityRole="button" onPress={()=>setOpen(false)} style={{minHeight:48,alignSelf:'flex-end',justifyContent:'center'}}><Text style={{color:'white',fontSize:17}}>Tutup ×</Text></Pressable><Image source={{uri:uri.startsWith('file:')?uri:resolveServerAssetUrl(uri)??uri}} resizeMode="contain" style={{width:'100%',height:'65%'}}/><Text style={{fontSize:18,color:'white',marginTop:16}}>{name}</Text></View></Modal></>
}
