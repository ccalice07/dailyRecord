// Interface language. The Traditional Chinese text in index.html and js/*.js is the source ("gettext style"):
// EN maps it to English, PATTERNS handle messages built with numbers. translateText() returns null when a
// string has no translation, so it is left as it is (user content, and the longer advice texts, stay Chinese).
export const LANGS = { zh: "繁體中文", en: "English" };

export const EN = {
  "健康日誌": "Health Journal", "連線中…": "Connecting…", "首頁": "Home", "今天的摘要": "Today's summary",
  "睡眠": "Sleep", "飲食": "Meals", "身體狀況": "Body", "回顧與建議": "Review & advice",
  "AI 建議・過往記錄・週報": "AI advice · History · Weekly report", "AI 建議": "AI advice",
  "一鍵整理睡眠、飲食、身體狀況的建議": "One tap for advice on sleep, meals and body", "過往記錄": "History",
  "分別看睡眠、飲食、身體狀況的歷史": "Past sleep, meals and body records", "週報": "Weekly report",
  "每週健康報告，和上週比較": "Weekly health report compared with last week", "計畫與設定": "Plan & settings",
  "運動計畫・目標與設定": "Workout plan · Goals & settings", "運動計畫": "Workout plan",
  "每週課表、動作做法、AI 運動建議": "Weekly plan, exercises, AI workout advice", "目標與設定": "Goals & settings",
  "睡眠、喝水、蛋白質目標・資料備份": "Sleep, water, protein goals · Backup", "外觀": "Appearance", "自動": "Auto",
  "☀️ 淺色": "☀️ Light", "🌙 深色": "🌙 Dark", "語言": "Language",
  "👀 示範模式：這些是假資料，可以隨意操作，不會儲存。": "👀 Demo mode: made-up data. Try anything — nothing is saved.",
  "離開示範": "Leave demo", "記錄": "Log it", "不要": "No",
  "目前資料只存在這支手機的瀏覽器裡。登入 claude.ai 後開啟，紀錄就會存到你的帳號、換手機也看得到。": "Your records are only in this phone's browser. Open it signed in to claude.ai to save them to your account and see them on any device.",
  "喝了一杯": "Drank a cup", "為了給你合適的建議，請選擇生理性別": "To tailor the advice, choose your sex",
  "女性": "Female", "男性": "Male", "女": "Female", "男": "Male",
  "只用來決定要不要顯示經期追蹤，之後可以在「計畫與設定 → 目標與設定」更改。": "Only used to decide whether to show cycle tracking. You can change it later in Plan & settings → Goals & settings.",
  "第一次來？先用示範資料看看 60 天的紀錄會變成什麼樣子。": "New here? See what 60 days of records look like with demo data.",
  "👀 看示範": "👀 Try the demo", "還沒記：": "Not logged yet:", "還沒有記錄": "Nothing logged yet",
  "（昨晚 → 今早）": "(last night → this morning)", "上床時間": "Bedtime", "起床時間": "Wake-up time",
  "🌙 我要睡了": "🌙 Going to sleep", "開始計時": "Start timing", "☀️ 我起床了": "☀️ I'm up",
  "結束這段睡眠": "End this sleep", "取消計時": "Cancel timing",
  "填上床和起床時間會自動算睡眠時數": "Enter bed and wake-up times to work out hours slept",
  "半夜醒來次數": "Times woken up", "小睡合計（分鐘）": "Naps total (min)", "小睡開始": "Nap start", "小睡結束": "Nap end",
  "＋ 新增小睡": "+ Add nap", "取消": "Cancel", "從 Apple 健康匯入": "Import from Apple Health",
  "貼上捷徑匯出的睡眠資料": "Paste sleep data exported by a Shortcut", "匯入睡眠": "Import sleep",
  "每行一段：開始,結束（可加第三欄睡眠階段，「清醒」會略過）。只會補上還沒記的睡眠，不會覆蓋手動記錄。用捷徑自動匯入的方法見使用說明。": "One sleep per line: start,end (an optional third column is the stage; \"Awake\" is skipped). Only fills sleep not yet logged and never overwrites manual entries. See the guide for importing automatically with a Shortcut.",
  "睡眠品質": "Sleep quality", "睡眠備註": "Sleep notes", "今天喝水（每杯約 250 ml）": "Water today (a cup ≈ 250 ml)", "杯": "cups",
  "常吃的（點一下就加入）": "Frequent meals (tap to add)", "編輯": "Edit", "📷 拍照估算": "📷 Estimate from a photo",
  "拍下這餐，Claude 判斷食物、份量和營養": "Snap this meal: Claude works out the food, portion and nutrition",
  "餐別": "Meal", "早餐": "Breakfast", "午餐": "Lunch", "晚餐": "Dinner", "點心": "Snack", "飲料": "Drink", "宵夜": "Late snack",
  "時間": "Time", "吃了什麼（寫越清楚，營養估得越準）": "What you ate (more detail, better estimate)", "吃完感覺（選填）": "How you felt after (optional)",
  "加入這一餐": "Add this meal", "心情": "Mood", "心情小記": "Mood note",
  "最近幾天心情比較低落，辛苦了。可以找信任的人聊聊，或出門走走、曬曬太陽。如果低落持續兩週以上，或有傷害自己的念頭，請撥": "Your mood has been low these past days — that's hard. Talk to someone you trust, or go out for a walk in the sun. If it lasts more than two weeks, or you think of hurting yourself, call",
  "1925 安心專線": "the 1925 support line", "（24 小時、免費）或尋求專業協助。": "(24 h, free) or get professional help.",
  "精神 / 體力": "Energy", "體重（kg）": "Weight (kg)", "運動（分鐘）": "Exercise (min)", "今天的訓練": "Today's training",
  "症狀和備註": "Symptoms & notes", "今天有的症狀": "Symptoms today", "備註": "Notes", "經期": "Period",
  "今天的出血量": "Flow today", "經痛": "Cramps", "經期週期": "Cycle", "週期第幾天": "Cycle day", "預計下次來潮": "Next period expected",
  "平均週期（天）": "Average cycle (days)", "＋ 補登過往經期": "+ Add past periods",
  "照著以前的 App、行事曆或記憶，一次輸入一筆。補得越多次，預測越準。": "Enter one at a time from an old app, calendar or memory. The more you add, the better the prediction.",
  "開始日期": "Start date", "持續天數": "Days", "大致出血量": "Usual flow", "少量": "Light", "中量": "Medium", "大量": "Heavy",
  "加入這次經期": "Add this period", "已記錄的經期": "Logged periods",
  "週期和排卵日是依過去紀錄推算的估計值，僅供參考，不能用來避孕。週期經常短於 21 天或長於 35 天、經痛嚴重影響生活，或出血量大到 1–2 小時就要換衛生棉，建議就醫檢查。": "Cycle and ovulation dates are estimates from past records, for reference only — never for contraception. See a doctor if cycles are often under 21 or over 35 days, cramps disrupt daily life, or you need a new pad every 1–2 hours.",
  "刪除這天的紀錄": "Delete this day", "確定刪除這一天的睡眠、飲食和身體狀況紀錄？": "Delete this day's sleep, meals and body records?",
  "刪除": "Delete", "每週健康報告": "Weekly health report", "請 Claude 寫這週總評": "Ask Claude for this week's review",
  "AI 健康建議": "AI health advice", "按一下，Claude 會看你最近 7 天的睡眠、飲食、喝水、運動、心情、體重": "Tap and Claude looks at your last 7 days of sleep, meals, water, exercise, mood, weight",
  "和經期": " and periods", "，分成睡眠、飲食、身體狀況三部分給你建議。": ", and gives advice on sleep, meals and body.",
  "✨ 一鍵產生 AI 建議": "✨ Get AI advice", "我的目標": "My goals", "生理性別": "Sex",
  "設定後，首頁會顯示達成進度，週報和 AI 建議也會依你的目標來看。": "Once set, the home page shows your progress and the report and advice use your goals.",
  "睡眠目標（小時）": "Sleep goal (h)", "每日喝水（杯）": "Water per day (cups)", "每日蛋白質（g）": "Protein per day (g)",
  "目標體重（kg）": "Goal weight (kg)", "身高（cm）": "Height (cm)", "顯示經期追蹤": "Show cycle tracking", "儲存目標": "Save goals",
  "給醫師看的摘要": "Summary for your doctor", "把最近 3 個月的": "Turns the last 3 months of ", "經期、": "periods, ",
  "體重、睡眠、心情和症狀整理成一段文字。看": "weight, sleep, mood and symptoms into one text to show your ", "婦產科或": "gynecologist or ",
  "家醫科時，可以直接給醫生看。": "family doctor.", "🩺 產生並複製健康摘要": "🩺 Make and copy the summary",
  "資料備份": "Backup", "把全部紀錄複製起來，貼到「備忘錄」或寄給自己保存。換帳號或資料出問題時，再貼回來還原。": "Copy all records and keep them in Notes or email them to yourself. Paste them back to restore after changing accounts or a problem.",
  "📋 複製全部紀錄": "📋 Copy all records", "從備份還原": "Restore from backup", "貼上之前複製的內容": "Paste what you copied before",
  "只會補上沒有的日子，或用比較新的備份更新，不會刪掉現有的紀錄。": "Only adds missing days or newer versions; never deletes existing records.",
  "隱私與資料": "Privacy & data", "隱私權政策": "Privacy policy", "收集什麼、存在哪裡、怎麼刪除": "What is collected, where it is kept, how to delete it",
  "收集的資料": "What is collected", "：只有你自己填的紀錄（睡眠、飲食、喝水、心情、體重、身體組成、": ": only what you enter (sleep, meals, water, mood, weight, body composition, ",
  "運動、備註）和設定。不收集姓名、生日、位置或通訊錄。": "exercise, notes) and settings. No name, birthday, location or contacts.",
  "存在哪裡": "Where it is kept", "：登入 Claude 時，紀錄存在你帳號底下的私人資料區，只有你自己讀得到；用分享連結開啟時，只存在這支手機的瀏覽器裡。": ": signed in to Claude, in your account's private storage that only you can read; opened from a shared link, only in this phone's browser.",
  "送給 AI 的內容": "What is sent to AI", "：按「估算營養」、「拍照估算」、「AI 建議」、「運動建議」、「週報」時，相關的紀錄（或照片）會送給 Claude 產生結果。照片只用來估算，不會存進紀錄。": ": when you tap estimate, photo estimate, AI advice, workout advice or weekly report, the related records (or photo) are sent to Claude. Photos are only used for the estimate and are not stored.",
  "不分享、不販售": "Never shared or sold", "：資料不會給第三方，也沒有廣告或追蹤程式。": ": no third parties, no ads, no trackers.",
  "你的權利": "Your rights", "：隨時可以用「資料備份」匯出全部紀錄，或用下面的「刪除全部資料」永久刪除。": ": export everything with Backup at any time, or delete it permanently with Delete all data below.",
  "健康提醒": "Health note", "：營養、週期和建議都是估計值，不能取代醫師的意見。": ": nutrition, cycle and advice are estimates and don't replace a doctor's advice.",
  "刪除這個帳號在健康日誌裡的全部紀錄、設定、AI 建議和身體組成資料。刪除後無法復原，建議先「複製全部紀錄」備份。": "Deletes all records, settings, AI advice and body composition data of this account. It can't be undone — copy a backup first.",
  "🗑 刪除全部資料": "🗑 Delete all data", "請輸入「刪除」兩個字確認：": "Type 刪除 (\"delete\") to confirm:", "永久刪除": "Delete permanently",
  "捷徑安全碼": "Shortcut key", "只讓你自己的捷徑能記錄": "Only your own Shortcuts can log",
  "還沒設定。打開帶 #sleep、#wake、#water 的連結就會直接記錄，別人傳給你的連結也一樣。": "Not set. Opening a #sleep, #wake or #water link logs right away — including links others send you.",
  "已設定。只有帶安全碼的連結會直接記錄：": "Set. Only links with the key log right away:",
  "產生安全碼": "Make a key", "換一組安全碼": "Make a new key", "取消安全碼": "Remove the key",
  "設定後，把捷徑裡的網址換成上面這些。沒有帶安全碼的連結會先問你要不要記錄。": "Then use these URLs in your Shortcuts. Links without the key will ask before logging.",
  "錯誤紀錄": "Error log", "出問題時，複製給開發者看": "Copy it for the developer when something goes wrong", "清除紀錄": "Clear log", "目前沒有錯誤": "No errors",
  "肌力 A／B 的動作和做法": "Strength A/B exercises", "運動與健康建議": "Workout & health advice", "產生今天的運動建議": "Get today's workout advice",
  "動作進步": "Exercise progress", "最近 14 晚的睡眠": "Last 14 nights", "體重追蹤": "Weight", "目前體重（kg）": "Current weight (kg)",
  "比 7 天前": "vs 7 days ago", "比 30 天前": "vs 30 days ago", "離目標還差": "To goal", "設定目標": "Set a goal",
  "InBody 身體組成": "InBody body composition", "＋ 新增 InBody 量測": "+ Add InBody result", "📷 拍 InBody 報告": "📷 Photo of an InBody report",
  "Claude 讀出數值填進下面，確認後再加入": "Claude reads the values into the form; check them, then add", "量測日期": "Date",
  "骨骼肌重（kg）": "Skeletal muscle (kg)", "體脂肪重（kg）": "Body fat (kg)", "體脂率（%）": "Body fat (%)", "內臟脂肪等級": "Visceral fat level",
  "基礎代謝率（kcal）": "BMR (kcal)", "InBody 分數": "InBody score", "腰臀比": "Waist-hip ratio", "加入這次量測": "Add this result",
  "歷次量測": "Past results", "顯示更早的記錄": "Show older", "還沒有變更": "No changes yet", "復原": "Undo", "重試": "Retry",
  "打開選單": "Open menu", "功能選單": "Menu", "前一天": "Previous day", "日期": "Date", "後一天": "Next day",
  "貼上健康 App 的睡眠資料": "Paste Health app sleep data", "例如：做夢很多、很難入睡": "e.g. lots of dreams, hard to fall asleep",
  "少一杯": "One cup less", "多一杯": "One cup more", "例如：雞腿便當（飯半碗）、中杯無糖豆漿": "e.g. chicken rice box (half rice), unsweetened soy milk",
  "例如：脹氣、很飽": "e.g. bloated, very full", "今天發生什麼事？寫一句就好，也可以不寫": "What happened today? One line is enough — or skip it",
  "例如：吃藥、看醫生、血壓 120/80": "e.g. medicine, doctor visit, BP 120/80", "上一週": "Previous week", "下一週": "Next week",
  "健康摘要": "Health summary", "備份內容": "Backup", "把備份內容貼在這裡": "Paste the backup here", "貼上備份": "Paste backup",
  "輸入刪除確認": "Type to confirm", "帶安全碼的捷徑網址": "Shortcut URLs with the key", "過往記錄類別": "History category",
  "例如：健身房、空腹量測": "e.g. gym, measured fasting", "回到最上方": "Back to top",
  // dynamic, frequently shown
  "今天": "Today", "週日": "Sun", "週一": "Mon", "週二": "Tue", "週三": "Wed", "週四": "Thu", "週五": "Fri", "週六": "Sat",
  "很差": "Very poor", "差": "Poor", "普通": "OK", "好": "Good", "很好": "Very good",
  "很低落": "Very low", "低落": "Low", "不錯": "Fine", "很累": "Exhausted", "累": "Tired", "有精神": "Energetic", "很有活力": "Very energetic",
  "頭痛": "Headache", "胃不舒服": "Stomach upset", "腹瀉/便秘": "Diarrhea/constipation", "疲倦": "Fatigue", "肌肉痠痛": "Sore muscles",
  "過敏": "Allergy", "感冒": "Cold", "失眠": "Insomnia", "焦慮": "Anxiety",
  "編輯中，會自動儲存…": "Editing — saves automatically…", "儲存中…": "Saving…", "已自動儲存 ✓": "Saved automatically ✓",
  "儲存失敗，會自動再試一次": "Couldn't save — will retry automatically", "這天還沒有紀錄，填了就會自動儲存": "Nothing logged for this day yet — it saves as you type",
  "已和其他裝置的變更合併並儲存 ✓": "Merged with changes from your other device and saved ✓", "已復原，會自動儲存…": "Restored — saving…",
  "已同步到你的帳號": "Synced to your account", "讀取紀錄中…": "Loading records…", "只存在本機": "Stored on this device only",
  "存在這支手機": "Stored on this phone", "示範模式：資料不會儲存": "Demo mode: nothing is saved",
  "估算營養": "Estimate nutrition", "Claude 正在估算營養…": "Claude is estimating…", "🔒 手動修正的數值": "🔒 Corrected by hand",
  "儲存修改": "Save changes", "吃了什麼": "What you ate", "吃完感覺": "How you felt", "釘選到「常吃的」": "Pin to frequent meals",
  "營養（改了數字就會鎖定，之後同樣的餐點都用這組數字）": "Nutrition (changing a number locks it and reuses it for this meal)",
  "大卡": "kcal", "蛋白質 g": "Protein g", "碳水 g": "Carbs g", "脂肪 g": "Fat g",
  "還沒有記錄任何一餐，在下面加入。": "No meals yet — add one below.", "休息": "Rest", "肌力 A": "Strength A", "肌力 B": "Strength B",
  "輕鬆有氧": "Easy cardio", "散步伸展": "Walk & stretch", "已刪除全部資料": "All data deleted", "刪除中…": "Deleting…",
  "這些睡眠都已經記過了": "All of these are already logged", "長按下面的框選「貼上」，再按「匯入睡眠」": "Long-press the box below, choose Paste, then tap Import sleep", "按「我要睡了」後才能用": "Tap Going to sleep first",
  "今天的都記好了 ✓": "All logged for today ✓", "這天的都記好了 ✓": "All logged for this day ✓", "近 7 晚睡眠充足 👍": "Enough sleep over 7 nights 👍",
  "還沒有記錄，點這裡填寫": "Nothing yet — tap to fill in", "計時中": "Timing", "月經期": "Menstrual", "濾泡期": "Follicular",
  "排卵期": "Ovulation", "黃體期": "Luteal", "延遲": "Late", "喝水": "Water", "運動": "Exercise",
};

