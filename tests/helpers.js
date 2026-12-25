// Shared setup for the Playwright checks in this folder.
// page(): writes tests/.page.html, a copy of index.html with a doctype, viewport and a
// <base> pointing at the repo root so css/ and js/ load from file://. Returns its URL.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
exports.ROOT = ROOT;
exports.page = () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const out = path.join(__dirname, '.page.html');
  fs.writeFileSync(out, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="file://' + ROOT + '/"></head><body>' + html + '</body></html>');
  return 'file://' + out;
};
// menuGo(p, page): with the ☰ menu open, tap a menu item, expanding 回顧與建議 first if the item is inside it.
exports.menuGo = async (p, pg) => {
  const sel = '#menu [data-go="' + pg + '"]';
  if (!(await p.isVisible(sel))) { const head = p.locator('#menu .mgroup:has([data-go="' + pg + '"]) .mg-head'); if (await head.count()) await head.click(); }
  await p.click(sel);
};
