import { useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { blankLibrary, applyCommand, type Library, type Command, type SharedLibrary, type Word } from '../domain/library'
import { cloud } from '../services/supabase'
import { changes, unpack } from '../services/storage'
const key='linxi.local.v1'
function local(): Library {
  const value=localStorage.getItem(key)
  return value ? JSON.parse(value) : blankLibrary()
}
export function useLibrary() {
 const [db,setDb]=useState(blankLibrary),[user,setUser]=useState<User|null>(null),[shared,setShared]=useState<SharedLibrary[]>([]),[isAdmin,setIsAdmin]=useState(false)
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const account=useRef<User|null>(null),epoch=useRef(0),active=useRef(false),pending=useRef(false)
 const version=useRef(0),snapshot=useRef(db),loaded=useRef(false)
 function show(next:Library){snapshot.current=next;setDb(next)}
 async function refresh(){
   if(active.current){pending.current=true;return}
   const generation=++epoch.current
   try{
     let data:Library
     if(account.current && cloud){
       const r=await cloud.rpc('read_library')
       if(generation!==epoch.current || active.current)return
       if(r.error)throw new Error('讀取雲端資料失敗，請檢查連線與資料庫初始化設定。')
       version.current=r.data.revision;data=unpack(r.data)
     }else data=local()
     if(cloud){
       const catalog=await cloud.rpc('read_shared_libraries')
       if(!catalog.error && generation===epoch.current){
         const parsed=(catalog.data??[]) as SharedLibrary[]
         setShared(parsed.map(item=>({...item,words:(item.words??[]).map((word:Word)=>({...word,kk:word.kk??''}))})))
       }
       if(account.current){
         const admin=await cloud.rpc('current_user_is_admin')
         if(!admin.error && generation===epoch.current)setIsAdmin(admin.data===true)
       }else setIsAdmin(false)
     }
     if(generation===epoch.current){show(data);loaded.current=true;setReady(true);setError('')}
   }catch(e){if(generation===epoch.current)setError((e as Error).message)}
 }
 useEffect(()=>{
   const switchAccount=(u:User|null)=>{
     if(loaded.current && account.current?.id===u?.id)return
     epoch.current++;loaded.current=false;account.current=u;setUser(u);setReady(false);show(blankLibrary())
     void refresh()
   }
   const subscription=cloud?.auth.onAuthStateChange((_event,session)=>{queueMicrotask(()=>switchAccount(session?.user??null))}).data.subscription
   if(!cloud)switchAccount(null)
   const sync=()=>{if(document.visibilityState==='visible')void refresh()}
   document.addEventListener('visibilitychange',sync);window.addEventListener('storage',sync)
   return ()=>{epoch.current++;subscription?.unsubscribe();document.removeEventListener('visibilitychange',sync);window.removeEventListener('storage',sync)}
 },[])
 async function save(...commands:Command[]){
   if(!loaded.current || active.current)throw new Error('資料處理中，請再試一次。')
   active.current=true;setBusy(true);epoch.current++
   const generation=epoch.current
   try{
     const persist=async()=>{
       if(generation!==epoch.current)throw new Error('登入狀態已變更，請重新開啟操作。')
       const before=account.current?snapshot.current:local()
       const after=commands.reduce(applyCommand,before)
       if(account.current && cloud){
         const r=await cloud.rpc('save_library',{expected_revision:version.current,changes:changes(before,after)})
         if(r.error){
           pending.current=true
           throw new Error(r.error.message.includes('revision_conflict')?'另一台裝置已更新資料，重新載入後請確認再儲存。':'雲端儲存失敗，請檢查連線後重試。')
         }
         if(generation===epoch.current)version.current=Number(r.data)
       }else{
         try{localStorage.setItem(key,JSON.stringify(after))}catch{throw new Error('無法寫入此瀏覽器，請檢查可用空間。')}
       }
       if(generation===epoch.current)show(after)
     }
     if(!account.current && navigator.locks)await navigator.locks.request(key,persist)
     else await persist()
   }finally{
     active.current=false;setBusy(false)
     if(pending.current){pending.current=false;void refresh()}
   }
 }
 async function publish(setId:string, visibility:'private'|'public'|'official'){
   if(!account.current || !cloud)throw new Error('請先登入，才能發佈單字庫。')
   if(visibility==='private'){
     await removeShared(setId)
     return
   }
   const set=snapshot.current.sets.find(item=>item.id===setId)
   if(!set)throw new Error('找不到要發佈的單字集。')
   const words=set.words.map(id=>snapshot.current.words.find(word=>word.id===id)).filter(Boolean)
   const result=await cloud.rpc('publish_shared_library',{library_id:set.id,library_name:set.name,library_visibility:visibility,library_words:words})
   if(result.error){
     if(result.error.message.includes('admin_required'))throw new Error('官方單字庫需要管理員權限；目前可以先發佈為公開。')
     throw new Error('發佈單字庫失敗，請稍後再試。')
   }
   await refresh()
 }
 async function removeShared(id:string){
   if(!account.current || !cloud)throw new Error('請先登入。')
   const result=await cloud.rpc('delete_shared_library',{library_id:id})
   if(result.error)throw new Error('目前沒有權限刪除這個共享單字庫。')
   await refresh()
 }
 return {db,user,ready,busy,error,save,refresh,shared,isAdmin,publish,removeShared}
}