// Messages with numbers or names in them. $1… are the captured parts.
export const PATTERNS = [
  [/^還差 (\d+) 杯$/, "$1 cups to go"],
  [/^／(\d+) 杯（約 (\d+) ml）$/, "/ $1 cups (≈ $2 ml)"],
  [/^已刪除：(.+)$/, "Deleted: $1"],
  [/^已刪除小睡 (.*)$/, "Deleted nap $1"],
  [/^已刪除動作(?:：(.+))?$/, "Deleted exercise $1"],
  [/^(\d+) 小時 (\d+) 分$/, "$1 h $2 min"],
  [/^小時（(\d+) 小時 (\d+) 分）$/, "h ($1 h $2 min)"],
  [/^約 (\d+) 大卡 · 蛋白質 (\d+)g · 碳水 (\d+)g · 脂肪 (\d+)g$/, "≈ $1 kcal · protein $2 g · carbs $3 g · fat $4 g"],
  [/^已匯入 (\d+) 晚睡眠(?:、(\d+) 段小睡)? ✓$/, (m) => "Imported " + m[1] + " nights" + (m[2] ? ", " + m[2] + " naps" : "") + " ✓"],
  [/^這個連結要幫你記錄「(.+)」，但沒有帶你的捷徑安全碼。要記錄嗎？$/, "This link wants to log \"$1\" but doesn't carry your Shortcut key. Log it?"],
  [/^剛剛已經記過「(.+)」了$/, "\"$1\" was just logged"],
  [/^確定還原 (\d+) 天？$/, "Restore $1 days?"],
  [/^已還原 (\d+) 天(.*)$/, "Restored $1 days$2"],
  [/^連續 3 晚睡不到 5 小時（(.+) 小時），今晚試著早點休息$/, "Under 5 h sleep 3 nights in a row ($1 h) — try an early night"],
  // home tiles and summaries (parts joined with ・ are translated one by one, see translateText)
  [/^([\d.]+)／([\d.]+) 小時( ✓)?$/, "$1 / $2 h$3"],
  [/^([\d.]+) 小時$/, "$1 h"],
  [/^(\d+) 餐$/, "$1 meals"],
  [/^約 (\d+) 大卡$/, "≈ $1 kcal"],
  [/^蛋白質 ([\d.]+) g$/, "protein $1 g"],
  [/^蛋白質 ([\d.]+)／([\d.]+) g( ✓)?$/, "Protein $1 / $2 g$3"],
  [/^喝水 (\d+)／(\d+) 杯$/, "Water $1 / $2 cups"],
  [/^心情(很低落|低落|普通|不錯|很好)$/, "Mood: $1"],
  [/^精神(很累|累|普通|有精神|很有活力)$/, "Energy: $1"],
  [/^經期：週期第 (\d+) 天$/, "Cycle day $1"],
  [/^🔥 已連續記錄 (\d+) 天$/, "🔥 $1-day logging streak"],
  [/^近 7 晚睡眠負債：少睡 ([\d.]+) 小時$/, "Sleep debt over 7 nights: $1 h short"],
  [/^運動 (\d+) 分$/, "Exercise $1 min"],
  [/^小睡 (\d+) 分$/, "Nap $1 min"],
  [/^(今天|這天)還沒記：(.+)$/, (m) => (m[1] === "今天" ? "Not logged today: " : "Not logged this day: ") + m[2].split("、").map((x) => EN[x] || x).join(", ")],
  [/^體重 (\d+) 天內(增加|減少) ([\d.]+) kg（([\d.]+)%），比一般波動大，留意飲食、水分和身體狀況$/, (m) => "Weight " + (m[2] === "增加" ? "up" : "down") + " " + m[3] + " kg (" + m[4] + "%) in " + m[1] + " days — more than usual; watch meals, fluids and how you feel"],
];

export function translateText(s, lang) {
  if (lang !== "en" || !s) return null;
  const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0], t = s.trim();
  if (!t) return null;
  if (Object.prototype.hasOwnProperty.call(EN, t)) return lead + EN[t] + trail;
  for (const [re, to] of PATTERNS) {
    const m = t.match(re);
    // A captured part that is itself a UI string (a meal type, a button name) is translated too.
    if (m) return lead + (typeof to === "function" ? to(m) : to.replace(/\$(\d)/g, (_, i) => m[+i] == null ? "" : EN[m[+i]] || m[+i])) + trail;
  }
  // "a・b・c" built from several parts: translate the parts that have a translation.
  if (t.includes("・")) {
    const parts = t.split("・"), tr = parts.map((x) => translateText(x, lang));
    if (tr.some((x) => x != null)) return lead + parts.map((x, i) => tr[i] != null ? tr[i].trim() : x).join(" · ") + trail;
  }
  return null;
}

// Appended to AI prompts so Claude answers in the interface language.
export const aiLangNote = (lang) => lang === "en" ? "\n\nWrite every text value of your answer in English (keep the JSON keys as specified)." : "";
