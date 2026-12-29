import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LoginHeroArtwork, LoginBrandContent, LoginFormGhost } from '@/components/login-visuals';
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useFieldTheme } from '@/ui/theme-provider';
import { getLoginHandoff, subscribeLoginHandoff, LOGIN_MOTION } from '@/ui/login-handoff-state';
import { storyboardBeat as beat, storyboardGeometry, mascotAt, mascotImageBox, loginGhostFrame, type SceneRect } from '@/ui/login-storyboard-geometry';

type Scene = { brand: SceneRect; hero: SceneRect; form: SceneRect; button: SceneRect; imageWidth: number; imageHeight: number; email: string; passwordLength: number };
type Targets = { priority: SceneRect; slot: SceneRect; root: SceneRect };
type Storyboard = { elapsed: SharedValue<number>; ready: boolean; stage: (scene: Scene) => void; locate: (priority: SceneRect, slot: SceneRect) => void };
const Context = createContext<Storyboard | null>(null);
export function useLoginStoryboard() { const value = useContext(Context); if (!value) throw new Error('LoginStoryboardProvider missing'); return value; }
export function measureScene(ref: RefObject<View | null>): Promise<SceneRect | null> {
  return new Promise(resolve => { if (!ref.current) { resolve(null); return; } ref.current.measureInWindow((x,y,width,height) => resolve(width > 0 && height > 0 ? {x,y,width,height} : null)); });
}
export function LoginStoryboardProvider({children}:{children:ReactNode}) {
  const handoff = useSyncExternalStore(subscribeLoginHandoff,getLoginHandoff,getLoginHandoff);
  const elapsed = useSharedValue<number>(LOGIN_MOTION.arrival);
  const root = useRef<View>(null);
  const [rootBounds,setRootBounds] = useState<SceneRect|null>(null);
  const [scene,setScene] = useState<Scene|null>(null);
  const [targets,setTargets] = useState<Targets|null>(null);
  const stage = useCallback((next:Scene) => { elapsed.value=0; setTargets(null); setScene(next); },[elapsed]);
  const locate = useCallback((priority:SceneRect,slot:SceneRect) => { void measureScene(root).then(bounds => { if(bounds) setTargets(previous=>previous??{priority,slot,root:bounds}); }); },[]);
  useEffect(()=>{if(handoff.phase==='idle'){setScene(null);setTargets(null);elapsed.value=LOGIN_MOTION.arrival;}},[handoff.phase,elapsed]);
  const active = handoff.phase==='entering' && handoff.animate;
  return <Context.Provider value={{elapsed,ready:!scene||Boolean(targets),stage,locate}}><View ref={root} collapsable={false} onLayout={()=>{void measureScene(root).then(setRootBounds);}} style={s.root}>
    {children}
    {active&&scene&&<StoryboardOverlay scene={scene} targets={targets} bounds={rootBounds} elapsed={elapsed}/>}
  </View></Context.Provider>;
}

