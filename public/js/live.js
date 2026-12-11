/* Loads content from the academy dashboard (Firebase) when it is set up.
   If the config is not filled in, or Firebase cannot be reached, the page keeps its built-in content. */
(function () {
  "use strict";
  var cfg = window.GP_FIREBASE;
  if (!cfg || !cfg.apiKey || String(cfg.apiKey).indexOf("PASTE") === 0) return;

  var V = "10.14.1", base = "https://www.gstatic.com/firebasejs/" + V + "/";
  function load(src) {
    return new Promise(function (ok, fail) {
      var s = document.createElement("script"); s.src = base + src; s.onload = ok; s.onerror = fail; document.head.appendChild(s);
    });
  }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmtPhone(n) { n = String(n).replace(/\D/g, ""); return n.length === 10 ? n.slice(0, 4) + " " + n.slice(4, 7) + " " + n.slice(7) : n; }
  function intl(n) { n = String(n).replace(/\D/g, ""); return n.length === 10 ? "233" + n.slice(1) : n; }
  function money(n) { return "GHS " + Number(n).toLocaleString("en-US"); }

  var DEF = { phone1: "0553111634", phone2: "0544959181", address: "Bankyease, around Logos Town Junction, Takoradi", hours: "Monday to Friday · Weekend classes after church" };

  function replaceText(from, to) {
    if (!from || !to || from === to) return;
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { var p = n.parentNode.nodeName; return (p === "SCRIPT" || p === "STYLE") ? NodeFilter.FILTER_REJECT : (n.nodeValue.indexOf(from) > -1 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT); }
    }), list = [], n;
    while ((n = w.nextNode())) list.push(n);
    list.forEach(function (t) { t.nodeValue = t.nodeValue.split(from).join(to); });
  }

  function applySettings(s) {
    if (!s) return;
    window.GP_CFG = { phone1: s.phone1, phone2: s.phone2, whatsapp: s.whatsapp, email: s.email, address: s.address, hours: s.hours };
    Object.keys(window.GP_CFG).forEach(function (k) { if (!window.GP_CFG[k]) delete window.GP_CFG[k]; });
    ["phone1", "phone2"].forEach(function (k) {
      var nv = s[k]; if (!nv) return;
      var oldIntl = intl(DEF[k]), newIntl = intl(nv);
      document.querySelectorAll('a[href^="tel:"]').forEach(function (a) {
        if (a.getAttribute("href") === "tel:+" + oldIntl) a.setAttribute("href", "tel:+" + newIntl);
      });
      replaceText(fmtPhone(DEF[k]), fmtPhone(nv));
    });
    if (s.whatsapp) {
      var wa = intl(s.whatsapp); window.GP_WA = wa;
      document.querySelectorAll('a[href*="wa.me/"]').forEach(function (a) { if (a.closest(".legal")) return; a.href = a.href.replace(/wa\.me\/\d+/, "wa.me/" + wa); });
      document.querySelectorAll("[data-wa-text]").forEach(function (a) { a.textContent = fmtPhone(s.whatsapp); });
    }
    if (s.email) document.querySelectorAll("[data-email]").forEach(function (a) { a.textContent = s.email; a.href = "mailto:" + s.email; });
    if (s.address) replaceText(DEF.address, s.address);
    if (s.hours) { replaceText(DEF.hours, s.hours); document.querySelectorAll("[data-hours]").forEach(function (e) { e.textContent = s.hours; }); }
    showNotice(s);
    if (s.mapUrl && /^https:\/\//.test(s.mapUrl)) { var dr = document.getElementById("dir"); if (dr) dr.href = s.mapUrl; }
    var pay = document.getElementById("pay"), pt = document.getElementById("pay-t");
    if (pay && pt && s.momoNumber) {
      pt.textContent = (s.momoName ? s.momoName + "\n" : "") + fmtPhone(s.momoNumber) + (s.payNote ? "\n" + s.payNote : "");
      pay.hidden = false;
    }
    if (s.fees) {
      document.querySelectorAll("[data-fee]").forEach(function (el) {
        var v = s.fees[el.getAttribute("data-fee")]; if (v === undefined || v === "" || v === null) return;
        var t = money(v), first = el.firstChild;
        if (first && first.nodeType === 3) first.nodeValue = t; else el.insertBefore(document.createTextNode(t), el.firstChild);
      });
    }
  }

  function showNotice(s) {
    var box = document.getElementById("notice"), t = document.getElementById("notice-t"), x = document.getElementById("notice-x");
    if (!box || !t) return;
    var msg = s.notice && s.noticeOn !== false ? String(s.notice).trim() : "";
    var seen = ""; try { seen = sessionStorage.getItem("gp_notice") || ""; } catch (e) {}
    if (!msg || seen === msg) { box.hidden = true; return; }
    t.textContent = msg; box.hidden = false;
    if (x) x.onclick = function () { box.hidden = true; try { sessionStorage.setItem("gp_notice", msg); } catch (e) {} };
  }

  function showReviews(list) {
    var sec = document.getElementById("reviews"), box = document.getElementById("revs");
    if (!sec || !box) return;
    list = (list || []).filter(function (r) { return r && r.t; });
    if (!list.length) { sec.hidden = true; return; }
    box.innerHTML = list.slice(0, 6).map(function (r) {
      return '<figure class="rev"><blockquote>&ldquo;' + esc(r.t) + '&rdquo;</blockquote><figcaption>' + esc(r.n || "Student") + (r.c ? '<span>' + esc(r.c) + '</span>' : "") + '</figcaption></figure>';
    }).join("");
    sec.hidden = false;
  }

  function showFaq(list) {
    var box = document.querySelector("#faq .faq");
    list = (list || []).filter(function (x) { return x && x.q && x.a; });
    if (!box || !list.length) return;
    box.innerHTML = list.map(function (x, i) {
      return "<details" + (i === 0 ? " open" : "") + "><summary>" + esc(x.q) + "</summary><p>" + esc(x.a) + "</p></details>";
    }).join("");
    // keep Google's FAQ data the same as the FAQ the dashboard shows
    var ld = document.getElementById("faq-ld");
    if (ld) ld.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: list.map(function (x) {
      return { "@type": "Question", name: String(x.q), acceptedAnswer: { "@type": "Answer", text: String(x.a) } };
    }) }).replace(/</g, "\\u003c");
  }

  function showInstructors(list) {
    var sec = document.getElementById("instructors"), team = document.getElementById("team"), nav = document.getElementById("nav-instr");
    if (!sec || !team) return;
    if (!list.length) { team.hidden = true; return; }
    team.innerHTML = list.map(function (p) {
      var ph = p.photo ? '<img src="' + p.photo + '" alt="' + esc(p.name) + '" loading="lazy">' : '<svg class="ico" aria-hidden="true"><use href="#i-wheel"/></svg>';
      return '<figure class="member"><div class="ph has">' + ph + '</div><figcaption><b>' + esc(p.name) + '</b><span>' + esc(p.role || "") + '</span></figcaption></figure>';
    }).join("");
    team.hidden = false; team.style.marginTop = "34px";
  }

  function addPhotos(db) {
    var grid = document.getElementById("ggrid"); if (!grid) return;
    var done = false;
    function go() {
      if (done) return; done = true;
      db.collection("photos").orderBy("createdAt", "desc").limit(36).get().then(function (q) {
        var html = "";
        q.forEach(function (d) {
          var p = d.data(); if (!p.data) return;
          var cap = p.caption || "Gracious Pearl Driving Academy";
          html += '<figure data-c="' + esc(p.category || "field") + '"><img src="' + p.data + '" alt="' + esc(cap) + '" loading="lazy"><figcaption>' + esc(cap) + '</figcaption></figure>';
        });
        if (html) grid.insertAdjacentHTML("afterbegin", html);
      }).catch(function () {});
    }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); go(); } }, { rootMargin: "600px" });
      io.observe(grid);
    } else go();
  }

  Promise.all([load("firebase-app-compat.js")]).then(function () { return load("firebase-firestore-compat.js"); }).then(function () {
    firebase.initializeApp(cfg);
    var db = firebase.firestore();

    db.collection("settings").doc("site").get().then(function (d) { if (d.exists) applySettings(d.data()); }).catch(function () {});
    db.collection("settings").doc("faq").get().then(function (d) { if (d.exists) showFaq(d.data().items); }).catch(function () {});
    db.collection("settings").doc("reviews").get().then(function (d) { if (d.exists) showReviews(d.data().items); }).catch(function () {});
    db.collection("instructors").orderBy("order").get().then(function (q) {
      var l = []; q.forEach(function (d) { l.push(d.data()); }); showInstructors(l);
    }).catch(function () {});
    addPhotos(db);

    window.GP_SAVE_REG = function (r) {
      var c = function (k, n) { return String(r[k] == null ? "" : r[k]).slice(0, n); };
      return db.collection("registrations").add({
        name: c("name", 100), phone: c("phone", 20), email: c("email", 100), dob: c("dob", 10), gender: c("gender", 10), area: c("area", 100),
        course: c("course", 120), hasLicence: c("hasLicence", 80), days: c("days", 30), start: c("start", 40), notes: c("notes", 500),
        status: "new", createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    };

    window.GP_SAVE_ENQUIRY = function (e) {
      db.collection("enquiries").add({
        name: String(e.name).slice(0, 100), phone: String(e.phone).slice(0, 30), course: String(e.course || "").slice(0, 120),
        message: String(e.message || "").slice(0, 1000), status: "new", createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }).catch(function () {});
    };
  }).catch(function () {});
})();
