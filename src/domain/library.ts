export type Word = { id: string; word: string; meaning: string; pos: string; kk: string }
export type SharedLibrary = { id: string; name: string; visibility: 'public'|'official'; owner_id: string; words: Word[] }
export type Folder = { id: string; name: string; parent: string | null }
export type SetEntry = Folder & { words: string[] }
export type Scope = { type: 'all' | 'folder' | 'set' | 'mistakes'; id?: string }
export type Preferences = { theme: 'light'|'dark'; layout: 'grid'|'list'; threshold: number }
export type Stats = { right: number; wrong: number; streak: number; mistake: boolean }
export type Answer = { word: Word; given: string; correct: boolean; prompt: string }
export type Session = { id: string; mode: string; scope: string; date: string; answers: Answer[]; scoring: boolean; wpm?: number; accuracy?: number }
export type Library = {
  words: Word[]; folders: Folder[]; sets: SetEntry[]; tags: Record<string,string[]>
  familiarity: Record<string,number>; stats: Record<string,Stats>; history: Session[]; preferences: Preferences
}
export const blankLibrary = (): Library => ({
  words: [], folders: [], sets: [], tags: {}, familiarity: {}, stats: {}, history: [],
  preferences: { theme: 'light', layout: 'grid', threshold: 3 }
})
export const normalize = (s:string) => s.trim().replace(/\s+/g, ' ').toLowerCase()
function combined(existing: string, incoming: string) {
  const values = new Map<string, string>()
  for (const value of [existing, incoming].flatMap(text => text.split(/[；;\n]+/))) {
    const key = normalize(value)
    if (key && !values.has(key)) values.set(key, value.trim())
  }
  return [...values.values()].join('；')
}
function combineWord(existing: Word, incoming: Word) {
  existing.meaning = combined(existing.meaning, incoming.meaning)
  existing.pos = combined(existing.pos, incoming.pos)
  existing.kk = combined(existing.kk, incoming.kk)
}
function mergeStoredWords(db: Library, keys?: Set<string>) {
  const kept = new Map<string, Word>()
  const aliases = new Map<string, string>()
  db.words = db.words.filter(word => {
    const key = normalize(word.word)
    if (keys && !keys.has(key)) return true
    const first = kept.get(key)
    if (!first) {
      kept.set(key, word)
      return true
    }
    combineWord(first, word)
    aliases.set(word.id, first.id)
    return false
  })
  if (!aliases.size) return
  for (const set of db.sets) set.words = [...new Set(set.words.map(id => aliases.get(id) ?? id))]
  for (const [id, into] of aliases) {
    if (db.tags[id]) db.tags[into] = [...new Set([...(db.tags[into] ?? []), ...db.tags[id]])]
    if (db.familiarity[id] != null) db.familiarity[into] = Math.max(db.familiarity[into] ?? 0, db.familiarity[id])
    const moved = db.stats[id]
    const current = db.stats[into]
    if (moved) db.stats[into] = current ? {
      right: current.right + moved.right,
      wrong: current.wrong + moved.wrong,
      streak: Math.min(current.streak, moved.streak),
      mistake: current.mistake || moved.mistake,
    } : moved
    delete db.tags[id]
    delete db.familiarity[id]
    delete db.stats[id]
  }
}
export function scopeWords(db: Library, scope: Scope) {
  if (scope.type === 'all') return db.words
  if (scope.type === 'mistakes') return db.words.filter(w => db.stats[w.id]?.mistake)
  const descendants = new Set<string>()
  if (scope.type === 'folder' && scope.id) {
    const queue = [scope.id]
    while (queue.length) {
      const id = queue.pop()!
      if (descendants.has(id)) continue
      descendants.add(id)
      for (const f of db.folders) if (f.parent === id) queue.push(f.id)
    }
  }
  const ids = new Set(db.sets.filter(s => scope.type === 'set' ? s.id === scope.id : s.parent && descendants.has(s.parent)).flatMap(s => s.words))
  return db.words.filter(w => ids.has(w.id))
}
export type Command =
  | { type:'settings'; value: Partial<Preferences> }
  | { type:'folder'|'set'; item: Folder }
  | { type:'removeFolder'|'removeSet'|'deleteWord'; id:string }
  | { type:'mergeDuplicates' }
  | { type:'import'; words:Word[]; setId?:string }
  | { type:'edit'; word:Word }
  | { type:'members'; setId:string; ids:string[]; add:boolean }
  | { type:'tags'; id:string; tags:string[] }
  | { type:'familiarity'; id:string; level:number }
  | { type:'session'; session:Session }
