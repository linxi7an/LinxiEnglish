import { useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { cancelSpeech, getVoicePreference, setVoicePreference, speak, voiceId, voicesFor } from '../services/speech'

const languages = [
  { code: 'en-US', label: '英文', sample: 'Let’s learn a new word today.' },
  { code: 'zh-TW', label: '中文', sample: '今天一起學一個新單字。' },
]

export function VoiceSettings() {
  const [list, setList] = useState<SpeechSynthesisVoice[]>([])
  const [preferences, setPreferences] = useState(() =>
    Object.fromEntries(languages.map(({ code }) => [code, getVoicePreference(code)])),
  )
  const [status, setStatus] = useState('')
  const preview = useRef(0)

  useEffect(() => {
    const synthesis = window.speechSynthesis
    const update = () => setList(synthesis?.getVoices() ?? [])
    synthesis?.addEventListener('voiceschanged', update)
    update()
    return () => {
      synthesis?.removeEventListener('voiceschanged', update)
      preview.current++
      cancelSpeech()
    }
  }, [])

  function choose(code: string, id: string) {
    preview.current++
    cancelSpeech()
    setPreferences(previous => ({ ...previous, [code]: id }))
    setStatus(setVoicePreference(code, id) ? '' : '瀏覽器無法儲存語音偏好，本次開啟仍可使用。')
  }

  async function listen(code: string, label: string, sample: string) {
    const request = ++preview.current
    cancelSpeech()
    setStatus('正在試聽' + label + '語音。')
    try {
      await speak(sample, code)
      if (request === preview.current) setStatus('試聽完成。')
    } catch (error) {
      if (request === preview.current) setStatus((error as Error).message)
    }
  }

  return <section className="panel">
    <h2>語音朗讀</h2>
    <p>依這台裝置提供的語音選擇。設定儲存在目前的瀏覽器。</p>
    <div className="formgrid">
      {languages.map(({ code, label, sample }) => {
        const available = voicesFor(code, list)
        const preference = preferences[code]
        const missing = Boolean(preference) && !available.some(voice => voiceId(voice) === preference)
        return <div key={code}>
          <label>{label}語音
            <select value={missing ? '' : preference} onChange={event => choose(code, event.target.value)}>
              <option value="">自動選擇</option>
              {available.map(voice => <option key={voiceId(voice)} value={voiceId(voice)}>
                {voice.name}（{voice.lang} · {voice.localService ? '本機' : '線上'}）
              </option>)}
            </select>
          </label>
          {missing && <small>儲存的聲音目前無法使用，會套用自動選擇。</small>}
          {!available.length && <small>目前沒有載入可選的{label}音色。</small>}
          <button type="button" disabled={!window.speechSynthesis || (list.length > 0 && !available.length)} onClick={() => void listen(code, label, sample)}>
            <Volume2/>試聽{label}
          </button>
        </div>
      })}
    </div>
    <p role="status">{status}</p>
  </section>
}
