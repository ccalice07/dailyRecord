// Runs every check in this folder: node tests/run.js [name ...]
// A check fails if it exits non-zero, prints page errors / exceptions, or runs over 150 s.
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const dir = __dirname, out = path.join(dir, 'out');
fs.mkdirSync(out, { recursive: true });
const want = process.argv.slice(2);
const all = fs.readdirSync(dir).filter((f) => f.endsWith('.test.js')).map((f) => f.replace('.test.js', ''));
const list = want.length ? all.filter((n) => want.includes(n)) : all;
let bad = 0;
for (const n of list) {
  let text = '', ok = true;
  try { text = execFileSync(process.execPath, [path.join(dir, n + '.test.js')], { cwd: out, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 150000 }); }
  catch (e) { ok = false; text = (e.stdout || '') + (e.stderr || '') + (e.signal === 'SIGTERM' ? '\nFAIL timed out after 150 s' : ''); }
  if (/errs:? \[ '|errors:? \[ '|Error:|FAIL/.test(text)) ok = false;
  console.log((ok ? 'ok   ' : 'FAIL ') + n);
  if (!ok) { bad++; console.log(text.split('\n').map((l) => '     ' + l).join('\n')); }
  else if (process.env.VERBOSE) console.log(text);
}
console.log(bad ? bad + ' failed' : 'all ' + list.length + ' passed');
process.exit(bad ? 1 : 0);
