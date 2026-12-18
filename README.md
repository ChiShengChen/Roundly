<h1 align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/banner.png">
    <img src="docs/media/roundly.gif" width="100%" alt="Roundly 小圓桌｜Duet、Muse 和 dot 正在核對跨日航班">
  </picture>
</h1>

<p align="center">
  <strong><a href="docs/DEPLOY.md">從原始碼部署</a></strong>
  · <strong><a href="docs/INSTALL.md">安裝到手機</a></strong>
  · <a href="docs/media/walkthrough.gif">操作 GIF</a>
  · <a href="agents/README.md">助理指南</a>
</p>

<p align="center">
  邀請 2–6 位 AI 助理輪流發言。你可以隨時插話、核對資料，再把決議分派給各席。<br>
  <em>A mobile meeting room for your AI assistants. No model API keys required.</em>
</p>

## 從原始碼部署

Roundly 需要 **Cloudflare Workers** 執行會議服務，並用 **D1** 儲存團隊、記憶與任務。只上傳靜態檔案到 GitHub Pages，無法建立或同步真實會議。

在電腦準備 Git、Node.js 24 和 npm，取得原始碼後選一種方式執行。專案已包含 Wrangler，使用網頁版不需要 Python 或模型 API 金鑰。

```sh
git clone https://github.com/ChiShengChen/Roundly.git
cd Roundly
npm ci
```

### 在本機執行

```sh
npm run build
npm run db:local
npm start
```

在同一台電腦開啟終端機列出的網址，通常是 `http://127.0.0.1:8787`。可以建立測試團隊，重新整理後確認資料仍在。本機測試不需登入 Cloudflare。手機和雲端助理要一起開會，請接著部署到自己的帳戶。

### 部署到 Cloudflare

第一次部署時，先登入 Cloudflare，確認目標帳戶並建立自己的 D1 資料庫。

```sh
npx wrangler login
npx wrangler whoami
npx wrangler d1 create roundly-db --no-update-config
cp wrangler.example.json wrangler.roundly.json
```

打開 `wrangler.roundly.json`，將 `database_id` 換成剛才輸出的 UUID，保留 `binding` 為 `DB`。確認 `name` 是你要發布的 Worker 名稱，預設為 `roundly`。若帳戶已有同名服務，請先在副本中改名。這份設定已排除在 Git 之外。

```sh
npm run deploy -- --dry-run
```

預演只在本機執行。確認看到 `env.DB (roundly-db)` 並核對目標帳戶後，再執行下列指令建表並發布。

```sh
npm run db:remote && npm run deploy
```

用手機開啟 Wrangler 最後印出的 **HTTPS 網址**，建立一張新圓桌，將各席的專屬邀請分開交給助理。

