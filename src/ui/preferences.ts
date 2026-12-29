import {useEffect,useSyncExternalStore} from 'react';
import {getSyncState,setSyncState} from '@/database/repositories/sync-state';
type Preferences={dark:boolean;motion:boolean};
let value:Preferences={dark:false,motion:true};let loading:Promise<void>|null=null;const listeners=new Set<()=>void>();
const subscribe=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener)}};
const snapshot=()=>value;
export function useFieldPreferences(){
 const preferences=useSyncExternalStore(subscribe,snapshot,snapshot);
 useEffect(()=>{loading??=getSyncState('ui_preferences').then(raw=>{if(raw){const saved=JSON.parse(raw);value={dark:saved.dark===true,motion:saved.motion!==false};listeners.forEach(fn=>fn())}}).catch(()=>{loading=null});},[]);
 async function update(patch:Partial<Preferences>){const next={...value,...patch};await setSyncState('ui_preferences',JSON.stringify(next));value=next;listeners.forEach(fn=>fn())}
 return {...preferences,update};
}
