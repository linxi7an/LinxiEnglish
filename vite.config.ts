import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode, command }) => {
  const env=loadEnv(mode,process.cwd(),'VITE_')
  const url=env.VITE_SUPABASE_URL?.trim()
  const key=env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if(Boolean(url)!==Boolean(key)) throw new Error('Supabase URL 和 publishable key 需同時設定。')
  let service=''
  if(url && key) {
    const target=new URL(url)
    if(target.protocol!=='https:' || target.username || target.password || target.pathname!=='/' || target.search || target.hash || !/^[a-z0-9-]+\.supabase\.co$/.test(target.hostname)) throw new Error('請使用專案的官方 HTTPS Supabase URL。')
    if(!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) throw new Error('前端僅接受 sb_publishable_ 開頭的公開金鑰。')
    service=' '+target.origin
  }
  const policy=[
    "default-src 'self'", "script-src 'self'", "style-src 'self'", "img-src 'self' data:",
    "font-src 'self'", "media-src 'self' blob:", "connect-src 'self'"+service,
    "object-src 'none'", "base-uri 'none'", "form-action 'self'"
  ].join('; ')
  return {plugins:command==='build'?[{
    name:'linxi-production-headers',
    transformIndexHtml(){
      return [{tag:'meta',attrs:{'http-equiv':'Content-Security-Policy',content:policy},injectTo:'head-prepend' as const}]
    },
    generateBundle(){
      this.emitFile({type:'asset',fileName:'_headers',source:[
        '/*','  Content-Security-Policy: '+policy+"; frame-ancestors 'none'",
        '  X-Content-Type-Options: nosniff','  Referrer-Policy: no-referrer',
        '  Permissions-Policy: camera=(), microphone=(), geolocation=()',''
      ].join('\n')})
    }
  }]:[]}
})
