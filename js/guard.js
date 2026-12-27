// 健康日誌 — startup guard. A plain, blocking, ES5 script (it must run in browsers that can't run the app):
// if a script fails before js/boot.js finishes wiring the page, or there are no ES modules, show #fatal with
// what to do instead of a page whose buttons silently do nothing. boot.js sets window.__appReady.
// It also sets the Content-Security-Policy for the self-hosted copy (GitHub Pages, the home-screen app):
// a <meta> CSP added by script applies to everything loaded after it, i.e. all of the app's scripts. Not inside
// a frame (claude.ai): that host has its own policy and injects its own runtime, which this one could block.
(function () {
  var shown = false;
  function fail(why) {
    if (window.__appReady || shown) return; shown = true;
    var f = document.getElementById("fatal"); if (!f) return;
    f.hidden = false; document.getElementById("fatal-why").textContent = "技術資訊：" + why + "｜" + navigator.userAgent;
  }
  window.addEventListener("error", function (e) { fail(e.message || "script error"); });
  window.addEventListener("load", function () { setTimeout(function () { fail("啟動逾時"); }, 4000); });
  window.__bootFail = fail;
  if (!("noModule" in document.createElement("script"))) fail("不支援 ES modules");

  var framed = true;
  try { framed = window.top !== window.self; } catch (e) { /* cross-origin parent: framed */ }
  if (!framed) {
    var m = document.createElement("meta");
    m.httpEquiv = "Content-Security-Policy";
    // style-src keeps 'unsafe-inline' for the few style="" attributes in index.html; no inline script remains.
    // With a Firebase project (js/firebase-config.js): its sign-in and database hosts, and Google's sign-in window.
    var fb = window.healthJournalFirebase, auth = fb && /^[a-z0-9.-]+$/i.test(fb.authDomain || "") ? " https://" + fb.authDomain : "";
    var g = fb ? " https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com" : "";
    m.content = "default-src 'self'; script-src 'self'" + (fb ? " https://apis.google.com" : "") +
      "; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:" + (fb ? " https://lh3.googleusercontent.com" : "") +
      "; connect-src 'self'" + g + "; frame-src 'self'" + auth + "; object-src 'none'; base-uri 'self'; form-action 'none'";
    document.head.appendChild(m);
  }
})();
