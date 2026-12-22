import { blankLibrary, type Library, type Word, type Session, type Answer, type Preferences } from '../domain/library'
type Row = Record<string,unknown>
type Tables = Record<string,Row[]>
export function rows(db:Library):Tables {
  return {
    folders:db.folders.map(f=>({...f})), word_sets:db.sets.map(({words:_,...s})=>s), words:db.words.map(w=>({...w})),
    set_words:db.sets.flatMap(s=>s.words.map(word_id=>({set_id:s.id,word_id}))),
    item_tags:Object.entries(db.tags).map(([id,labels])=>({id,labels})),
    word_familiarity:Object.entries(db.familiarity).map(([id,level])=>({id,level})),
    word_stats:Object.entries(db.stats).map(([id,s])=>({id,right_count:s.right,wrong_count:s.wrong,streak:s.streak,mistake:s.mistake})),
    practice_sessions:db.history.map(({answers:_,...s})=>({...s,wpm:s.wpm??null,accuracy:s.accuracy??null})),
    practice_answers:db.history.flatMap(s=>s.answers.map((snapshot,position)=>({session_id:s.id,position,snapshot})))
  }
}
type Snapshot = {
 revision:number; preferences:Preferences|null; folders:Library['folders']; words:Word[]; word_sets:Library['folders'];
 set_words:{set_id:string;word_id:string}[];item_tags:{id:string;labels:string[]}[];word_familiarity:{id:string;level:number}[];
 word_stats:{id:string;right_count:number;wrong_count:number;streak:number;mistake:boolean}[];
 practice_sessions:Omit<Session,'answers'>[];practice_answers:{session_id:string;position:number;snapshot:Answer}[]
}
export function unpack(data:Snapshot):Library {
 const db=blankLibrary()
 db.words=data.words; db.folders=data.folders; db.preferences=data.preferences??db.preferences
 db.sets=data.word_sets.map(s=>({...s,words:[]}))
 const sets=new Map(db.sets.map(s=>[s.id,s]))
 for(const row of data.set_words) sets.get(row.set_id)?.words.push(row.word_id)
 for(const r of data.item_tags) db.tags[r.id]=r.labels
 for(const r of data.word_familiarity) db.familiarity[r.id]=r.level
 for(const r of data.word_stats) db.stats[r.id]={right:r.right_count,wrong:r.wrong_count,streak:r.streak,mistake:r.mistake}
 db.history=data.practice_sessions.map(s=>({...s,answers:[]})).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))
 const sessions=new Map(db.history.map(s=>[s.id,s]))
 for(const r of data.practice_answers.sort((a,b)=>a.position-b.position)) sessions.get(r.session_id)?.answers.push(r.snapshot)
 return db
}
function rowKey(r:Row) {return String(r.id??(r.set_id ? r.set_id+'/'+r.word_id : r.session_id+'/'+r.position))}
export function changes(before:Library,after:Library) {
 const prev=rows(before), next=rows(after), diff:Record<string,unknown>={}
 for(const table of Object.keys(next)){
   const left=new Map(prev[table].map(r=>[rowKey(r),r])), right=new Map(next[table].map(r=>[rowKey(r),r]))
   const put=next[table].filter(r=>JSON.stringify(left.get(rowKey(r)))!==JSON.stringify(r))
   const remove=prev[table].filter(r=>!right.has(rowKey(r)))
   if(put.length||remove.length) diff[table]={put,remove}
 }
 if(JSON.stringify(before.preferences)!==JSON.stringify(after.preferences)) diff.preferences=after.preferences
 return diff
}
