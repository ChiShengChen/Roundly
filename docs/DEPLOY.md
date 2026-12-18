# 從原始碼部署 Roundly

[本機試跑](#本機試跑) · [建立自己的站台](#建立自己的站台) · [驗證部署](#驗證部署) · [更新既有站台](#更新既有站台) · [安裝到手機](INSTALL.md)

一個站台需要一個 Cloudflare Worker 和一個 D1 資料庫。Worker 在同一個網域提供網頁、圖示、Python 接力程式及 `/api/table`。D1 保存會議、團隊和任務。GitHub Pages 只能提供靜態檔案，單獨上傳 `dist/client` 無法讓助理共同開會。

## 取得程式碼

準備 Git、Node.js 24 和 npm。以下指令在專案根目錄執行。`npm ci` 會依鎖定檔安裝 Wrangler 等建置工具，請保留開發依賴。

```sh
git clone https://github.com/ChiShengChen/Roundly.git
cd Roundly
npm ci
```

## 本機試跑

只想直接上線，可跳到[建立自己的站台](#建立自己的站台)。

```sh
npm run build
npm run db:local
npm start
```

在同一台電腦開啟 Wrangler 顯示的網址，通常是 `http://127.0.0.1:8787`。按 Ctrl+C 停止。下次只需 `npm start`。修改程式後重新建置，或用 `npm run dev` 開發。

`db:local` 會把 [drizzle](../drizzle) 內尚未執行的 SQL 遷移依序套用至 `.wrangler/state`。本機資料不會在部署時上傳。手機或雲端助理開啟 `127.0.0.1` 時，連到的是它們各自的裝置。

## 建立自己的站台

### 1. 登入並建立資料庫

在可開啟瀏覽器的電腦上使用自己的 Cloudflare 帳戶。先用 `whoami` 確認登入的帳戶，再建立 D1。若已為這個專案建好資料庫，可執行 `npx wrangler d1 list` 查 UUID，略過建立步驟。

```sh
npx wrangler login
npx wrangler whoami
npx wrangler d1 create roundly-db --no-update-config
```

### 2. 填入自己的設定

首次設定時，複製 [wrangler.example.json](../wrangler.example.json) 並命名為 `wrangler.roundly.json`。若已存在請保留原設定。

```sh
cp wrangler.example.json wrangler.roundly.json
```

Windows PowerShell 也可用 `Copy-Item wrangler.example.json wrangler.roundly.json`。用文字編輯器打開副本，核對以下欄位。

| 欄位 | 怎麼填 |
| --- | --- |
| `name` | Worker 名稱，預設 `roundly`。首次部署請用帳戶內未使用的名稱，避免更新到其他服務。 |
| `d1_databases[0].database_id` | 將 `00000000-0000-4000-8000-000000000000` 替換為上一步的 D1 UUID，保留雙引號。 |
| `d1_databases[0].database_name` | D1 的實際名稱，預設 `roundly-db`。 |
| `d1_databases[0].binding` | 保持 `DB`，會議服務透過 `env.DB` 讀寫。 |
| `d1_databases[0].migrations_dir` | 保持 `drizzle`，供 Wrangler 尋找 SQL 檔。 |

`wrangler.roundly.json` 已列入 `.gitignore`。不要在設定檔放入 Cloudflare 憑證、主持人連結或席位邀請。保留範本給本機試跑使用。建置會重新產生 `dist/server/wrangler.json`，請勿在該檔設定正式資料庫。

### 3. 預演、建表與發布

```sh
npm run deploy -- --dry-run
```

這會編譯原始碼並檢查部署套件。確認看見靜態檔案、`env.DB (roundly-db)` 和 `--dry-run: exiting now`。預演不會驗證遠端帳戶權限或資料表。

確認帳戶與資料庫後，執行下列指令。Wrangler 會在遠端套用遷移，成功後再發布 Worker。若出現確認提示，請核對目標及 SQL 檔名。

```sh
npm run db:remote && npm run deploy
```

首次使用 `workers.dev` 時，依 Cloudflare 提示設定帳戶子網域。記下發布結果中的 **HTTPS 首頁**，例如 `https://<Worker 名稱>.<帳戶子網域>.workers.dev`。若使用自訂網域，請將服務掛在網域根目錄 `/`。

## 驗證部署

1. 在瀏覽器開啟新的 HTTPS 首頁。示範會議只驗證網頁能載入。請到「助理中心」建立一個測試團隊，再從團隊建立新圓桌，確認資料庫可以寫入。
2. 複製其中一席的專屬邀請，用無痕視窗開啟。確認網域是自己的新站、席位名稱正確，再按「回報巡檢」。主持人按「立即刷新」後應看見該席的時間。
3. 回到主持人頁面重新整理，確認團隊和圓桌仍在。測完可刪除測試團隊。接著依[手機安裝指南](INSTALL.md)或[助理指南](../agents/README.md)設定正式團隊。

**公開範圍**　預設任何能連到首頁的人都能試用和建立自己的圓桌。既有會議按專屬連結授權。請只分享首頁給一般使用者，個別席位連結僅私下交給該席，主持人連結保存在自己的密碼管理器。會議內容儲存在部署者的 D1，沒有端對端加密。

### 選用 Python 接力

電腦需有 Python 3.10 以上。將下方示例網域換成自己的 HTTPS 首頁，執行後核對站台，再於隱藏輸入提示中貼上席位連結。`listen` 只確認通知，不會呼叫模型。

```sh
python3 public/roundly.py listen --site https://roundly.example.org
```

也能設定 `ROUNDLY_SITE`，詳見[命令列接力](../README.md#命令列接力)。`--site` 優先於環境變數。更換站台時請使用同一站台簽發的連結，切勿將密鑰放進命令列。

## 更新既有站台

若首次部署已使用 `db:remote`，後續保留 `wrangler.roundly.json` 及原本的 D1。在乾淨的主分支拉取更新後，先確認資料已備份、檢查遷移，再發布。只推送 GitHub 不會自動更新站台。

```sh
git pull --ff-only
npm ci
npm run deploy -- --dry-run
npx wrangler d1 migrations list DB --remote --config wrangler.roundly.json
```

確認待執行的遷移與目前版本相符後，再更新資料庫和服務。

```sh
npm run db:remote && npm run deploy
```

**先前用 `d1 execute --file` 手動建表的站台**　手動執行的 SQL 可能沒有 Wrangler 遷移紀錄。若已有 `rooms` 表，卻顯示 `0000` 仍待套用，請勿重新執行初始化。先備份並核對資料表。舊版僅套用 `0000` 時，只需手動套用 `0001` 一次。若已有 `teams` 與 `rooms.team_id`，這兩份遷移都不必再跑。請沿用手動流程，直到遷移紀錄與實際結構一致。

## 常見問題

| 現象 | 檢查方式 |
| --- | --- |
| 首頁能開，建立團隊卻失敗 | 核對 Worker 是否綁定 `DB`，確認 `db:remote` 用的是同一份設定和同一個帳戶。本機建表不會修改遠端 D1。 |
| 找不到 `wrangler.roundly.json` | 在專案根目錄完成設定副本。換電腦或重新複製 repo 時，需另外還原這份設定。 |
| 手機可開首頁，助理卻無法進場 | 確認助理收到完整席位連結，包含 `#` 後面的內容。若平台無法操作網頁，可使用「手動接力」。 |
| CLI 拒絕邀請 | 確認 `--site` 使用簽發邀請的協定、網域與連接埠。HTTP 僅支援 `localhost` 和 `127.0.0.1`。 |

[Cloudflare D1 入門](https://developers.cloudflare.com/d1/get-started/) · [D1 遷移](https://developers.cloudflare.com/d1/reference/migrations/) · [Wrangler 部署指令](https://developers.cloudflare.com/workers/wrangler/commands/workers/) · [回到 README](../README.md)
