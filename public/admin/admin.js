(function () {
  "use strict";
  var app = document.getElementById("app");
  var cfg = window.GP_FIREBASE;
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(s, r) { return (r || document).querySelector(s); }

  if (!cfg || !cfg.apiKey || String(cfg.apiKey).indexOf("PASTE") === 0) {
    app.innerHTML = '<div class="login"><div class="card"><h1>Setup needed</h1><p class="hint">The dashboard is not connected yet. Open <b>public/js/firebase-config.js</b>, paste the Firebase settings of the website project, and deploy again. The steps are in README.txt.</p></div></div>';
    return;
  }

  firebase.initializeApp(cfg);
  var auth = firebase.auth(), db = firebase.firestore(), TS = firebase.firestore.FieldValue.serverTimestamp;
  var unsubs = [];

  /* ---------- image helpers (photos are stored as compressed base64 text in Firestore) ---------- */
  function readImage(file) {
    return new Promise(function (ok, fail) {
      var fr = new FileReader();
      fr.onload = function () { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = fail; im.src = fr.result; };
      fr.onerror = fail; fr.readAsDataURL(file);
    });
  }
  function bytesOf(dataUrl) { return Math.ceil((dataUrl.length - dataUrl.indexOf(",") - 1) * 3 / 4); }
  // Scales the longest side to maxSide (or crops to a square) and lowers quality until it fits maxBytes.
  async function compress(file, maxSide, maxBytes, square) {
    var im = await readImage(file), sw = im.naturalWidth, sh = im.naturalHeight, sx = 0, sy = 0;
    if (square) { var m = Math.min(sw, sh); sx = (sw - m) / 2; sy = (sh - m) / 2 - (sh > sw ? (sh - m) * 0.15 : 0); if (sy < 0) sy = 0; sw = sh = m; }
    var k = Math.min(1, maxSide / Math.max(sw, sh)), w = Math.round(sw * k), h = Math.round(sh * k);
    var q = 0.82, out, c = document.createElement("canvas");
    for (var tries = 0; tries < 8; tries++) {
      c.width = w; c.height = h;
      var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = "high";
      g.drawImage(im, sx, sy, sw, sh, 0, 0, w, h);
      out = c.toDataURL("image/jpeg", q);
      if (bytesOf(out) <= maxBytes) return out;
      if (q > 0.55) q -= 0.08; else { w = Math.round(w * 0.85); h = Math.round(h * 0.85); }
    }
    return out;
  }
  function flash(el, text, ok) { el.className = "msg " + (ok ? "ok" : "err"); el.textContent = text; }
  function kb(n) { return Math.round(n / 1024) + " KB"; }

  /* ---------- login ---------- */
  function loginView(err) {
    cleanup();
    app.innerHTML = '<div class="login"><div class="card"><div class="lg"><img src="/img/logo.jpg" alt=""><div><h1>Website Dashboard</h1><p class="hint" style="margin:2px 0 0">Gracious Pearl Driving Academy</p></div></div>' +
      '<form id="lf"><label for="em">Email</label><input type="email" id="em" autocomplete="username" required>' +
      '<label for="pw">Password</label><input type="password" id="pw" autocomplete="current-password" required>' +
      '<p style="margin:16px 0 0"><button class="btn" style="width:100%" id="go">Sign in</button></p><p style="margin:12px 0 0;text-align:center"><button type="button" class="linkbtn" id="fp">Forgot your password?</button></p><div id="m"></div></form></div></div>';
    $("#fp").onclick = function () {
      var em = $("#em").value.trim();
      if (!em) return flash($("#m"), "Type your email above first, then tap Forgot your password.", false);
      auth.sendPasswordResetEmail(em).then(function () { flash($("#m"), "If that email belongs to the dashboard, a reset link has been sent. Check your inbox and spam folder.", true); }).catch(function () { flash($("#m"), "If that email belongs to the dashboard, a reset link has been sent. Check your inbox and spam folder.", true); });
    };
    if (err) flash($("#m"), err, false);
    $("#lf").onsubmit = function (e) {
      e.preventDefault(); var b = $("#go"); b.disabled = true;
      auth.signInWithEmailAndPassword($("#em").value.trim(), $("#pw").value).catch(function () {
        b.disabled = false; flash($("#m"), "Wrong email or password.", false);
      });
    };
  }
  function cleanup() { unsubs.forEach(function (u) { u(); }); unsubs = []; }

  auth.onAuthStateChanged(function (u) {
    if (!u) return loginView();
    db.collection("admins").doc(u.uid).get().then(function (d) {
      if (!d.exists) { auth.signOut(); loginView("This account is not allowed to manage the website."); return; }
      shell(u);
    }).catch(function () { auth.signOut(); loginView("Could not check your access. Try again."); });
  });

  /* ---------- shell and tabs ---------- */
  var IC = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    photos: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.7"/><path d="M21 16l-5-5-8 8"/>',
    people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.3c1.8.8 3 2.6 3 4.7"/>',
    info: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v.01M17.5 14.5v.01"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9 11h6M9 14h3"/>',
    reg: '<circle cx="10" cy="8" r="4"/><path d="M2.5 21c0-4.1 3.4-7.5 7.5-7.5 1.6 0 3 .5 4.2 1.3"/><path d="M19 14v6M16 17h6"/>',
    enq: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    call: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    send: '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>'
  };
  IC.menu = '<path d="M4 7h16M4 12h16M4 17h16"/>';
  function svg(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>'; }
  var NAV = [["home", "Home"], ["reg", "Students"], ["enq", "Enquiries"], ["photos", "Photos"], ["people", "Team"], ["info", "Fees"], ["chat", "Chat"]];
  var TITLES = {
    photos: ["Photos", "Add photos to the gallery on your website."],
    people: ["Team and reviews", "Instructors and student reviews shown on your website. Each section appears once you add something."],
    info: ["Fees and contacts", "Change phone numbers, address, opening days, licence fees and course fees."],
    chat: ["Chat and questions", "What the chat button replies, and the Common questions list on your website."],
    reg: ["New student registrations", "Students who filled in the Register form on your website. Call them to complete the registration on the management system."],
    enq: ["Enquiries", "People who contacted you through the website."],
    settings: ["Settings", "Your sign-in and password."]
  };
  function navBtns() {
    return NAV.map(function (n) { var b = n[0] === "enq" ? "nb" : n[0] === "reg" ? "rb" : ""; return '<button type="button" data-t="' + n[0] + '">' + svg(n[0] === "info" ? "info" : n[0]) + '<span>' + n[1] + '</span>' + (b ? '<span class="badge ' + b + '" hidden></span>' : '') + '</button>'; }).join("");
  }
  function shell(u) {
    try { localStorage.setItem("gp_noTrack", "1"); } catch (e) {}
    var logo = '<img src="/img/logo.jpg" alt="">';
    app.innerHTML = '<div class="app">' +
      '<aside class="side"><div class="brand">' + logo + '<div><b>Website Dashboard</b><small>Gracious Pearl Driving Academy</small></div></div>' +
      '<nav class="nav" id="tabs" aria-label="Sections">' + navBtns() + '</nav>' +
      '<div class="foot"><div class="who">' + esc(u.email) + '</div><button class="btn sm ghost" type="button" data-t="settings">Settings</button><button class="btn sm ghost" id="instbtn" type="button" hidden>Install app</button><a class="btn sm ghost" href="/" target="_blank" rel="noopener">View website</a><button class="btn sm ghost" id="out" type="button">Sign out</button></div></aside>' +
      '<div class="main"><header class="topbar">' + logo + '<div><b>Website Dashboard</b><small>Gracious Pearl Driving Academy</small></div><span class="sp"></span>' +
      '</header>' +
      '<main id="view"></main></div>' +
      '</div>';
    $("#out").onclick = function () { auth.signOut(); };
    var ib = $("#instbtn");
    function syncInst() {
      var standalone = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
      ib.hidden = !(window.GP_INSTALL && !standalone);
    }
    ib.onclick = function () { var p = window.GP_INSTALL; if (!p) return; p.prompt(); p.userChoice.then(function () { window.GP_INSTALL = null; syncInst(); }).catch(function () {}); };
    document.addEventListener("gpinstall", syncInst); syncInst();
    $("#tabs").onclick = function (e) { var b = e.target.closest("button"); if (b && b.getAttribute("data-t")) open(b.getAttribute("data-t")); };
    document.querySelectorAll(".foot [data-t]").forEach(function (b) { b.onclick = function () { open("settings"); }; });
    unsubs.push(db.collection("enquiries").where("status", "==", "new").onSnapshot(function (q) {
      document.querySelectorAll(".nb").forEach(function (n) { n.hidden = !q.size; n.textContent = q.size; });
      newEnq = q.size;
    }));
    unsubs.push(db.collection("registrations").where("status", "==", "new").onSnapshot(function (q) {
      document.querySelectorAll(".rb").forEach(function (n) { n.hidden = !q.size; n.textContent = q.size; });
      newReg = q.size;
    }));
    open("home");
  }
  var newReg = 0;
  var viewUnsub = null, newEnq = 0;
  function open(t) {
    if (viewUnsub) { viewUnsub(); viewUnsub = null; }
    document.querySelectorAll("[data-t]").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-t") === t); });
    var v = $("#view"); v.innerHTML = ""; window.scrollTo(0, 0);
    if (TITLES[t]) v.innerHTML = '<div class="pagehead"><h1>' + TITLES[t][0] + '</h1><p>' + TITLES[t][1] + '</p></div><div id="body"></div>';
    ({ home: homeView, photos: photosView, people: peopleView, info: infoView, chat: chatView, reg: regView, enq: enqView, settings: settingsView })[t](TITLES[t] ? $("#body") : v);
    if (t === "chat") { var fb = document.createElement("div"); fb.style.marginTop = "18px"; $("#body").parentNode.appendChild(fb); faqCard(fb); }
    if (t === "home") { var bb = document.createElement("div"); bb.style.marginTop = "18px"; v.appendChild(bb); backupCard(bb); }
    if (t === "people") { var rb = document.createElement("div"); rb.style.marginTop = "18px"; $("#body").parentNode.appendChild(rb); reviewsCard(rb); }
  }

  /* ---------- home: visitor numbers ---------- */
  function ymd(d) { return d.toISOString().slice(0, 10); }
  function dayAgo(n) { var d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - n); return d; }
  function num(n) { return Number(n || 0).toLocaleString("en-US"); }
  function niceStep(max) { if (max <= 4) return 1; var raw = max / 3, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
  function homeView(v) {
    var hr = new Date().getHours(), greet = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
    var range = 7, rows = {}, loaded = false, failed = false, stopA = null, stopB = null;
    v.innerHTML = '<div class="hello"><div><h1>' + greet + '</h1><p>Here is how your website is doing.</p></div>' +
      '<div class="seg" id="rg" role="group" aria-label="Time range"><button type="button" data-r="1">Today</button><button type="button" data-r="7" class="on">7 days</button><button type="button" data-r="30">30 days</button></div></div>' +
      '<div id="hk"></div><div class="two"><div class="card"><h2 id="ct">Visitors each day</h2><div id="ch"></div></div>' +
      '<div><div class="card"><h2>How people found you</h2><div id="sr"></div></div></div></div>' +
      '<div class="two"><div class="card"><h2>Latest enquiries</h2><div id="re"><p class="hint">Loading…</p></div><p style="margin:10px 0 0"><button class="btn sm ghost" type="button" data-go="enq">See all enquiries</button></p></div>' +
      '<div class="card"><h2>Quick actions</h2><div class="quick" style="grid-template-columns:1fr;margin-top:12px">' +
      '<button type="button" data-go="photos"><span class="ic">' + svg("photos") + '</span>Add photos</button>' +
      '<button type="button" data-go="info"><span class="ic">' + svg("info") + '</span>Update fees and contacts</button>' +
      '<button type="button" data-go="chat"><span class="ic">' + svg("chat") + '</span>Edit chat answers</button></div></div></div>' +
      '<p class="foot-note">Numbers count visits to the public website. Visits you make while signed in to this dashboard are not counted. "Found by searching" counts people who clicked through from Google or another search engine.</p>';
    function sum(field, from, to) { var t = 0; for (var i = from; i <= to; i++) { var r = rows[ymd(dayAgo(i))]; if (r) t += r[field] || 0; } return t; }
    function delta(cur, prev) {
      if (!prev) return cur ? '<span class="d up">New</span>' : '<span class="d">No visits yet</span>';
      var p = Math.round((cur - prev) / prev * 100);
      return '<span class="d ' + (p > 0 ? "up" : p < 0 ? "down" : "") + '">' + (p > 0 ? "▲ " + p + "%" : p < 0 ? "▼ " + Math.abs(p) + "%" : "No change") + ' vs before</span>';
    }
    function draw() {
      var n = range, K = [["visitors", "Visitors", "people", "hero"], ["s_search", "Found by searching", "search"], ["a_wa", "WhatsApp taps", "chat"], ["a_call", "Call taps", "call"], ["a_chat", "Chat opened", "chat"], ["a_enq", "Enquiry forms sent", "send"]];
      $("#hk").innerHTML = '<div class="kpis">' + K.map(function (k) {
        var cur = sum(k[0], 0, n - 1), prev = sum(k[0], n, 2 * n - 1);
        return '<div class="kpi ' + (k[3] || "") + '"><span class="ic">' + svg(k[2]) + '</span><span class="l">' + k[1] + '</span><span class="n">' + num(cur) + '</span>' + delta(cur, prev) + '</div>';
      }).join("") + '</div>';
      // chart
      var days = range === 1 ? 7 : range, vals = [], labs = [];
      for (var i = days - 1; i >= 0; i--) { var d = dayAgo(i), r = rows[ymd(d)]; vals.push(r ? r.visitors || 0 : 0); labs.push(d); }
      var total = vals.reduce(function (a, b) { return a + b; }, 0), max = Math.max.apply(null, vals.concat([1]));
      var step = niceStep(max);
      var top = Math.ceil(max / step) * step, lines = "";
      for (var g = 0; g <= top; g += step) lines += '<div class="gl" style="bottom:' + (g / top * 100) + '%"><span>' + g + '</span></div>';
      var every = days > 14 ? 5 : 1, cols = "", xl = "";
      vals.forEach(function (val, i2) {
        var dd = labs[i2], isNow = i2 === days - 1;
        cols += '<div class="col' + (isNow ? " now" : "") + (val ? "" : " zero") + '" data-i="' + i2 + '"><i style="height:' + (val / top * 100) + '%"></i></div>';
        xl += '<span>' + ((days - 1 - i2) % every === 0 ? (days > 14 ? dd.getUTCDate() + "/" + (dd.getUTCMonth() + 1) : dd.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })) : "") + '</span>';
      });
      $("#ct").textContent = "Visitors each day · last " + days + " days";
      $("#ch").innerHTML = total || loaded ? '<div class="chart" role="img" aria-label="Bar chart of visitors for the last ' + days + ' days. Total ' + total + '."><div class="plot">' + lines + '<div class="cols">' + cols + '</div></div><div class="xl">' + xl + '</div><div class="tip" hidden></div></div>' : '<div class="empty">Loading…</div>';
      if (loaded && !total) $("#ch").insertAdjacentHTML("beforeend", '<p class="empty" style="padding:8px 0 0">No visits recorded yet. Numbers appear after the first visitors open the website.</p>');
      var tip = $("#ch .tip"), chart = $("#ch .chart");
      if (chart) {
        var show = function (c) {
          var i3 = +c.getAttribute("data-i"), cr = c.getBoundingClientRect(), pr = chart.getBoundingClientRect();
          tip.innerHTML = labs[i3].toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) + '<small>' + vals[i3] + (vals[i3] === 1 ? " visitor" : " visitors") + '</small>';
          tip.hidden = false; tip.style.left = Math.min(Math.max(cr.left - pr.left + cr.width / 2, 55), pr.width - 55) + "px"; tip.style.top = (cr.top - pr.top + cr.height * (1 - vals[i3] / top) - 6) + "px";
        };
        chart.onmouseover = chart.onclick = function (e) { var c = e.target.closest(".col"); if (c) show(c); };
        chart.onmouseleave = function () { tip.hidden = true; };
      }
      // sources and devices
      var S = [["s_search", "Search engines", "Google, Bing and similar"], ["s_social", "Social media and WhatsApp", "Facebook, Instagram, TikTok, WhatsApp"], ["s_direct", "Direct", "Typed the address or opened a saved link"], ["s_other", "Other websites", "Links from other pages"]];
      var vs = S.map(function (s) { return sum(s[0], 0, n - 1); }), tv = vs.reduce(function (a, b) { return a + b; }, 0) || 1, mob = sum("d_mobile", 0, n - 1), desk = sum("d_desktop", 0, n - 1);
      $("#sr").innerHTML = '<div class="src">' + S.map(function (s, i4) {
        return '<div class="nm">' + s[1] + '<small>' + s[2] + '</small></div><div class="v">' + num(vs[i4]) + ' · ' + Math.round(vs[i4] / tv * 100) + '%</div><div class="tr"><i style="width:' + (vs[i4] / tv * 100) + '%"></i></div>';
      }).join("") + '</div>' + ((mob + desk) ? '<p class="hint" style="margin:18px 0 0">' + Math.round(mob / (mob + desk) * 100) + '% of visits came from a phone.</p>' : "");
      v.querySelectorAll("#rg button").forEach(function (b) { b.classList.toggle("on", +b.getAttribute("data-r") === range); });
    }
    v.querySelector("#rg").onclick = function (e) { var b = e.target.closest("button"); if (b) { range = +b.getAttribute("data-r"); draw(); } };
    v.onclick = function (e) { var b = e.target.closest("[data-go]"); if (b) open(b.getAttribute("data-go")); };
    draw();
    stopA = db.collection("stats").where("day", ">=", ymd(dayAgo(59))).onSnapshot(function (q) {
      rows = {}; q.forEach(function (d) { rows[d.id] = d.data(); }); loaded = true; draw();
    }, function () {
      loaded = true; $("#ch").innerHTML = '<p class="empty">Could not load the visitor numbers. Check your connection and try again.</p>';
    });
    stopB = db.collection("enquiries").orderBy("createdAt", "desc").limit(3).onSnapshot(function (q) {
      var l = $("#re"); if (!l) return;
      if (q.empty) { l.innerHTML = '<p class="empty" style="padding:10px 0">No enquiries yet.</p>'; return; }
      l.innerHTML = q.docs.map(function (d) {
        var e = d.data(), when = e.createdAt ? e.createdAt.toDate().toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
        return '<div class="rec"><div><b>' + esc(e.name) + '</b><small>' + esc(e.course || "") + ' · ' + esc(when) + '</small></div><span class="pill ' + (e.status === "new" ? "" : "old") + '">' + (e.status === "new" ? "New" : e.status === "contacted" ? "Contacted" : "Done") + '</span></div>';
      }).join("");
    }, function () {});
    viewUnsub = function () { if (stopA) stopA(); if (stopB) stopB(); };
  }

  /* ---------- photos ---------- */
  var CATS = { cars: "Our cars", class: "Classroom", field: "Hands-on training" };
  function photosView(v) {
    v.innerHTML = '<div class="card"><h2>Add photos</h2><p class="hint">Choose one or more photos from your phone or computer. They are shrunk automatically and appear in the website gallery.</p>' +
      '<div class="row2"><div><label for="pc">Where should they appear?</label><select id="pc"><option value="field">Hands-on training</option><option value="class">Classroom</option><option value="cars">Our cars</option></select></div>' +
      '<div><label for="pcap">Caption (optional)</label><input type="text" id="pcap" maxlength="80" placeholder="e.g. Forklift practice"></div></div>' +
      '<label for="pf">Photos</label><input type="file" id="pf" accept="image/*" multiple>' +
      '<p style="margin:16px 0 0"><button class="btn" id="up">Upload photos</button></p><div class="bar" hidden><i></i></div><div id="pm"></div></div>' +
      '<div class="card"><h2>Photos on the website</h2><p class="hint">These are the photos you added. The built-in photos of the academy stay on the website as well.</p><div class="grid" id="pg"></div></div>';
    $("#up").onclick = async function () {
      var files = $("#pf").files, m = $("#pm"), b = $("#up"), bar = $(".bar", v);
      if (!files.length) return flash(m, "Choose at least one photo first.", false);
      b.disabled = true; bar.hidden = false; var done = 0, fail = 0;
      for (var i = 0; i < files.length; i++) {
        try {
          var data = await compress(files[i], 1100, 170 * 1024, false);
          await db.collection("photos").add({ data: data, category: $("#pc").value, caption: $("#pcap").value.trim(), createdAt: TS() });
          done++;
        } catch (e) { fail++; }
        $(".bar i", v).style.width = Math.round((i + 1) / files.length * 100) + "%";
      }
      b.disabled = false; bar.hidden = true; $("#pf").value = "";
      flash(m, done + " photo" + (done === 1 ? "" : "s") + " added." + (fail ? " " + fail + " could not be added." : ""), !fail);
    };
    viewUnsub = db.collection("photos").orderBy("createdAt", "desc").onSnapshot(function (q) {
      var g = $("#pg"); if (!g) return;
      if (q.empty) { g.innerHTML = '<p class="hint">No photos added yet.</p>'; return; }
      g.innerHTML = q.docs.map(function (d) {
        var p = d.data();
        return '<div class="ph"><img src="' + p.data + '" alt=""><div class="b"><small>' + esc(p.caption || "No caption") + ' · ' + kb(bytesOf(p.data)) + '</small>' +
          '<select data-id="' + d.id + '" class="cat">' + Object.keys(CATS).map(function (k) { return '<option value="' + k + '"' + (k === p.category ? " selected" : "") + '>' + CATS[k] + '</option>'; }).join("") + '</select>' +
          '<button class="btn sm danger" data-del="' + d.id + '">Delete</button></div></div>';
      }).join("");
    });
    v.onchange = function (e) { if (e.target.classList.contains("cat")) db.collection("photos").doc(e.target.getAttribute("data-id")).update({ category: e.target.value }); };
    v.onclick = function (e) {
      var d = e.target.getAttribute && e.target.getAttribute("data-del");
      if (d && confirm("Delete this photo from the website?")) db.collection("photos").doc(d).delete();
    };
  }

  /* ---------- instructors ---------- */
  function peopleView(v) {
    var editing = null, photo = null;
    v.innerHTML = '<div class="card"><h2 id="ph2">Add an instructor</h2><p class="hint">Name, role and photo. The Instructors section appears on the website as soon as one is added.</p>' +
      '<div class="row2"><div><label for="pn">Name</label><input type="text" id="pn" maxlength="60"></div><div><label for="pr">Role</label><input type="text" id="pr" maxlength="60" placeholder="e.g. Lead Instructor"></div></div>' +
      '<label for="pfile">Photo</label><input type="file" id="pfile" accept="image/*"><p class="hint" id="phint" style="margin-top:6px"></p>' +
      '<p style="margin:10px 0 0"><button class="btn" id="ps">Save instructor</button> <button class="btn ghost" id="pc" hidden>Cancel</button></p><div id="pm"></div></div>' +
      '<div class="card"><h2>Instructors on the website</h2><div class="grid people" id="pl"></div></div>';
    function reset() { editing = null; photo = null; $("#pn").value = ""; $("#pr").value = ""; $("#pfile").value = ""; $("#ph2").textContent = "Add an instructor"; $("#pc").hidden = true; $("#phint").textContent = ""; }
    $("#pc").onclick = reset;
    $("#pfile").onchange = async function () { if (this.files[0]) { try { photo = await compress(this.files[0], 360, 45 * 1024, true); $("#phint").textContent = "Photo ready (" + kb(bytesOf(photo)) + ")."; } catch (e) { photo = null; $("#phint").textContent = "That photo could not be read."; } } };
    var rows = {};
    $("#ps").onclick = async function () {
      var name = $("#pn").value.trim(), m = $("#pm"); if (!name) return flash(m, "Enter the instructor's name.", false);
      var data = { name: name, role: $("#pr").value.trim() };
      if (photo) data.photo = photo;
      try {
        if (editing) await db.collection("instructors").doc(editing).update(data);
        else { data.order = Date.now(); await db.collection("instructors").add(data); }
        reset(); flash(m, "Saved.", true);
      } catch (e) { flash(m, "Could not save. Check your connection and try again.", false); }
    };
    viewUnsub = db.collection("instructors").orderBy("order").onSnapshot(function (q) {
      var l = $("#pl"); if (!l) return; rows = {};
      if (q.empty) { l.innerHTML = '<p class="hint">No instructors added yet.</p>'; return; }
      l.innerHTML = q.docs.map(function (d) {
        var p = d.data(); rows[d.id] = p;
        return '<div class="ph">' + (p.photo ? '<img src="' + p.photo + '" alt="">' : '<div style="aspect-ratio:1;display:grid;place-items:center;background:#e9f0ec;color:#5a6f64">No photo</div>') +
          '<div class="b"><b>' + esc(p.name) + '</b><small>' + esc(p.role || "") + '</small><button class="btn sm ghost" data-ed="' + d.id + '">Edit</button><button class="btn sm danger" data-del="' + d.id + '">Delete</button></div></div>';
      }).join("");
    });
    v.onclick = function (e) {
      var t = e.target, del = t.getAttribute && t.getAttribute("data-del"), ed = t.getAttribute && t.getAttribute("data-ed");
      if (del && confirm("Remove this instructor from the website?")) db.collection("instructors").doc(del).delete();
      if (ed && rows[ed]) { editing = ed; photo = null; $("#pn").value = rows[ed].name; $("#pr").value = rows[ed].role || ""; $("#ph2").textContent = "Edit instructor"; $("#pc").hidden = false; $("#phint").textContent = "Leave the photo empty to keep the current one."; window.scrollTo({ top: 0, behavior: "smooth" }); }
    };
  }

  /* ---------- fees and contacts ---------- */
  var FEES = [["forklift2w", "Forklift, 2 weeks"], ["forklift1m", "Forklift, 1 month"], ["excavator", "Excavator, 2 months"], ["loader", "Wheel loader, 2 months"], ["crane", "Mobile crane, 2 months"], ["tipper", "Tipper truck, 2 months"]];
  var LFEES = [["licA", "Class A, motorbike"], ["licB", "Class B, normal car"], ["licBP", "Class B premium package (2 weeks processing)"], ["licC", "Class C, bus"], ["licD", "Class D, truck"], ["licE", "Class E, tractor"], ["licF", "Class F"], ["licBE", "Class BE"], ["licDE", "Class DE"]];
  var FEEDEF = { licA: 1500, licB: 1800, licBP: 2500, licC: 2800, licD: 3300, licE: 1800, licF: 3500, licBE: 2300, licDE: 2800, forklift2w: 2800, forklift1m: 4500, excavator: 8000, loader: 6500, crane: 8000, tipper: 6500 };
  var ALLFEES = LFEES.concat(FEES);
  function infoView(v) {
    v.innerHTML = '<div class="card"><h2>Contacts</h2><p class="hint">These show on the website wherever the phone numbers, address and opening days appear.</p>' +
      '<div class="row2"><div><label for="p1">Call number 1</label><input type="tel" id="p1" placeholder="0553111634"></div><div><label for="p2">Call number 2</label><input type="tel" id="p2" placeholder="0544959181"></div></div>' +
      '<div class="row2"><div><label for="wa">WhatsApp number (enquiries open here)</label><input type="tel" id="wa" placeholder="0249448645"></div><div><label for="ad">Address</label><input type="text" id="ad" maxlength="120"></div></div>' +
      '<label for="em">Email shown on the website</label><input type="email" id="em" maxlength="120" placeholder="name@gmail.com">' +
      '<label for="hr">Opening days</label><input type="text" id="hr" maxlength="120"></div>' +
      '<div class="card"><h2>Driving licence fees (GHS)</h2><p class="hint">Type the amount only, for example 1800. These show on each licence class on the website.</p><div class="feegrid" id="lg">' +
      LFEES.map(function (f) { return '<div><label for="f-' + f[0] + '">' + f[1] + '</label><input type="number" min="0" step="1" id="f-' + f[0] + '"></div>'; }).join("") + '</div></div>' +
      '<div class="card"><h2>Equipment course fees (GHS)</h2><p class="hint">Type the amount only, for example 2800.</p><div class="feegrid" id="fg">' +
      FEES.map(function (f) { return '<div><label for="f-' + f[0] + '">' + f[1] + '</label><input type="number" min="0" step="1" id="f-' + f[0] + '"></div>'; }).join("") + '</div></div>' +
      '<div class="card"><h2>Announcement</h2><p class="hint">A short message across the top of the website, for example a new class date or a holiday. Leave empty to show nothing.</p>' +
      '<label for="nt">Message</label><input type="text" id="nt" maxlength="160" placeholder="New classes start on Monday 3 November. Call us to register.">' +
      '<label class="chk"><input type="checkbox" id="nton" checked> Show it on the website</label></div>' +
      '<div class="card"><h2>Directions and payment</h2><p class="hint">The Get directions button opens Google Maps. For the exact spot, open the academy on Google Maps, tap Share, copy the link and paste it here. Payment details are only shown, the website does not take money.</p>' +
      '<label for="mp">Google Maps link (optional)</label><input type="url" id="mp" maxlength="300" placeholder="https://maps.app.goo.gl/...">' +
      '<div class="row2"><div><label for="mn">Mobile Money number</label><input type="tel" id="mn" placeholder="0249448645"></div><div><label for="mm">Name on the account</label><input type="text" id="mm" maxlength="80"></div></div>' +
      '<label for="mt">Payment note (optional)</label><input type="text" id="mt" maxlength="140" placeholder="Send your name as the reference, then WhatsApp the receipt."></div>' +
      '<p><button class="btn" id="sv">Save changes</button></p><div id="sm"></div>';
    var ids = { p1: "phone1", p2: "phone2", wa: "whatsapp", ad: "address", hr: "hours", em: "email", nt: "notice", mp: "mapUrl", mn: "momoNumber", mm: "momoName", mt: "payNote" };
    db.collection("settings").doc("site").get().then(function (d) {
      var s = d.exists ? d.data() : {};
      Object.keys(ids).forEach(function (k) { $("#" + k).value = s[ids[k]] || ""; });
      $("#nton").checked = s.noticeOn !== false;
      var fees = s.fees || {}; ALLFEES.forEach(function (f) { $("#f-" + f[0]).value = fees[f[0]] == null ? (FEEDEF[f[0]] == null ? "" : FEEDEF[f[0]]) : fees[f[0]]; });
      if (!d.exists) { $("#p1").placeholder = "0553111634"; }
    });
    $("#sv").onclick = function () {
      var s = {}, fees = {};
      Object.keys(ids).forEach(function (k) { var val = $("#" + k).value.trim(); if (val) s[ids[k]] = val; });
      s.noticeOn = $("#nton").checked;
      if (s.mapUrl && !/^https:\/\//.test(s.mapUrl)) return flash($("#sm"), "The map link must start with https://", false);
      if (s.momoNumber && !/^\+?[0-9 ]{9,15}$/.test(s.momoNumber)) return flash($("#sm"), "Check the Mobile Money number: digits only.", false);
      ["phone1", "phone2", "whatsapp"].forEach(function (k) { if (s[k] && !/^\+?[0-9 ]{9,15}$/.test(s[k])) s[k] = null; });
      if (["phone1", "phone2", "whatsapp"].some(function (k) { return s[k] === null; })) return flash($("#sm"), "Check the phone numbers: use digits only, for example 0553111634.", false);
      ALLFEES.forEach(function (f) { var n = $("#f-" + f[0]).value; if (n !== "") fees[f[0]] = Number(n); });
      s.fees = fees; s.updatedAt = TS();
      db.collection("settings").doc("site").set(s).then(function () { flash($("#sm"), "Saved. The website now shows these details.", true); }).catch(function () { flash($("#sm"), "Could not save. Check your connection.", false); });
    };
  }


  /* ---------- chat answers ---------- */
  function chatView(v) {
    var list = [];
    function draw() {
      v.innerHTML = '<div class="card"><h2>Replies for visitors</h2><p class="hint">For each reply, write the words visitors may use (separated by commas) and the answer. After 2 minutes, or when the chat cannot help, it shows your WhatsApp and call numbers.</p>' +
        '<p class="note">You can use these in an answer and they fill in automatically: {phone1} {phone2} {whatsapp} {email} {address} {hours} {fees} {licfees} {premium}</p><div id="cl"></div>' +
        '<p style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn ghost" id="ca">Add an answer</button><button class="btn" id="cs">Save changes</button><button class="btn ghost" id="cr">Go back to the standard answers</button></p><div id="cm"></div></div>';
      $("#cl").innerHTML = list.map(function (it, i) {
        return '<div class="enq"><label>When visitors write words like</label><input type="text" data-k="' + i + '" maxlength="400" value="' + esc(it.k) + '">' +
          '<label>The chat answers</label><textarea data-a="' + i + '" rows="3" maxlength="900">' + esc(it.a) + '</textarea>' +
          '<div class="a"><button class="btn sm danger" data-rm="' + i + '">Remove</button></div></div>';
      }).join("") || '<p class="hint">No answers yet.</p>';
    }
    function collect() {
      v.querySelectorAll("[data-k]").forEach(function (e) { list[+e.getAttribute("data-k")].k = e.value; });
      v.querySelectorAll("[data-a]").forEach(function (e) { list[+e.getAttribute("data-a")].a = e.value; });
    }
    function defaults() { return (window.GP_CHAT_DEFAULTS || []).map(function (x) { return { k: x.k, a: x.a }; }); }
    db.collection("settings").doc("chat").get().then(function (d) {
      var s = d.exists && d.data().items; list = s && s.length ? s.map(function (x) { return { k: x.k, a: x.a }; }) : defaults(); draw();
    }).catch(function () { list = defaults(); draw(); });
    v.onclick = function (e) {
      var t = e.target; if (!t.id && !t.getAttribute("data-rm")) return;
      collect();
      if (t.id === "ca") { list.push({ k: "", a: "" }); draw(); }
      else if (t.getAttribute("data-rm") !== null && t.getAttribute("data-rm") !== "") { if (confirm("Remove this answer?")) { list.splice(+t.getAttribute("data-rm"), 1); draw(); } }
      else if (t.id === "cr") { if (confirm("Replace all answers with the standard ones?")) { list = defaults(); draw(); } }
      else if (t.id === "cs") {
        var clean = list.filter(function (x) { return x.k.trim() && x.a.trim(); }).map(function (x) { return { k: x.k.trim(), a: x.a.trim() }; });
        if (!clean.length) return flash($("#cm"), "Add at least one answer.", false);
        db.collection("settings").doc("chat").set({ items: clean, updatedAt: TS() }).then(function () { list = clean; flash($("#cm"), "Saved. The chat on the website now uses these answers.", true); }).catch(function () { flash($("#cm"), "Could not save. Check your connection.", false); });
      }
    };
  }

  /* ---------- student reviews (shown under Team) ---------- */
  function reviewsCard(box) {
    var list = [];
    function draw() {
      box.innerHTML = '<div class="card"><h2>Student reviews</h2><p class="hint">Add a review only with the permission of the student. Up to 6 are shown on the website.</p><div id="rl"></div>' +
        '<p style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn ghost" id="ra">Add a review</button><button class="btn" id="rs">Save reviews</button></p><div id="rm"></div></div>';
      box.querySelector("#rl").innerHTML = list.map(function (it, i) {
        return '<div class="enq"><label>What the student said</label><textarea data-rt="' + i + '" rows="3" maxlength="300">' + esc(it.t) + '</textarea>' +
          '<div class="row2"><div><label>Name</label><input type="text" data-rn="' + i + '" maxlength="60" value="' + esc(it.n) + '"></div><div><label>Course (optional)</label><input type="text" data-rc="' + i + '" maxlength="60" value="' + esc(it.c) + '"></div></div>' +
          '<div class="a"><button class="btn sm danger" data-rr="' + i + '">Remove</button></div></div>';
      }).join("") || '<p class="hint">No reviews yet.</p>';
    }
    function collect() {
      box.querySelectorAll("[data-rt]").forEach(function (e) { list[+e.getAttribute("data-rt")].t = e.value; });
      box.querySelectorAll("[data-rn]").forEach(function (e) { list[+e.getAttribute("data-rn")].n = e.value; });
      box.querySelectorAll("[data-rc]").forEach(function (e) { list[+e.getAttribute("data-rc")].c = e.value; });
    }
    db.collection("settings").doc("reviews").get().then(function (d) { list = d.exists && d.data().items ? d.data().items.map(function (x) { return { t: x.t || "", n: x.n || "", c: x.c || "" }; }) : []; draw(); }).catch(function () { draw(); });
    box.onclick = function (e) {
      var t = e.target; if (!t.id && t.getAttribute("data-rr") === null) return;
      collect();
      if (t.id === "ra") { list.push({ t: "", n: "", c: "" }); draw(); }
      else if (t.getAttribute("data-rr") !== null) { if (confirm("Remove this review?")) { list.splice(+t.getAttribute("data-rr"), 1); draw(); } }
      else if (t.id === "rs") {
        var clean = list.filter(function (x) { return x.t.trim(); }).map(function (x) { return { t: x.t.trim(), n: x.n.trim(), c: x.c.trim() }; });
        db.collection("settings").doc("reviews").set({ items: clean, updatedAt: TS() }).then(function () { list = clean; flash(box.querySelector("#rm"), "Saved. The reviews now show on the website.", true); }).catch(function () { flash(box.querySelector("#rm"), "Could not save. Check your connection.", false); });
      }
    };
  }

  /* ---------- common questions (FAQ) ---------- */
  var FAQ_DEF = [
    ["How long is the driving course?", "The full course takes three months. The first two weeks are theory. How long the practical part takes depends on how quickly you learn."],
    ["When are the classes?", "Classes run from Monday to Friday. We also hold weekend classes on Saturday and Sunday after church."],
    ["What should I bring to register?", "Please call or message us on WhatsApp before you come. We will tell you exactly what to bring for the course you choose."]
  ];
  function faqCard(box) {
    var list = [];
    function draw() {
      box.innerHTML = '<div class="card"><h2>Common questions on the website</h2><p class="hint">These show in the Common questions section. Write the real requirements here, for example what to bring to register. If you save nothing, the website keeps its standard questions.</p><div id="ql"></div>' +
        '<p style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn ghost" id="qa">Add a question</button><button class="btn" id="qs">Save questions</button><button class="btn ghost" id="qr">Go back to the standard questions</button></p><div id="qm"></div></div>';
      box.querySelector("#ql").innerHTML = list.map(function (it, i) {
        return '<div class="enq"><label>Question</label><input type="text" data-q="' + i + '" maxlength="140" value="' + esc(it.q) + '">' +
          '<label>Answer</label><textarea data-a2="' + i + '" rows="3" maxlength="700">' + esc(it.a) + '</textarea>' +
          '<div class="a"><button class="btn sm danger" data-qr="' + i + '">Remove</button></div></div>';
      }).join("") || '<p class="hint">No custom questions yet. The website shows its standard questions.</p>';
    }
    function collect() {
      box.querySelectorAll("[data-q]").forEach(function (e) { list[+e.getAttribute("data-q")].q = e.value; });
      box.querySelectorAll("[data-a2]").forEach(function (e) { list[+e.getAttribute("data-a2")].a = e.value; });
    }
    db.collection("settings").doc("faq").get().then(function (d) {
      list = d.exists && d.data().items ? d.data().items.map(function (x) { return { q: x.q || "", a: x.a || "" }; }) : []; draw();
    }).catch(function () { draw(); });
    box.onclick = function (e) {
      var t = e.target; if (!t.id && t.getAttribute("data-qr") === null) return;
      collect();
      if (t.id === "qa") { list.push({ q: "", a: "" }); draw(); }
      else if (t.getAttribute("data-qr") !== null) { if (confirm("Remove this question?")) { list.splice(+t.getAttribute("data-qr"), 1); draw(); } }
      else if (t.id === "qr") { if (confirm("Remove all your questions and use the standard ones?")) { db.collection("settings").doc("faq").delete().then(function () { list = []; draw(); flash(box.querySelector("#qm"), "Done. The website uses the standard questions.", true); }); } }
      else if (t.id === "qs") {
        var clean = list.filter(function (x) { return x.q.trim() && x.a.trim(); }).map(function (x) { return { q: x.q.trim(), a: x.a.trim() }; });
        if (!clean.length) return flash(box.querySelector("#qm"), "Add at least one question and answer.", false);
        db.collection("settings").doc("faq").set({ items: clean, updatedAt: TS() }).then(function () { list = clean; flash(box.querySelector("#qm"), "Saved. The Common questions section now shows these.", true); }).catch(function () { flash(box.querySelector("#qm"), "Could not save. Check your connection.", false); });
      }
    };
  }

  /* ---------- backup ---------- */
  var BK = ["settings", "instructors", "photos", "enquiries", "stats"];
  function plain(x) {
    if (x && typeof x.toMillis === "function") return { __ts: x.toMillis() };
    if (Array.isArray(x)) return x.map(plain);
    if (x && typeof x === "object") { var o = {}; Object.keys(x).forEach(function (k) { o[k] = plain(x[k]); }); return o; }
    return x;
  }
  function revive(x) {
    if (x && typeof x === "object" && !Array.isArray(x)) {
      if (Object.keys(x).length === 1 && typeof x.__ts === "number") return firebase.firestore.Timestamp.fromMillis(x.__ts);
      var o = {}; Object.keys(x).forEach(function (k) { o[k] = revive(x[k]); }); return o;
    }
    if (Array.isArray(x)) return x.map(revive);
    return x;
  }
  function backupCard(box) {
    box.innerHTML = '<div class="card"><h2>Backup</h2><p class="hint" id="bh">Checking…</p>' +
      '<p style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><button class="btn" id="bd">Download a backup</button><button class="btn ghost" id="br">Restore from a backup</button></p>' +
      '<input type="file" id="bf" accept=".json,application/json" hidden><div id="bm"></div>' +
      '<p class="hint" style="margin-top:10px">A backup is one file with your photos, team, reviews, questions, fees, enquiries and visitor numbers. Keep it in your email or on a flash drive. Restoring brings back the settings, photos and team only. It does not delete anything that is on the website now.</p></div>';
    function note(at) {
      var h = box.querySelector("#bh");
      if (!at) { h.textContent = "No backup yet. Please download one now, then repeat about once a month."; h.style.color = "var(--red)"; return; }
      var days = Math.floor((Date.now() - at) / 86400000);
      h.textContent = "Last backup: " + (days <= 0 ? "today" : days + (days === 1 ? " day ago" : " days ago")) + "." + (days > 30 ? " It is time for a new one." : "");
      h.style.color = days > 30 ? "var(--red)" : "";
    }
    db.collection("settings").doc("backup").get().then(function (d) { note(d.exists ? d.data().at : 0); }).catch(function () { note(0); });
    box.querySelector("#bd").onclick = function () {
      var m = box.querySelector("#bm"); flash(m, "Preparing your backup…", true);
      Promise.all(BK.map(function (c) { return db.collection(c).get(); })).then(function (res) {
        var out = { app: "gracious-pearl", version: 1, at: Date.now(), data: {} };
        res.forEach(function (q, i) { out.data[BK[i]] = {}; q.forEach(function (d) { out.data[BK[i]][d.id] = plain(d.data()); }); });
        var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: "application/json" }));
        a.download = "gracious-pearl-backup-" + new Date().toISOString().slice(0, 10) + ".json"; document.body.appendChild(a); a.click(); a.remove();
        db.collection("settings").doc("backup").set({ at: Date.now() }); note(Date.now());
        flash(m, "Backup downloaded. Keep the file safe.", true);
      }).catch(function () { flash(m, "Could not prepare the backup. Check your connection.", false); });
    };
    box.querySelector("#br").onclick = function () { box.querySelector("#bf").click(); };
    box.querySelector("#bf").onchange = function (e) {
      var f = e.target.files[0]; if (!f) return; var m = box.querySelector("#bm");
      var r = new FileReader();
      r.onload = function () {
        var b; try { b = JSON.parse(r.result); } catch (x) { return flash(m, "That is not a backup file.", false); }
        if (!b || b.app !== "gracious-pearl" || !b.data) return flash(m, "That is not a backup file from this website.", false);
        if (!confirm("Restore settings, photos and team from this backup? Items with the same name will be replaced.")) return;
        var jobs = [];
        ["settings", "instructors", "photos"].forEach(function (c) {
          var col = b.data[c] || {};
          Object.keys(col).forEach(function (id) { if (c === "settings" && id === "backup") return; jobs.push(db.collection(c).doc(id).set(revive(col[id]))); });
        });
        flash(m, "Restoring " + jobs.length + " items…", true);
        Promise.all(jobs).then(function () { flash(m, "Done. " + jobs.length + " items restored.", true); }).catch(function () { flash(m, "Some items could not be restored. Check your connection and try again.", false); });
      };
      r.readAsText(f); e.target.value = "";
    };
  }

  /* ---------- settings: password ---------- */
  function settingsView(v) {
    var u = auth.currentUser, email = u ? u.email : "";
    v.innerHTML = '<div class="card"><h2>Signed in as</h2><p style="margin:6px 0 0;font-weight:700;overflow-wrap:anywhere">' + esc(email) + '</p></div>' +
      '<div class="card" id="inst"></div>' +
      '<div class="card"><h2>Change password</h2><p class="hint">Use at least 8 characters. A long phrase is best, for example three or four words together. Do not share it with anyone outside the school.</p>' +
      '<form id="pf" autocomplete="off"><label for="pw0">Current password</label><input type="password" id="pw0" autocomplete="current-password" required>' +
      '<label for="pw1">New password</label><input type="password" id="pw1" autocomplete="new-password" minlength="8" required>' +
      '<label for="pw2">Type the new password again</label><input type="password" id="pw2" autocomplete="new-password" minlength="8" required>' +
      '<label class="chk"><input type="checkbox" id="pws"> Show passwords</label>' +
      '<p style="margin:16px 0 0"><button class="btn" id="pgo" type="submit">Save new password</button></p><div id="pm"></div></form></div>' +
      '<div class="card"><h2>Forgot your password?</h2><p class="hint">If you cannot sign in, go to the sign-in page and tap Forgot your password. A reset link is sent to the email above.</p>' +
      '<p><button class="btn ghost" id="pr" type="button">Send a reset link to my email</button></p><div id="rm"></div></div>';
    (function installCard() {
      var box = $("#inst"); if (!box) return;
      function paint() {
        var ua = navigator.userAgent || "", ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1), android = /android/i.test(ua);
        var standalone = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
        var h = "<h2>Install as an app</h2>";
        if (standalone) h += '<p class="hint">You are already using the dashboard as an app. It opens from its own icon, without the browser bars.</p>';
        else if (window.GP_INSTALL) h += '<p class="hint">Put the dashboard on this phone or computer like a normal app, with its own icon. It opens full screen and you do not need to type the web address.</p><p><button class="btn" id="instgo" type="button">Install the dashboard</button></p>' + (android ? '<p class="hint">On a phone the install can take up to a minute. If it stays on "Installing", use the menu, <b>Add to Home screen</b>, <b>Create shortcut</b>.</p>' : '');
        else if (ios) h += '<p class="hint">On iPhone or iPad, open this page in <b>Safari</b>, tap the <b>Share</b> button (square with an arrow), then tap <b>Add to Home Screen</b>, then <b>Add</b>.</p>';
        else if (android) h += '<p class="hint">On Android, open the Chrome menu (three dots at the top) and tap <b>Install app</b>. Use Wi-Fi if you can.</p><p class="hint"><b>If it stays on "Installing" for more than a minute:</b> close Chrome, check that the Play Store has no stuck downloads and the phone has free space, then try again. Or use the menu, <b>Add to Home screen</b>, <b>Create shortcut</b>. It gives you the same icon straight away.</p>';
        else h += '<p class="hint">On a computer, use Chrome or Edge. Click the small <b>install icon</b> at the right end of the address bar (or the menu, then <b>Install Gracious Pearl Dashboard</b>). It will then open in its own window, and you can pin it to the taskbar.</p>';
        box.innerHTML = h;
        var b = $("#instgo");
        if (b) b.onclick = function () { var p = window.GP_INSTALL; if (!p) return; p.prompt(); p.userChoice.then(function () { window.GP_INSTALL = null; paint(); }).catch(function () {}); };
      }
      if (window.GP_PAINT_INST) document.removeEventListener("gpinstall", window.GP_PAINT_INST);
      window.GP_PAINT_INST = paint; document.addEventListener("gpinstall", paint); paint();
    })();
    $("#pws").onchange = function () { ["pw0", "pw1", "pw2"].forEach(function (i) { $("#" + i).type = $("#pws").checked ? "text" : "password"; }); };
    $("#pf").onsubmit = function (e) {
      e.preventDefault(); var m = $("#pm"), cur = $("#pw0").value, n1 = $("#pw1").value, n2 = $("#pw2").value;
      if (!u || !u.email) return flash(m, "Please sign in again.", false);
      if (n1.length < 8) return flash(m, "The new password must have at least 8 characters.", false);
      if (/^(123456|12345678|password|qwerty|0+|1+)/i.test(n1) || n1 === cur) return flash(m, "Choose a different, harder password.", false);
      if (n1 !== n2) return flash(m, "The two new passwords are not the same.", false);
      var b = $("#pgo"); b.disabled = true;
      var cred = firebase.auth.EmailAuthProvider.credential(u.email, cur);
      u.reauthenticateWithCredential(cred).then(function () { return u.updatePassword(n1); }).then(function () {
        b.disabled = false; $("#pf").reset(); flash(m, "Done. Your password has been changed. Use the new one next time you sign in.", true);
      }).catch(function (er) {
        b.disabled = false;
        var c = er && er.code || "";
        flash(m, /wrong-password|invalid-credential|invalid-login/.test(c) ? "The current password is not correct." : /weak/.test(c) ? "That password is too weak. Try a longer one." : /too-many/.test(c) ? "Too many tries. Wait a few minutes and try again." : "Could not change the password. Check your connection and try again.", false);
      });
    };
    $("#pr").onclick = function () {
      if (!email) return;
      auth.sendPasswordResetEmail(email).then(function () { flash($("#rm"), "A reset link was sent to " + email + ". Check your inbox and spam folder.", true); }).catch(function () { flash($("#rm"), "Could not send the link. Try again in a minute.", false); });
    };
  }

  /* ---------- enquiries ---------- */
  function enqView(v) {
    v.innerHTML = '<div class="card"><h2>All enquiries</h2><p class="hint">Each one also opened WhatsApp on the visitor phone.</p><p><button class="btn ghost" id="csv">Download as spreadsheet</button></p><div id="el"></div></div>';
    var rows = [];
    function cell(x) { x = String(x == null ? "" : x); if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; }
    $("#csv").onclick = function () {
      if (!rows.length) return alert("There are no enquiries to download yet.");
      var out = [["Date", "Name", "Phone", "Course", "Message", "Status"]].concat(rows.map(function (e) {
        return [e.createdAt ? e.createdAt.toDate().toLocaleString("en-GB") : "", e.name, e.phone, e.course, e.message, e.status];
      })).map(function (r) { return r.map(cell).join(","); }).join("\r\n");
      var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + out], { type: "text/csv;charset=utf-8" }));
      a.download = "enquiries-" + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); a.remove();
    };
    viewUnsub = db.collection("enquiries").orderBy("createdAt", "desc").limit(200).onSnapshot(function (q) {
      var l = $("#el"); if (!l) return;
      rows = q.docs.map(function (d) { return d.data(); });
      if (q.empty) { l.innerHTML = '<p class="hint">No enquiries yet.</p>'; return; }
      l.innerHTML = q.docs.map(function (d) {
        var e = d.data(), when = e.createdAt ? e.createdAt.toDate().toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
        var ph = String(e.phone || "").replace(/\D/g, ""); if (ph.length === 10) ph = "233" + ph.slice(1);
        return '<div class="enq ' + (e.status === "new" ? "new" : "") + '"><div class="h"><b>' + esc(e.name) + '</b><span class="m">' + esc(when) + '</span></div>' +
          '<div>' + esc(e.course || "") + '</div>' + (e.message ? '<div class="m">' + esc(e.message) + '</div>' : "") +
          '<div class="a"><a class="btn sm dark" href="tel:' + esc(e.phone) + '">Call ' + esc(e.phone) + '</a><a class="btn sm" href="https://wa.me/' + esc(ph) + '" target="_blank" rel="noopener">WhatsApp</a>' +
          '<select data-st="' + d.id + '"><option value="new"' + (e.status === "new" ? " selected" : "") + '>New</option><option value="contacted"' + (e.status === "contacted" ? " selected" : "") + '>Contacted</option><option value="done"' + (e.status === "done" ? " selected" : "") + '>Done</option></select>' +
          '<button class="btn sm danger" data-del="' + d.id + '">Delete</button></div></div>';
      }).join("");
    });
    v.onchange = function (e) { var id = e.target.getAttribute && e.target.getAttribute("data-st"); if (id) db.collection("enquiries").doc(id).update({ status: e.target.value }); };
    v.onclick = function (e) { var id = e.target.getAttribute && e.target.getAttribute("data-del"); if (id && confirm("Delete this enquiry?")) db.collection("enquiries").doc(id).delete(); };
  }

  /* ---------- new student registrations ---------- */
  function regView(v) {
    v.innerHTML = '<div class="card"><h2>Registrations</h2><p class="hint">Call or message each student, then change the status so you know who has been contacted. Notes are private and only you can see them.</p>' +
      '<div class="chips" id="rf"></div><p style="margin:12px 0 0"><button class="btn ghost" id="rcsv" type="button">Download as spreadsheet</button></p><div id="rl"></div></div>';
    var rows = [], filter = "all", ST = [["new", "New"], ["contacted", "Contacted"], ["registered", "Registered"], ["notcoming", "Not coming"]];
    function cell(x) { x = String(x == null ? "" : x); if (/^[=+\-@\t\r]/.test(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; }
    function when(r, long) { return r.createdAt && r.createdAt.toDate ? r.createdAt.toDate().toLocaleString("en-GB", long ? { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""; }
    function age(dob) { if (!dob) return ""; var d = new Date(dob); if (isNaN(d)) return ""; var n = new Date(), a = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--; return a > 0 && a < 110 ? a + " years" : ""; }
    $("#rcsv").onclick = function () {
      if (!rows.length) return alert("There are no registrations to download yet.");
      var out = [["Date", "Name", "Phone", "Email", "Date of birth", "Gender", "Area", "Course", "Holds a licence", "Class days", "Start", "Notes from student", "Status", "Your note"]].concat(rows.map(function (x) {
        var r = x.d; return [when(r, true), r.name, r.phone, r.email, r.dob, r.gender, r.area, r.course, r.hasLicence, r.days, r.start, r.notes, r.status, r.adminNote];
      })).map(function (r) { return r.map(cell).join(","); }).join("\r\n");
      var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + out], { type: "text/csv;charset=utf-8" }));
      a.download = "registrations-" + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); a.remove();
    };
    function draw() {
      var cnt = { all: rows.length }; ST.forEach(function (s) { cnt[s[0]] = 0; }); rows.forEach(function (x) { cnt[x.d.status] = (cnt[x.d.status] || 0) + 1; });
      $("#rf").innerHTML = [["all", "All"]].concat(ST).map(function (s) { return '<button type="button" class="chip' + (filter === s[0] ? " on" : "") + '" data-f="' + s[0] + '">' + s[1] + ' (' + (cnt[s[0]] || 0) + ')</button>'; }).join("");
      var l = $("#rl"), list = rows.filter(function (x) { return filter === "all" || x.d.status === filter; });
      if (!rows.length) { l.innerHTML = '<p class="hint" style="margin-top:14px">No registrations yet. When a student fills in the Register form on your website, it appears here.</p>'; return; }
      if (!list.length) { l.innerHTML = '<p class="hint" style="margin-top:14px">Nothing in this list.</p>'; return; }
      l.innerHTML = list.map(function (x) {
        var r = x.d, ph = String(r.phone || "").replace(/\D/g, ""); if (ph.length === 10) ph = "233" + ph.slice(1);
        var first = String(r.name || "").split(/\s+/)[0];
        var wa = "https://wa.me/" + ph + "?text=" + encodeURIComponent("Hello " + first + ", this is Gracious Pearl Driving Academy. Thank you for registering on our website for " + (r.course || "a course") + ". ");
        var facts = [["Course", r.course], ["Area", r.area], ["Date of birth", r.dob ? r.dob + (age(r.dob) ? " (" + age(r.dob) + ")" : "") : ""], ["Gender", r.gender], ["Email", r.email], ["Holds a licence", r.hasLicence], ["Class days", r.days], ["Wants to start", r.start]].filter(function (f) { return f[1]; });
        return '<div class="enq ' + (r.status === "new" ? "new" : "") + '"><div class="h"><b>' + esc(r.name) + '</b><span class="m">' + esc(when(r)) + '</span></div>' +
          '<dl class="facts">' + facts.map(function (f) { return '<div><dt>' + f[0] + '</dt><dd>' + esc(f[1]) + '</dd></div>'; }).join("") + '</dl>' +
          (r.notes ? '<div class="m">&ldquo;' + esc(r.notes) + '&rdquo;</div>' : "") +
          '<textarea class="rnote" data-note="' + x.id + '" rows="2" maxlength="500" placeholder="Your private note, for example: called, will come on Monday">' + esc(r.adminNote || "") + '</textarea>' +
          '<div class="a"><a class="btn sm dark" href="tel:' + esc(r.phone) + '">Call ' + esc(r.phone) + '</a><a class="btn sm" href="' + esc(wa) + '" target="_blank" rel="noopener">WhatsApp</a>' +
          '<select data-st="' + x.id + '">' + ST.map(function (s) { return '<option value="' + s[0] + '"' + (r.status === s[0] ? " selected" : "") + '>' + s[1] + '</option>'; }).join("") + '</select>' +
          '<button class="btn sm danger" data-del="' + x.id + '" type="button">Delete</button></div></div>';
      }).join("");
    }
    viewUnsub = db.collection("registrations").orderBy("createdAt", "desc").limit(300).onSnapshot(function (q) {
      if (!$("#rl")) return;
      var keep = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute("data-note");
      if (keep) return;                       // do not redraw while a note is being typed
      rows = q.docs.map(function (d) { return { id: d.id, d: d.data() }; }); draw();
    });
    v.onclick = function (e) {
      var f = e.target.closest && e.target.closest("[data-f]"); if (f) { filter = f.getAttribute("data-f"); draw(); return; }
      var id = e.target.getAttribute && e.target.getAttribute("data-del");
      if (id && confirm("Delete this registration? This cannot be undone.")) db.collection("registrations").doc(id).delete();
    };
    v.onchange = function (e) {
      var t = e.target, id = t.getAttribute && t.getAttribute("data-st");
      if (id) db.collection("registrations").doc(id).update({ status: t.value });
    };
    v.addEventListener("focusout", function (e) {
      var t = e.target, id = t.getAttribute && t.getAttribute("data-note");
      if (id) db.collection("registrations").doc(id).update({ adminNote: t.value.slice(0, 500) });
    });
  }
})();
