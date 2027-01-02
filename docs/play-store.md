# 上架 Google Play 準備清單

這份是送審前要準備和填寫的內容，依照健康日誌目前的實際行為整理。
- Play Console 的欄位名稱和規定常會改，**標「依當下畫面」的地方以 Play Console 顯示的為準**。
- 不確定時，看 Play Console 每個欄位旁邊的說明連結。

## 0. 送審前
- [ ] 完成 README「帳號（Firebase）設定」和「Android App」：Android 應用程式、SHA 指紋、`google-services.json`、release 金鑰。
- [ ] 用 android workflow 產生的 APK，在至少一支實體手機上試過：
  - 安裝、試用、Email 登入、Google 登入、搬進帳號
  - 返回鍵
  - 刪除帳號
- [ ] Google Play 開發者帳號（一次性註冊費 25 美元，需要身分驗證）。
- [ ] **新的個人開發者帳號**：正式上架前要先跑一段「封閉測試」，需要一定人數的測試者、持續一段天數。人數和天數依當下畫面，可以請朋友當測試者。

## 1. 商店資訊
| 欄位 | 建議內容 |
|---|---|
| 應用程式名稱 | 健康日誌 |
| 簡短說明（80 字內） | 記錄睡眠、飲食、喝水、心情和運動的簡單健康日誌，紀錄只有你自己看得到。 |
| 完整說明 | 可以從 README「功能」改寫。**不要寫「診斷」「治療」**，寫成「記錄與參考」；也不要提 AI，App 版沒有 AI |
| 類別 | 健康塑身（Health & Fitness） |
| 圖示 | 512×512 PNG：`icons/icon-512.png` |
| 主題圖片 | 1024×500 PNG／JPG，需要另外做 |
| 手機截圖 | 至少 2 張（尺寸規定依當下畫面）。可以用示範模式（網址加 `#demo`）截圖，不會露出真實資料 |
| 聯絡 Email | 公開顯示，建議另外開一個專用信箱，不要用私人信箱 |
| 隱私權政策網址 | `https://github.com/ccalice07/dailyRecord/blob/main/PRIVACY.md`（或之後放到 Pages） |

## 2. 應用程式內容（政策）
| 項目 | 依照 App 的實際情況 |
|---|---|
| 隱私權政策 | 同上網址 |
| 廣告 | 不含廣告 |
| 應用程式存取權 | 部分功能要登入：提供審查用的測試帳號（Email＋密碼），或說明「不登入也能用 7 天試用」 |
| 內容分級 | 填問卷：沒有暴力、色情、賭博、使用者互動或分享 |
| 目標對象 | 建議選 **18 歲以上**（或 13 歲以上）。勾選兒童會適用「家庭政策」，要求多很多。注意：App 的年齡選項有「18 歲以下」，選 18 歲以上就不要特別強調給未成年使用 |
| 健康應用程式 | Play 要求健康類 App 填「健康應用程式」聲明：選「健康與健身追蹤」這類（選項依當下畫面），**不是**醫療器材、不提供診斷 |
| Health Connect | App 會要求 `android.permission.health.READ_SLEEP`。Play Console → 應用程式內容 → **健康應用程式／Health Connect 權限**聲明：用途選「睡眠追蹤」這類（選項依當下畫面），說明「使用者自己的睡眠日誌：讀取睡眠時間補進還沒記的日子，只讀不寫，不送給第三方、不用於廣告」，附上隱私權政策網址。App 有 Health Connect 規定的「權限說明」入口（點了會打開隱私權政策）。沒通過聲明前，正式版不能要求這個權限 |
| 新聞、政府、金融等 | 不適用 |
| 通知權限 | 每日提醒用 `@capacitor/local-notifications`：Android 13 以上的 `POST_NOTIFICATIONS` 權限由外掛加進 manifest，第一次打開提醒時才詢問。用的是不精準的每日提醒（`allowWhileIdle`），**不需要**「精確鬧鐘」權限，也不用填它的聲明 |
| 帳戶刪除 | App 內：設定 → 帳號 → 刪除帳號（只用這支手機時：設定 → 隱私與資料管理 → 刪除全部資料）；網頁：`https://ccalice07.github.io/dailyRecord/delete-account.html` |

## 3. 資料安全表單
依照 App 實際收集和傳送的資料填。「收集」指傳到開發者的伺服器（Firebase）；只存在手機上的不算收集。

| 問題 | 答案 | 說明 |
|---|---|---|
| 是否收集或分享使用者資料 | 是 | 登入後紀錄存在 Firebase |
| 傳輸是否加密 | 是 | 全部走 HTTPS |
| 使用者能否要求刪除資料 | 是 | App 內和網頁都能刪除 |

收集的資料類型（每一項都是：**收集、不分享、用途只有「應用程式功能」、使用者可選擇**，因為不登入也能用）：

| Play 的類別 | 健康日誌裡的資料 |
|---|---|
| 個人資訊 → 電子郵件地址 | 登入用的 Email |
| 個人資訊 → 使用者 ID | Firebase 帳號 ID |
| 健康與健身 → 健康資訊 | 心情、症狀、經期、體重、身體組成 |
| 健康與健身 → 健身資訊 | 運動紀錄、睡眠（包含從 Health Connect 補進來的睡眠時間） |
| 其他 → 其他使用者產生的內容 | 飲食紀錄、備註 |

**不收集**：位置、聯絡人、照片（App 版沒有拍照估算）、裝置 ID、廣告 ID、使用分析、當機記錄（錯誤紀錄只存在手機上）。

**需要自己確認**：原生 Google 登入外掛會帶入 Google 的 SDK（Google Play 服務／Credential Manager）。
- 外掛文件提醒「第三方 SDK 可能自行初始化並收集資料」。
- 送審前請看 [Firebase 的資料揭露說明](https://firebase.google.com/docs/android/play-data-disclosure)，確認 Firebase Authentication 和 Firestore 自動收集的項目（例如裝置相關資訊）有沒有要另外勾選。

## 4. 版本與發布
- 上傳 android workflow 產生的 `app-release.aab`；`versionCode` 自動遞增。
- 第一次上傳時選擇使用 **Play App Signing**（推薦）。之後把 Play 簽署金鑰的 SHA-1／SHA-256 加進 Firebase 的 Android 應用程式，否則從 Play 安裝的版本 Google 登入會失敗。
- 建議順序：內部測試 → 封閉測試（新帳號必要）→ 正式版。
- 目標 API 等級：Play 每年會提高最低要求。目前專案的 `targetSdkVersion` 在 `android/variables.gradle`，送審時如果被要求，就照提示更新。
