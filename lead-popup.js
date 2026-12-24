/*!
 * OrgTraces lead pop-up (compact layout: the whole form fits on one screen, no scrolling). One file, no framework, styles inline (inside a shadow root, so the
 * site's own CSS can't break it and it can't break the site).
 *
 * Add it once, before </body>:
 *   <script src="/lead-popup.js" data-api="https://api.orgtraces.com/api/leads" defer></script>
 *
 * Optional settings on the same script tag:
 *   data-delay="25"        seconds on the page before it opens by itself (default 25)
 *   data-snooze-days="14"  after someone closes it, days before it can show again (default 14)
 *   data-exit-intent="false"  turn off opening when the mouse leaves the top of the window
 *   data-demo="true"       preview mode: nothing is posted, the thank-you shows after a short pause
 *
 * Open it from any button or link:  <a href="#demo" data-orgtraces-demo>Request a demo</a>
 * Or from code:                     window.OrgTracesLeadPopup.open()
 *
 * Posts JSON to POST /api/leads (fields: lookingFor, fullName, email, company, employeeCount,
 * planInterest, message, website). lookingFor is Compliance, Productivity or Both. "website" is the hidden honeypot: people leave it empty, bots fill it.
 */
(function () {
  "use strict";
  if (window.OrgTracesLeadPopup) return; // added twice: keep the first

  var script = document.currentScript || document.querySelector("script[src*='lead-popup']");
  var cfg = (script && script.dataset) || {};
  var API_URL = cfg.api || "https://api.orgtraces.com/api/leads"; // change to where the API is hosted
  var DELAY_MS = Math.max(0, parseFloat(cfg.delay || "25")) * 1000;
  var SNOOZE_MS = Math.max(0, parseFloat(cfg.snoozeDays || "14")) * 86400000;
  var EXIT_INTENT = cfg.exitIntent !== "false";
  var DEMO = cfg.demo === "true";
  var KEY = "orgtraces_lead_popup";

  // ---- remember what this visitor did (closed it, or sent the form) ----
  function readState() {
    try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { return {}; }
  }
  function writeState(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode: ignore */ }
  }
  function mayAutoOpen() {
    var s = readState();
    if (s.submitted) return false;
    if (s.dismissedAt && Date.now() - s.dismissedAt < SNOOZE_MS) return false;
    try { if (sessionStorage.getItem(KEY)) return false; } catch (e) {}
    return true;
  }

  // Styled to match orgtraces.com: Sora, ink #0E1E28, teal #08826C, coral-to-teal accents, light and dark.
  var CSS = [
    ":host{all:initial;--bg:#EEF3F6;--card:#fff;--ink:#0E1E28;--mute:#4A5D69;--rule:#D3DEE5;--teal:#08826C;--red:#D9431F}",
    ":host([data-dark]){--bg:#0A141A;--card:#13222C;--ink:#E6EEF2;--mute:#97AAB5;--rule:#223540;--teal:#3FD9B6;--red:#FF6E4A}",
    "*{box-sizing:border-box}",
    ".backdrop{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;",
    "background:rgba(6,14,19,.55);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);",
    "font-family:Sora,system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-weight:300;",
    "color:var(--ink);opacity:0;transition:opacity .25s ease}",
    ".backdrop.open{opacity:1}",
    ".dialog{position:relative;width:100%;max-width:480px;max-height:calc(100vh - 32px);overflow-y:auto;overflow-x:hidden;scrollbar-width:none;-ms-overflow-style:none;background:var(--card);",
    "border-radius:20px;box-shadow:0 1px 0 var(--rule),0 40px 80px -30px rgba(6,14,19,.65);transform:translateY(10px) scale(.98);",
    "transition:transform .35s cubic-bezier(.2,.8,.2,1)}",
    ".backdrop.open .dialog{transform:none}",
    ".dialog::-webkit-scrollbar{display:none;width:0;height:0}",
    // compact steps, added by fit() when the window is too short for the full layout
    ".dialog.c1 .intro{display:none}.dialog.c1 h2{margin-bottom:8px}.dialog.c1 form{gap:7px}.dialog.c1 textarea{min-height:36px;height:36px}",
    ".dialog.c1 .ny{height:46px}.dialog.c1 .ny-s{display:none}.dialog.c1 .ny-t{top:11px}.dialog.c1 .ny-c{height:12px}.dialog.c1 .close{top:6px;width:30px;height:30px}",
    ".dialog.c2 .fine{display:none}.dialog.c2 form{gap:5px}.dialog.c2 label,.dialog.c2 legend{margin-bottom:2px;font-size:12px}",
    ".dialog.c2 input,.dialog.c2 select,.dialog.c2 textarea{padding:6px 10px}.dialog.c2 textarea{min-height:32px;height:32px;resize:none}",
    ".dialog.c2 .choices{padding:3px}.dialog.c2 .choice span{padding:5px 6px}.dialog.c2 .submit{min-height:38px;padding:8px 14px}.dialog.c2 .body{padding-top:8px;padding-bottom:10px}",
    // the snowy New Year header
    ".ny{position:relative;height:66px;overflow:hidden;border-radius:20px 20px 0 0;color:#E6EEF2;",
    "background:radial-gradient(60% 120% at 85% 0%,rgba(47,211,176,.32),transparent 60%),radial-gradient(50% 120% at 8% 100%,rgba(255,90,54,.28),transparent 60%),#0E1E28}",
    ".ny-t{position:absolute;left:22px;top:13px;display:flex;align-items:center;gap:9px;font-weight:600;font-size:15px;letter-spacing:-.02em;z-index:2}",
    ".ny-t i{width:9px;height:9px;border-radius:2px;transform:rotate(45deg);background:linear-gradient(135deg,#FF5A36,#2FD3B0)}",
    ".ny-s{position:absolute;left:40px;top:33px;font-size:12px;color:#9FB2BD;z-index:2}",
    ".ny-c{position:absolute;left:0;right:0;bottom:-1px;width:100%;height:16px;display:block;z-index:2}",
    ".ny-c path{fill:var(--card)}",
    ".ny b{position:absolute;top:-6px;width:var(--s);height:var(--s);border-radius:50%;background:#fff;opacity:var(--o);filter:blur(.3px);",
    "animation:nyf var(--d) linear infinite;animation-delay:var(--w)}",
    "@keyframes nyf{0%{transform:translate(0,0)}50%{transform:translate(var(--x),40px)}100%{transform:translate(0,80px)}}",
    ".close{position:absolute;top:10px;right:10px;width:34px;height:34px;border:0;border-radius:10px;background:rgba(255,255,255,.1);",
    "color:#fff;font-size:20px;line-height:1;cursor:pointer;z-index:3;box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}",
    ".close:hover{background:rgba(255,255,255,.2)}",
    ".body{padding:12px 22px 14px}",
    "h2{margin:0 0 4px;font-size:20px;line-height:1.15;font-weight:600;letter-spacing:-.035em;color:var(--ink)}",
    ".intro{margin:0 0 12px;font-size:13.5px;line-height:1.5;color:var(--mute)}",
    "form{display:grid;gap:9px}",
    ".row{display:grid;grid-template-columns:1fr 1fr;gap:10px}",
    "label{display:block;font-size:12.5px;font-weight:600;color:var(--ink);margin-bottom:3px}",
    ".opt{font-weight:300;color:var(--mute)}",
    "input,select,textarea{width:100%;font:inherit;font-weight:400;font-size:14px;color:var(--ink);background:var(--bg);border:1px solid var(--rule);",
    "border-radius:11px;padding:8px 11px;outline:none;transition:border-color .15s,box-shadow .15s}",
    "select{appearance:auto}",
    "textarea{min-height:46px;height:46px;resize:vertical}",
    "input:focus,select:focus,textarea:focus{border-color:var(--teal);box-shadow:0 0 0 4px color-mix(in srgb,#2FD3B0 22%,transparent)}",
    "[aria-invalid=true]{border-color:var(--red)}",
    ".err{display:block;margin-top:3px;font-size:12px;color:var(--red)}",
    ".err:empty{display:none}",
    "fieldset{border:0;margin:0;padding:0}",
    "legend{font-size:12.5px;font-weight:600;color:var(--ink);margin-bottom:4px;padding:0}",
    ".choices{display:flex;gap:4px;padding:4px;border-radius:12px;background:var(--bg);border:1px solid var(--rule)}",
    ".choice{flex:1;position:relative}",
    ".choice input{position:absolute;opacity:0;width:1px;height:1px}",
    ".choice span{display:block;text-align:center;padding:7px 6px;border-radius:9px;font-size:13.5px;font-weight:500;cursor:pointer;color:var(--mute);transition:background .2s,color .2s,box-shadow .2s}",
    ".choice input:checked+span{background:var(--card);color:var(--ink);font-weight:600;box-shadow:0 1px 0 var(--rule),0 6px 14px -8px rgba(14,30,40,.45),inset 0 -2px 0 var(--teal)}",
    ".choice input:focus-visible+span{outline:2px solid var(--teal)}",
    "fieldset.bad .choices{border-color:var(--red)}",
    ".hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}",
    ".submit{margin-top:2px;width:100%;min-height:44px;border:0;border-radius:12px;padding:10px 16px;font:inherit;font-size:15px;font-weight:600;",
    "color:var(--bg);background:var(--ink);cursor:pointer;transition:transform .2s,box-shadow .2s}",
    ".submit:hover{transform:translateY(-2px);box-shadow:0 14px 26px -14px rgba(14,30,40,.7)}",
    ".submit:focus-visible,.close:focus-visible{outline:2px solid var(--teal);outline-offset:3px}",
    ".submit[disabled]{opacity:.65;cursor:default;transform:none}",
    ".status{margin:2px 0 0;font-size:13px;line-height:1.45;color:var(--red)}",
    ".status:empty{display:none}",
    ".fine{margin:2px 0 0;font-size:11.5px;color:var(--mute);text-align:center}",
    ".done{text-align:center;padding:10px 4px 6px}",
    ".tick{width:52px;height:52px;margin:0 auto 12px;border-radius:14px;background:color-mix(in srgb,#2FD3B0 18%,transparent);color:var(--teal);display:flex;align-items:center;justify-content:center;font-size:26px}",
    ".done p{margin:0 0 16px;font-size:14px;line-height:1.5;color:var(--mute)}",
    "@media (max-width:520px){.backdrop{align-items:flex-end;padding:0}",
    ".dialog{max-width:none;border-radius:20px 20px 0 0;max-height:100%;transform:translateY(24px)}",
    ".ny{height:56px}.ny-t{left:16px;top:10px;font-size:14px}.ny-s{left:34px;top:29px;font-size:11.5px}",
    ".body{padding:10px 14px 12px}h2{font-size:18px}.intro{font-size:13px;margin-bottom:10px}",
    "input,select,textarea{font-size:16px;padding:7px 9px}", // 16px stops phones zooming in on tap
    ".row{gap:8px}.choice span{font-size:13px;padding:7px 2px}form{gap:8px}}",
    "@media (prefers-reduced-motion:reduce){.backdrop,.dialog{transition:none}.ny b{animation:none}}"
  ].join("");

  // a few flakes for the header, placed by hand so it looks the same every time
  var FLAKES = [[6,2.5,.9,7,0,10],[14,1.6,.7,9,-3,-6],[23,2,.8,8,-1,8],[31,1.4,.6,10,-5,-4],[42,2.6,.9,7.5,-2,9],[50,1.5,.6,9.5,-6,-7],
    [58,2.2,.8,8.5,-4,6],[66,1.4,.6,11,-1,-8],[74,2.8,.9,7,-3,7],[83,1.7,.7,9,-5,-5],[90,2.1,.8,8,-2,8],[97,1.5,.6,10,-4,-6]];
  var NY_HTML = '<div class="ny" aria-hidden="true">' + FLAKES.map(function (f) {
      return '<b style="left:' + f[0] + '%;--s:' + f[1] + 'px;--o:' + f[2] + ';--d:' + f[3] + 's;--w:' + f[4] + 's;--x:' + f[5] + 'px"></b>';
    }).join("") +
    '<span class="ny-t"><i></i>Happy New Year 2027</span><span class="ny-s">From all of us at OrgTraces</span>' +
    '<svg class="ny-c" viewBox="0 0 480 16" preserveAspectRatio="none"><path d="M0 9 Q24 3 52 8 T110 7 T170 9 T236 6 T300 9 T362 6 T420 9 T480 7 V16 H0 Z"/></svg></div>';

  var FORM_HTML =
    '<h2 id="otl-title">See OrgTraces with your own team</h2>' +
    '<p class="intro" id="otl-desc">Tell us a little about your organisation and we\u2019ll get in touch to set up a demo or a free pilot.</p>' +
    '<form novalidate>' +
    '  <fieldset id="otl-need" aria-describedby="otl-need-err"><legend>What are you looking for?</legend><div class="choices">' +
    '    <label class="choice"><input type="radio" name="lookingFor" value="Compliance" required><span>Compliance</span></label>' +
    '    <label class="choice"><input type="radio" name="lookingFor" value="Productivity"><span>Productivity</span></label>' +
    '    <label class="choice"><input type="radio" name="lookingFor" value="Both"><span>Both</span></label>' +
    '  </div><span class="err" id="otl-need-err"></span></fieldset>' +
    '  <div class="row">' +
    '    <div><label for="otl-name">Your name</label>' +
    '      <input id="otl-name" name="fullName" autocomplete="name" maxlength="100" required aria-describedby="otl-name-err">' +
    '      <span class="err" id="otl-name-err"></span></div>' +
    '    <div><label for="otl-email">Work email</label>' +
    '      <input id="otl-email" name="email" type="email" autocomplete="email" maxlength="254" required aria-describedby="otl-email-err">' +
    '      <span class="err" id="otl-email-err"></span></div>' +
    '  </div>' +
    '  <div class="row">' +
    '    <div><label for="otl-company">Company</label>' +
    '      <input id="otl-company" name="company" autocomplete="organization" maxlength="150" required aria-describedby="otl-company-err">' +
    '      <span class="err" id="otl-company-err"></span></div>' +
    '    <div><label for="otl-size">Team size</label>' +
    '      <select id="otl-size" name="employeeCount" required aria-describedby="otl-size-err">' +
    '        <option value="">Choose\u2026</option><option>1\u201349</option><option>50\u201399</option>' +
    '        <option>100\u2013199</option><option>200\u2013499</option><option>500+</option></select>' +
    '      <span class="err" id="otl-size-err"></span></div>' +
    '  </div>' +
    '  <div><label for="otl-msg">Anything we should know? <span class="opt">(optional)</span></label>' +
    '    <textarea id="otl-msg" name="message" maxlength="2000" rows="2"></textarea></div>' +
    '  <fieldset><legend>What would you like?</legend><div class="choices">' +
    '    <label class="choice"><input type="radio" name="planInterest" value="Demo" checked><span>A demo</span></label>' +
    '    <label class="choice"><input type="radio" name="planInterest" value="Free pilot"><span>A free pilot</span></label>' +
    '  </div></fieldset>' +
    '  <div class="hp" aria-hidden="true"><label for="otl-website">Website</label>' +
    '    <input id="otl-website" name="website" type="text" tabindex="-1" autocomplete="off"></div>' +
    '  <button class="submit" type="submit">Request a demo</button>' +
    '  <p class="status" role="alert" aria-live="assertive"></p>' +
    '  <p class="fine">We only use these details to reply to you.</p>' +
    '</form>';

  var host, root, backdrop, dialog, lastFocus, isOpen = false;
  var tried = false; // becomes true once the visitor presses the Request button

  function build() {
    if (host) return;
    host = document.createElement("div");
    host.id = "orgtraces-lead-popup";
    root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
    var style = document.createElement("style");
    style.textContent = CSS;
    root.appendChild(style);

    backdrop = document.createElement("div");
    backdrop.className = "backdrop";
    backdrop.innerHTML =
      '<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="otl-title" aria-describedby="otl-desc">' +
      '<button class="close" type="button" aria-label="Close">\u00d7</button>' + NY_HTML +
      '<div class="body">' + FORM_HTML + "</div></div>";
    root.appendChild(backdrop);
    dialog = backdrop.querySelector(".dialog");
    var theme = function () {
      var t = document.documentElement.getAttribute("data-theme");
      var dark = t ? t === "dark" : !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
      if (dark) host.setAttribute("data-dark", ""); else host.removeAttribute("data-dark");
    };
    theme();
    if (window.MutationObserver) new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    backdrop.addEventListener("mousedown", function (e) { if (e.target === backdrop) close(); });
    backdrop.querySelector(".close").addEventListener("click", close);
    backdrop.addEventListener("keydown", onKey);
    var radios = backdrop.querySelectorAll("input[name=planInterest]");
    for (var i = 0; i < radios.length; i++) radios[i].addEventListener("change", syncButton);
    var form = backdrop.querySelector("form");
    form.addEventListener("submit", onSubmit);
    form.querySelector(".submit").addEventListener("click", function () { tried = true; });
    // once errors are showing, clear each one as soon as its field is fixed
    form.addEventListener("input", function () { if (tried) recheck(); });
    form.addEventListener("change", function () { if (tried) recheck(); });
    window.addEventListener("resize", function () { if (isOpen) fit(); });
    document.body.appendChild(host);
  }

  function $(sel) { return root.querySelector(sel); }

  // ---- fit the whole pop-up in the window: compact it step by step, then scale it, never scroll ----
  function fit() {
    if (!dialog) return;
    dialog.classList.remove("c1", "c2");
    dialog.style.zoom = "";
    dialog.style.maxHeight = "";
    // the dialog's own max-height is the room it has; it overflows when its content is taller
    var over = function () { return dialog.scrollHeight > dialog.clientHeight + 1; };
    if (!over()) return;
    dialog.classList.add("c1");
    if (!over()) return;
    dialog.classList.add("c2");
    if (!over()) return;
    // still too tall (a very short window): shrink the whole card to the room there is
    var room = window.innerHeight - (window.innerWidth <= 520 ? 0 : 32);
    dialog.style.maxHeight = "none";
    var full = dialog.getBoundingClientRect().height;
    var k = Math.max(0.6, Math.floor(room / full * 100) / 100);
    dialog.style.zoom = k;
    while (k > 0.6 && dialog.getBoundingClientRect().height > room) { k = Math.round((k - 0.02) * 100) / 100; dialog.style.zoom = k; }
  }

  function syncButton() {
    var pilot = $("input[name=planInterest]:checked").value === "Free pilot";
    $(".submit").textContent = pilot ? "Request a free pilot" : "Request a demo";
  }

  function focusables() {
    return Array.prototype.filter.call(
      dialog.querySelectorAll("button,input:not([tabindex='-1']),select,textarea,a[href]"),
      function (el) { return !el.disabled; }); // first is the close button, last the submit button
  }

  function onKey(e) {
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab") return;
    var f = focusables();
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1], active = root.activeElement || document.activeElement;
    if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
  }

  var prevOverflow = "";
  function open() {
    build();
    if (isOpen) return;
    isOpen = true;
    try { sessionStorage.setItem(KEY, "1"); } catch (e) {}
    lastFocus = document.activeElement;
    prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    backdrop.style.display = "flex";
    fit();
    // next frame so the fade-in runs
    requestAnimationFrame(function () { backdrop.classList.add("open"); });
    setTimeout(function () { var n = $("input[name=lookingFor]") || $(".close"); n && n.focus(); }, 30);
    stopTriggers();
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    var s = readState();
    if (!s.submitted) { s.dismissedAt = Date.now(); writeState(s); }
    backdrop.classList.remove("open");
    backdrop.style.display = "none";
    document.documentElement.style.overflow = prevOverflow;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  // ---- validation ----
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function setErr(id, msg) {
    var input = $("#" + id), err = $("#" + id + "-err");
    if (err) err.textContent = msg || "";
    if (input) input.setAttribute("aria-invalid", msg ? "true" : "false");
    if (input && input.tagName === "FIELDSET") input.classList.toggle("bad", !!msg);
  }
  function validate(d, quiet) {
    var bad = [];
    function check(id, ok, msg) { if (!quiet) setErr(id, ok ? "" : msg); if (!ok) bad.push(id); }
    check("otl-need", d.lookingFor.length > 0, "Please choose what you\u2019re looking for.");
    check("otl-name", d.fullName.length > 0, "Please enter your name.");
    check("otl-email", EMAIL_RE.test(d.email), "Please enter a valid work email.");
    check("otl-company", d.company.length > 0, "Please enter your company.");
    check("otl-size", d.employeeCount.length > 0, "Please choose a team size.");
    if (bad.length && !quiet) (bad[0] === "otl-need" ? $("input[name=lookingFor]") : $("#" + bad[0])).focus();
    if (!quiet) fit();
    return bad.length === 0;
  }
  // after Request was pressed: update the error lines while the visitor types, without moving focus
  function recheck() {
    var d = collect($("form"));
    var map = [["otl-need", d.lookingFor.length > 0, "Please choose what you\u2019re looking for."],
      ["otl-name", d.fullName.length > 0, "Please enter your name."],
      ["otl-email", EMAIL_RE.test(d.email), "Please enter a valid work email."],
      ["otl-company", d.company.length > 0, "Please enter your company."],
      ["otl-size", d.employeeCount.length > 0, "Please choose a team size."]];
    map.forEach(function (m) { if (m[1]) setErr(m[0], ""); });
    fit();
  }
  // maps the API's 400 response field names (FullName, Email, ...) to our inputs
  var SERVER_FIELDS = { lookingfor: "otl-need", fullname: "otl-name", email: "otl-email", company: "otl-company", employeecount: "otl-size" };

  function collect(form) {
    var d = {};
    var els = form.elements;
    ["fullName", "email", "company", "employeeCount", "message", "website"].forEach(function (n) {
      d[n] = (els[n] && els[n].value || "").trim();
    });
    var need = form.querySelector("input[name=lookingFor]:checked");
    d.lookingFor = need ? need.value : "";
    var pick = form.querySelector("input[name=planInterest]:checked");
    d.planInterest = pick ? pick.value : "Demo";
    return d;
  }

  function onSubmit(e) {
    e.preventDefault();
    var form = e.currentTarget, button = $(".submit"), status = $(".status");
    var d = collect(form);
    status.textContent = "";
    // Enter pressed in a field before the Request button was ever pressed: send if complete, otherwise
    // stay quiet (no red errors until the visitor presses Request)
    var pressed = tried || (e.submitter && e.submitter === button);
    if (!pressed && !validate(d, true)) return;
    if (pressed) tried = true;
    if (!validate(d)) return;

    var label = button.textContent;
    button.disabled = true;
    button.textContent = "Sending\u2026";
    var payload = {
      lookingFor: d.lookingFor, fullName: d.fullName, email: d.email, company: d.company, employeeCount: d.employeeCount,
      planInterest: d.planInterest, message: d.message || null, website: d.website
    };

    var send = DEMO
      ? new Promise(function (ok) { setTimeout(function () { ok({ status: 202 }); }, 700); })
      : fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    send.then(function (res) {
      if (res.status === 202 || res.status === 200) return showDone(d.email);
      if (res.status === 400) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          var errs = (body && body.errors) || {}, any = false;
          Object.keys(errs).forEach(function (k) {
            var id = SERVER_FIELDS[k.toLowerCase()];
            if (id) { setErr(id, [].concat(errs[k])[0] || "Please check this field."); any = true; }
          });
          status.textContent = any ? "Please check the highlighted fields." : "Please check your details and try again.";
          fit();
        });
      }
      if (res.status === 429) { status.textContent = "Too many attempts. Please try again in a few minutes."; return; }
      status.textContent = "Something went wrong on our side. Please email sales@orgtraces.com instead.";
    }).catch(function () {
      status.textContent = "We couldn\u2019t reach our server. Please email sales@orgtraces.com instead.";
    }).then(function () {
      if (button.isConnected) { button.disabled = false; button.textContent = label; }
      fit();
    });
  }

  function showDone(email) {
    var s = readState(); s.submitted = Date.now(); writeState(s);
    var body = dialog.querySelector(".body");
    body.innerHTML =
      '<div class="done"><div class="tick" aria-hidden="true">\u2713</div>' +
      '<h2 id="otl-title" tabindex="-1">Thanks, we\u2019ve got your details</h2>' +
      '<p id="otl-desc"></p><button class="submit" type="button">Close</button></div>';
    body.querySelector("#otl-desc").textContent =
      "We\u2019ll reply to " + email + " to set things up. A confirmation email is on its way to you too." +
      (DEMO ? " (Demo: nothing was sent.)" : "");
    body.querySelector("button").addEventListener("click", close);
    body.querySelector("#otl-title").focus();
    fit();
  }

  // ---- when it opens by itself: after a delay, or when the mouse heads for the tab bar ----
  var timer = null;
  function onMouseOut(e) {
    if (!e.relatedTarget && e.clientY <= 0) open();
  }
  function stopTriggers() {
    if (timer) clearTimeout(timer);
    timer = null;
    document.removeEventListener("mouseout", onMouseOut);
  }
  function startTriggers() {
    if (!mayAutoOpen()) return;
    timer = setTimeout(open, DELAY_MS);
    // exit intent only on devices with a real mouse, and not in the first 5 seconds
    var fine = window.matchMedia && window.matchMedia("(pointer:fine)").matches;
    if (EXIT_INTENT && fine) setTimeout(function () {
      if (!isOpen && mayAutoOpen()) document.addEventListener("mouseout", onMouseOut);
    }, 5000);
  }

  // buttons and links marked data-orgtraces-demo always open it, even after a dismissal
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest && e.target.closest("[data-orgtraces-demo]");
    if (t) { e.preventDefault(); open(); }
  });

  // reset: forget this visitor's choice and rebuild the form (handy when testing)
  function reset() {
    close();
    if (host) { host.remove(); host = null; }
    try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {}
  }

  window.OrgTracesLeadPopup = { open: open, close: close, reset: reset };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startTriggers);
  else startTriggers();
})();
