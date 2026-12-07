/* Online registration for new students. Details go to the dashboard (Students) so the academy can call and complete the registration. */
(function () {
  "use strict";
  var dlg = document.getElementById("reg"); if (!dlg) return;
  var form = document.getElementById("regf"), err = document.getElementById("reg-err"), send = document.getElementById("reg-send");
  var wrap = document.getElementById("reg-form-wrap"), done = document.getElementById("reg-done");
  var last = null;

  function show(el, on) { if (el) el.hidden = !on; }
  function open() {
    last = document.activeElement;
    show(wrap, true); show(done, false); show(err, false); send.disabled = false; send.textContent = "Send my details";
    if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute("open", "");
    document.documentElement.classList.add("rg-lock");
    setTimeout(function () { var f = document.getElementById("r-name"); if (f && !f.value) f.focus(); }, 60);
    try { if (location.hash !== "#register") history.replaceState(null, "", "#register"); } catch (e) {}
  }
  function close() {
    if (dlg.close && dlg.open) dlg.close(); else dlg.removeAttribute("open");
    document.documentElement.classList.remove("rg-lock");
    try { if (location.hash === "#register") history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    if (last && last.focus) try { last.focus(); } catch (e) {}
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-reg]");
    if (a) { e.preventDefault(); var want = a.getAttribute("data-course"), sel = document.getElementById("r-course"); if (want && sel) sel.value = want; var m = document.getElementById("menu"), b = document.getElementById("burger"); if (m && m.classList) m.classList.remove("open"); if (b) b.setAttribute("aria-expanded", "false"); open(); }
  });
  document.getElementById("reg-x").onclick = close;
  document.getElementById("reg-close2").onclick = close;
  dlg.addEventListener("close", function () { document.documentElement.classList.remove("rg-lock"); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) close(); });
  if (location.hash === "#register") window.addEventListener("load", open);
  window.addEventListener("hashchange", function () { if (location.hash === "#register" && !dlg.open) open(); });

  function problem(msg, id) { err.textContent = msg; show(err, true); var f = id && document.getElementById(id); if (f) f.focus(); }
  function val(id) { var f = document.getElementById(id); return f ? String(f.value || "").trim() : ""; }

  form.addEventListener("submit", function (e) {
    e.preventDefault(); show(err, false);
    if (val("r-hp")) { showDone("", ""); return; }               // spam trap: pretend it worked
    var name = val("r-name"), phone = val("r-phone").replace(/[^\d+]/g, ""), email = val("r-email"), course = val("r-course");
    if (name.length < 2) return problem("Please enter your full name.", "r-name");
    if (!/^\+?\d{9,14}$/.test(phone)) return problem("Please enter a phone number we can call, for example 0244 000 000.", "r-phone");
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return problem("That email address does not look right. You can also leave it empty.", "r-email");
    if (!course) return problem("Please choose the course you want.", "r-course");
    if (!document.getElementById("r-ok").checked) return problem("Please tick the box so we can contact you.", "r-ok");
    var dob = val("r-dob");
    if (dob) { var d = new Date(dob), now = new Date(); if (isNaN(d) || d > now || d.getFullYear() < 1930) return problem("Please check the date of birth.", "r-dob"); var lim = new Date(now.getFullYear() - 18, now.getMonth(), now.getDate()); if (d > lim) return problem("You must be 18 or older to register. If you are younger, please call the academy.", "r-dob"); }
    var rec = {
      name: name, phone: phone, email: email, dob: dob, gender: val("r-gender"), area: val("r-area"), course: course,
      hasLicence: val("r-lic"), days: val("r-days"), start: val("r-start"), notes: val("r-notes")
    };
    send.disabled = true; send.textContent = "Sending…";
    var p;
    if (window.GP_PREVIEW) p = new Promise(function (ok) { setTimeout(ok, 600); });
    else if (window.GP_SAVE_REG) p = Promise.race([window.GP_SAVE_REG(rec), new Promise(function (_, no) { setTimeout(function () { no(new Error("timeout")); }, 15000); })]);
    else p = Promise.reject(new Error("offline"));
    p.then(function () { showDone(name, phone); }).catch(function () {
      send.disabled = false; send.textContent = "Send my details";
      problem("Sorry, your details could not be sent. Check your internet and try again, or call 0553 111 634 or message us on WhatsApp.");
    });
  });

  function showDone(name, phone) {
    show(wrap, false); show(done, true);
    var first = String(name || "").split(/\s+/)[0];
    document.getElementById("reg-done-h").textContent = first ? "Thank you, " + first : "Thank you";
    document.getElementById("reg-done-p").textContent = phone ? "Your details have been sent. The academy will call you on " + phone + " to complete your registration." : "Your details have been sent. The academy will call you soon to complete your registration.";
    var wa = document.getElementById("reg-wa"), n = window.GP_WA || "233249448645";
    wa.href = "https://wa.me/" + n + "?text=" + encodeURIComponent("Hello Gracious Pearl Driving Academy, I have just registered online" + (name ? " as " + name : "") + ".");
    form.reset();
    var box = dlg.querySelector(".rg-box"); if (box) box.scrollTop = 0;
  }
})();