export function applyCommand(previous:Library, cmd:Command):Library {
  const db=structuredClone(previous)
  const fail=(message:string):never=>{throw new Error(message)}
  function member(setId:string, ids:string[], add:boolean) {
    const set=db.sets.find(s=>s.id===setId)
    if(!set) throw new Error('找不到單字集。')
    set.words=add ? [...new Set([...set.words,...ids.filter(id=>db.words.some(w=>w.id===id))])] : set.words.filter(id=>!ids.includes(id))
  }
  switch(cmd.type) {
    case 'settings': Object.assign(db.preferences,cmd.value); break
    case 'set': case 'folder': {
      const item={...cmd.item,name:cmd.item.name.trim()}
      if(!item.name) fail('請輸入名稱。')
      let parent=item.parent
      const seen=new Set([item.id])
      while(parent) {
        if(seen.has(parent)) fail('無法將資料夾移入自己或子資料夾。')
        seen.add(parent)
        const folder=db.folders.find(f=>f.id===parent)
        if(!folder) throw new Error('找不到上層資料夾。')
        parent=folder.parent
      }
      const arr=cmd.type==='set'?db.sets:db.folders
      const found=arr.find(i=>i.id===item.id)
      if(found) Object.assign(found,item)
      else if(cmd.type==='set') db.sets.push({...item,words:[]})
      else db.folders.push(item)
      break
    }
    case 'removeFolder': {
      const folder=db.folders.find(f=>f.id===cmd.id)
      if(!folder) break
      for(const item of [...db.folders,...db.sets]) if(item.parent===cmd.id) item.parent=folder.parent
      db.folders=db.folders.filter(f=>f.id!==cmd.id)
      delete db.tags[cmd.id]
      break
    }
    case 'removeSet': db.sets=db.sets.filter(s=>s.id!==cmd.id); delete db.tags[cmd.id]; break
    case 'deleteWord':
      db.words=db.words.filter(w=>w.id!==cmd.id)
      for(const s of db.sets) s.words=s.words.filter(id=>id!==cmd.id)
      delete db.stats[cmd.id]; delete db.familiarity[cmd.id]; delete db.tags[cmd.id]
      break
    case 'members': member(cmd.setId,cmd.ids,cmd.add); break
    case 'mergeDuplicates':
      mergeStoredWords(db)
      break
    case 'import': {
      const keys = new Set(cmd.words.map(word => normalize(word.word)))
      if (keys.has('')) fail('英文不可空白。')
      mergeStoredWords(db, keys)
      const byWord = new Map(db.words.map(word => [normalize(word.word), word]))
      const ids: string[] = []
      for (const word of cmd.words) {
        const key = normalize(word.word)
        const same = byWord.get(key)
        if (same) {
          combineWord(same, word)
          ids.push(same.id)
        } else {
          const added = { ...word }
          db.words.push(added)
          byWord.set(key, added)
          ids.push(added.id)
        }
      }
      if (cmd.setId) member(cmd.setId, ids, true)
      break
    }
    case 'edit':
      if (!cmd.word.word.trim()) fail('英文不可空白。')
      db.words = db.words.map(w => w.id === cmd.word.id ? { ...cmd.word } : w)
      mergeStoredWords(db, new Set([normalize(cmd.word.word)]))
      break
    case 'tags': db.tags[cmd.id]=[...new Set(cmd.tags.map(t=>t.trim()).filter(Boolean))]; break
    case 'familiarity': db.familiarity[cmd.id]=cmd.level; break
    case 'session': {
      if(db.history.some(s=>s.id===cmd.session.id)) break
      db.history.unshift(cmd.session)
      if(!cmd.session.scoring) break
      for(const a of cmd.session.answers) {
        if(!db.words.some(w=>w.id===a.word.id)) continue
        const stats=db.stats[a.word.id]??{right:0,wrong:0,streak:0,mistake:false}
        if(a.correct) {
          stats.right++; stats.streak++
          if(db.preferences.threshold>0 && stats.streak>=db.preferences.threshold) stats.mistake=false
        } else {stats.wrong++; stats.streak=0; stats.mistake=true}
        db.stats[a.word.id]=stats
      }
      break
    }
  }
  return db
}
