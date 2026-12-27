import type { Word } from './library'
const fields=['word','meaning','pos'] as const
// Accept the old four-column format without requiring the retired phonetic field.
const legacyHeader='word,meaning,pos,kk'
export function parseWords(raw:string,forceCsv=false):Word[]{
 const text=raw.replace(/^\uFEFF/,'').trim()
 if(!text)throw new Error('請先輸入英文或選擇檔案。')
 if(text.length>2_000_000)throw new Error('單次匯入上限為 2 MB，請分批匯入。')
 let rows:string[][]=[], legacy=false
 if(forceCsv || /^"?word"?\s*,/i.test(text)){
   let row:string[]=[],cell='',quoted=false,closed=false
   for(let i=0;i<text.length;i++){
     const ch=text[i]
     if(quoted){
       if(ch==='"' && text[i+1]==='"'){cell+='"';i++}
       else if(ch==='"'){quoted=false;closed=true}
       else cell+=ch
     }else if(ch===','){row.push(cell);cell='';closed=false}
     else if(ch==='\r'||ch==='\n'){
       if(ch==='\r'&&text[i+1]==='\n')i++
       row.push(cell);rows.push(row);row=[];cell='';closed=false
     }else if(ch==='"' && !cell && !closed)quoted=true
     else if(closed || ch==='"')throw new Error('CSV 引號格式有誤。')
     else cell+=ch
   }
   if(quoted)throw new Error('CSV 引號尚未結束。')
   row.push(cell);rows.push(row)
   const h=rows.shift()?.map(v=>v.trim())
   legacy=h?.join(',')===legacyHeader
   if(!legacy && h?.join(',')!==fields.join(','))throw new Error('CSV 標題必須為 word,meaning,pos。')
 }else rows=text.split(/\r\n|\r|\n/).map(v=>[v,'',''])
 const result=rows.filter(r=>r.some(v=>v.trim())).map((r,i)=>{
   if(r.length!==(legacy?4:3)||!r[0].trim()||r.some(v=>v.length>4000))throw new Error('第 '+(i+1)+' 筆資料缺少英文、欄數錯誤或欄位過長。')
   return {id:crypto.randomUUID(),word:r[0].trim(),meaning:r[1].trim(),pos:r[2].trim(),kk:''}
 })
 if(!result.length || result.length>2000)throw new Error('請每批匯入 1–2,000 筆。')
 return result
}
export function exportCsv(words:Word[]){
 const escape=(v:string)=>'"'+(/^[\s\uFEFF]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(v)?"'":'')+v.replaceAll('"','""')+'"'
 return '\uFEFF'+[fields.join(','),...words.map(w=>fields.map(f=>escape(w[f])).join(','))].join('\r\n')
}
