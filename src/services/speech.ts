let allowRemote = false
const selectedVoices = new Map<string, string>()
const languageCode = (lang: string) => lang.toLowerCase().replaceAll('_', '-')
const languageGroup = (lang: string) => languageCode(lang).split('-')[0]
const storageKey = (lang: string) => 'linxi.voice.' + languageGroup(lang)

export function voiceId(voice: SpeechSynthesisVoice) {
  return JSON.stringify([voice.voiceURI, voice.lang, voice.name])
}

export function getVoicePreference(lang: string) {
  const key = storageKey(lang)
  if (selectedVoices.has(key)) return selectedVoices.get(key)!
  try { return window.localStorage.getItem(key) ?? '' }
  catch { return '' }
}

export function setVoicePreference(lang: string, id: string) {
  const key = storageKey(lang)
  selectedVoices.set(key, id)
  try {
    if (id) window.localStorage.setItem(key, id)
    else window.localStorage.removeItem(key)
    return true
  } catch { return false }
}

export function voicesFor(lang: string, list = window.speechSynthesis?.getVoices() ?? []) {
  const seen = new Set<string>()
  return list.filter(voice => {
    const id = voiceId(voice)
    if (languageGroup(voice.lang) !== languageGroup(lang) || seen.has(id)) return false
    seen.add(id)
    return true
  }).sort((a, b) => Number(b.localService) - Number(a.localService) ||
    Number(languageCode(b.lang) === languageCode(lang)) - Number(languageCode(a.lang) === languageCode(lang)))
}

export function cancelSpeech() {
  window.speechSynthesis?.cancel()
}

export function speak(text: string, lang: string, rate = 1): Promise<void> {
  return new Promise((resolve, reject) => {
    const synthesis = window.speechSynthesis
    if (!synthesis || !text.trim()) return reject(new Error('此裝置無法朗讀這項內容。'))
    const list = synthesis.getVoices()
    const candidates = voicesFor(lang, list)
    const preference = getVoicePreference(lang)
    const voice = candidates.find(candidate => voiceId(candidate) === preference) ?? candidates[0]
    if (list.length && !voice) return reject(new Error('此裝置缺少所選語言的語音。'))
    if (!voice?.localService && !allowRemote) {
      allowRemote = window.confirm('這個聲音可能使用瀏覽器的線上語音服務，將朗讀文字傳給語音供應商。是否允許在這次使用網站期間使用遠端語音？')
      if (!allowRemote) return reject(new Error('已取消朗讀。'))
    }

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = voice?.lang ?? lang
    utterance.rate = rate
    if (voice) utterance.voice = voice
    utterance.onend = () => resolve()
    utterance.onerror = () => reject(new Error('播放中斷，請再按播放或檢查裝置語音。'))
    synthesis.speak(utterance)
  })
}
