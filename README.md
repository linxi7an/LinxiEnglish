# LinxiEnglish

以台灣高中生的教材為中心的私人單字庫。手機與電腦使用同一套介面，電腦另有盲打練習。專案使用 React、TypeScript、Vite、Lucide 與 Supabase PostgreSQL。開發版可先在自己的瀏覽器使用，雲端設定為選用。

## 從 ZIP 用 Python 啟動

解壓縮完整 ZIP，在包含 `main.py` 的資料夾開啟終端機。使用 Python 3.10 或更新版本。

```sh
python3 main.py
```

啟動成功後會自動用系統預設瀏覽器開啟 [http://127.0.0.1:8000/](http://127.0.0.1:8000/)。若瀏覽器沒有開啟，可把網址貼到 Safari 或 Chrome 的網址列。只想啟動伺服器時，用 `python3 main.py --no-browser`。按 Ctrl+C 停止。ZIP 已附建置好的 `dist/`，直接啟動時只需要 Python 標準庫。Python 主程式提供本機 HTTP 服務，頁面互動仍由瀏覽器執行 TypeScript 建置出的 JavaScript。正式上線依舊用 Cloudflare Pages 和 Supabase，步驟見[免費雲端設定](docs/cloud.md)。

瀏覽器會按連接埠分開保存單字。若想沿用先前 `127.0.0.1:4173` 的本機資料，可先停止占用 4173 的預覽伺服器，再執行 `python3 main.py --port 4173`，並使用相同網址及瀏覽器。也可從舊預覽匯出 CSV，再匯入新網址。

## 修改原始碼與重新建置

使用 Node.js 24 LTS 和 pnpm 11。從專案目錄執行下列指令，開啟終端顯示的本機網址。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm dev --host 127.0.0.1
```

```sh
pnpm test
pnpm build
pnpm preview --host 127.0.0.1 --port 4173
pnpm audit --registry=https://registry.npmjs.org
```

在這台 Mac，ChatGPT App 內建的 Node 載入 Vite 原生建置模組時受到 macOS 簽章檢查限制。已驗證的方法是使用隨附的另一份 Node 執行環境。在本機終端執行下列命令後使用上述指令即可。

```sh
export PATH="/Users/ann/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:$PATH"
```

## 本機資料與帳號

未設定 Supabase 時會開啟本機單字庫。資料保存在目前瀏覽器與網站來源的 localStorage。同一台電腦上的不同瀏覽器、通訊協定、主機名或連接埠會有各自的資料。共用電腦時，使用各自的瀏覽器使用者設定檔。清除網站資料會刪除本機紀錄。可在「所有單字」、資料夾與單字集頁匯出 CSV。檔案涵蓋單字，不包含資料夾結構或成績。

Email／密碼或 Google 帳號登入後會切換至該帳號的雲端單字庫。Email 註冊若啟用信箱確認，需先點擊確認信中的連結。要帶入原本的本機單字，可先匯出 CSV，登入後預覽匯入。切回網站會重新讀取資料，版本衝突會提示重新確認後再儲存。

## 整理與學習

- 首頁可以搜尋詞義、單字集、資料夾，切換卡片與清單。單字集可共用同一筆單字。刪除資料夾會把直接子項移到上一層。
- 新增單字可貼上每行一詞的 TXT 或 UTF-8 CSV，也可使用檔案。CSV 標題固定為 `word,meaning,pos`；舊版四欄 CSV 仍可匯入，音標欄會被忽略。同次匯入可預覽、修訂及移除個別項目。點選新增時會沿用目前單字集。單次設計上限為 2 MB、2,000 筆。顯示缺欄時，仍可儲存待補的詞條。
- 正式測驗更新錯題本，預設跨測驗連對三次移除。個人設定可調整次數，設為零可停用自動移除。自評、跟打、訂正不會增加連對次數。成績保留當時題目及答案的快照。
- 紙筆聽寫以首次成功播完每題的順序核對，重播保留原題次。播放途中切到背景會暫停，在前景按播放可從目前單字重新開始。
- 盲打依最終字串計算正確字元數，每五個字元換算一個標準字。計時從每題第一次輸入到提交，扣除背景時間。字母準確率以英文字母的編輯距離計算。分母為輸入與目標的較長長度。
- 介面偵測到至少 800px 且有精細指標輸入時顯示盲打。手機保留拼字測驗。

## 專案結構

| 目錄 | 內容 |
|---|---|
| src/app | 導覽、帳號切換、本機與雲端讀寫 |
| src/features | 單字庫管理、匯入預覽、播放器、測驗 |
| src/domain | 資料操作、CSV、評分及測試 |
| src/services | 字典、語音、雲端資料格式與 SDK |
| src/ui | 共用視窗、響應式版型與配色 |
| supabase/migrations | 私人資料表、外鍵、RLS、資料庫讀寫函式 |
| supabase/tests | 使用本機 PostgreSQL 相容引擎執行 migration 及權限測試 |
| docs | 雲端設定、檢查結果與字典研究 |

測驗提交與匯入的修改採用單次資料庫交易。版本欄防止跨裝置覆蓋。寫入函式固定搜尋路徑，所有讀寫依 auth.uid() 限制資料所有人。首頁的「所有單字」與資料夾範圍由現有關聯計算。同一使用者完整的歷史目前一次讀取，公開多人營運前須實測分頁和流量。

[免費雲端設定](docs/cloud.md) · [驗收與資安紀錄](docs/verification.md)

[開發進度與續作入口](docs/progress.md)
