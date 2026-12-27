// 健康日誌 — your Firebase project, for 登入／註冊 on the self-hosted copy (README「帳號（Firebase）設定」).
// Paste the web app config from Firebase console → 專案設定 → 一般 → 你的應用程式 → SDK 設定 (Config).
// These values are not secrets: firestore.rules is what keeps each person's records to themselves.
// Left as null, there is no sign-in: everyone uses the app on their own phone with no trial limit.
window.healthJournalFirebase = null;
/* For example:
window.healthJournalFirebase = {
  apiKey: "AIza…",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project",
  appId: "1:123:web:abc",
};
*/
