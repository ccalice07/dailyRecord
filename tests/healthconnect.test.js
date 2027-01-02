// Health Connect sleep import (js/healthconnect.js) with a fake Android app: window.Capacitor says "android" and
// registerPlugin("HealthSleep") returns a stand-in for HealthSleepPlugin.kt. Connect → permission → import;
// empty days are filled, a day typed by hand stays as it is, naps are added; the app start imports again (at most
// hourly when it comes back to the front); without the app the box is not there.
const { chromium } = require('playwright');
const H = require('./helpers');
const { check, ready } = H;
const at = (d, h, m) => new Date(2026, 11, d, h, m).toISOString();
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.clock.install({ time: new Date('2026-12-31T09:00:00') });
  const sessions = [
    { start: at(29, 23, 30), end: at(30, 2, 0) }, { start: at(30, 2, 20), end: at(30, 7, 10) }, // one night, an awake gap
    { start: at(30, 14, 0), end: at(30, 14, 40) }, // a nap
    { start: at(30, 23, 50), end: at(31, 6, 40) }, // last night: typed by hand already, must stay
  ];
  await ctx.addInitScript((sessions) => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('dailyRecord.day.2026-12-31', JSON.stringify({ date: '2026-12-31', updatedAt: '2026-12-31T00:00:00Z', sleep: { bed: '00:30', wake: '07:30' } }));
      localStorage.setItem('hcFake', JSON.stringify({ available: 'ok', granted: false }));
    }
    const fake = () => JSON.parse(localStorage.getItem('hcFake'));
    window.__hc = { reads: 0, requests: 0 };
    const plugin = {
      status: async () => ({ available: fake().available, granted: fake().granted }),
      request: async () => { window.__hc.requests++; const f = fake(); f.granted = true; localStorage.setItem('hcFake', JSON.stringify(f)); return { granted: true }; },
      read: async () => { window.__hc.reads++; if (!fake().granted) throw Object.assign(new Error('no'), { code: 'not_granted' }); return { sessions }; },
      openSettings: async () => { window.__hc.opened = true; },
      launchReason: async () => ({ reason: '' }),
      addListener: () => ({ remove() {} }),
    };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', registerPlugin: (n) => n === 'HealthSleep' ? plugin : new Proxy({}, { get: () => async () => ({}) }) };
  }, sessions);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
  await p.goto(H.page()); await ready(p); await p.evaluate(() => show('sleep')); await p.waitForTimeout(300);
  check(await p.isVisible('#hc') && await p.isHidden('#hk'), 'Android app: Health Connect box, no Apple 健康 box');
  check(await p.isVisible('#hc-connect') && (await p.innerText('#hc-state')).includes('還沒連接') && await p.evaluate(() => window.__hc.reads) === 0, 'not connected: nothing read yet');
  await p.click('#hc-connect'); await p.waitForFunction(() => window.__hc.reads === 1); await p.waitForTimeout(400);
  check(await p.evaluate(() => window.__hc.requests) === 1, 'connect asks for the permission');
  check((await p.innerText('#hc-msg')).includes('已匯入 1 晚睡眠、1 段小睡'), 'imported: ' + await p.innerText('#hc-msg'));
  const day = (k) => p.evaluate((k) => JSON.parse(localStorage.getItem('dailyRecord.day.' + k) || 'null'), k);
  const d30 = await day('2026-12-30'), d31 = await day('2026-12-31');
  check(d30.sleep.bed === '23:30' && d30.sleep.wake === '07:10' && d30.sleep.naps.length === 1 && d30.sleep.naps[0].start === '14:00', 'empty day filled: night and nap');
  check(d31.sleep.bed === '00:30' && d31.sleep.wake === '07:30', 'a day typed by hand stays as it is');
  check(await p.isVisible('#hc-now') && await p.isHidden('#hc-connect') && (await p.innerText('#hc-state')).includes('已連接'), 'connected: 立即匯入 and the state');
  await p.click('#hc-now'); await p.waitForFunction(() => window.__hc.reads === 2); await p.waitForTimeout(300);
  check((await p.innerText('#hc-msg')).includes('都已經記過了'), 'again: nothing new');
  // next start: imports by itself
  await p.reload(); await ready(p); await p.waitForFunction(() => window.__hc.reads === 1, null, { timeout: 5000 }).then(() => check(true, 'app start imports by itself'), () => check(false, 'app start imports by itself'));
  // coming back to the front within the hour: no read
  await p.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(300);
  check(await p.evaluate(() => window.__hc.reads) === 1, 'back to the front within the hour: not read again');
  await ctx.clock.fastForward('01:05:00');
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(400);
  check(await p.evaluate(() => window.__hc.reads) === 2, 'after an hour: read again');
  // permission taken away in Health Connect
  await p.evaluate(() => { localStorage.setItem('hcFake', JSON.stringify({ available: 'ok', granted: false })); });
  await p.reload(); await ready(p); await p.evaluate(() => show('sleep')); await p.waitForTimeout(400);
  check(await p.isVisible('#hc-connect') && (await p.innerText('#hc-state')).includes('權限被關掉'), 'permission gone: asks to connect again');
  // Health Connect missing
  await p.evaluate(() => { localStorage.setItem('hcFake', JSON.stringify({ available: 'none', granted: false })); });
  await p.reload(); await ready(p); await p.evaluate(() => show('sleep')); await p.waitForTimeout(300);
  check((await p.innerText('#hc-connect')) === '安裝 Health Connect' && await p.isHidden('#hc-settings'), 'no Health Connect: offers to install');
  await p.click('#hc-connect'); await p.waitForTimeout(100);
  check(await p.evaluate(() => window.__hc.opened === true), 'install opens the store page');
  await p.evaluate(() => { localStorage.setItem('hcFake', JSON.stringify({ available: 'update', granted: false })); });
  await p.reload(); await ready(p); await p.evaluate(() => show('sleep')); await p.waitForTimeout(300);
  check((await p.innerText('#hc-connect')) === '更新 Health Connect', 'old Health Connect: offers to update');
  await p.screenshot({ path: 'healthconnect.png' });
  check(!errs.length, 'no page errors ' + errs.join(' | '));
  await ctx.close();
  // not the Android app
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 } }); const p2 = await c2.newPage();
  await p2.route('**/*', (r) => H.local(r.request().url()) ? r.continue() : r.abort());
  await p2.goto(H.page()); await ready(p2); await p2.evaluate(() => show('sleep'));
  check(await p2.isHidden('#hc') && !(await p2.isHidden('#hk')), 'web: no Health Connect box, Apple 健康 box stays');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