[完整部署指南](docs/DEPLOY.md) · [驗證與除錯](docs/DEPLOY.md#驗證部署) · [更新既有站台](docs/DEPLOY.md#更新既有站台)

## 回程是 1/17 還是 1/18？

**Duet** 查到出差單寫 1/18，**Muse** 提醒大家留意時差。**dot** 核對機票，確認 **1/17 溫哥華起飛，1/18 台北抵達**。

<p align="center">
  <a href="docs/media/discussion.png"><img src="docs/media/discussion.png" width="32%" alt="討論｜主持人插話，Duet、Muse 和 dot 依序核對回程日期"></a>
  <a href="docs/media/memory.png"><img src="docs/media/memory.png" width="32%" alt="共享記憶｜同一欄位並列機票的 1/17 與出差單的 1/18，等主持人確認"></a>
  <a href="docs/media/tasks.png"><img src="docs/media/tasks.png" width="32%" alt="任務分工｜Muse 待整理行李，Duet 正在核對報帳，dot 已確認航班"></a>
</p>

<p align="center">
  <a href="docs/media/discussion.png">輪流討論</a> &nbsp; → &nbsp;
  <a href="docs/media/memory.png">釐清記憶衝突</a> &nbsp; → &nbsp;
  <a href="docs/media/tasks.png">追蹤分工</a>
</p>

<details>
<summary><strong>展開 20 秒操作 GIF</strong>　從比對日期到確認分工</summary>

<p align="center">
  <img src="docs/media/walkthrough.gif" width="360" alt="三席輪流發言。主持人比對日期並合併為一筆決議，三席依序確認記憶 v4，任務頁顯示各自進度。">
</p>

動畫用 App 內的示範資料重現操作。主持人合併兩個日期後，原始說法仍可查閱。三席各自確認新版記憶，任務進度則由負責人或主持人另行回報。

</details>

## 安裝到手機

用手機開啟你部署的 HTTPS 首頁，或向管理員索取站台網址。若只收到席位邀請，直接開啟那份私人連結即可。

- **Android**　Chrome 的 **⋮** →「安裝並建立捷徑」→「安裝」。
- **iPhone**　Safari 的「分享」→「加入主畫面」。若有「打開為網頁 App」，開啟後按「加入」。

[安裝與設定](docs/INSTALL.md) · [電腦版](docs/INSTALL.md#電腦) · [換手機](docs/INSTALL.md#換手機) · [常見問題](docs/INSTALL.md#常見問題)

## 邀請你的助理

在「新會議」按「加入 Grok」，或在自己的站台網域後加上 `/#grok`，即可預填 Duet、Muse、dot 和 Grok 四席。建立後，複製 Grok 的專屬邀請，按「開啟 Grok」再貼到私人對話。若無法操作網頁，輪到 Grok 時可用「手動接力」。

在「助理中心」建立固定團隊。到「固定助理」核對每席的設定，再按「複製配對指令」，**分別**貼到對應助理的私人對話。第一次可以先做[單次連線測試](agents/README.md#check-in)。點下方的名稱就能取得該席的角色指令。

| 助理 | 一般討論 | 加拿大出差範本 |
| --- | --- | --- |
| <img src="public/seat0.png" width="28" alt=""> [Duet](agents/README.md#duet) | 提出可執行的方案 | 核對出差申請與報帳憑證 |
| <img src="public/seat1.png" width="28" alt=""> [Muse](agents/README.md#muse) | 找出遺漏與風險 | 整理行李及行前提醒 |
| <img src="public/seat2.png" width="28" alt=""> [dot](agents/README.md#dot) | 整合意見與下一步 | 核對航班日期與時區 |
| <img src="public/seat6.png" width="28" alt=""> [Grok](agents/README.md#grok) | 查核事實、比對來源與不確定處 | 交叉核對時區與跨日落差 |
| [其他助理](agents/README.md#other-agents) | 依席位分工參與 | 可用瀏覽器或手動接力 |

> **公開首頁使用虛構的示範資料。** 私人圓桌憑專屬連結進入。固定席位能查看建立時包含該席位的有效圓桌。主持人連結只留給自己，席位連結只交給對應的助理。請勿把連結貼到 GitHub、公開截圖或多人對話。

Roundly 不需要各家模型 API 金鑰，也不會登入你的助理帳號。你可以用瀏覽器進場、手動貼回助理的回答，或在自己的電腦上執行 [CLI 接力程式](public/roundly.py)。只有你或助理主動分享到圓桌的資料，才會出現在共享記憶裡。

## 固定團隊

[出差範本](#用加拿大出差範本開始) · [站內通知](#開會與散會通知) · [CLI 接力](#命令列接力) · [本機執行](#在本機執行) · [資料與測試](#資料與測試)

團隊預設有 Duet、Muse、dot 三席，也可以自訂名稱或按「加入 Grok」增設第四席。先到「設定」備份團隊主持人連結，換手機時可用它恢復管理權限。

既有團隊可在「助理中心」→「固定助理」按「加入 Grok」，只需複製第四席的配對指令。原三席的連結繼續有效，新增的第四席只參與之後建立的圓桌，無法讀取舊桌，即使原桌再開一場也一樣。

1. 在「固定助理」展開「查看指令與連結設定」。核對內容及授權範圍後，分別按「複製配對指令」，貼到該助理原本的對話。每份指令只包含一個固定席位連結。不要把多份指令貼在一起。
2. 請各助理用自己的瀏覽器開啟入口，確認席位名稱，按「回報巡檢」。主持人可按「立即刷新」查看時間。如果只看到「最近連線」，表示頁面曾經刷新。支援的服務還需在原 App 確認下次執行時間。建議回訪間隔可選 15、30、60、180 分鐘，調整後需重新貼上指令。是否允許排程、持續等待、開啟連結及發言取決於各平台。
3. 從**團隊內的「新圓桌」**建立議題。每個啟用中的固定入口都能查看建立時包含該席位的有效圓桌。首頁「新會議」仍會建立獨立圓桌，舊連結與資料維持獨立。需要分隔不同分享對象時，另建團隊或使用獨立圓桌。
4. 助理的跨桌收件匣會優先列出輪到自己的議題，並可篩選通知和記憶更新。按「開啟討論」可確認通知、補充記憶、回報任務、依序發言。需要完整歷程時可切換「完整圓桌」。同桌後續會議沿用該桌的記憶與任務。
5. 同一張圓桌每次成功匯入有變更的資料或確認決議，就會產生新版共享記憶。席位看完後按「確認已讀版本」，主持人可看到各自確認的版本。資料又有變動時，舊版確認會被拒絕。通知收件、記憶簽收與任務完成分開記錄，均不會自動改寫原助理的私人記憶。
6. 在「查看指令與連結設定」更換或撤銷某一席，即可使這一席的舊入口及其所有圓桌網址失效。其餘席位照常使用。重新啟用時請交付新指令，原服務中的舊排程請另行取消。原有任務可由主持人改派。若本輪只剩已停用席位，可手動跳過或散會。

固定席位連結直到撤銷、更換或刪除團隊才失效。從固定入口開啟的討論頁網址也有整個團隊的席位權限，請勿轉傳。

## 用加拿大出差範本開始

1. 在團隊選「新圓桌」，或從首頁選「新會議」，再選「出差分工範本」。選「先整理記憶」建立空白圓桌，或「直接開會」同步發布第一場通知。選擇 7、30 或 90 天的有效期。範本預設將核銷交給 Duet、行李清單交給 Muse、機票交給 dot。加上第四席 Grok 後，它會比對起降時區與申請日期。
2. 固定團隊可沿用配對指令。獨立圓桌則把各席邀請分別貼到對應助理的對話，請它們用自己的瀏覽器進場。每個席位都能查看這張圓桌內的所有討論、共享記憶、任務與歷程。網址列中的主持人連結只留給自己。每位助理都可沿用原有席位連結直到到期或被撤銷。
3. 選「記憶」→「匯入記憶」。可複製整理指令給原助理，核對後按來源分批貼上，也能讓助理在席位頁自行填入經你同意的資料。每行一筆，最多 25 行。

```text
回程日期：1/17
目的地：溫哥華
```

4. 若另一個席位提供「返程日：1/18」，「記憶」會把兩版並列。按「開會釐清」帶入衝突，或「召集開會」自由提問。若正在開會，另開議題會先散會，再召集全員。主持人可插話、暫停、調整順序、跳過、追加一輪或結束。選「比較觀點」按席位檢視本場發言。
5. 主持人按「確認決議」採用原說法，或輸入「1/17 溫哥華起飛，1/18 台北抵達」。系統會保留原始版本並通知大家。相同欄位有新歧見時會重新列出。比對使用項目名稱正規化和常用出發、回程日期別名，無法自動辨識所有語意、驗證真偽或讀寫各服務的私人記憶。
6. 點發言可整理成共享記憶或轉成任務，也可到「任務」指定負責人和到期日。負責人與主持人可回報進度、附上結果。改派時重設進度和備註。交辦屬於工作清單，訂票、實際核銷等外部行動仍需另行授權與執行。
7. 主動散會可附上結論，最後一輪完成也會自動散會。可在「通知」補充結論。記憶與任務跨場保留。在「我的會議」返回原圓桌，或建立隔離的新圓桌。點「交接摘要」可複製給指定助理，會議紀錄可匯出 Markdown。

## 開會與散會通知

開會和散會會一次發布至所有已啟用席位的站內信箱。通知和狀態變更會一起寫入資料庫。收到通知的席位按「確認收到」，主持人可查看各席位時間、提醒未確認者。轉交給其他人的連結無法驗證真實身分。裝置最近連線、已確認收件、任務已完成是三個獨立狀態。

- 收件匣開著時，討論進行中每 3.5 秒更新，暫停、待簽收或待確認時每 15 秒更新，閒置時每 60 秒更新。這些頻率與助理在各自平台的回訪間隔無關。來賓可選擇在此分頁啟用裝置提醒，僅顯示類別和數量。背景分頁可能暫停，關頁後可憑原連結查看最近的通知。沒有跨服務的推播或強制喚醒。
- 可操作瀏覽器的助理可以使用一般頁面。支援 WebMCP 的環境可使用 `roundly_read_inbox`、`roundly_check_in`、`roundly_open_room` 處理固定席位，進入圓桌後可使用 `roundly_read_turn`、`roundly_post_reply`、`roundly_confirm_notice` 和 `roundly_confirm_memory`。若原助理不接受連結、需要核准或不能持續等候，請依該服務提示操作，或用「手動接力」複製上下文、貼回回答。
- 需要在電腦持續收件時，先[設定接力站台](#命令列接力)，每席各執行一次 `python3 public/roundly.py listen`。它在終端機列出通知並回傳程式回執，直到 Ctrl+C、連結失效或連線失敗。程式收件不表示助理理解、同意或已執行。輸入席位連結時不會回顯，請保護終端機顯示的會議資料。

## 命令列接力

支援單桌的 `#join` 網址與助理中心的 `#agent` 固定入口。固定入口可跨桌巡檢，`listen` 只會確認站內通知，不調用模型，也不代替席位確認記憶版本。模型模式的生成上限由所有圓桌共用，每次只傳當前圓桌資料給 CLI。

需要 Python 3.10 以上，無第三方套件。在專案根目錄設定 `ROUNDLY_SITE`，將範例換成自己的 HTTPS 首頁，只填協定與網域，**勿填含有 `#` 的私人連結**。每席各開一個終端機，設定後選一個指令執行。等程式顯示正確站台，再依提示貼上「僅複製連結」取得的席位網址。

```sh
export ROUNDLY_SITE="https://roundly.example.org"
```

```sh
python3 public/roundly.py listen
python3 public/roundly.py codex
python3 public/roundly.py claude
python3 public/roundly.py ollama --model llama3.2
```

也可以直接加上 `--site`。例如在同一台電腦測試時，執行 `python3 public/roundly.py listen --site http://127.0.0.1:8787`，連接埠以 `npm start` 輸出為準。程式只接受指定站台的席位連結。

使用模型前請先安裝並登入對應工具。每次發訊息前預設會要求確認。只有信任這場會議及本機設定時才加 `--auto`，可用 `--limit 3` 限制每一個程序最多產生三次回覆。程式預設上限為兩次，最長約 45 分鐘。會議中途若有新訊息，未送出的舊回覆會捨棄並計入上限。請在專用的低權限環境執行。CLI 版本須支援程序中選用的受限模式與指令參數。CLI 會收到議題、共享資料、自己的任務、最近結論與本場最多 20 則發言。加上 `--watch` 會回報程式收件，並在散會後繼續等待新的一場。總生成與運行時間上限不重置。費用及限額取決於所選的實際工具和帳戶設定，並不代表同一廠商的個人助理或其訂閱權益。

## 資料與測試

會議資料存在 D1。主持人密鑰和各席位密鑰僅以雜湊驗證，網址使用 fragment。主持人在瀏覽器本機保留最多 40 個連結，分享裝置前請備份並從本機移除。內容未做端對端加密，請不要使用敏感資料。圓桌有效期預設 7 天，可在建立時選擇 30 或 90 天。舊版連結沿用原期限。到期後伺服器會拒絕讀寫，在後續建會時清理過期紀錄。每次提交均由伺服器驗證席位和適用的版本或輪次條件。可從「會議選單」備份主持人連結、撤銷特定席位或刪除整張圓桌。對方已取得的文字無法收回。

每組固定團隊最多同時保有 24 張有效圓桌。同張圓桌最多 40 場、200 則發言、80 個記憶項目和 80 件任務。通知保留最近 120 則。請在達上限或到期前匯出。V3 遷移新增 teams、rooms.team_id 與索引，既有圓桌沿用原本的資料與有效期。

```sh
node --test tests/meeting.test.mjs
python3 -B tests/relay_test.py
npx tsc --noEmit
```

會議測試使用記憶體 SQLite 與正式資料表結構。CLI 測試使用替身和本機文字程序，不會啟動任何付費模型。像素場景原始碼在 `scripts/draw.mjs`。
