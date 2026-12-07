/* Counts visits for the owner's dashboard (Home page). It stores only totals per day, never names or personal details. */
(function () {
  "use strict";
  var cfg = window.GP_FIREBASE, queue = [], db = null, writes = 0;
  window.GP_TRACK = function (field) { queue.push(field); flush(); };
  if (!cfg || !cfg.apiKey || String(cfg.apiKey).indexOf("PASTE") === 0) return;
  try { if (localStorage.getItem("gp_noTrack") === "1") { window.GP_TRACK = function () {}; return; } } catch (e) {}

  function today() { return new Date().toISOString().slice(0, 10); }
  function write(fields) {
    if (!db || !fields.length || writes >= 30) return; writes++;
    var d = today(), o = { day: d }, inc = firebase.firestore.FieldValue.increment(1);
    fields.forEach(function (f) { o[f] = inc; });
    db.collection("stats").doc(d).set(o, { merge: true }).catch(function () {});
  }
  function flush() { if (!db) return; var f = queue.splice(0, queue.length); f.forEach(function (x) { write([x]); }); }
  function source() {
    var r = document.referrer || ""; if (!r) return "s_direct";
    var h; try { h = new URL(r).hostname.replace(/^www\./, ""); } catch (e) { return "s_direct"; }
    if (h === location.hostname) return "s_direct";
    if (/(^|\.)(google|bing|yahoo|duckduckgo|baidu|yandex|ecosia)\./.test(h) || /^search\.brave\./.test(h)) return "s_search";
    if (/(facebook|fb\.com|instagram|whatsapp|wa\.me|tiktok|t\.co|twitter|x\.com|youtube|linkedin|snapchat|telegram)/.test(h)) return "s_social";
    return "s_other";
  }
  function visit() {
    var f = [], ss = null;
    try { ss = sessionStorage.getItem("gp_s"); } catch (e) {}
    if (!ss) {
      try { sessionStorage.setItem("gp_s", "1"); } catch (e) {}
      f.push("visits", source(), /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "d_mobile" : "d_desktop");
      var u = null; try { u = localStorage.getItem("gp_u"); } catch (e) {}
      if (u !== today()) { f.push("visitors"); try { localStorage.setItem("gp_u", today()); } catch (e) {} }
    }
    write(f);
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]"); if (!a) return;
    var h = a.getAttribute("href") || "";
    if (h.indexOf("tel:") === 0) window.GP_TRACK("a_call");
    else if (h.indexOf("wa.me/") > -1 && !a.closest(".legal")) window.GP_TRACK("a_wa");
  }, true);

  var n = 0, iv = setInterval(function () {
    n++;
    if (window.firebase && firebase.apps && firebase.apps.length) { clearInterval(iv); db = firebase.firestore(); visit(); flush(); }
    else if (n > 60) clearInterval(iv);
  }, 250);
})();