const delivery = require('../../assets/ui/alu-delivery.png');
const resting = require('../../assets/ui/alu-home-thumbsup.png');
function StoryboardOverlay({scene,targets,bounds,elapsed}:{scene:Scene;targets:Targets|null;bounds:SceneRect|null;elapsed:SharedValue<number>}) {
  const {colors:c}=useFieldTheme();
  const insets=useSafeAreaInsets();
  const rawRoot=targets?.root ?? bounds ?? {x:0,y:0,width:scene.imageWidth,height:scene.form.y+scene.form.height};
  const root=loginGhostFrame(rawRoot,insets.top,insets.bottom);
  const heroStyle=useAnimatedStyle(()=>{
    const p=beat(elapsed.value,100,350), fade=beat(elapsed.value,820,280), scale=1-0.74*p;
    const destinationX=scene.hero.x-root.x+scene.hero.width*0.26/2;
    const destinationY=scene.hero.y-root.y+scene.hero.height*0.26/2;
    return {opacity:(1-0.72*p)*(1-fade),transform:[{translateX:(destinationX-(scene.hero.x-root.x+scene.hero.width/2))*p},{translateY:(destinationY-(scene.hero.y-root.y+scene.hero.height/2))*p},{scale}]};
  });
  const brandStyle=useAnimatedStyle(()=>({opacity:1-beat(elapsed.value,0,300)}));
  const formStyle=useAnimatedStyle(()=>({opacity:1-beat(elapsed.value,100,250)}));
  const buttonStyle=useAnimatedStyle(()=>({opacity:1-beat(elapsed.value,100,250),transform:[{scale:elapsed.value<100?1-0.06*beat(elapsed.value,0,100):0.94+0.06*beat(elapsed.value,100,100)}]}));
  const g=targets?storyboardGeometry(root,targets.priority,targets.slot):null;
  const flightStyle=useAnimatedStyle(()=>{
    if(!g)return{opacity:0};
    const point=mascotAt(elapsed.value,g);
    return {opacity:beat(elapsed.value,250,90),transform:[{translateX:point.x-g.size/2},{translateY:point.y-g.size/2},{scale:point.size/g.size}]};
  });
  const paperStyle=useAnimatedStyle(()=>({opacity:beat(elapsed.value,780,90)*(1-beat(elapsed.value,950,120)),transform:[{translateX:-36*beat(elapsed.value,820,200)},{translateY:16*beat(elapsed.value,820,200)},{rotate:`${-8*(1-beat(elapsed.value,820,200))}deg`}]}));
  const poseA=useAnimatedStyle(()=>({opacity:1-beat(elapsed.value,820,280)}));
  const poseB=useAnimatedStyle(()=>({opacity:beat(elapsed.value,820,280)}));
  const rect=(r:SceneRect)=>({position:'absolute' as const,left:r.x-root.x,top:r.y-root.y,width:r.width,height:r.height});
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill,{top:insets.top,bottom:insets.bottom,overflow:'hidden'}]}>
    <Animated.View style={[rect(scene.brand),s.brand,{backgroundColor:c.background},brandStyle]}><LoginBrandContent/></Animated.View>
    <Animated.View style={[rect(scene.hero),s.hero,heroStyle]}><LoginHeroArtwork width={scene.imageWidth} height={scene.hero.height}/></Animated.View>
    <Animated.View style={[rect(scene.form),s.form,{backgroundColor:c.background},formStyle]}><LoginFormGhost email={scene.email} passwordLength={scene.passwordLength}/></Animated.View>
    <Animated.View style={[rect(scene.button),s.button,{backgroundColor:c.primary},buttonStyle]}><ActivityIndicator color={c.onPrimary}/><Text style={[s.buttonText,{color:c.onPrimary}]}>Masuk...</Text></Animated.View>
    {g&&<><View style={StyleSheet.absoluteFill}>{Array.from({length:18},(_,i)=><TrailDot key={i} index={i} elapsed={elapsed} geometry={g} color={c.primary}/>)}</View>
      <Animated.View style={[{position:'absolute',left:g.delivery.x-g.size*0.55,top:g.delivery.y+g.size*0.1,width:34,height:46,borderWidth:1,borderColor:c.primary,borderRadius:4,backgroundColor:c.background,padding:6,gap:6},paperStyle]}><View style={{height:4,borderRadius:2,backgroundColor:c.primary}}/><View style={{height:2,backgroundColor:c.borderStrong}}/><View style={{height:2,backgroundColor:c.borderStrong}}/><View style={{height:2,backgroundColor:c.borderStrong}}/></Animated.View>
      <Animated.View style={[{position:'absolute',left:0,top:0,width:g.size,height:g.size},flightStyle]}>
        <Animated.Image source={delivery} resizeMode="contain" style={[mascotImageBox(g.size),poseA]}/><Animated.Image source={resting} resizeMode="contain" style={[mascotImageBox(g.size),poseB]}/>
      </Animated.View></>}
  </View>;
}
function TrailDot({index,elapsed,geometry,color}:{index:number;elapsed:SharedValue<number>;geometry:ReturnType<typeof storyboardGeometry>;color:string}) {
  const point=mascotAt(250+index/17*430,geometry);
  const style=useAnimatedStyle(()=>({opacity:beat(elapsed.value,250+index/17*430,50)*(1-beat(elapsed.value,800,200))*0.6}));
  return <Animated.View style={[{position:'absolute',left:point.x-2,top:point.y-2,width:4,height:4,borderRadius:2,backgroundColor:color},style]}/>;
}
const s=StyleSheet.create({root:{flex:1},brand:{flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:24,paddingVertical:16},mark:{fontSize:24,paddingHorizontal:7,borderRadius:9},wordmark:{fontSize:23,fontWeight:'800',letterSpacing:-0.6},tag:{fontSize:11,fontWeight:'800',paddingVertical:4,paddingHorizontal:7,borderRadius:4},hero:{overflow:'hidden',backgroundColor:'#003F35'},heroCopy:{marginTop:'auto',padding:24,gap:8,backgroundColor:'#003F35'},heroTitle:{fontSize:32,fontWeight:'800',lineHeight:36,color:'white'},heroDescription:{fontSize:15,lineHeight:22,color:'white'},form:{paddingHorizontal:24,paddingTop:22,gap:18},formTitle:{fontSize:18,fontWeight:'800'},field:{gap:7},input:{height:52,borderRadius:9,borderWidth:1},button:{borderRadius:9,justifyContent:'center',alignItems:'center',flexDirection:'row',gap:12},buttonText:{fontSize:18,fontWeight:'800'}});
