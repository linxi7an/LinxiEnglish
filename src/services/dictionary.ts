import { normalize, type Word } from '../domain/library'
import { starterDictionary } from './starterDictionary'

export type Sense = { meaning: string; pos: string; kk?: string; sourceWord?: string; source?: 'wikdict' }
type Index = Record<string, Sense[]>
const shards = new Map<string, Promise<Index>>()

function loadShard(initial: string, directory = '') {
  const path = import.meta.env.BASE_URL + 'dictionary/' + directory + initial + '.json'
  if (!shards.has(path)) {
    const request = fetch(path).then(async response => {
      if (!response.ok) throw new Error('字典讀取失敗。')
      return await response.json() as Index
    }).catch(() => {
      shards.delete(path)
      return {}
    })
    shards.set(path, request)
  }
  return shards.get(path)!
}

export function applySense(word: Word, sense: Sense): Word {
  return { ...word, meaning: word.meaning || sense.meaning, pos: word.pos || sense.pos, kk: word.kk || sense.kk || '' }
}

function eligibleInitial(word: Word) {
  const initial = normalize(word.word)[0]
  return (!word.meaning || !word.pos) && initial && /^[a-z]$/.test(initial) ? initial : undefined
}
async function loadIndexes(words: Word[], directory?: string) {
  const initials = new Set(words.map(eligibleInitial).filter((value): value is string => Boolean(value)))
  return new Map(await Promise.all([...initials].map(async c => [c, await loadShard(c, directory)] as const)))
}
function sensesFor(index: Index | undefined, key: string): Sense[] {
  return index && Object.hasOwn(index, key) ? index[key] : []
}
function matchingSenses(word: Word, senses: Sense[]) {
  const providedPos = word.pos.split(/[；;]/).map(pos => normalize(pos).replaceAll('.', ''))
  const providedMeanings = word.meaning.split(/[；;]/).map(normalize)
  return senses.filter((sense, i, all) =>
    (!word.pos || providedPos.includes(normalize(sense.pos).replaceAll('.', ''))) &&
    (!word.meaning || providedMeanings.includes(normalize(sense.meaning))) &&
    all.findIndex(other => other.meaning === sense.meaning && other.pos === sense.pos) === i
  )
}
export async function lookup(words: Word[]) {
  const indexes = await loadIndexes(words)
  const suggestions: Record<string, Sense[]> = {}
  const misses: Word[] = []
  for (const word of words) {
    const initial = eligibleInitial(word)
    if (!initial) continue
    const key = normalize(word.word)
    const matches = matchingSenses(word, [...sensesFor(starterDictionary, key), ...sensesFor(indexes.get(initial), key)])
    suggestions[word.id] = matches
    if (!matches.length) misses.push(word)
  }

  const fallback = await loadIndexes(misses, 'wikdict/')
  for (const word of misses) {
    const key = normalize(word.word)
    suggestions[word.id] = matchingSenses(word, sensesFor(fallback.get(key[0]), key))
  }
  const filled = words.map(word => suggestions[word.id]?.length ? applySense(word, suggestions[word.id][0]) : word)
  return { filled, suggestions }
}
