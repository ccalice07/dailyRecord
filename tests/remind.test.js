// 每日提醒 (Android app only): hidden on the web; in the app, turning one on asks for permission and
// schedules it; refusing turns the switch back; the 記錄 reminder skips today once a meal is logged.
const { chromium } = require('playwright');
const H = require('./helpers');
const { check } = H;
(async () => {
  const b = await chromium.launch();
  const open = async (native, grant = 'granted') => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(([native, grant]) => {
      window.__testSkipIntro = true;
      if (!native) return;
      const calls = window.__rm = { scheduled: [], cancelled: 0, asked: 0 };
      const plugin = {
        checkPermissions: async () => ({ display: calls.asked && grant === 'granted' ? 'granted' : 'prompt' }),
        requestPermissions: async () => { calls.asked++; return { display: grant }; },
        cancel: async () => { calls.cancelled++; calls.scheduled = []; },
        schedule: async ({ notifications }) => { calls.scheduled = notifications.map((n) => ({ ...n, schedule: { ...n.schedule, at: n.schedule.at && n.schedule.at.toISOString() } })); return { notifications }; },
      };
      window.Capacitor = { isNativePlatform: () => true, registerPlugin: (n) => n === 'LocalNotifications' ? plugin : {} };
    }, [native, grant]);
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
    await p.goto(H.page({ noai: true })); await H.ready(p);
    await p.evaluate(() => show('set')); await p.waitForTimeout(150);
    return { ctx, p };
  };
  const rm = (p) => p.evaluate(() => window.__rm);

  { const { ctx, p } = await open(false);
    check(await p.isHidden('#remind-card'), 'web: no reminder settings');
    check(p.errs.length === 0, 'web: no page errors ' + p.errs.join(' | ')); await ctx.close(); }

  { const { ctx, p } = await open(true);
    check(await p.isVisible('#remind-card'), 'app: reminder settings shown');
    await p.locator('#remind-card').evaluate((el) => el.scrollIntoView({ block: 'center' })); await p.locator('#remind-card').screenshot({ path: 'remind-card.png' });
    await p.check('#rm-bed-on'); await p.waitForTimeout(150);
    let r = await rm(p);
    check(r.asked === 1, 'turning one on asks for permission');
    check(r.scheduled.length === 1 && r.scheduled[0].schedule.on.hour === 23 && r.scheduled[0].schedule.on.minute === 0, 'bedtime at 23:00 daily');
    await p.fill('#rm-bed-t', '22:30'); await p.dispatchEvent('#rm-bed-t', 'change'); await p.waitForTimeout(150);
    r = await rm(p); check(r.scheduled[0].schedule.on.hour === 22 && r.scheduled[0].schedule.on.minute === 30, 'changing the time reschedules');
    await p.check('#rm-water-on'); await p.waitForTimeout(150);
    r = await rm(p); check(r.scheduled.length === 4 && r.asked === 1, 'water adds 3 more (no second permission prompt)');
    check((await p.textContent('#rm-msg')).includes('已設定'), 'says 已設定提醒');
    // 記錄 reminder: no meal yet and before the time → today; after a meal → tomorrow
    await p.fill('#rm-log-t', '23:59'); await p.check('#rm-log-on'); await p.waitForTimeout(150);
    const logAt = async () => new Date((await rm(p)).scheduled.find((n) => n.id === 121).schedule.at);
    const today = new Date(); const d1 = await logAt();
    check(d1.getDate() === today.getDate() && d1.getHours() === 23 && d1.getMinutes() === 59, 'log reminder tonight when nothing is logged: ' + d1);
    await p.evaluate(() => show('food')); await p.fill('#m-food', '白飯'); await p.click('#m-add'); await H.waitSaved(p);
    await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForTimeout(150);
    const d2 = await logAt(); const tm = new Date(today); tm.setDate(tm.getDate() + 1);
    check(d2.getDate() === tm.getDate(), 'after logging a meal it moves to tomorrow: ' + d2);
    await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); });
    await p.reload(); await H.ready(p); await p.evaluate(() => show('set'));
    check(await p.isChecked('#rm-bed-on') && await p.inputValue('#rm-bed-t') === '22:30' && await p.isChecked('#rm-water-on'), 'settings kept after reopening');
    await p.uncheck('#rm-bed-on'); await p.uncheck('#rm-water-on'); await p.uncheck('#rm-log-on'); await p.waitForTimeout(150);
    check((await rm(p)).scheduled.length === 0 && (await p.textContent('#rm-msg')).includes('關閉'), 'all off cancels everything');
    check(p.errs.length === 0, 'app: no page errors ' + p.errs.join(' | ')); await ctx.close(); }

  { const { ctx, p } = await open(true, 'denied');
    await p.click('#rm-bed-on'); await p.waitForTimeout(150);
    check(!(await p.isChecked('#rm-bed-on')) && (await p.textContent('#rm-msg')).includes('通知權限'), 'refused permission: switch goes back off');
    check((await rm(p)).scheduled.length === 0, 'refused permission: nothing scheduled');
    await ctx.close(); }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
