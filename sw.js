// Service worker for the self-hosted copy (GitHub Pages etc.): the app opens offline, and updates arrive on the
// next visit. Not used inside claude.ai, whose sandbox refuses service workers. Bump VERSION when files change.
const VERSION = "v35";
// One missing file fails the whole install, so list only real files (no "./"; a navigation offline gets index.html).
// Not listed: js/firebase/ and js/vendor/firebase/ (~700 KB, only with a Firebase project); the fetch handler below
// keeps a copy the first time they load, so a signed-in app opens offline after that.
const CACHE = "health-journal-" + VERSION;
const FILES = [
  "index.html", "css/app.css", "js/guard.js", "js/firebase-config.js", "js/signin.js", "js/remind.js", "js/healthconnect.js", "js/terms.js", "delete-account.html", "js/standalone/delete-account.js", "js/lib/account.js", "js/lib/foods.js", "js/lib/workouts.js", "js/lib/trial.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png",
  "js/ai.js", "js/boot.js", "js/core.js", "js/cycle.js", "js/day.js", "js/food.js", "js/photos.js", "js/lib/notebook.js", "js/health.js", "js/intro.js", "js/launcher.js", "js/lock.js", "js/lib/vault.js", "js/lib/csv.js", "js/lib/collection.js", "js/lib/cycle.js", "js/lib/date.js", "js/lib/daymap.js", "js/lib/demo.js", "js/lib/healthimport.js", "js/lib/i18n.js", "js/lib/index.js", "js/lib/merge.js", "js/lib/migrate.js", "js/lib/stats.js", "js/lib/sync.js", "js/lib/validate.js", "js/pages.js", "js/report.js", "js/workout.js"
];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("health-journal-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first (so a deploy shows up at once), but give up waiting after 3 s on a slow network and answer from the
// cache; the late network answer still refreshes the cache. Not stale-while-revalidate: that could pair a new
// index.html with old scripts right after a deploy. Only this site's own GET requests.
const WAIT_MS = 3000;
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  const fromCache = () => caches.match(req, { ignoreSearch: true }).then((r) => r || (req.mode === "navigate" ? caches.match("index.html") : undefined));
  const net = fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  });
  const slow = new Promise((ok) => setTimeout(ok, WAIT_MS)).then(fromCache);
  e.respondWith(Promise.race([net.catch(fromCache), slow.then((r) => r || net)])
    .then((r) => r || net).catch(() => Response.error()));
});
