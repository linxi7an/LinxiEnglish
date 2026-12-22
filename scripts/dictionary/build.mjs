import { createReadStream } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline'

const [simplified, output, ...sources] = process.argv.slice(2)
if (!sources.length || !simplified || !output) {
  throw new Error('用法 node scripts/dictionary/build.mjs STCharacters.txt 輸出目錄 Kaikki.jsonl [其他分檔.jsonl]')
}
const mapping = (await readFile(simplified, 'utf8')).split('\n')
  .filter(line => line.includes('\t') && !line.startsWith('#'))
  .map(line => line.trim().split('\t'))
const simplifiedOnly = new Set(mapping.filter(([key, values]) => !values.split(' ').includes(key)).map(([key]) => key))
const pos = {
  noun: 'n.', verb: 'v.', adj: 'adj.', adv: 'adv.', phrase: 'phr.', prep: 'prep.',
  pron: 'pron.', conj: 'conj.', det: 'det.', intj: 'int.', num: 'num.', article: 'art.',
}
const buckets = new Map()
async function* sourceLines() {
  for (const source of sources) {
    yield* createInterface({ input: createReadStream(source), crlfDelay: Infinity })
  }
}

for await (const line of sourceLines()) {
  if (!line.trim()) continue
  const entry = JSON.parse(line)
  if (entry.lang_code !== 'en' || !Object.hasOwn(pos, entry.pos)) continue
  if (!/^[A-Za-z][A-Za-z'’ .-]{0,79}$/.test(entry.word)) continue
  const key = entry.word.toLowerCase()
  for (const sense of entry.senses ?? []) {
    if (sense.alt_of || sense.form_of || sense.tags?.some(tag => ['obsolete','archaic','dated','slang','vulgar','offensive'].includes(tag))) continue
    for (const gloss of sense.glosses ?? []) {
      const meaning = gloss.trim()
      if (meaning.length > 48 || !/\p{Script=Han}/u.test(meaning) ||
          /[\[\]<>{}\n\r]|https?:|\b[A-Za-z]{4,}\b|^(參見|另見|同|見)\s/i.test(meaning) ||
          Array.from(meaning).some(char => simplifiedOnly.has(char))) continue
      if (!buckets.has(key[0])) buckets.set(key[0], new Map())
      const bucket = buckets.get(key[0])
      if (!bucket.has(key)) bucket.set(key, [])
      const records = bucket.get(key)
      if (records.length < 10 && !records.some(r => r.meaning === meaning && r.pos === pos[entry.pos])) {
        records.push({ meaning, pos: pos[entry.pos], sourceWord: entry.word })
      }
    }
  }
}
if (!buckets.size) throw new Error('輸入沒有可用的英語釋義。')
await mkdir(output, { recursive: true })
for (const [initial, items] of buckets) {
  const sorted = [...items].sort(([a], [b]) => a.localeCompare(b, 'en'))
  await writeFile(output + '/' + initial + '.json', JSON.stringify(Object.fromEntries(sorted)) + '\n')
}
console.log('字典詞目', [...buckets.values()].reduce((sum, b) => sum + b.size, 0))
