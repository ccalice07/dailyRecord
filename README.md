# 健康日誌

👉 **[打開健康日誌](https://claude.ai/artifact/4Rv4KV8EJ3jpjWjC2tCnxJ)**

📖 **[使用說明（含 iPhone 捷徑設定）](https://claude.ai/artifact/Qw5sMXGVy7RNNQZ6QxbCYG)**，原始檔是 [`GUIDE.html`](GUIDE.html)。

（需要先登入 claude.ai。頁面擁有者要在 Share 選單開放連結，其他人才能打開。用分享連結打開的人，紀錄只會存在自己手機的瀏覽器裡。）

這是一個用手機記錄睡眠、飲食和身體狀況的網頁日誌，不需要安裝或建置，直接打開 `index.html` 就能用。

想先看看？打開網址後在結尾加上 **`#demo`**，會載入 60 天的示範資料（只在記憶體裡，不會儲存）。

| 首頁 | 飲食 | 身體狀況 | 過往記錄 |
|---|---|---|---|
| ![首頁](docs/screenshots/home.png) | ![飲食](docs/screenshots/food.png) | ![身體狀況](docs/screenshots/body.png) | ![過往記錄](docs/screenshots/past.png) |

## 功能

- **睡眠**
  - 可以填上床／起床時間，或按「我要睡了／我起床了」自動計時。
  - 小睡可以分段記錄，也能手動填「從幾點到幾點」。
- **飲食**
  - 記下每一餐吃了什麼，由 Claude 估算熱量、蛋白質、碳水和脂肪。
  - 也可以拍照，讓 Claude 判斷食物和份量。
  - 常吃的餐點點一下就加入，可以釘選或隱藏；記錯的餐點可以直接修改，改了內容會重新估算營養。
- **首頁**：列出今天還沒記的項目（點一下就跳過去），並顯示連續記錄了幾天。
- **喝水**：顯示今天的進度條，喝得太少時會提醒，每日目標可以自己設定。
- **身體狀況**：記錄心情、精神、症狀、體重和運動時間。
- **運動計畫**
  - 肌力 A／B 可以記錄每組的重量和次數，也能自訂動作。
  - 顯示每週進度，並提供 AI 運動建議。
  - 「動作進步」把每個動作的重量和次數畫成曲線。
- **體重追蹤**：可以設定目標體重，會計算 BMI 並畫出趨勢圖。
- **InBody**：記錄身體組成，可以拍報告讓 Claude 讀出數值。
- **經期追蹤**（只在生理性別選「女性」時出現；第一次打開會先問一次，可以在目標與設定更改）
  - 預測週期和下次來潮，依目前的荷爾蒙階段給飲食、睡眠和運動建議。
  - 可以補登過往的經期。
  - 「你的週期模式」整理每個階段常出現的症狀和平均心情。
- **每週健康報告**：和上一週比較各項數據，也可以請 Claude 寫這週的總評。
- **個人目標**：自訂睡眠、喝水、蛋白質目標，首頁顯示達成進度。
- **資料備份**：一鍵複製全部紀錄，之後可以貼回來還原。
- **作息規律度與睡眠負債**：看平均上床時間、每天相差幾分鐘，以及近 7 晚比目標少睡幾小時。
- **心情小記與關聯**：心情低落時可以寫一句發生什麼事；過往記錄會比較睡滿／沒睡滿、有沒有運動、喝水達不達標時的平均心情。
- **給醫師看的摘要**：在「目標與設定」一鍵整理最近 3 個月的經期日期、週期長度、體重變化、睡眠和常見症狀，複製後可以直接給醫生看。
- **AI 建議**：在 ☰ 選單點「回顧與建議 → AI 建議」，Claude 會根據最近 7 天的紀錄，分成睡眠、飲食、身體狀況給建議。
- **多裝置同時編輯**：兩支手機改同一天時會逐欄合併，不會互相覆蓋。
- **刪除可以復原**：刪掉餐點、小睡或動作後 6 秒內可以按「復原」。
- **手動修正營養**：在餐點的 ✏️ 裡改數字後會鎖定，之後同樣的餐點直接沿用。
- **Apple 健康匯入**：捷徑拷貝睡眠資料後打開 `#hk`，在睡眠頁貼上就匯入，只補還沒記的睡眠。
- **Health Connect 匯入（Android App）**：在睡眠頁連接一次，之後每次打開 App 會自動補最近 30 天還沒記的睡眠和小睡（Samsung Health、Google 健康、手錶寫進 Health Connect 的都算），不會覆蓋自己填的。只讀睡眠。
- **異常提醒**：體重 7 天內變化超過 2%，或連續 3 晚睡不到 5 小時，首頁會提醒。
- **英文介面**：☰ 選單 → 語言。紀錄本身不會被翻譯。
- **隱私與資料**：隱私權政策（另見 [`PRIVACY.md`](PRIVACY.md)）、刪除全部資料、捷徑安全碼、錯誤紀錄。

## 架構

```mermaid
flowchart LR
  UI["畫面（index.html + js/*.js）"] -->|輸入| D["draft（這一天的草稿）"]
  D -->|自動儲存 doSave| M{"另一台裝置<br>改過嗎？"}
  M -->|是：merge3 三方合併| W
  M -->|否| W["寫入"]
  W -->|登入 Claude| DB[("帳號資料庫<br>data/users/&lt;id&gt;/日期")]
  W -->|分享連結 / 未登入| LS[("localStorage<br>每天一個 key")]
  DB -->|onSnapshot 增量更新| DAYS["days（DayMap：排序快取）"]
  LS --> DAYS
  DAYS -->|重畫| UI
  UI -->|估算營養、建議、週報| AI["Claude（window.claude sample）"]
```

- **`js/lib/`** 是純邏輯層（ES modules，不碰 DOM 和儲存），在 Node 裡也能跑單元測試：合併、驗證、日期、經期、統計、同步、資料版本、健康匯入、示範資料、翻譯。
- **`js/*.js`** 是介面層（一般 script，共用全域狀態），呼叫 `js/lib/` 的函式。
- 資料格式有版本號（`_schema`），升級時依 `js/lib/migrate.js` 的 migration 依序執行。

## 檔案結構

| 路徑 | 內容 |
|---|---|
| `index.html` | 頁面結構 |
| `css/app.css` | 樣式（含深色模式） |
| `js/core.js` | 共用工具、資料狀態、表單欄位、個人設定（profile）與生理性別 |
| `js/food.js` | 餐點、常吃的、營養與拍照估算、喝水、目標 |
| `js/day.js` | 每日表單、自動儲存、睡眠計時與小睡 |
| `js/pages.js` | 外觀、首頁與 ☰ 選單、過往記錄、圖表 |
| `js/cycle.js` | 經期預測、階段建議、補登過往經期 |
| `js/workout.js` | 運動計畫、每組紀錄、AI 運動建議 |
| `js/health.js` | InBody、體重、目標設定表單 |
| `js/report.js` | 每週健康報告 |
| `js/ai.js` | 醫師摘要、備份、AI 建議、設定頁 |
| `js/terms.js` | 第一次打開的使用者條款（健康聲明、隱私權政策、允許 AI），之後可以從「隱私與資料管理」再看 |
| `js/intro.js` | 第一次打開時的兩步引導 |
| `js/launcher.js` | 圖示首頁和底部導覽列（跳到頁面內的區塊、標示目前頁面）、補記昨天提示 |
| `js/lock.js` | PIN 鎖：加密存在這支手機的紀錄、解鎖畫面 |
| `js/signin.js` | 訪客試用 7 天、登入／註冊、搬進帳號、登出和刪除帳號（只在設定了 Firebase 的獨立網址） |
| `js/remind.js` | Android App 的每日提醒（睡前、喝水、晚上記錄），用手機本機通知 |
| `js/healthconnect.js` | Android App 從 Health Connect 匯入睡眠；原生部分是 `android/…/HealthSleepPlugin.kt` |
| `js/firebase-config.js` | 你的 Firebase 專案設定，預設空的（＝沒有帳號功能） |
| `js/firebase/account.js` | 帳號介面（`js/lib/account.js`）的 Firebase 實作：Google／Email 登入、Firestore |
| `js/vendor/firebase/` | Firebase SDK 的瀏覽器版本，由 `npm run vendor` 從 npm 套件複製（不連 CDN） |
| `delete-account.html`、`js/standalone/delete-account.js` | 刪除帳號網頁（Google Play 要求的刪除連結）：不用 App，登入後確認就刪除帳號和全部紀錄 |
| `capacitor.config.json`、`android/` | Android App（Capacitor）：套件名稱、原生 Google 登入設定、Android 專案；`android/app/debug.keystore` 是共用的 debug 金鑰 |
| `scripts/build-www.mjs`、`assets/` | 把 App 需要的檔案複製到 `www/`；App 圖示的原始圖 |
| `.github/workflows/android.yml` | 建置 Android：每次都產生測試用 APK，有 release 金鑰時再產生上架用 AAB |
| `firestore.rules` | Firestore 安全規則：每個人只能讀寫自己的 `users/{uid}/days` |
| `js/guard.js` | 啟動檢查（瀏覽器不支援時顯示說明），並替 GitHub Pages 版加上 CSP |
| `js/boot.js` | 啟動：選擇存在帳號、這支手機、示範模式或自訂後端 |
| `js/lib/*.js` | 純邏輯模組（`index.js` 把它們提供給頁面）；`foods.js` 是內建營養參考表；`workouts.js` 是預設訓練項目和自訂項目的驗證；`collection.js` 是儲存介面，`account.js` 是帳號介面（含測試用的假帳號），`trial.js` 是試用天數和搬進帳號的規則，`vault.js` 是 PIN 加密，`csv.js` 是表格匯出 |
| `eslint.config.mjs` | ESLint：跨檔的全域名稱直接從各檔案讀出來，沒宣告的名稱、HTML 字串拼接都會報錯 |
| `manifest.webmanifest`、`sw.js`、`icons/` | PWA：加到主畫面的名稱和圖示、離線快取（只在 GitHub Pages 這類獨立網址生效） |
| `GUIDE.html` | 使用說明 |
| `PRIVACY.md` | 隱私權政策 |
| `docs/screenshots/` | README 的截圖（示範資料） |
| `tests/*.test.js` | 端到端測試（Playwright） |
| `tests/unit/*.test.mjs` | 單元測試（`node:test`） |

`js/lib/index.js` 是 ES module，先執行；其餘 JS 檔是 `defer` 的一般 script，共用同一個全域範圍，**要照 `index.html` 裡的順序載入**。`npm run lint` 會檢查沒宣告的名稱，以及兩個檔案宣告同一個名稱（會讓頁面啟動失敗）。英文字典（`js/lib/i18n.js`）只在選英文時才載入。因為用了 module，本機開發要用 HTTP 伺服器開（例如 `npx serve .`），直接用 `file://` 打開不會動。

## 測試

- **單元測試**（`tests/unit/`，`node:test`）：測 `js/lib/` 的純函式，包括邊界值，例如跨午夜、週期 21／45 天、`3x10`、`4kg×12`，不到 1 秒跑完。
- **端到端測試**（`tests/*.test.js`，[Playwright](https://playwright.dev/)）：在手機尺寸（390×844）的 Chromium 裡打開頁面，用假資料操作每個功能，並檢查沒有頁面錯誤。每個測試最多跑 150 秒。
  - `android.test.js`：模擬 Pixel 7（觸控），檢查標準模式和手機寬度、沒有橫向捲動、每個按鈕都沒被固定列擋住、點擊有反應、剪貼簿被拒時的備用方案、LINE 內建瀏覽器提示、程式載入失敗時的提示。
  - `pwa.test.js`：manifest 和圖示、service worker 有快取每個檔案、斷網後還能打開。

```sh
npm install                      # 第一次需要
npx playwright install chromium
npm test                         # lint + 單元測試 + 端到端測試
npm run lint                     # 只跑 ESLint
npm run test:unit                # 只跑單元測試
node tests/run.js daily          # 只跑 tests/daily.test.js
```

每次 push 到 GitHub 時，`.github/workflows/test.yml` 也會自動跑一遍。

截圖會存到 `tests/out/`（不會進版本控制）。端到端測試等的是 `<html data-loaded>`（資料和設定讀完才設），不是固定秒數。

**體驗檢查**：[`uxcheck.yml`](uxcheck.yml) 是 [UXcheck](https://github.com/ccalice07/UXcheck) 的設定，會走完 `uxcheck/` 裡的使用者任務，並檢查無障礙、排版和速度。push 到 `main` 或開 PR 時由 `.github/workflows/uxcheck.yml` 執行，報告在 Actions 的 Artifacts。

## 兩種打開方式

| | claude.ai artifact | GitHub Pages |
|---|---|---|
| 網址 | [claude.ai/artifact/4Rv4KV8EJ3jpjWjC2tCnxJ](https://claude.ai/artifact/4Rv4KV8EJ3jpjWjC2tCnxJ) | 倉庫公開並開啟 Pages 後才能用 |
| 資料存在哪裡 | 你的 Claude 帳號，換手機也看得到 | 沒設定 Firebase：只存在那支手機；設定了：訪客試用 7 天存在手機，登入後存在自己的帳號 |
| AI 營養估算、拍照、建議、週報總評 | 可以用 | 目前沒有（按鈕會藏起來），只能手動記錄 |
| 需要登入 | 需要登入 claude.ai | 不用；設定了 Firebase 時，試用 7 天後要登入才能新增 |

兩邊的資料**不會互通**。

### 加到主畫面（PWA，只限 GitHub Pages 網址）

- **Android Chrome**：打開網址 → 右上角「⋮」→「加到主畫面」或「安裝應用程式」。之後像 App 一樣全螢幕開啟，沒有網路也能打開和記錄。
- **iPhone Safari**：分享按鈕 →「加入主畫面」。
- claude.ai 的版本不能安裝成 PWA（claude.ai 不允許 service worker），但一樣可以用瀏覽器的「加到主畫面」做捷徑。
- 改了任何檔案要部署時，把 `sw.js` 裡的 `VERSION` 加一，使用者下次打開就會換成新版。網路很慢時，等 3 秒沒回應就先用快取打開。
- **Android 主畫面捷徑**：裝成 App 後長按圖示，會出現「喝一杯水」「我要睡了」「我起床了」，不用打開 App 就能記錄（用的是下面的 `#water`、`#sleep`、`#wake`）。

## 網址捷徑（可以搭配 iPhone「捷徑」自動化）

在網址最後加上下面的代碼，打開時會自動執行對應的動作：

| 網址結尾 | 作用 |
|---|---|
| `#sleep` | 開始計時睡眠 |
| `#wake` | 結束這段睡眠，自動判斷是主要睡眠還是小睡 |
| `#water` | 今天的喝水記錄加一杯 |
| `#report` | 直接打開每週健康報告 |
| `#hk` | 打開睡眠頁的「從 Apple 健康匯入」框，貼上捷徑拷貝的資料（claude.ai 上只能傳 `#名稱`，所以要貼上） |
| `#hk=<資料>` | 直接匯入（只在 GitHub Pages 或本機有效；每行「開始,結束」，要先 URL 編碼） |
| `#demo` | 示範模式（`#demo-m` 是男性版本） |

在「目標與設定 → 隱私與資料管理 → 捷徑安全碼」產生安全碼後，網址要改成 `#sleep-安全碼`、`#wake-安全碼`、`#water-安全碼`；沒帶安全碼的連結會先問要不要記錄。同一個動作 15 秒內只會執行一次。

例如：`https://claude.ai/artifact/4Rv4KV8EJ3jpjWjC2tCnxJ#water`

**設定方式**：打開 iPhone 的「捷徑」→「自動化」→ ＋，選擇觸發條件，例如「專注模式：睡眠」開啟／關閉，或是指定的時間。接著新增動作「打開 URL」，填入日誌網址並加上上面的結尾代碼。

## 帳號（Firebase）設定

獨立網址（GitHub Pages、之後包成 App）的帳號用 Firebase，不綁 Claude。
- **沒設定時 App 照舊**：紀錄只存在手機，沒有試用期限。
- **claude.ai 版本不受影響**：沒有試用期，AI 照常。

主控台的按鈕名稱可能因中英介面或改版而略有不同，以畫面為準。整個設定約 15 分鐘，免費方案（Spark）就夠用，不用綁信用卡。

### 1. 建立專案
1. 打開 [Firebase console](https://console.firebase.google.com/)，用 Google 帳號登入，按「建立專案」。
2. 專案名稱填 `dailyrecord` 之類的名字，記下下面顯示的**專案 ID**（例如 `dailyrecord-a1b2c`）。
3. Google Analytics 選**不啟用**：App 不追蹤使用者，隱私權政策也是這樣寫的。

### 2. 註冊網頁應用程式，拿到設定值
1. 專案首頁按 **`</>`（網頁）**，或到「⚙️ 專案設定 → 一般 → 你的應用程式 → 新增應用程式 → 網頁」。
2. 暱稱填「健康日誌 web」；**不要**勾 Firebase Hosting（網站放在 GitHub Pages）。
3. 註冊後會出現 `const firebaseConfig = { ... }`，複製其中 4 個值：`apiKey`、`authDomain`、`projectId`、`appId`。

> 這些值本來就會出現在網頁上，**不是密碼**，放進公開倉庫沒關係；資料靠第 5 步的安全規則保護。

### 3. 開啟登入方式
**建構（Build）→ Authentication → 開始使用 → 登入方式（Sign-in method）**：

| 提供者 | 操作 |
|---|---|
| 電子郵件/密碼 | 啟用第一個開關；「電子郵件連結（無密碼登入）」不用開 → 儲存 |
| Google | 啟用 →「專案的公開名稱」填「健康日誌」→「專案支援電子郵件」選你的信箱 → 儲存 |

### 4. 加授權網域（沒做的話 Google 登入會失敗）
**Authentication → 設定（Settings）→ 授權網域（Authorized domains）→ 新增網域**：`ccalice07.github.io`
- 只填網域：不要加 `https://`，也不要加 `/dailyRecord`。
- 原本的 `localhost`、`<專案ID>.firebaseapp.com` 保留，不要刪。

### 5. 建立 Firestore 資料庫＋安全規則
1. **建構 → Firestore Database → 建立資料庫**。
2. 位置選 `asia-east1`（台灣），**建立後不能改**。
3. 選**正式版模式（production mode）**：預設全部擋住，比較安全。
4. 到「**規則**（Rules）」分頁，把內容整個換成 [`firestore.rules`](firestore.rules)，按「**發布**」。

規則的意思是每個人只能讀寫 `users/自己的id/days/` 底下的資料，其他路徑全部擋掉。

### 6. 把設定值填進 App
編輯 [`js/firebase-config.js`](js/firebase-config.js)，把 `window.healthJournalFirebase = null;` 換成：

```js
window.healthJournalFirebase = {
  apiKey: "AIza……",
  authDomain: "dailyrecord-a1b2c.firebaseapp.com",
  projectId: "dailyrecord-a1b2c",
  appId: "1:123456789:web:abcdef",
};
```

其他欄位（`storageBucket`、`messagingSenderId`）用不到，加了也沒關係。

### 7. 推上去
推上 `main`，等 1–2 分鐘 GitHub Pages 更新。之前加過主畫面的，關掉 App 重開一次，或重新整理兩次，才會拿到新版。

### 8. 驗證
| 檢查 | 預期 |
|---|---|
| 打開網頁 | 上方顯示「訪客試用：還剩 7 天」和「登入／註冊」 |
| 用 Email 註冊 | 頁面重新載入；手機上有試用紀錄時，會問「搬進帳號？」 |
| 記一杯水 | Firestore →「資料」出現 `users/<id>/days/<今天日期>` |
| Authentication →「使用者」 | 看得到剛註冊的 Email |
| 另一支手機登入同一個帳號 | 看得到同樣的紀錄 |
| Google 登入 | 跳出 Google 視窗，選帳號後回到 App |

### 常見問題
| 現象 | 原因／處理 |
|---|---|
| 「這種登入方式還沒在 Firebase 啟用」 | 第 3 步沒開，或沒按儲存 |
| 「這個網址還沒加進 Firebase 的授權網域」 | 第 4 步 |
| 登入成功，但紀錄存不進去或一直「讀取中」 | 第 5 步的資料庫沒建立，或規則沒發布 |
| 上方沒有試用提示 | `js/firebase-config.js` 沒推上去，或是舊的快取（重開 App） |
| 刪除帳號時要求重新登入 | Firebase 規定登入約 5 分鐘內才能刪除帳號：先登出再登入，然後再刪 |

### 運作方式
- **訪客試用**：第一次打開開始計算，還剩幾天顯示在上方。7 天後「只能看、備份，不能新增」，登入後恢復。
- **搬進帳號**：登入後問一次要不要把試用紀錄搬進帳號。
  - 只補上帳號裡沒有的天、或更新手機上改得比較新的天，不會蓋掉帳號裡比較新的紀錄（`planImport`，`js/lib/trial.js`）。
  - 手機上那份會保留，到「設定 → 帳號 → 清除這支手機上的試用紀錄」才刪除。
- **設定 → 隱私與資料**：登出；刪除帳號（先刪全部紀錄，再刪帳號）。

### 限制
- 試用期的開始日期記在手機上，清除網站資料就會重新計算，是「軟性」限制。
- 這個倉庫的測試用的是假帳號（`fakeAccount`），沒有連到真的 Firebase。設定好之後請在手機上實際登入試一次。
- iPhone Safari、加到主畫面的 App：Google 登入視窗被擋時，會改成跳轉到 Google 登入再跳回來。但 Safari 會擋跨網站儲存，這種方式可能登入失敗。
  - 遇到時先用 Email 登入。
  - 根本解法是讓網站和 `authDomain` 用同一個網域，例如改放 Firebase Hosting。
- 免費額度每天約 5 萬次讀取、2 萬次寫入，個人和朋友使用綽綽有餘。
- 更新 Firebase SDK：改 `package.json` 裡 `firebase` 的版本，再執行 `npm install && npm run vendor`。

## Android App

同一份網頁用 [Capacitor](https://capacitorjs.com/) 包成 Android App（套件名稱 `io.github.ccalice07.dailyrecord`），不另外寫一套。
- **登入**：Email 照舊；Google 改成 Android 原生的帳號選擇（`@capacitor-firebase/authentication`），拿到的憑證再登入網頁版的 Firebase SDK，紀錄和網頁版是同一個帳號。
- **App 裡沒有**：AI 按鈕（只有 claude.ai 有）、離線快取的 service worker（App 本身就裝在手機上）。
- **返回鍵**：和網頁版一樣，其他頁面回首頁，首頁再按才離開 App。

### 取得測試用 APK
1. 推送到 `main`，或到 **Actions → android → Run workflow** 手動執行。
2. 跑完後在那次執行的 **Artifacts** 下載 `health-journal-debug-apk`，解壓縮得到 `app-debug.apk`。
3. 傳到 Android 手機打開安裝。第一次會要求允許「安裝不明應用程式」，三星在「設定 → 應用程式 → 特殊存取權」。

debug 版用倉庫裡固定的 `android/app/debug.keystore` 簽署，每次建置的 SHA-1 都一樣，Google 登入才不會因為重新建置而失效。這把金鑰不是秘密，不能用來上架。

### 讓 App 裡的 Google 登入能用
先完成上面的「帳號（Firebase）設定」，然後：
1. Firebase console → ⚙️ 專案設定 → 一般 → **新增應用程式 → Android**。
   - 套件名稱填 `io.github.ccalice07.dailyrecord`。
   - 「偵錯簽署憑證 SHA-1」填 debug 金鑰的 SHA-1：`50:4F:F9:16:EE:00:45:57:C8:B8:0E:D4:E7:10:F6:73:C1:4E:07:BC`
2. 同一頁的「SHA 憑證指紋」再加上 debug 的 SHA-256：`C1:F8:18:92:C0:E1:98:70:78:0A:29:E7:EF:EA:2F:2F:65:7E:ED:BD:B3:B3:ED:BC:FD:D3:B8:F1:0A:25:C2:67`
3. 下載 `google-services.json`，放到 `android/app/google-services.json` 並 commit。
   - 這個檔案和網頁的 `firebase-config.js` 一樣不是秘密，資料靠 Firestore 規則保護。
   - 沒有這個檔案也能建置，只是 App 裡的 Google 登入會失敗（Email 登入照常）。
4. 上架後，還要把 release（upload）金鑰和 **Play App Signing** 金鑰的 SHA-1／SHA-256 也加進同一個 Android 應用程式。後者在 Play Console → 測試與發布 → 應用程式完整性。

### 上架用的 AAB（release 簽署）
release 金鑰**只能放在你自己的電腦和 GitHub Secrets**，不要 commit（`android/.gitignore` 已經擋掉 `*.jks`）。**弄丟就無法用同一把金鑰更新 App，請備份。**

1. 建立 upload 金鑰（會要你設定密碼）：
   ```bash
   keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```
2. 轉成 base64：`base64 -w0 upload.jks`（macOS 用 `base64 -i upload.jks`）。
3. 倉庫 **Settings → Secrets and variables → Actions → New repository secret**，新增四個：

   | Secret | 內容 |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | 第 2 步的 base64 |
   | `ANDROID_KEYSTORE_PASSWORD` | keystore 密碼 |
   | `ANDROID_KEY_ALIAS` | `upload` |
   | `ANDROID_KEY_PASSWORD` | 金鑰密碼（沒另外設定就和 keystore 密碼一樣） |

4. 之後每次 android workflow 都會多產生 `health-journal-release-aab`，上傳到 Play Console。
   - `versionCode` 用 workflow 的執行編號，每次都會變大，Play 才收。
   - `versionName` 在 `android/app/build.gradle`，改版時手動改。

### 自己在電腦上建置（選用）
需要 Node.js 24 以上、JDK 21、Android SDK（或 Android Studio）：

```bash
npm install
npm run android:sync          # 複製網頁到 www/，再同步到 android/
cd android && ./gradlew assembleDebug
```

也可以用 `npx cap open android` 在 Android Studio 打開；改了網頁之後，要再執行一次 `npm run android:sync`。

### 上架 Google Play
上架要填的內容整理在 [`docs/play-store.md`](docs/play-store.md)（資料安全表單、健康應用程式、刪除帳號網址等）。

只上 Android 不需要 Apple 登入；之後要上 App Store 時，有 Google 登入就必須同時提供「Sign in with Apple」。

## 換成自己的後端

GitHub Pages 版沒有帳號，紀錄只存在那支手機。要跨裝置同步，可以接自己的後端（例如 Supabase），不用改 App 本身：

1. 實作 [`js/lib/collection.js`](js/lib/collection.js) 開頭寫的 5 個呼叫：`doc(id).get/set/delete`、`orderBy("date", dir).limit(n).get/onSnapshot`。`keyValueCollection()` 是完整的範例，`tests/unit/collection.test.mjs` 的合約測試可以直接拿來測你的實作。
2. 在 `index.html` 的 `js/boot.js` 前面載入你的 script，設定：

```js
window.healthJournalBackend = { name: "我的帳號", collection: myCollection };
```

App 會改用它（同步、多裝置合併、刪除全部資料都照常運作），狀態列寫「已同步到我的帳號」。登入、資料庫權限（例如 Supabase 的 RLS：每個人只能讀寫自己的資料）要在你的後端處理；CSP 的 `connect-src` 也要加上後端的網址（`js/guard.js`）。

## 開啟 GitHub Pages

GitHub 免費帳號只有**公開**倉庫能開 Pages（私人倉庫的 Pages 頁面只會顯示「Upgrade or make this repository public」）。

0. 先把倉庫改成公開：**Settings → General → 最下方 Danger Zone → Change visibility → Make public**。公開的只有程式碼；每個人的紀錄存在 Claude 帳號或自己的手機裡，不在倉庫中。
1. 打開倉庫的 **Settings → Pages**。
2. **Source** 選「Deploy from a branch」。
3. **Branch** 選 `main`，資料夾選 `/ (root)`，按 **Save**。
4. 等 1–2 分鐘，就可以用 `https://ccalice07.github.io/dailyRecord/` 打開日誌。

> 倉庫如果設成公開，任何人都看得到程式碼，但看不到你的紀錄，因為紀錄不會存進倉庫。

## 更新紀錄

**2027-01-02（版面）**
- 「📒 看美食手帳 ›」移到飲食卡片的標題右邊，不用滑到餐點下面才找得到。

**2027-01-02（Android：從 Health Connect 匯入睡眠）**
- Android App 的睡眠頁多了「從 Health Connect 匯入」：按「連接」同意讀取睡眠後，每次打開 App（回到前景時最多每小時一次）自動補上最近 30 天還沒記的睡眠和小睡。Samsung Health、Google 健康、手錶記下的睡眠都會寫進 Health Connect。
- 規則和 Apple 健康匯入一樣：清醒的片段不算、一晚拆成幾段會合併、只補空白的日子。Android App 裡不再顯示 iPhone 捷徑用的 Apple 健康匯入框。
- 原生外掛自己寫（`HealthSleepPlugin.kt`，只讀 `READ_SLEEP`），有 Health Connect 要求的權限說明入口。隱私權政策和上架說明補上 Health Connect。

**2027-01-01（拍照估算：多張照片、刪除剛加的一餐）**
- 「🖼️ 加入多張照片」搬到「📷 拍照估算」旁邊，取代表單下面的照片欄位。在 claude.ai 上，一次選的幾張會被 Claude 當成同一餐一起估算（同一樣食物不重複算），照片也存進這一餐、貼進美食手帳。
- 估算完的「已加入晚餐：約 … 大卡」旁邊多了「🗑 刪除這一餐」，加錯可以直接刪，也能按「復原」。
- 估算失敗或看不出食物時，照片留在下面，自己輸入吃了什麼後按「加入這一餐」會一起存。沒有 AI 的地方只有「加入多張照片」，照片跟著自己輸入的餐點存。

**2026-12-31（一餐多張照片）**
- 「📷 加照片」可以從相簿一次選多張，一餐最多 6 張；選好後一排縮圖，每張可以按 ✕ 拿掉，也可以再補選。
- 餐點列表顯示第一張照片和「+2」這類角標；修改餐點時可以拿掉或再加照片。
- 美食手帳上每張照片各是一張貼紙（名稱後面標「1/3」），可以各自拖曳；點開大圖可以用 ‹ › 或方向鍵看同一餐的其他張。
- 有些 App 內的瀏覽器（例如 iPhone 的 Claude App）一次只能選一張：第一次只選回一張時會提示按「📷 再加照片」一張一張加，或改用 Safari 一次選多張。
- 紀錄裡多一個 `photos`（照片代號清單），`photo` 仍然是第一張，舊版也看得到；照片本身還是只存在這支手機。

**2026-12-30（美食手帳：自由排版）**
- 手帳上的餐點貼紙可以拖曳到任何地方：手機上長按 0.25 秒拿起來再拖（直接滑動仍然是捲動頁面），電腦用滑鼠直接拖，鍵盤用方向鍵移動。點一下仍然打開大圖。「⟲ 重新排列」回到預設排法。
- 工具列：「✏️ 寫字」寫日記、心情便條（黃／粉／藍／無底色，可拖曳、點一下修改或刪除）；「😊 小貼紙」16 個心情和裝飾貼紙；「🖌️ 畫筆」4 色、粗細兩種，可以復原一筆或清除筆跡。刪除都可以按「復原」。
- 便條、小貼紙、筆跡和貼紙位置存在當天紀錄裡，跟著同步、放進備份，不送給 AI；只寫了便條的日子也會保存。
- 很長的食物名在貼紙上只顯示短名（例如「小米鍋巴麻辣味」），不會再露出半行字；完整名稱在大圖裡。

**2026-12-30（美食手帳）**
- 新頁面「美食手帳」（首頁圖示、☰ 選單、飲食頁「看美食手帳 ›」）：上方一週的日期圈（有設每日熱量目標時顯示達成比例），下面是橫線筆記本，每一餐變成一張圓形貼紙，寫上食物名和大卡；點貼紙看大圖，可以跳到那天的飲食頁修改。底部顯示「已收集 N 張美食貼紙」。
- 飲食頁多一個「📷 加照片」：選好照片、寫上吃了什麼、按「加入這一餐」，照片就貼進手帳。不需要 AI，App 和獨立網址也能用；修改餐點時可以換照片或拿掉。
- 照片只存在這支手機（IndexedDB，裁成 720px 正方形 JPEG），不上傳、不同步、不進備份。沒有照片的餐點用文字貼紙；別台手機拍的照片會註明「照片在拍攝的那台手機上」。
- 目標設定多一個選填的「每日熱量（大卡）」。

**2026-12-30（過往記錄只留 7 天）**
- 過往記錄的清單只顯示最近 7 天；底下「查看更早的記錄（還有 N 天）」打開新頁面「更早的記錄」，依月份分組列出更早的每一天。點某天查看或修改後，按「← 回更早的記錄」或手機返回鍵會回到剛才的位置。

**2026-12-30（經期週期：四個時期）**
- 經期週期卡片多一條四段時間軸：月經期、濾泡期、排卵期、黃體期，標出這一輪各期的日期和「今天」；超過預計日時後面接「延遲 N 天」。點其他時期可以先看那個時期的飲食、睡眠、運動建議，按「回到今天」回來。
- 「今天的提醒」：依今天的時期和你今天的紀錄（昨晚睡眠、經痛、精神、心情、症狀、鈉和纖維、喝水）給最多 3 條建議，並寫出是根據哪一筆紀錄。全部在手機上計算，不會送出。

**2026-12-30（膳食纖維）**
- 飲食頁的今天合計多一格「膳食纖維 g」，跟大卡、蛋白質、碳水、脂肪一樣用大數字顯示。

**2026-12-30（運動計畫：點一週裡的某一天）**
- 運動計畫頁上方的一週格子可以點：過去的日子跳出當天做了什麼（訓練、分鐘、每個動作的重量次數、自訂動作、精神心情），按「修改」到那天的身體狀況頁，改完按「← 回運動計畫」或返回鍵回來。
- 還沒到的日子顯示那天排的課表和動作，可以直接改成別的項目（會改每週課表）。

**2026-12-28（在記錄頁直接刪減課表動作）**
- 身體狀況頁的課表動作每列多一個 ×，按下就從課表刪除，以後都不出現；下方有「復原」。今天已經填的重量會保留在紀錄裡（有填時會先確認）。
- 「其他動作（自訂）」在肌力日多一個「＋課表」，按一下就變成課表的固定動作，今天填的內容一起搬過去。

**2026-12-28（自訂訓練項目）**
- 「運動計畫 → 自訂訓練項目」可以新增、刪除、改名、排序訓練項目，也能增減每個肌力課表的動作（名稱、目標組數、備註）。存在設定裡，跟著帳號同步。
- 刪掉的項目，每週課表那天改成休息；以前記過的日子仍顯示原本的名字。休息不能刪除。
- 從備份還原時也會還原每週課表和自訂訓練項目（之前會遺失每週課表）。

**2026-12-28（使用者條款、設定頁整理）**
- 第一次打開會先顯示「使用前請閱讀」：健康聲明、隱私權政策，claude.ai 上還有「允許 AI」的勾選；按「同意並開始」後才接著兩步引導。同意紀錄存在設定裡，也存在這支手機。
- 設定頁不再顯示「隱私與資料」卡片：帳號（登入、登出、刪除帳號）獨立成「帳號」卡片；允許 AI、PIN 鎖、從備份還原、刪除全部資料、捷徑安全碼、錯誤紀錄收進最下面的「隱私與資料管理」，點開才看得到。

**2026-12-28（內建營養表、首頁、每日提醒）**
- 沒有 AI 的版本（App、GitHub Pages）也有營養數字：內建約 200 項台灣常見外食和家常菜的一般份量參考值（`js/lib/foods.js`）。輸入時會跳出建議；「、」分開的多樣食物會加總；「2 顆茶葉蛋」「半碗白飯」會換算份量；找不到的餐點可以按「自己填」。數值是人工整理的估計值，僅供參考。
- 首頁：「今天」的睡眠、飲食、身體卡片移到問候卡下面；底部導覽列已有的入口不再重複，其餘放在「更多」。
- Android App 的每日提醒：睡前、喝水、晚上還沒記飲食時；在「設定」開關、選時間，只排在手機上。

**2026-12-28（頭像）**
- 首頁頭像可以點：跳出選單，可以選擇／更換照片、移除照片、前往「目標與設定」。
- 照片在手機上先從中間裁成正方形、縮成 192×192 的 JPEG（約 10–20 KB），存在設定裡，跟著帳號同步，也會進備份；不會送給 AI。還原備份時只接受這種小圖。

**2026-12-27（Android App）**
- 用 Capacitor 包成 Android App（`io.github.ccalice07.dailyrecord`），GitHub Actions 每次推送都產生測試用 APK；設定 release 金鑰後再產生上架用 AAB。
- App 裡的 Google 登入改用 Android 原生的帳號選擇；取消登入不顯示錯誤。
- Firebase SDK 更新到 13.5.1。

**2026-12-27（訪客試用＋自己的帳號）**
- 獨立網址可以接自己的 Firebase 帳號（Google、Email 登入，Firestore 存資料），不綁 Claude；設定步驟見「帳號（Firebase）設定」。
- 訪客試用 7 天：到期後過往記錄、週報、備份、匯出、刪除照常，新增要先登入；`#water` 這類網址捷徑也一樣。
- 登入後可以把試用紀錄搬進帳號（只問一次），手機上的那份保留到你按「清除這支手機上的試用紀錄」。
- 設定頁新增登出、刪除帳號。
- claude.ai 以外的地方把 AI 按鈕藏起來（目前 AI 只能透過 claude.ai）。
- Firebase SDK 放在倉庫裡（`js/vendor/firebase/`），不連 CDN，CSP 只多開 Firebase 需要的網域。
- 新增刪除帳號網頁 `delete-account.html`（Google Play 上架要的刪除連結），不用 App 也能刪除帳號和全部紀錄。

**2026-12-26（平板版面）**
- 768px 以上（平板）內容放寬到 900px，1200px 以上放寬到 1040px；首頁圖示每排 6 個、放大一點；「身體狀況」和「經期」並排，「目標與設定」分兩欄；底部導覽列和內容對齊。手機版不變。
- 手機的返回鍵（Android 返回鍵、iPhone 左滑返回）：在其他頁面按會回到首頁、☰ 選單開著時會關掉選單，不再直接離開網頁；已經在首頁時才會離開。
- 「週報」在平板上把表格分成兩欄、字放大，「請 Claude 寫這週總評」放在下面；上一週／下一週的按鈕靠近標題。
- 首頁「每日紀錄」合併成 3 個圖示：睡眠、飲食・喝水、身體・經期。
- 空白的一天不再顯示「這天還沒有紀錄」和「還沒有記錄任何一餐」；按錯「我起床了」只提示一次，不留在頁面上。
- GitHub Pages 版拿掉瀏覽器預設的 8px 頁面邊距（claude.ai 版本來就沒有）。

**2026-12-26（第三輪建議全部完成）**
- 效能：打字時不再每個字都重畫首頁和圖表，切到該頁才畫；網路很慢時 3 秒後先用快取打開；英文字典只在選英文時載入。端到端測試從約 8 分鐘降到約 3 分鐘。
- 介面：首頁固定顯示今天、不顯示日期列；「只存在這支手機」提示可以按「知道了」關掉；☰ 選單只放底部導覽列沒有的頁面；圖示文字最多兩行（英文不會被截斷）；目前頁面除了顏色還有一條線。
- 程式結構：加入 ESLint（找出 7 個重複的翻譯和沒用到的程式）；`mondayOf()` 集中到 `js/lib/date.js`；底部固定元素共用一個 `--bottom`；最後幾處 HTML 字串拼接改用 `elt()` 建立 DOM。
- 安全：GitHub Pages 版加上 CSP（`js/guard.js`，claude.ai 版不受影響）；GitHub Actions 釘在 commit SHA；「複製錯誤紀錄」方便回報問題；可選的 PIN 鎖（PBKDF2＋AES-GCM），預設關閉。
- 新功能：Android 主畫面捷徑；早上 11 點前提示補記昨天；匯出 CSV 表格（Excel、Google 試算表可開）；自訂每週課表；儲存介面整理成 `js/lib/collection.js`，可以接自己的後端。

**2026-12-26（版面小修正）**
- 首頁圖示的名稱放不下時會換行，不再被切掉（英文介面、320px 寬的手機）。
- 第一次使用引導的「女性／男性」按鈕平均分配寬度。

**2026-12-26（圖示首頁）**
- 首頁改成圖示方塊：頂部個人資訊，下面分「每日紀錄」「數據回顧」「建議與工具」三區，每區 4 欄。喝水、經期、體重、InBody、醫師摘要、資料備份會直接跳到所在頁面的那一區。
- 每一頁底部都有導覽列：首頁、過往記錄、週報、設定。原本的今日摘要卡片移到圖示下方的「今天」。

**2026-12-26（畫面更乾淨）**
- 右上角的狀態（「只存在本機」「已同步到你的帳號」）和底部的「已自動儲存 ✓」平常不再顯示；只有連線問題、儲存失敗、可以復原的刪除，或一次性的提示（約 4 秒）才會出現。

**2026-12-25（第三輪檢視的前 5 項）**
- 第一次使用 AI 前會先說明要送出哪些資料並請你同意；「隱私與資料」可以隨時關掉。隱私權政策逐項列出每個 AI 功能送出的欄位，生理性別的說明也改成和實際用途一致。
- 「目標與設定」的數字超出範圍時會標紅並寫出允許範圍，不再默默丟掉。
- 所有 AI 呼叫集中到 `askAI()`（`js/core.js`），統一處理同意、無法連線和錯誤訊息。
- 新增每週運動目標：首頁、運動計畫和週報都會顯示「本週運動 N／目標 天」。
- 新的日誌第一次打開時，有兩步、每步都能略過的引導：生理性別、身高、體重、年齡區間（不存生日），以及目標和每週運動天數。

**2026-12-25（體驗檢查）**
- 接上 UXcheck；淺色模式文字對比達到 WCAG AA，餐點的修改、刪除按鈕放大到 44×44 px。
- 打開時等資料備妥再顯示內容（最多等 1 秒），畫面不再往下跳。
- 320px 寬的手機不再左右晃動；「常吃的」餐點名稱可以換行，不再只顯示一行。

**2026-12-25（Android 相容性＋PWA）**
- `index.html` 補上 doctype、`<head>` 和 viewport：原本在 GitHub Pages 上，Android 會用 980px 桌面寬度和相容模式排版，這是版面跑掉的主因。
- `:has()` 改成由程式加 class，`color-mix()` 前面加一般顏色，舊版 Android 瀏覽器也正常。
- 日期、時間、下拉選單在 Android 和 iPhone 上高度和外觀一致；數字字型不再讓中文變寬。
- 程式載入失敗（太舊的瀏覽器、檔案被擋）時，畫面會說明要改用什麼瀏覽器，不再是按了沒反應。
- 從 LINE、Facebook、Instagram、微信打開時，提示改用 Chrome 或 Safari 開啟。
- 拍照估算先用 `createImageBitmap` 縮圖，部分 Android 手機的大照片不會再失敗。
- 新增 PWA（manifest、圖示、service worker）和 Android、PWA 測試。

**2026-12-25（第二輪檢視的 20 項）**
- 兩台裝置同時編輯同一天會合併，不再後寫的蓋掉先寫的。
- 還原備份會檢查每個欄位的型別和大小，格式不對的天數會列出來並略過。
- 刪除餐點、小睡、動作可以復原；新增「刪除全部資料」和隱私權政策。
- 錯誤統一回報：影響資料的錯誤會跳提示，全部記在「錯誤紀錄」。
- 純邏輯搬到 `js/lib/` 並加單元測試；同步改成增量更新；日期排序加快取。
- 資料格式加版本號和 migration；換頁時焦點移到標題。
- 新功能：Apple 健康睡眠匯入、示範模式、手動修正營養、異常提醒、英文介面、捷徑安全碼。
- 本機儲存改成每天一個 key；移除 Google Fonts，頁面不再連外部資源。
- 加上 MIT 授權、截圖和架構圖。

**2026-12-25**
- 修正：手動輸入餐點後按「加入這一餐」沒有反應。
- iPhone 點輸入框不再自動放大畫面；狀態訊息可以被螢幕閱讀器念出來；最小字級改為 12px。
- 帳號裡超過 400 天的紀錄也會完整備份。
- 字型改用手機內建字型優先，載入更快；經期計算加上快取。
- 平板和電腦上，「過往記錄」和「週報」改成兩欄。
- 新增「生理性別」：經期功能只給選女性的使用者，男性完全不顯示；舊紀錄裡有經期的自動視為女性。
- ☰ 選單的「AI 建議」「過往記錄」「週報」收進可以展開的「回顧與建議」；「運動計畫」「目標與設定」收進「計畫與設定」。
- 程式拆成 `css/` 和 `js/` 幾個檔案，網址和用法不變；測試放進 `tests/`。
- 首頁：「還沒記」提示、連續記錄天數。
- 飲食：常吃的可以釘選／隱藏，餐點可以直接修改。
- 數據：睡眠負債、動作進步曲線、心情和睡眠／運動／喝水的關聯、經期各階段的身體狀況。
- 給醫師看的健康摘要。
- 個人目標（睡眠、喝水、蛋白質）、資料備份與還原、作息規律度、心情小記、經期延遲提醒。
- 改名「健康日誌」，加入深色／淺色模式。
- 常吃的餐點一鍵加入，喝水移到飲食頁最上面。
- 改成自動儲存。
- 首頁＋☰ 選單，睡眠、飲食、身體狀況各自一頁；新增過往記錄、AI 建議、週報、目標與設定頁。

**2026-12-06**
- 可以取消睡眠計時；早上按「我要睡了」會先確認。

**2026-12-05**
- 起床記錄改成在儲存後才清掉計時；按掉鬧鐘又睡回去時，起床時間會往後延。

**2026-12-03**
- 手動填寫小睡的開始和結束時間。
- 用分享連結打開的人，紀錄存在自己手機；新增使用說明。

**2026-12-02**
- 經期追蹤、補登過往經期、InBody、運動計畫與 AI 運動建議。
- 喝水提醒、每週健康報告、回到頂端按鈕。

**2026-11-29**
- 拍照估算餐點、體重追蹤與健康建議。

**2026-11-26**
- 第一版：睡眠、飲食、健康狀況；一鍵記錄上床／起床，`#sleep`／`#wake` 網址捷徑。

## 注意

營養、週期和排卵日都是估計值，只能當參考，不能取代醫療建議，也不能用來避孕。
