import {useEffect,useState} from 'react'
import type {FormEvent} from 'react'
import {Menu,LibraryBig,Home,BookOpen,Bookmark,History,Palette,Settings,UserRound,Monitor,Sun,Moon,ArrowLeft,Cloud,HardDrive} from 'lucide-react'
import {useLibrary} from './useLibrary'
import {scopeWords,blankLibrary,type Scope} from '../domain/library'
import {cloud} from '../services/supabase'
import {cancelSpeech} from '../services/speech'
import {LibraryView} from '../features/LibraryView'
import {ImportWords} from '../features/ImportWords'
import {Study,modes} from '../features/Study'
import {VoiceSettings} from '../features/VoiceSettings'
import {Dialog} from '../ui/Dialog'
const paths=['home','all','mistakes','history','appearance','settings']
const labels=['首頁','所有單字','錯題本','學習紀錄','外觀','個人設定']
const icons=[Home,BookOpen,Bookmark,History,Palette,Settings]
const readPath=()=>location.hash.slice(1)||'home'
type AuthMode='signin'|'signup'
const authError=(error:unknown)=>{
 const message=(error as Error).message
 if(message.includes('Invalid login credentials'))return 'Email 或密碼不正確。'
 if(message.includes('User already registered'))return '這個 Email 已經註冊，請切換成登入。'
 if(message.includes('Password should be at least'))return '密碼至少需要 6 個字元。'
 return message
}
export default function App(){
 const lib=useLibrary(),{db,user,ready,save,shared,isAdmin,publish,removeShared}=lib
 const [path,setPath]=useState(readPath),[drawer,menu]=useState(false),[importing,add]=useState(false),[message,report]=useState('')
 const [authMode,setAuthMode]=useState<AuthMode>('signin'),[authEmail,setAuthEmail]=useState(''),[authPassword,setAuthPassword]=useState(''),[authBusy,setAuthBusy]=useState(false),[authNotice,setAuthNotice]=useState('')
 const [desktop,setDesktop]=useState(()=>matchMedia('(min-width: 800px) and (any-pointer: fine)').matches)
 const [expanded,show]=useState(''),[selected,select]=useState<string[]>([])
 useEffect(()=>{const mq=matchMedia('(min-width: 800px) and (any-pointer: fine)');const change=()=>setDesktop(mq.matches);mq.addEventListener('change',change);return()=>mq.removeEventListener('change',change)},[])
 useEffect(()=>{const hash=()=>{setPath(readPath());menu(false);add(false);report('');show('');cancelSpeech();window.scrollTo(0,0)};window.addEventListener('hashchange',hash);return()=>window.removeEventListener('hashchange',hash)},[])
 useEffect(()=>{menu(false);add(false);report('');show('');select([])},[user?.id])
 useEffect(()=>{document.documentElement.dataset.theme=db.preferences.theme;document.documentElement.style.colorScheme=db.preferences.theme},[db.preferences.theme])
 const open=(p:string)=>{menu(false);location.hash=p}
 const parts=path.split('/'),page=parts[0],study=page==='study',sharedItem=page==='shared'?shared.find(item=>item.id===parts[1]):undefined
 const type=study?parts[1]:page,scope:Scope={type:type==='folder'||type==='set'||type==='mistakes'?type:'all',id:(study?parts[2]:parts[1])||undefined}
 const scopeName=scope.type==='folder'?db.folders.find(f=>f.id===scope.id)?.name:scope.type==='set'?db.sets.find(s=>s.id===scope.id)?.name:scope.type==='mistakes'?'錯題本':'所有單字'
 const words=scopeWords(db,scope),sharedDb=sharedItem?{...blankLibrary(),words:sharedItem.words}:null,mode=modes[Number(parts[3])]
 const goBack=()=>open(scope.type+(['folder','set'].includes(scope.type)?'/'+scope.id:''))
 async function submitAuth(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!cloud)return
  const email=authEmail.trim()
  if(!email||authPassword.length<6){setAuthNotice('請輸入有效 Email，且密碼至少需要 6 個字元。');return}
  setAuthBusy(true);setAuthNotice('')
  try{
   const result=authMode==='signin'
    ?await cloud.auth.signInWithPassword({email,password:authPassword})
    :await cloud.auth.signUp({email,password:authPassword,options:{emailRedirectTo:location.origin+location.pathname}})
   if(result.error)throw result.error
   setAuthPassword('')
   setAuthNotice(authMode==='signup'&&!result.data.session?'註冊成功！請到信箱點擊確認連結，再回來登入。':'登入成功。')
  }catch(error){setAuthNotice(authError(error))}
  finally{setAuthBusy(false)}
 }
 async function act(f:()=>Promise<unknown>){try{report('');await f()}catch(e){report((e as Error).message)}}
 Object.assign(globalThis,{__linxiShared:shared,__linxiPublish:publish,__linxiRemoveShared:removeShared,__linxiUser:user,__linxiAdmin:isAdmin})
 return <><header className="topbar"><div className="topinner"><button className="icon" onClick={()=>menu(true)} aria-label="開啟導覽選單" aria-haspopup="dialog" aria-expanded={drawer}><Menu/></button><button className="brand" onClick={()=>open('home')}><span className="brandicon"><LibraryBig/></span>LinxiEnglish</button><button className="account" onClick={()=>open('settings')}><UserRound/>{user?'雲端帳號':'本機單字庫'}</button></div></header>
 {drawer&&<Dialog className="nav-drawer" title="LinxiEnglish" onClose={()=>menu(false)}><nav className="menulist" aria-label="主要導覽">{paths.map((p,i)=>{const Icon=icons[i];return <button key={p} aria-current={page===p?'page':undefined} onClick={()=>open(p)}><Icon/>{labels[i]}</button>})}</nav></Dialog>}
 <main key={user?.id??'local'}>{lib.error&&<div role="alert" className="notice">{lib.error} <button onClick={()=>void lib.refresh()}>重試</button></div>}
 {!ready?<p role="status">正在開啟單字庫…</p>:page==='appearance'?<><h1>外觀</h1><section className="panel"><h2>主題</h2><div className="themegrid">{(['light','dark'] as const).map((theme,i)=><button key={theme} className={'theme '+theme} aria-pressed={db.preferences.theme===theme} onClick={()=>void act(()=>save({type:'settings',value:{theme}}))}>{i?<Moon/>:<Sun/>}{i?'極簡深色':'極簡淺色'}</button>)}</div></section></>:page==='settings'?<><h1>個人設定</h1><section className="panel"><h2>{user?<Cloud/>:<HardDrive/>} 帳號與資料</h2><p>{user?'已登入 '+user.email:'目前的單字與學習紀錄儲存在這個瀏覽器。'}</p>{cloud?user?<button onClick={()=>void act(async()=>{const r=await cloud!.auth.signOut();if(r.error)throw r.error})}>登出</button>:<><form onSubmit={submitAuth}><label>Email<input type="email" autoComplete="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} required/></label><label>密碼<input type="password" autoComplete={authMode==='signin'?'current-password':'new-password'} minLength={6} value={authPassword} onChange={e=>setAuthPassword(e.target.value)} required/></label><button className="primary" type="submit" disabled={authBusy}>{authBusy?'處理中…':authMode==='signin'?'Email 登入':'建立 Email 帳號'}</button></form><div className="actions"><button type="button" onClick={()=>{setAuthMode(authMode==='signin'?'signup':'signin');setAuthNotice('')}}>{authMode==='signin'?'第一次使用？建立帳號':'已有帳號？切換登入'}</button><button type="button" onClick={()=>void act(async()=>{const r=await cloud!.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});if(r.error)throw r.error})}>使用 Google 登入</button></div>{authNotice&&<p role="status">{authNotice}</p>}</>:<small>目前尚未連接 Supabase，請設定環境變數後才能使用雲端帳號。</small>}</section><VoiceSettings/><section className="panel"><h2>錯題本</h2><label>連續答對幾次後移除（0 表示保留）<input type="number" min="0" max="100" defaultValue={db.preferences.threshold} key={db.preferences.threshold} onBlur={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=0&&n<=100)void act(()=>save({type:'settings',value:{threshold:n}}));else{e.target.value=String(db.preferences.threshold);report('請輸入 0–100 的整數。')}}}/></label></section></>:page==='history'?<><h1>學習紀錄</h1>{!db.history.length&&<div className="empty"><History/><h3>還沒有測驗紀錄</h3><p>完成測驗後，可以在這裡查看成績和答案。</p></div>}{db.history.map(s=><article className="panel" key={s.id}><button className="histhead" aria-expanded={expanded===s.id} onClick={()=>show(expanded===s.id?'':s.id)}><span><strong>{s.mode}</strong><small>{s.scope} · {new Date(s.date).toLocaleString('zh-TW')}</small></span><b>{s.answers.filter(a=>a.correct).length} / {s.answers.length}</b></button>{expanded===s.id&&<>{s.wpm!=null&&<p>{s.wpm} WPM · 字母準確率 {s.accuracy}%</p>}{s.answers.map((a,i)=><p key={i}>{i+1}. {a.word.word}　{a.word.meaning}<br/><small>{a.correct?'答對':'答錯'}　你的答案：{a.given}</small></p>)}</>}</article>)}</>:study?<><button className="back" onClick={goBack}><ArrowLeft/>返回{scopeName}</button><h1>{mode}</h1><p>{scopeName} · {words.length} 個單字</p>{(!desktop&&mode===modes[5])?<p><Monitor/>請在電腦上開啟盲打練習。</p>:mode?<Study key={path} mode={mode} words={words} scope={scopeName??''} db={db} save={save} back={goBack}/>:<p>此範圍暫無可練習的單字。</p>}</>:<LibraryView selected={selected.filter(id=>db.words.some(w=>w.id===id))} select={select} key={path} db={db} scope={scope} home={page==='home'} desktop={desktop} open={open} add={()=>add(true)} save={save}/>}
{message&&<p role="alert">{message}</p>}{importing&&ready&&<ImportWords db={db} scope={scope} save={save} close={()=>add(false)}/>}</main></>
}
