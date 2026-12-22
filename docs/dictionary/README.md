# 繁中詞義與 KK 資料

2026-11-29 建置。瀏覽器從本網站讀取 26 個按首字母切分的靜態 JSON，查詢在本機進行。批次預覽只為缺漏欄位提供建議，已有的中文、詞性及 KK 保留。多義詞可選擇候選並繼續編輯。

## 詞庫實測

- Kaikki 中文維基詞典的兩份英語分檔合併後，在本地索引提供 17,415 個詞目。部署用字典約 2.1 MB，最大分片約 262 kB。每次只讀取批次實際用到的首字母。
- [100 筆抽樣](sample.txt)為自選高中程度詞與片語。篩選後的 Kaikki 單獨找到 17 筆，其中 1 筆是片語。第一版增加自行整理的常用詞義，合併後這 100 筆都有候選。這批自選資料同時用來補足字典，覆蓋結果不能推估一般教材。拿到實際教材後，應另外抽樣比較。
- 中文維基詞典項目有來源及授權連結。釋義採保守的簡體字過濾，部分常用詞因此留白。公開轉載衍生索引或含其釋義的資料時，依原授權保留署名和授權資訊。 [字典授權與改動](../../public/dictionary/NOTICE.txt)
- KK 目前由教材匯入或手動輸入。外部字典的 IPA 沒有進入 KK 欄。等有可獨立核對的 KK 樣本，再評估 CMUdict 轉換、自動填入與同形異音例外。

## 重建索引

從官方頁下載 JSONL 及字元比對表到已忽略的 `dictionary-input/`。本輪未把原始 dump 帶進正式建置。查詢不需要 API 金鑰或外部字典額度。

| 來源及本輪檔名 | SHA-256 |
|---|---|
| [Kaikki「英語」](https://kaikki.org/zhwiktionary/%E8%8B%B1%E8%AA%9E/index.html) `kaikki.jsonl` | `640b7bac51e3149193ad49920fc6cd34b5aa7e8165f1a267fa6410335be85ac7` |
| [Kaikki「英语」](https://kaikki.org/zhwiktionary/%E8%8B%B1%E8%AF%AD/index.html) `kaikki-other.jsonl` | `cdd521d55b7e532b8537855ddf2b29f45edb9251d2b5587db48b0b9d6b452d57` |
| [OpenCC 字元表](https://github.com/BYVoid/OpenCC/blob/master/data/dictionary/STCharacters.txt) `STCharacters.txt` | `a0ca1601c70648cf48b33c3c6210ccbecc5c7eead4b4c3daf76587ba2c03582b` |

```sh
node scripts/dictionary/build.mjs dictionary-input/STCharacters.txt public/dictionary dictionary-input/kaikki.jsonl dictionary-input/kaikki-other.jsonl
```

## WikDict 備援

同日加入 WikDict 英中 SQLite 的繁中備援。抽取 6,386 個詞目，其中 4,535 個是原公開詞庫沒有的拼字。Python 標準庫以唯讀模式開啟資料庫，停用受信任的 schema 設定與擴充載入。只輸出通過篩選的短中文詞義、詞性和出處。瀏覽器在原詞庫沒有符合候選時讀取本站備援分片，不傳送搜尋文字，也不需 API Key。

以同一份 100 筆自選樣本衡量，Kaikki 命中 17 筆，WikDict 命中 46 筆，兩套公開詞庫合計 49 筆。這是候選覆蓋率，未逐條確認教材語境。剩下的詞可用內建補充或手動填寫。繁中過濾會捨棄簡體候選，詞義與詞性仍需使用者在匯入預覽核對。兩套公開來源的去重聯集為 21,950 個詞目，另有自行整理的短詞義。

WikDict 的詞庫下載免費，官方允許在 CC BY-SA 條款下再利用。本專案保留 WikDict、DBnary 和 Wiktionary 的來源、條款與改動說明。若公開分享包含改編詞義的檔案，應依適用的署名和相同方式分享條款提供來源。ECDICT 專案雖標示 MIT，其 README 說明曾彙整外部詞表與資料，這次未將它納入公開建置。 [WikDict 官方下載與授權](https://www.wikdict.com/page/download) · [DBnary 授權](https://kaiko.getalp.org/describe/?url=http%3A%2F%2Fkaiko.getalp.org%2Fdbnary) · [ECDICT 來源說明](https://github.com/skywind3000/ECDICT/blob/master/README.md)

使用 [官方 2_2025-11 SQLite 快照](https://download.wikdict.com/dictionaries/sqlite/2_2025-11/) 的 `en-zh.sqlite3`。本輪檔案 SHA-256 為 `3098d8cd19f1d9041a8e3729723e2f9c43f6de1b44ad4ebdd457a45814a56593`。

```sh
python3 scripts/dictionary/build-wikdict.py dictionary-input/wikdict-en-zh.sqlite3 dictionary-input/STCharacters.txt public/dictionary/wikdict
```
