// PIN lock (js/lock.js): records encrypted at rest, a lock screen before anything loads, wrong PIN refused,
// edits stay encrypted, turning it off restores plain values, 忘記 PIN wipes and starts over. Also the
// 複製錯誤紀錄 button.
const { chromium } = require('playwright');
const { page, check, local, ready, waitSaved } = require('./helpers');
(async () => {
  const PAGE = page(); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: require('./helpers').ORIGIN });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ').replace(/\s+/g, ' ')));
  await p.route('**/*', (r) => local(r.request().url()) ? r.continue() : r.abort());
  const raw = () => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('dailyRecord.day.') || k.startsWith('dailyRecord._')).map((k) => [k, localStorage.getItem(k)])));
  const today = () => p.evaluate(() => 'dailyRecord.day.' + ymd(new Date()));
  await p.goto(PAGE); await ready(p);
  await require('./helpers').menuGo(p, 'body'); await p.fill('#weight', '43.2'); await waitSaved(p);
  await p.click('#tabbar [data-go="set"]');
  await require('./helpers').openData(p); 
  check(await p.isVisible('#lockset') && (await p.textContent('#lockset-state')) === '未開啟', 'local mode: PIN lock offered, off');
  await p.click('#lockset-on'); await p.fill('#lockset-pin', '2468'); await p.fill('#lockset-pin2', '2468');
  await p.click('#lockset-save');
  check((await p.textContent('#lockset-msg')).includes('勾選'), 'must tick 我知道忘記 PIN 就無法復原');
  await p.check('#lockset-ok'); await p.fill('#lockset-pin2', '2469'); await p.click('#lockset-save');
  check((await p.textContent('#lockset-msg')).includes('不一樣'), 'mismatched PINs refused');
  await p.fill('#lockset-pin2', '2468'); await p.click('#lockset-save');
  await p.waitForFunction(() => document.getElementById('lockset-msg').textContent.includes('已開啟'));
  let r = await raw(), day = r[await today()];
  check(day && day.startsWith('enc1:') && !day.includes('43.2'), 'day stored encrypted');
  check(r['dailyRecord._vault'] && Object.entries(r).filter(([k]) => k !== 'dailyRecord._vault').every(([, v]) => v.startsWith('enc1:')), 'every record key encrypted: ' + Object.keys(r).join(','));

  await p.reload(); await p.waitForTimeout(500);
  check(await p.isVisible('#lock') && (await p.textContent('#h-body-big')) === '—', 'reload: lock screen, nothing loaded');
  await p.fill('#lock-pin', '1111'); await p.click('#lock-go');
  await p.waitForFunction(() => document.getElementById('lock-msg').textContent.includes('PIN 不對'));
  check(await p.isVisible('#lock'), 'wrong PIN refused');
  await p.fill('#lock-pin', '2468'); await p.press('#lock-pin', 'Enter'); await ready(p);
  check(await p.isHidden('#lock'), 'right PIN unlocks');
  await require('./helpers').menuGo(p, 'body');
  check(await p.inputValue('#weight') === '43.2', 'records readable after unlock');
  await p.fill('#weight', '43.8'); await waitSaved(p); await p.evaluate(() => lockFlush());
  day = (await raw())[await today()];
  check(day.startsWith('enc1:') && !day.includes('43.8'), 'edit saved encrypted');
  await p.reload(); await p.fill('#lock-pin', '2468'); await p.click('#lock-go'); await ready(p);
  await require('./helpers').menuGo(p, 'body');
  check(await p.inputValue('#weight') === '43.8', 'edit survives reload');

  // 複製錯誤紀錄
  await p.click('#tabbar [data-go="set"]'); await p.evaluate(() => { document.getElementById('datamgmt').open = true; reportError('testWhere', new Error('boom')); });
  await p.evaluate(() => { document.getElementById('errlog').open = true; }); await p.click('#errlog-copy');
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  let rep = null; try { rep = JSON.parse(clip); } catch (e) { /* not JSON */ }
  check(rep && rep.app === 'health-journal' && rep.errors.some((x) => x.where === 'testWhere') && !clip.includes('43.8'), 'error report copied, no records in it');

  // turn off: plain again, no lock on reload
  await p.click('#lockset-off'); await p.waitForFunction(() => document.getElementById('lockset-msg').textContent.includes('已關閉'));
  r = await raw();
  check(!r['dailyRecord._vault'] && JSON.parse(r[await today()]).health.weight === 43.8, 'turned off: plain values back');
  await p.reload(); await ready(p);
  check(await p.isHidden('#lock'), 'no lock screen after turning off');

  // 忘記 PIN: wipe and start over
  await p.click('#tabbar [data-go="set"]'); await require('./helpers').openData(p); await p.click('#lockset-on');
  await p.fill('#lockset-pin', '9999'); await p.fill('#lockset-pin2', '9999'); await p.check('#lockset-ok'); await p.click('#lockset-save');
  await p.waitForFunction(() => document.getElementById('lockset-msg').textContent.includes('已開啟'));
  await p.reload(); await p.click('#lock-forgot'); await p.fill('#lock-word', '刪除'); await p.click('#lock-wipe');
  await ready(p);
  r = await raw();
  const left = Object.keys(r).filter((k) => k !== 'dailyRecord._schema'); // a fresh start writes _schema again
  check(await p.isHidden('#lock') && !left.length && Object.values(r).every((v) => !v.startsWith('enc1:')), 'forgot PIN: records and lock removed, app starts fresh ' + left);
  check(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close();
})();
