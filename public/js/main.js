(function () {
  "use strict";
  window.GP_WA = window.GP_WA || "233249448645";


  // Mobile menu
  var nav = document.getElementById("nav"), burger = document.getElementById("burger");
  if (nav && burger) {
    var setMenu = function (open) {
      nav.classList.toggle("open", open);
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      burger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };
    burger.addEventListener("click", function () { setMenu(!nav.classList.contains("open")); });
    nav.querySelectorAll("#menu a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("click", function (e) { if (!nav.contains(e.target)) setMenu(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
    window.addEventListener("resize", function () { if (window.innerWidth > 980) setMenu(false); });
  }

  // Photo sliders (home photo and training cars)
  function slider(trackId, dotsId, capId, slideSel, ms) {
    var track = document.getElementById(trackId), dotsBox = document.getElementById(dotsId), cap = document.getElementById(capId);
    if (!track || !dotsBox) return;
    var slides = track.querySelectorAll(slideSel), dots = dotsBox.querySelectorAll("button"), cur = 0, paused = false, reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var show = function (i, smooth) { i = (i + slides.length) % slides.length; track.scrollTo({ left: i * track.clientWidth, behavior: smooth === false || reduce ? "auto" : "smooth" }); };
    var sync = function () {
      var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); if (i === cur) return; cur = i;
      dots.forEach(function (d, k) { d.classList.toggle("on", k === i); d.removeAttribute("aria-current"); });
      if (dots[i]) dots[i].setAttribute("aria-current", "true");
      if (slides[i] && cap) cap.textContent = slides[i].getAttribute("data-cap");
    };
    track.addEventListener("scroll", function () { window.requestAnimationFrame(sync); }, { passive: true });
    dots.forEach(function (d, k) { d.addEventListener("click", function () { show(k); }); });
    track.addEventListener("keydown", function (e) { if (e.key === "ArrowRight") { show(cur + 1); e.preventDefault(); } if (e.key === "ArrowLeft") { show(cur - 1); e.preventDefault(); } });
    var hold = function () { paused = true; }, free = function () { paused = false; };
    ["pointerdown", "touchstart", "mouseenter", "focusin"].forEach(function (ev) { track.addEventListener(ev, hold, { passive: true }); });
    ["pointerup", "touchend", "mouseleave", "focusout"].forEach(function (ev) { track.addEventListener(ev, function () { setTimeout(free, 2500); }, { passive: true }); });
    window.addEventListener("resize", function () { show(cur, false); });
    if (!reduce) setInterval(function () { if (!paused && !document.hidden) show(cur + 1); }, ms);
  }
  slider("hs-track", "hs-dots", "hs-cap", ".hs", 5000);
  slider("cs-track", "cs-dots", "cs-cap", ".cs-s", 4500);
  slider("fk-track", "fk-dots", "fk-cap", ".fk-s", 4500);

  // Gallery filter (works for photos added later from the dashboard too)
  var chips = document.getElementById("chips");
  chips.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    chips.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
    var c = b.getAttribute("data-c");
    document.querySelectorAll("#ggrid figure").forEach(function (f) { f.classList.toggle("hide", c !== "all" && f.getAttribute("data-c") !== c); });
    if (window.GP_GLAYOUT) window.GP_GLAYOUT();
  });

  // Photo viewer
  var lb = document.getElementById("lb"), lbi = lb.querySelector("img");
  var gal = document.getElementById("ggrid");
  function openPhoto(f) { var im = f && f.querySelector("img"); if (!im) return; lbi.src = im.src; lbi.alt = im.alt; lb.classList.add("open"); }
  function makeFocusable() { gal.querySelectorAll("figure").forEach(function (f) { if (f.hasAttribute("tabindex")) return; f.setAttribute("tabindex", "0"); f.setAttribute("role", "button"); var c = f.querySelector("figcaption"); f.setAttribute("aria-label", "View photo: " + (c ? c.textContent : "academy photo")); }); }
  makeFocusable();
  try { new MutationObserver(makeFocusable).observe(gal, { childList: true }); } catch (e) {}
  gal.addEventListener("click", function (e) { openPhoto(e.target.closest("figure")); });
  gal.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { var f = e.target.closest("figure"); if (f) { e.preventDefault(); openPhoto(f); } } });
  lb.addEventListener("click", function () { lb.classList.remove("open"); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") lb.classList.remove("open"); });

  // Course buttons pre-select the enquiry form
  document.querySelectorAll("[data-course]").forEach(function (a) {
    a.addEventListener("click", function () {
      var v = a.getAttribute("data-course"), sel = document.getElementById("f-course");
      for (var i = 0; i < sel.options.length; i++) {
        if (sel.options[i].text === v) { sel.selectedIndex = i; break; }
      }
    });
  });

  // Enquiry form opens WhatsApp with the message filled in
  var form = document.getElementById("enq"), note = document.getElementById("enq-note");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = document.getElementById("f-name").value.trim();
    var phone = document.getElementById("f-phone").value.trim();
    if (!name || !phone) { note.textContent = "Please enter your name and phone number."; return; }
    var course = document.getElementById("f-course").value;
    var msg = document.getElementById("f-msg").value.trim();
    var text = "Hello Gracious Pearl Driving Academy, my name is " + name + ". I would like to enquire about: " + course + "." +
      (msg ? "\n" + msg : "") + "\nMy phone number is " + phone + ".";
    if (window.GP_TRACK) window.GP_TRACK("a_enq");
    if (window.GP_SAVE_ENQUIRY) { try { window.GP_SAVE_ENQUIRY({ name: name, phone: phone, course: course, message: msg }); } catch (er) {} }
    window.open("https://wa.me/" + window.GP_WA + "?text=" + encodeURIComponent(text), "_blank", "noopener");
    note.textContent = "Thank you. WhatsApp should now be open with your message.";
  });

  var yr = document.getElementById("yr"); if (yr) yr.textContent = new Date().getFullYear();
})();

/* Gallery: show the first nine photos, the rest on request */
(function () {
  var grid = document.getElementById("ggrid"), wrap = document.getElementById("gmore-wrap"), btn = document.getElementById("gmore");
  if (!grid || !wrap || !btn) return;
  var open = false, LIMIT = 9, busy = false;
  function layout() {
    if (busy) return; busy = true;
    var n = 0, extra = 0;
    grid.querySelectorAll("figure").forEach(function (f) {
      if (f.classList.contains("hide")) { f.classList.remove("more"); return; }
      n++; var hide = !open && n > LIMIT; f.classList.toggle("more", hide); if (hide) extra++;
    });
    wrap.hidden = open || !extra; btn.textContent = "See more photos (" + extra + ")";
    busy = false;
  }
  window.GP_GLAYOUT = layout;
  btn.addEventListener("click", function () { open = true; layout(); });
  try { new MutationObserver(function () { layout(); }).observe(grid, { childList: true }); } catch (e) {}
  layout();

  // Optional photos: hide one if its file is missing (replaces inline onerror, which the security policy blocks)
  Array.prototype.forEach.call(document.querySelectorAll("img[data-optional]"), function (im) {
    var drop = function () { var p = im.closest("picture") || im; p.remove(); };
    if (im.complete && im.naturalWidth === 0) drop(); else im.addEventListener("error", drop);
  });
})();
