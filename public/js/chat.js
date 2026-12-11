/* Website assistant "Pearl": answers common questions from a list of approved answers (no AI service, no cost).
   It copes with typos and short-hand, answers two questions at once, remembers what was just discussed, and hands over to the school when it is not sure.
   After 2 minutes of chatting, or when it cannot help, it points the visitor to the school by WhatsApp and phone. */
(function () {
  "use strict";
  var HANDOFF_MS = 120000;
  var DEF = { phone1: "0553111634", phone2: "0544959181", whatsapp: "0249448645", email: "graciouspearldrivingsch1144@gmail.com", address: "Bankyease, around Logos Town Junction, Takoradi", hours: "Mon to Fri 8:00 AM to 5:00 PM, Saturday 9:00 AM to 5:00 PM, Sunday 12:30 PM to 5:00 PM." };
  var items = (window.GP_CHAT_DEFAULTS || []).slice();
  var tracked = false, handed = false, timer = null, started = false;
  var ctx = { name: "", topic: null, offer: null, misses: 0, n: 0 };

  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function cfg() { return Object.assign({}, DEF, window.GP_CFG || {}); }
  function digits(n) { return String(n || "").replace(/\D/g, ""); }
  function pretty(n) { n = digits(n); return n.length === 10 ? n.slice(0, 4) + " " + n.slice(4, 7) + " " + n.slice(7) : n; }
  function intl(n) { n = digits(n); return n.length === 10 ? "233" + n.slice(1) : n; }
  function feeVal(key) {
    var el = document.querySelector('[data-fee="' + key + '"]'); var m = el ? el.textContent.match(/GHS\s*[\d,]+/) : null;
    return m ? m[0].replace(/\s+/g, " ") : "";
  }
  function feeLine(key, label) { var t = feeVal(key); return t ? "• " + label + ": " + t : ""; }
  var FEEKEYS = [["forklift2w", "Forklift, 2 weeks"], ["forklift1m", "Forklift, 1 month"], ["excavator", "Excavator, 2 months"], ["loader", "Wheel loader, 2 months"], ["crane", "Mobile crane, 2 months"], ["tipper", "Tipper truck, 2 months"]];
  var LICKEYS = [["licA", "Class A (motorbike)"], ["licB", "Class B (normal car)"], ["licBP", "Class B premium package (licence processed in 2 weeks)"], ["licC", "Class C (bus)"], ["licD", "Class D (truck)"], ["licE", "Class E (tractor)"], ["licF", "Class F"], ["licBE", "Class BE"], ["licDE", "Class DE"]];
  function fill(a) {
    var c = cfg();
    var fees = FEEKEYS.map(function (f) { return feeLine(f[0], f[1]); }).filter(Boolean).join("\n");
    var lic = LICKEYS.map(function (f) { return feeLine(f[0], f[1]); }).filter(Boolean).join("\n");
    var prem = (feeLine("licBP", "x").split(": ")[1]) || "";
    var fork = [feeLine("forklift2w", "2 weeks"), feeLine("forklift1m", "1 month")].filter(Boolean).join("\n");
    return String(a).replace(/\{fees\}/g, fees || "Please call us for the current fees.").replace(/\{forklift\}/g, fork).replace(/\{licfees\}/g, lic || "Please call us for the current fees.").replace(/\{premium\}/g, prem || "a special fee")
      .replace(/\{phone1\}/g, pretty(c.phone1)).replace(/\{phone2\}/g, pretty(c.phone2)).replace(/\{whatsapp\}/g, pretty(c.whatsapp))
      .replace(/\{email\}/g, c.email).replace(/\{address\}/g, c.address).replace(/\{hours\}/g, c.hours);
  }


  /* ---------- understanding the visitor ---------- */
  var SLANG = { u: "you", ur: "your", wat: "what", wats: "whats", hw: "how", pls: "please", plz: "please", abt: "about", mch: "much", cls: "class", wen: "when", wer: "where", whr: "where", hv: "have", dis: "this", dat: "that", lisence: "licence", lisense: "licence", license: "licence", licens: "licence", lincence: "licence", lincense: "licence", licnce: "licence", registar: "register", reigster: "register", regester: "register" };
  var VOC = ["forklift", "excavator", "loader", "crane", "tipper", "motorbike", "tractor", "premium", "polishing", "register", "registration", "location", "duration", "instructor", "instructors", "theory", "practical", "weekend", "licence", "classes", "payment", "installment"];
  function fixTypo(w) {
    if (w.length < 5 || VOC.indexOf(w) > -1) return w;
    for (var i = 0; i < VOC.length; i++) { var v = VOC[i]; if (v.charAt(0) === w.charAt(0) && lev(w, v) <= (v.length >= 8 ? 2 : 1)) return v; }
    return w;
  }
  function norm(s) {
    var t = String(s).toLowerCase().replace(/ɛ/g, "e").replace(/ɔ/g, "o").replace(/[^a-z0-9+ ]+/g, " ").replace(/\s+/g, " ").trim();
    if (!t) return "  ";
    return " " + t.split(" ").map(function (w) { return fixTypo(SLANG[w] || w); }).join(" ") + " ";
  }
  function words(q) { var t = q.trim(); return t ? t.split(" ").length : 0; }
  function lev(a, b) {
    var m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9;
    var p = [], i, j; for (j = 0; j <= n; j++) p[j] = j;
    for (i = 1; i <= m; i++) { var c = [i]; for (j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1)); p = c; }
    return p[n];
  }
  function scored(q) {
    var toks = q.trim().split(" "), out = [];
    items.forEach(function (it) {
      var s = 0;
      String(it.k || "").split(",").forEach(function (k) {
        k = norm(k); var t = k.trim(); if (t.length < 2) return;
        if (q.indexOf(k) > -1 || (t.length > 4 && q.indexOf(" " + t + "s ") > -1) || (t.length > 5 && q.indexOf(" " + t) > -1)) { s += 1 + t.split(" ").length; return; }
        if (t.length >= 5 && t.indexOf(" ") < 0) { // typo tolerance, e.g. "registeration", "lisence", "forklit"
          var lim = t.length >= 8 ? 2 : 1;
          for (var i = 0; i < toks.length; i++) { var w = toks[i]; if (w.length >= 5 && w.charAt(0) === t.charAt(0) && lev(w, t) <= lim) { s += 1.6; break; } }
        }
      });
      if (s > 0) out.push({ it: it, s: s });
    });
    out.sort(function (a, b) { return b.s - a.s; });
    return out;
  }
  function match(text) { var r = scored(norm(text)); return r.length ? r[0].it : null; }
  function share(a, b) { return ["{licfees}", "{fees}", "{forklift}"].some(function (p) { return a.indexOf(p) > -1 && b.indexOf(p) > -1; }); }

  var HUMAN = /\b(human|real person|someone|somebody|agent|staff|manager|ceo|speak to|talk to|call me|phone me|complain|complaint|urgent)\b/i;
  var FEEWORD = /\b(fee|fees|price|prices|cost|costs|how much|charge|charges|amount)\b/;
  var LICL = { A: ["licA", "Class A (motorbike)"], B: ["licB", "Class B (normal car)"], BP: ["licBP", "The Class B premium package"], C: ["licC", "Class C (bus)"], D: ["licD", "Class D (truck)"], E: ["licE", "Class E (tractor)"], F: ["licF", "Class F"], BE: ["licBE", "Class BE"], DE: ["licDE", "Class DE"] };
  function licClass(q, feeAsked) {
    var m = q.match(/ (?:class|category|cat|type) (be|de|a|b|c|d|e|f)(?: |$)/); if (m) return m[1].toUpperCase();
    if (/ (premium|b\+|bp) /.test(q)) return "BP";
    if (/ (tipper|excavator|loader|crane|forklift|fork lift) /.test(q)) return null;
    if (/ (motorbike|motor bike|motorcycle|motor cycle|okada|bike) /.test(q)) return "A";
    if (/ (bus|trotro|minibus) /.test(q)) return "C";
    if (/ (truck|lorry) /.test(q)) return "D";
    if (/ tractor /.test(q)) return "E";
    if (feeAsked && / (normal car|private car|car|saloon) /.test(q)) return "B";
    return null;
  }
  function licAnswer(c) {
    var d = LICL[c], v = feeVal(d[0]); if (!v) return null;
    if (c === "BP") return d[1] + " is " + v + ", and your licence is processed in 2 weeks.";
    if (c === "B") { var p = feeVal("licBP"); return d[1] + " is " + v + "." + (p ? " There is also a premium package at " + p + " where your licence is processed in 2 weeks." : ""); }
    return d[1] + " is " + v + ".";
  }
  var EQ = [
    [/ (forklift|fork lift) /, function () { var a = feeVal("forklift2w"), b = feeVal("forklift1m"); if (!a && !b) return null; return "Forklift training is " + (a ? a + " for 2 weeks" : "") + (a && b ? ", or " : "") + (b ? b + " for 1 month" : "") + "."; }],
    [/ excavator /, function () { var v = feeVal("excavator"); return v ? "The excavator course (2 months) is " + v + "." : null; }],
    [/ (wheel loader|loader) /, function () { var v = feeVal("loader"); return v ? "The wheel loader course (2 months) is " + v + "." : null; }],
    [/ crane /, function () { var v = feeVal("crane"); return v ? "The mobile crane course (2 months) is " + v + "." : null; }],
    [/ tipper /, function () { var v = feeVal("tipper"); return v ? "The tipper truck course (2 months) is " + v + "." : null; }]
  ];

  /* things the assistant should not guess about: it says so and brings in the school */
  var UNSURE = [
    [/ (instalment|installment|installments|instalments|part payment|part pay|pay in parts|pay in bits|pay small small|deposit|momo|mobile money|bank transfer|how do i pay|how can i pay|payment method|payment plan|discount|discounts|bargain|negotiate|negotiable|reduce the price) /, "Payment arrangements are agreed with the academy directly. For the full details, please contact the team:"],
    [/ (how old|age limit|minimum age|years old|too young|too old|under age|underage|age requirement) /, "You must be 18 or older to register with the academy. If your situation is different, the school can advise you:"],
    [/ (refund|certificate|job placement|find me a job|employ|exam date|test date|driving test|own car|my car|automatic|manual gear|transmission|gear type|how many hours|how many lessons|how many days a week|lesson time|female instructor|woman instructor) /, "Thank you for your question. For accurate details, please contact the academy directly:"]
  ];

  var SUGG = {
    fee: [["Class B fee", "How much is Class B?"], ["Premium package", "What is the premium package?"], ["How long?", "How long is the course?"], ["Register", "How do I register?"]],
    classes: [["Class B fee", "How much is Class B?"], ["Motorbike fee", "How much is Class A?"], ["Bus fee", "How much is Class C?"], ["Register", "How do I register?"]],
    duration: [["Fees", "How much are the fees?"], ["Class days", "When are classes?"], ["Register", "How do I register?"]],
    days: [["Fees", "How much are the fees?"], ["Location", "Where are you?"], ["Register", "How do I register?"]],
    location: [["Class days", "When are classes?"], ["Phone numbers", "What are your phone numbers?"], ["Register", "How do I register?"]],
    register: [["Fees", "How much are the fees?"], ["Class days", "When are classes?"], ["Contact the academy", "I want to speak to someone"]]
  };
  var MAIN = [["Course fees", "How much are the fees?"], ["Driving classes", "Which licence classes do you teach?"], ["How long?", "How long is the course?"], ["How to register", "How do I register?"], ["Location", "Where are you?"]];
  var MONEY = ["fee", "classes"];
  function topicOf(it) {
    var k = String(it.k || "").toLowerCase().split(",")[0];
    if (/fee|price|premium|cheap|afford/.test(k)) return "fee";
    if (/licence|license|class a/.test(k)) return "classes";
    if (/how long|duration/.test(k)) return "duration";
    if (/when|class days/.test(k)) return "days";
    if (/where|location/.test(k)) return "location";
    if (/register|enrol/.test(k)) return "register";
    return null;
  }

  /* ---------- how it talks ---------- */
  function pick(a) { ctx.n++; return a[ctx.n % a.length]; }
  function nm() { return ctx.name ? ", " + ctx.name : ""; }
  function timeGreet() { var h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; }
  function welcome(twi) { return (twi ? "Akwaaba" : timeGreet()) + (ctx.name ? ", " + ctx.name : "") + "! Welcome to Gracious Pearl Driving Academy in Takoradi. I can help with fees, licence classes, class days, how long the course is and how to register. What would you like to know?"; }
  var OPEN = ["", "", "Certainly. ", ""];
  function polish(t, topic, pre) {
    if (pre || /^(Yes|Sure|Of course|We are|Hello)/.test(t) || !topic) return t;
    var o = pick(OPEN); return o + t;
  }
  var GREETW = "hello|hi|hey|hallo|hiya|howdy|good morning|good afternoon|good evening|morning|afternoon|evening|akwaaba|maakye|maaha|maadwo";
  var GRE = new RegExp("^ (?:(?:" + GREETW + ") )+");

  function R(parts, o) { o = o || {}; o.parts = [].concat(parts); return o; }
  function handoff(text, o) { o = o || {}; o.handoff = true; return R(text, o); }

  function respond(raw) {
    var q = norm(raw), wc = words(q), prefix = "";
    if (wc === 0) return R("I did not receive a question. Please type it again.");
    // 1. is it a person?
    if (/ (are you|r you|is this|am i talking to|am i chatting with) (a |an |the )?(bot|robot|real|human|person|ai|machine|computer|automated|chatbot|real person) /.test(q))
      return handoff("I am the academy's automated assistant and can answer most questions straight away. To speak with a member of the team, please use one of the options below:");
    if (HUMAN.test(raw)) return handoff("Certainly. You can reach the academy directly here:");
    // 2. name
    var nmm = raw.match(/\b(?:my name is|my name's|call me|me ne|this is)\s+([A-Za-z][A-Za-z'-]{1,19})\b/i) || (wc <= 3 ? raw.match(/\b(?:i am|i'm|im)\s+([A-Za-z][A-Za-z'-]{1,19})\s*[.!]?$/i) : null);
    if (nmm && !/^(interested|looking|here|new|a|an|the|student|planning|ready|from|in|not|so|just|very|still|trying|wanting|want|going|thinking|calling|writing|asking|sorry|fine|good|well|okay|ok|happy|confused|late|please|learning|driving|searching|coming|living|working|unable|about|too)$/i.test(nmm[1])) {
      ctx.name = nmm[1].charAt(0).toUpperCase() + nmm[1].slice(1).toLowerCase();
      var rest = norm(raw.replace(nmm[0], " "));
      if (words(rest) <= 1) return R("Nice to meet you, " + ctx.name + ". What would you like to know about the academy?", { chips: MAIN });
      prefix = "Nice to meet you, " + ctx.name + ". "; q = rest; wc = words(q);
    }
    // 3. greeting at the start
    var twi = /^ (akwaaba|maakye|maaha|maadwo) /.test(q), gm = q.match(GRE);
    if (gm) {
      var rest2 = q.replace(GRE, " ");
      var left = rest2.replace(/ (there|sir|madam|ma|please|everyone|good|team|admin|academy|school|gracious|pearl|driving|how are you|how r you|how far) /g, " ").trim();
      if (!left) return R(welcome(twi), { chips: MAIN });
      q = rest2; wc = words(q); var gw = (gm[0].match(/good (morning|afternoon|evening)/) || [])[0]; prefix = prefix || (twi ? "Akwaaba. " : gw ? gw.charAt(0).toUpperCase() + gw.slice(1) + ". " : "Hello. ");
    }
    // 4. small talk
    if (/ (how are you|how r you|how do you do|hows it going|how is it going|how you dey|how far|wassup|whats up|how are things|how was your day) /.test(q) && wc <= 7)
      return R(pick(["I am well, thank you. How may I help you today?", "I am well, thank you. What would you like to know about the academy?"]), { chips: MAIN });
    if (/ (who are you|your name|what is your name|whats your name|who am i talking to|who is this) /.test(q) && wc <= 7)
      return R("I am the Gracious Pearl Driving Academy assistant. I can answer questions about courses, fees, class days and registration, and I will direct you to the team for anything else.", { chips: MAIN });
    if (wc <= 5 && / (thanks|thank you|thank|thankyou|medaase|appreciate|cheers) /.test(q))
      return R(pick(["You are welcome" + nm() + ". If you have another question, just ask.", "My pleasure" + nm() + ". Is there anything else you would like to know?", "You are most welcome" + nm() + ". You can also call {phone1} or WhatsApp {whatsapp} at any time."]));
    if (wc <= 5 && / (bye|goodbye|good night|goodnight|see you|see you later|take care|talk later) /.test(q))
      return R("Thank you for visiting Gracious Pearl Driving Academy" + nm() + ". Take care, and we hope to see you soon.");
    if (wc <= 4 && /^ (nice|great|good|cool|wow|awesome|amazing|beautiful|lovely|good job|well done) /.test(q))
      return R("Thank you. Is there anything else you would like to know?");
    if (/^ (no|nope|nothing|no thanks|nothing else|nope thanks|that is all|thats all|thats all thanks|i am fine|im fine|no thank you) $/.test(q))
      return R("No problem" + nm() + ". If you think of anything else, just ask. You can also call {phone1} or WhatsApp {whatsapp} any time.");
    if (/^ (yes|yeah|yep|yea|sure|ok|okay|alright|yoo|oky|k|noted|go ahead|please|ok then|alright then|yes please) $/.test(q)) {
      if (ctx.offer === "register") { ctx.offer = null; var rm = match("how do i register"); if (rm) return R(rm.a, { topic: "register" }); }
      return R("What would you like to know? You can ask about fees, class days, course length or how to register.", { chips: MAIN });
    }
    // 5. things it should not guess
    for (var u = 0; u < UNSURE.length; u++) if (UNSURE[u][0].test(q)) return handoff(UNSURE[u][1], { ask: raw });
    // 6. a specific fee (one class, one machine), also as a follow-up such as "and class C?"
    var feeAsked = FEEWORD.test(q) || (ctx.topic === "fee" && wc <= 6);
    if (feeAsked) {
      var lc = licClass(q, true), la = lc ? licAnswer(lc) : null;
      if (la) { ctx.topic = "fee"; ctx.offer = "register"; return R((prefix + polish(la, "fee", prefix)) , { parts2: ["Would you like to know how to register, or the fee for another class?"], topic: "fee" }); }
      for (var e = 0; e < EQ.length; e++) if (EQ[e][0].test(q)) { var ea = EQ[e][1](); if (ea) { ctx.topic = "fee"; ctx.offer = "register"; return R(prefix + polish(ea, "fee", prefix), { parts2: ["Would you like to know how to register, or the fee for another course?"], topic: "fee" }); } }
    }
    // 6b. "do you teach bus driving?", "tell me about class BE"
    var lca = wc <= 9 ? licClass(q, false) : null;
    if (lca && lca !== "BP" && feeVal(LICL[lca][0])) {
      var lab = LICL[lca][1], fv = feeVal(LICL[lca][0]), pp = lca === "B" ? feeVal("licBP") : "";
      ctx.topic = "fee"; ctx.offer = "register";
      return R(prefix + "Yes, we teach " + lab + ". The fee is " + fv + "." + (pp ? " There is also a premium package at " + pp + " where your licence is processed in 2 weeks." : ""), { parts2: ["Would you like to know how to register?"], topic: "fee" });
    }
    // 7. normal answers (two questions in one message get two answers)
    var hits = scored(q);
    if (hits.length) {
      var best = hits[0], parts = [], second = null;
      for (var i = 1; i < hits.length; i++) { if (hits[i].s >= best.s * 0.6 && hits[i].it.a !== best.it.a && !share(best.it.a, hits[i].it.a) && !(MONEY.indexOf(topicOf(best.it)) > -1 && MONEY.indexOf(topicOf(hits[i].it)) > -1)) { second = hits[i]; break; } }
      var t1 = topicOf(best.it); ctx.topic = t1; ctx.misses = 0;
      parts.push(prefix + polish(fill(best.it.a), t1, prefix));
      if (second) parts.push(fill(second.it.a));
      var res = R(parts, { topic: second ? null : t1 });
      if (t1 === "classes" && !second) res.parts2 = ["Which class are you interested in? I can tell you the fee."];
      if (t1 === "fee" || t1 === "classes") ctx.offer = "register";
      return res;
    }
    // 8. not sure
    ctx.misses++;
    if (ctx.misses === 1 && wc <= 7)
      return R(prefix + pick(["I want to make sure I give you the correct information. Could you rephrase your question? I can help with fees, licence classes, class days and registration.", "I did not quite understand that. Could you rephrase it? I can help with fees, licence classes, class days, course length and registration."]), { chips: MAIN });
    ctx.misses = 0;
    return handoff("Thank you for your question. For more information, please contact the academy directly on WhatsApp or by phone:", { ask: raw });
  }

  /* ----- UI ----- */
  var root, panel, log, form, input, launcher, chipsEl, tease, stEl;
  function seen() { try { return sessionStorage.getItem("gp_tease") === "1"; } catch (e) { return false; } }
  function showTease() { if (!panel.hidden || seen()) return; tease.hidden = false; setTimeout(function () { hideTease(false); }, 12000); }
  function hideTease(remember) { tease.hidden = true; if (remember) { try { sessionStorage.setItem("gp_tease", "1"); } catch (e) {} } }
  /* opening hours (Ghana time is GMT all year): Mon-Fri 8:00-17:00, Sat 9:00-17:00, Sun 12:30-17:00 */
  function openNow() {
    var d = new Date(), day = d.getUTCDay(), m = d.getUTCHours() * 60 + d.getUTCMinutes();
    var from = day === 0 ? 750 : day === 6 ? 540 : 480, to = 1020;
    return m >= from && m < to;
  }
  function statusText() { return openNow() ? "Academy open now. Replies instantly." : "Academy closed now. Replies instantly."; }
  function build() {
    root = document.createElement("div"); root.className = "cb-root";
    root.innerHTML =
      '<div class="cb-tease" hidden><button type="button" class="cb-tx" aria-label="Dismiss">&times;</button><span>Need help choosing a course? Ask us.</span></div><button class="cb-launch" type="button" aria-label="Open chat assistant" aria-expanded="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><span>Ask us</span></button>' +
      '<section class="cb-panel" role="dialog" aria-label="Chat with the academy assistant" hidden>' +
        '<header><img class="cb-av" src="img/favicon.png" alt="" width="40" height="40"><div class="cb-ht"><b>Gracious Pearl Assistant</b><small class="cb-st">Automated assistant. Replies instantly.</small></div><button type="button" class="cb-x" aria-label="Close chat">&times;</button></header>' +
        '<div class="cb-log" aria-live="polite"></div>' +
        '<div class="cb-chips"></div>' +
        '<form class="cb-form" autocomplete="off"><input type="text" maxlength="200" placeholder="Type your question" aria-label="Your question" enterkeyhint="send"><button type="submit" aria-label="Send">&#10148;</button></form><p class="cb-note">Automated assistant. Please do not share passwords or payment details here.</p>' +
      '</section>';
    document.body.appendChild(root);
    launcher = root.querySelector(".cb-launch"); panel = root.querySelector(".cb-panel"); log = root.querySelector(".cb-log");
    form = root.querySelector("form"); input = form.querySelector("input"); chipsEl = root.querySelector(".cb-chips");
    setChips(MAIN);
    tease = root.querySelector(".cb-tease"); stEl = root.querySelector(".cb-st");
    tease.querySelector("span").onclick = function () { toggle(true); };
    tease.querySelector(".cb-tx").onclick = function (e) { e.stopPropagation(); hideTease(true); };
    setTimeout(showTease, 9000);
    launcher.onclick = function () { toggle(panel.hidden); };
    root.querySelector(".cb-x").onclick = function () { toggle(false); };
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) toggle(false); });
    form.onsubmit = function (e) { e.preventDefault(); var v = input.value.trim(); if (v) { input.value = ""; ask(v); } };
  }
  function setChips(list) {
    chipsEl.innerHTML = "";
    list.forEach(function (c) { var b = document.createElement("button"); b.type = "button"; b.textContent = c[0]; b.onclick = function () { ask(c[1]); }; chipsEl.appendChild(b); });
    chipsEl.scrollLeft = 0;
  }
  function toggle(open) {
    hideTease(true); if (stEl) stEl.textContent = statusText();
    if (open && !tracked) { tracked = true; if (window.GP_TRACK) window.GP_TRACK("a_chat"); }
    panel.hidden = !open; launcher.setAttribute("aria-expanded", open ? "true" : "false"); root.classList.toggle("open", open);
    if (open) { if (!log.children.length) bot(welcome(false)); setTimeout(function () { input.focus(); }, 50); } else if (launcher) { setTimeout(function () { launcher.focus(); }, 0); }
  }
  function add(cls, html) { var d = document.createElement("div"); d.className = "cb-m " + cls; d.innerHTML = html; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
  function bot(text) { return add("bot", esc(fill(text)).replace(/\n/g, "<br>")); }
  function card(question) {
    var c = cfg(), wa = intl(c.whatsapp);
    var who = ctx.name ? "My name is " + ctx.name + ". " : "";
    var q = question ? 'My question: "' + String(question).slice(0, 140) + '". ' : "";
    var msg = encodeURIComponent("Hello Gracious Pearl Driving Academy, I was chatting on your website. " + who + q + "I would like to ask about your driving school.");
    add("bot card", '<b>Contact the academy</b>' +
      '<a class="cb-b cb-wa" href="https://wa.me/' + wa + '?text=' + msg + '" target="_blank" rel="noopener">Chat on WhatsApp ' + esc(pretty(c.whatsapp)) + '</a>' +
      '<a class="cb-b" href="tel:+' + intl(c.phone1) + '">Call ' + esc(pretty(c.phone1)) + '</a>' +
      '<a class="cb-b" href="tel:+' + intl(c.phone2) + '">Call ' + esc(pretty(c.phone2)) + '</a>' +
      '<span>' + esc(c.address) + '</span><span>' + esc(c.hours) + '</span>');
    handed = true;
  }
  function typeDelay(t) { return 500 + Math.min(String(t).length * 7, 1000); }
  function speak(parts, i, done) {
    if (i >= parts.length) { done(); return; }
    var typing = add("bot typing", "<i></i><i></i><i></i>");
    setTimeout(function () { typing.remove(); bot(parts[i]); speak(parts, i + 1, done); }, typeDelay(parts[i]));
  }
  var busy = false, queue = [];
  function ask(text, echoed) {
    if (!echoed) add("me", esc(text));
    if (!started) { started = true; timer = setTimeout(function () {
      if (handed) return;
      bot("Thank you for your questions. For personal assistance, please contact the academy directly.");
      card();
    }, HANDOFF_MS); }
    if (busy) { queue.push(text); return; }
    busy = true;
    var r;
    try { r = respond(text); } catch (e) { r = handoff("Sorry, something went wrong. Please contact the academy directly:", { ask: text }); }
    var parts = r.parts.slice(); if (r.parts2) parts = parts.concat(r.parts2);
    speak(parts, 0, function () {
      if (r.handoff) card(r.ask);
      setChips(r.chips || SUGG[r.topic] || SUGG[ctx.topic] || MAIN);
      busy = false;
      if (queue.length) ask(queue.shift(), true);
    });
  }

  function init() {
    build();
    // answers edited in the dashboard replace the standard ones when Firebase is available
    var tries = 0, iv = setInterval(function () {
      tries++;
      if (window.firebase && firebase.apps && firebase.apps.length) {
        clearInterval(iv);
        firebase.firestore().collection("settings").doc("chat").get().then(function (d) {
          var list = d.exists && d.data().items; if (list && list.length) items = list;
        }).catch(function () {});
      } else if (tries > 40) clearInterval(iv);
    }, 250);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
