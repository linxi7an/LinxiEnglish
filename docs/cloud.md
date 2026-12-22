# 啟用免費雲端同步

本機單字庫可獨立使用。要開始手機與電腦同步時，先完成第一步，接著依序設定。

1. 在 Supabase 官方控制台登入，建立 **Free** 組織與一個名為 LinxiEnglish 的專案。選擇可用的鄰近區域，把資料庫密碼保存在自己的密碼管理器。 [Supabase 控制台](https://supabase.com/dashboard)
2. 在新專案的 SQL Editor，開啟專案檔案 `supabase/migrations/0001_library.sql`，完整執行一次。記錄已套用的 migration。後續變更以新編號 migration 套用。若改採 CLI 管理，先對齊遠端 migration history，避免對已初始化資料庫重跑初始腳本。
3. 在 Supabase 的 Authentication → Sign In / Providers → Google 複製 callback URL。到 Google Cloud 的 Google Auth Platform 設定同意畫面及 Web application OAuth 用戶端，加入該 callback 作為授權重新導向 URI。只申請基本身分範圍。將 Google Client ID 與 Client Secret 填在 Supabase 的 Google 供應商設定。 [官方 Google 登入步驟](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)
4. 前往 Supabase 的 Authentication → URL Configuration，設定正式網站的 Site URL，並在允許清單加入實際使用的完整本機或正式回跳網址。例：`http://127.0.0.1:4173/`。檢查應用程式真正顯示的 Origin，避免混用 localhost 與 127.0.0.1。
5. 將專案中的 `.env.example` 複製為 `.env.local`。Project URL 填入 `VITE_SUPABASE_URL`，公開的 `sb_publishable_…` 金鑰填入 `VITE_SUPABASE_PUBLISHABLE_KEY`。兩者都是前端公開設定。資料庫密碼、Google client secret、Supabase secret key 均保留在服務端。重新啟動開發伺服器；使用正式預覽時需重新建置。
6. 兩個測試帳號分別建立一筆單字，驗證僅可看見自己的資料，並用同一帳號在兩台裝置編輯、重讀。模擬重送和兩台同時修改，確認成績只記一次且衝突會提示。
7. 確認需公開網站入口時再部署 Cloudflare Pages。建置命令 `pnpm build`，輸出目錄 `dist`，設定上述兩項公開環境變數及 Node 24。使用免費的 pages.dev HTTPS 網址，回到 OAuth 與 Supabase 設定填入正式網址。 [Cloudflare Pages 文件](https://developers.cloudflare.com/pages/framework-guides/deploy-an-react-site/)

## 額度與備份

第一版只用文字資料、靜態詞典和瀏覽器 TTS。Supabase Free 公開列示 500 MB 資料庫、5 GB 一般傳出流量；閒置一週可能暫停，免費方案不含自動備份。Pages Free 每月 500 次建置，單一靜態資源最多 25 MiB。以當期控制台為準。 [Supabase 定價](https://supabase.com/pricing) · [Pages 限制](https://developers.cloudflare.com/pages/platform/limits/)

- 資料庫成長時先檢查作答明細與索引大小。保留學習歷史，先評估縮小快照、分頁與資料庫備份，再討論方案。
- 流量成長時先調整完整資料庫讀取，將歷史紀錄分頁並僅同步有變更的內容。超額與暫停會影響雲端登入後的資料讀寫。本機使用者仍可在本機單字庫學習。
- 免費網站部署後，定期在自有安全位置備份完整資料庫，並驗證還原。CSV 可攜帶單字。 [Supabase 備份](https://supabase.com/docs/guides/platform/backups)
- 專案使用量只有建立並串接後才能從平台檢查。任何需要升級的情況，先回報使用量、影響範圍與減量方案。
