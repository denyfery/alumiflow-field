import {createContext,useContext,useMemo,type ReactNode} from 'react';
import {fieldTheme,type FieldTheme} from '@/ui/theme';
import {useFieldPreferences} from '@/ui/preferences';
const FieldThemeContext=createContext<FieldTheme>(fieldTheme);
export function FieldThemeProvider({children}:{children:ReactNode}){
 const {dark}=useFieldPreferences();
 const theme=useMemo(()=>dark?{...fieldTheme,colors:{...fieldTheme.colors,background:'#101B18',surface:'#182622',surfaceMuted:'#22332C',border:'#34453D',borderStrong:'#6D8276',text:'#F4F4EA',textMuted:'#BDCCC1',textSoft:'#A2B5A7',primary:'#9DDEC0',primaryStrong:'#77C5A3',primarySoft:'#253E30',primaryBorder:'#5B9173',onPrimary:'#102A20',success:'#9BDAAB',successSoft:'#213D2B',successBorder:'#466F50',warning:'#F2D092',warningSoft:'#3D3321',warningBorder:'#826D42',danger:'#FFB3AA',dangerSoft:'#412927',dangerBorder:'#88564E',info:'#AFD0EF',infoSoft:'#213446',infoBorder:'#55738D'}} as unknown as FieldTheme:fieldTheme,[dark]);
 return <FieldThemeContext.Provider value={theme}>{children}</FieldThemeContext.Provider>
}
export function useFieldTheme(){return useContext(FieldThemeContext)}
// Existing screens use StyleSheet tokens. Resolve legacy light aliases for a consistent native dark palette.
export function useFieldStyles<T>(sheet:T):T{
 const theme=useFieldTheme();const c=theme.colors;const {dark}=useFieldPreferences();
 return useMemo(()=>{const map:Record<string,string>={};
 const pairs:[string[],string][]=[
 [['#fff','#ffffff'],c.surface],[['#faf8f4','#f6f9fb','#f8fafc','#fbfcfe'],c.background],
 [['#f1f5f9','#f1efe9','#eff2ef'],c.surfaceMuted],[['#dfddd7','#e2e8f0','#e5eaf0'],c.border],
 [['#a8ada9','#cbd5e1','#d6dee8'],c.borderStrong],[['#0f172a','#142b37','#172554','#334155','#1e293b','#111827'],c.text],
 [['#52615d','#64748b','#475569','#4a626c'],c.textMuted],[['#64736e','#94a3b8'],c.textSoft],
 [['#075d49','#0f766e','#047857','#07516a','#065f46'],c.primary],[['#e5eddf','#f0fdfa','#e6f3f1','#ecfdf5','#e7f3f2'],c.primarySoft],
 [['#15803d','#166534','#16a34a'],c.success],[['#f0fdf4','#dcfce7'],c.successSoft],[['#bbf7d0'],c.successBorder],
 [['#b45309','#92400e','#714811'],c.warning],[['#fffbeb','#fef3c7','#f4d69a'],c.warningSoft],[['#fde68a'],c.warningBorder],
 [['#b91c1c','#dc2626'],c.danger],[['#fef2f2','#fffafa'],c.dangerSoft],[['#fecaca'],c.dangerBorder],
 [['#eff6ff','#dbeafe'],c.infoSoft],[['#1d4ed8','#1e3a8a'],c.info],[['#bfdbfe'],c.infoBorder]];
 for(const [keys,color] of pairs)for(const key of keys)map[key]=color;
 const walk=(v:any,key=''):any=>Array.isArray(v)?v.map(x=>walk(x)):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,walk(x,k)])):typeof v==='string'&&(key.toLowerCase().includes('color')||key==='background')?(map[v.toLowerCase()]??v):v;
 return walk(sheet);
 },[sheet,dark,theme]);
}
