import {useState} from 'react'
import {ClipboardCopy,FileUp,Trash2} from 'lucide-react'
import {normalize,type Library,type Scope,type Word,type Command} from '../domain/library'
import {parseWords} from '../domain/files'
import {Dialog} from '../ui/Dialog'
import {applySense,lookup,type Sense} from '../services/dictionary'
const prompts=["請辨識我上傳的教材圖片，擷取其中標示為學習重點的英文單字及片語。排除標題、頁碼、例句及其他非目標文字。\n\n請遵守以下規則：\n\n1. 每行只放一個英文單字或片語。\n2. 保留原始拼字及順序。\n3. 移除完全重複的項目。\n4. 不要加入圖片中沒有的單字。\n5. 不要加入編號、中文翻譯或額外說明。\n6. 無法辨識的內容不要自行猜測，請另外提醒我確認。\n\n請將結果整理成 UTF-8 編碼的 TXT 檔案。如果無法產生檔案，請直接提供可複製的純文字清單。", "請辨識我上傳的教材圖片，整理其中標示為學習重點的英文單字及片語，並輸出為 UTF-8 編碼的 CSV 檔案。\n\n欄位名稱及順序固定為：\n\nword,meaning,pos,kk\n\n欄位說明：\n\n- word：英文單字或片語。\n- meaning：繁體中文意思。\n- pos：詞性，例如 n.、v.、adj.、adv.。\n- kk：KK 音標，不是 IPA。\n\n整理規則：\n\n1. 優先保留教材原本的中文意思及詞性。\n2. 不要將例句或文章中的非目標單字加入清單。\n3. 同一英文單字若有不同詞性或詞義，可以分列。\n4. 無法確認的欄位留空，不要自行捏造。\n5. 含逗號的欄位必須使用雙引號包覆，遵守標準 CSV 格式。\n6. 不要在 CSV 檔案內加入額外說明。\n\n如果無法產生檔案，請直接提供可複製的 CSV 純文字內容。"]
export function ImportWords({db,scope,save,close}:{db:Library;scope:Scope;save:(...c:Command[])=>Promise<void>;close:()=>void}){
 const [raw,setRaw]=useState(''),[rows,setRows]=useState<Word[]|null>(null),[dest,setDest]=useState(scope.type==='set'?scope.id!:'')
 const [name,setName]=useState(''),[status,report]=useState(''),[busy,loading]=useState(false),[csv,setCsv]=useState(false)
 const [suggestions,setSuggestions]=useState<Record<string,Sense[]>>({}),[original,setOriginal]=useState<Record<string,Word>>({})
 async function preview(){
  loading(true)
  try{
   const list=parseWords(raw,csv)
   const result=await lookup(list)
   setSuggestions(result.suggestions);setOriginal(Object.fromEntries(list.map(w=>[w.id,w])));setRows(result.filled)
   const missing=result.filled.filter(w=>!w.meaning).length
   report(missing?'有 '+missing+' 筆缺少符合的中文詞義，可手動填寫。':'請檢查詞義後再匯入。')
  }catch(e){report((e as Error).message)}finally{loading(false)}
 }
 async function commit(){
  if(!rows?.length)return
  loading(true)
  try{
   let setId=dest;const cmds:Command[]=[]
   if(dest==='new'){if(!name.trim())throw new Error('請輸入單字集名稱。');setId=crypto.randomUUID();cmds.push({type:'set',item:{id:setId,name,parent:scope.type==='folder'?scope.id!:null}})}
   await save(...cmds,{type:'import',words:rows,setId:setId||undefined});close()
  }catch(e){report((e as Error).message)}finally{loading(false)}
 }
 return <Dialog title={rows?'匯入預覽':'新增單字'} onClose={close}>
 {!rows?<><label>英文清單或 CSV<textarea rows={7} value={raw} onChange={e=>{setRaw(e.target.value);setCsv(false)}} placeholder={'每行一個英文單字或片語\njourney\ntake part in'}/></label>
 <label className="upload"><FileUp/> 選擇 TXT／CSV 檔案<input type="file" accept=".txt,.csv" onChange={async e=>{
 const f=e.target.files?.[0];if(!f)return
 try{if(!/\.(txt|csv)$/i.test(f.name)||f.size>2_000_000)throw new Error('請選 2 MB 以內的 TXT 或 CSV。')
 setRaw(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));setCsv(/\.csv$/i.test(f.name));report(f.name)}catch{report('請選擇 UTF-8 編碼且小於 2 MB 的 TXT／CSV。')}
 }}/></label>
 <details><summary>用外部 AI 整理教材照片</summary><p>選擇提示詞，複製後與教材照片一起交給自己的 AI，再把結果貼回這裡。</p>{prompts.map((p,i)=><div key={p}><button onClick={async()=>{try{await navigator.clipboard.writeText(p);report('已複製提示詞。')}catch{report('請選取下方文字自行複製。')}}}><ClipboardCopy/>{i?'完整 CSV 提示詞':'英文清單提示詞'}</button><small>{p}</small></div>)}</details></>:
 <div className="previewrows">{rows.map((w,i)=><fieldset key={w.id}><legend>第 {i+1} 筆 {db.words.some(p=>normalize(p.word)===normalize(w.word))||rows.slice(0,i).some(p=>normalize(p.word)===normalize(w.word))?'· 儲存時合併相同拼字':''}</legend>{w.word===original[w.id]?.word && (suggestions[w.id]?.length??0)>0 && <div><label>字典建議<select aria-label={'字典建議 '+w.word} defaultValue="0" onChange={e=>{
 const sense=suggestions[w.id][Number(e.target.value)]
 if(sense)setRows(rows.map(row=>row.id===w.id?{...applySense({...row,meaning:original[w.id].meaning,pos:original[w.id].pos},sense),kk:row.kk}:row))
 }} >{suggestions[w.id].map((sense,n)=><option key={n} value={n}>{sense.pos} {sense.meaning}{sense.source==='wikdict'?' · WikDict':sense.sourceWord?' · Kaikki':''}</option>)}</select></label>
 {suggestions[w.id].some(s=>s.sourceWord)&&<small>詞條來源　{(['kaikki','wikdict'] as const).map(source=>{
 const entry=suggestions[w.id].find(s=>s.sourceWord&&(s.source??'kaikki')===source)
 return entry&&<span key={source}><a href={(source==='wikdict'?'https://en.wiktionary.org/wiki/':'https://zh.wiktionary.org/wiki/')+encodeURIComponent(entry.sourceWord!)} target="_blank" rel="noreferrer">{source==='wikdict'?'WikDict':'Kaikki'}</a> · </span>
 })}<a href={import.meta.env.BASE_URL+'dictionary/NOTICE.txt'} target="_blank" rel="noreferrer">授權</a></small>}</div>}<div className="formgrid">{(['word','meaning','pos','kk'] as const).map((k,n)=><label key={k}>{['英文','繁中詞義','詞性','KK'][n]}<input value={w[k]} placeholder="待補" onChange={e=>setRows(rows.map(r=>r.id===w.id?{...r,[k]:e.target.value}:r))}/></label>)}</div><button aria-label={'移除 '+w.word} onClick={()=>setRows(rows.filter(r=>r.id!==w.id))}><Trash2/>移除</button></fieldset>)}</div>}
 <label>儲存位置<select value={dest} onChange={e=>setDest(e.target.value)}><option value="">僅加入所有單字</option>{db.sets.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}<option value="new">建立新單字集</option></select></label>
 {dest==='new'&&<label>新單字集名稱<input value={name} onChange={e=>setName(e.target.value)}/></label>}
 <p role="status">{status}</p><footer>{rows&&<button disabled={busy} onClick={()=>setRows(null)}>返回輸入</button>}<button className="primary" disabled={busy || (rows!==null && !rows.length)} onClick={rows?commit:preview}>{busy?'處理中…':rows?'確認匯入 '+rows.length+' 筆':'查詢並預覽'}</button></footer></Dialog>
}
