// The invite page: envelope + wax seal → card rises, turns itself once → letter + RSVP.
// Generic for every client: all words and settings come from config.js and
// event.json, which tools/build.mjs writes from invite.json. No client text here.
(() => {
  const C = window.INVITE;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };
  const params = new URLSearchParams(location.search);
  const browserLang = (navigator.language || "").toLowerCase().startsWith("pl") ? "pl" : "en";
  const LANGS = C.languages && C.languages.length ? C.languages : ["pl", "en"];
  let lang = LANGS.includes(params.get("lang")) ? params.get("lang") : LANGS.includes(store.get("inv-lang")) ? store.get("inv-lang") : LANGS.includes(browserLang) ? browserLang : LANGS[0];
  const WE = C.voice === "we"; // a couple, a group or a business hosting: "we" instead of "I"
  const L = (o) => (o && typeof o === "object" ? o[lang] ?? o.en ?? o.pl ?? "" : o ?? "");
  const paras = (s) => String(s || "").split(/\n\s*\n/).filter((p) => p.trim()).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  const SENT_KEY = `rsvp-sent:${C.eventSlug}`;

  const T = {
    pl: {
      tapSeal: "( dotknij pieczęci )", tapCard: "( dotknij karty, by ją odwrócić )", toRsvp: "Odpowiedz ↓",
      date: "kiedy", time: "godzina", place: "gdzie", map: "mapa ↗",
      kindly: "prosimy o", send: "Wyślij odpowiedź", sending: "Wysyłanie…",
      required: "Uzupełnij: ", failed: "Nie udało się wysłać. Spróbuj jeszcze raz.",
      thanks: WE ? "Dziękujemy" : "Dziękuję", seeYou: "Do zobaczenia", missYou: WE ? "Będziemy tęsknić" : "Będę tęsknić", hopeSo: "Oby się udało",
      yesLine: (p) => (p ? "będziesz z osobą towarzyszącą." : "będziesz."),
      noLine: "szkoda, że Cię nie będzie.",
      maybeLine: "może będziesz. Gdy już będziesz wiedzieć, otwórz zaproszenie i zmień odpowiedź.",
      change: "zmień odpowiedź", badEmail: "Sprawdź adres email.", emailed: (e) => `Potwierdzenie wysłane na ${e}.`, footer: "zaproszenie",
    },
    en: {
      tapSeal: "( tap the seal )", tapCard: "( tap the card to turn it over )", toRsvp: "Reply ↓",
      date: "date", time: "time", place: "place", map: "map ↗",
      kindly: "kindly", send: "Send reply", sending: "Sending…",
      required: "Please fill in: ", failed: "Couldn't send. Please try again.",
      thanks: "Thank you", seeYou: "See you there", missYou: "You'll be missed", hopeSo: "Hope to see you",
      yesLine: (p) => (p ? "you're coming with a +1." : "you're coming."),
      noLine: "sorry you can't make it.",
      maybeLine: "you might come. Once you know, open the invite and change your reply.",
      change: "change my reply", badEmail: "Please check the email address.", emailed: (e) => `Confirmation sent to ${e}.`, footer: "an invitation",
    },
  };
  function fitHead() {
    const h = $(".rsvp-head h2"); if (!h) return;
    h.style.fontSize = ""; const box = h.parentElement.clientWidth * 0.96;
    if (box && h.scrollWidth > box) h.style.fontSize = (parseFloat(getComputedStyle(h).fontSize) * box / h.scrollWidth) + "px";
  }
  addEventListener("resize", fitHead);
  const t = (k, ...a) => { const v = T[lang][k]; return typeof v === "function" ? v(...a) : v; };

  const stage = $("#stage"), card = $("#card");
  if (C.card.windowColour) document.documentElement.style.setProperty("--window", C.card.windowColour);
  let phase = "closed"; // closed → opening → open
  let photoSrc = null;

  // ───────── text ─────────
  function fmtDate() {
    const d = new Date(C.content.date + "T12:00");
    return d.toLocaleDateString(lang === "pl" ? "pl-PL" : "en-GB", { weekday: "long", day: "numeric", month: "long" });
  }
  function renderText() {
    const c = C.content;
    document.documentElement.lang = lang;
    $("#lang").style.visibility = LANGS.length < 2 ? "hidden" : "";
    $("#lang").innerHTML = lang === "pl" ? "<b>PL</b> <i>/ EN</i>" : "<i>PL /</i> <b>EN</b>";
    // card front
    $("#c-num").textContent = C.card.number;
    $("#c-heavy").textContent = C.card.titleHeavy;
    $("#c-script").textContent = C.card.titleScript;
    $("#c-script").classList.toggle("long", [...String(C.card.titleScript)].length > 9);
    // card back
    const [y, m, d] = c.date.split("-");
    $("#b-date").textContent = `${d}.${m}.${y}`;
    $("#b-time").textContent = c.time;
    const timeRange = c.timeEnd ? `${c.time}–${c.timeEnd}` : c.time;
    $("#b-script").textContent = L(c.scriptName);
    $("#b-script").classList.toggle("long", [...String(L(c.scriptName))].length > 10);
    $("#b-heavy").textContent = L(c.heavyTitle);
    const map = c.mapUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.place + ", " + L(c.address))}`;
    $("#b-list").innerHTML = `
      <li><span>${t("date")}</span><i>${esc(fmtDate())}</i></li>
      <li><span>${t("time")}</span><i>${esc(timeRange)}</i></li>
      <li><span>${t("place")}</span><i>${esc(c.place)}<br>${esc(L(c.address))} · <a href="${esc(map)}" target="_blank" rel="noopener">${t("map")}</a>${c.facebookUrl ? ` · <a href="${esc(c.facebookUrl)}" target="_blank" rel="noopener">Facebook</a>` : ""}</i></li>`;
    $("#b-note").innerHTML = paras(L(c.note));
    const sign = L(c.sign) || c.host;
    $("#b-sign").textContent = sign;
    const hl = [...sign].length; // long names (couples, businesses) get a smaller signature
    $("#b-sign").classList.toggle("long", hl > 7 && hl <= 12);
    $("#b-sign").classList.toggle("longer", hl > 12);
    // the longer letter below the card (optional)
    const letter = L(c.letter);
    $("#letter").hidden = !letter || phase !== "open";
    $("#letter-text").innerHTML = paras(letter);
    $("#letter-sign").innerHTML = String(L(c.letterSign) || "").split("\n").map(esc).join("<br>");
    // page
    const fb = $("#fb-link"); fb.hidden = !c.facebookUrl;
    if (c.facebookUrl) { fb.firstElementChild.href = c.facebookUrl; fb.firstElementChild.textContent = lang === "pl" ? "Wydarzenie na Facebooku ↗" : "Facebook event ↗"; }
    $("#r-script").textContent = C.rsvpHead ? (C.rsvpHead.script[lang] || "") : t("kindly");
    const rh = $(".rsvp-head h2"); rh.textContent = C.rsvpHead ? (C.rsvpHead.heavy[lang] || "") : "RSVP";
    fitHead();
    $("#send").textContent = t("send");
    $("#to-rsvp").textContent = t("toRsvp");
    $("#f-left").textContent = t("footer");
    if (C.creditOnly) { const ft = document.querySelector(".furn--bottom"); ft.classList.add("credit-only"); [...ft.children].slice(0, -1).forEach((s) => (s.hidden = true)); }
    $("#hint").textContent = phase === "closed" ? t("tapSeal") : phase === "open" ? t("tapCard") : "";
    // seal: 1 letter big, "A&T" smaller so it stays inside the wax
    $("#seal-txt").textContent = $("#seal-txt2").textContent = C.seal.initials;
    const sl = [...C.seal.initials].length;
    [$("#seal-txt"), $("#seal-txt2")].forEach((el, i) => { el.setAttribute("font-size", sl <= 1 ? 54 : sl === 2 ? 42 : 27); el.setAttribute("y", (sl <= 1 ? 76 : sl === 2 ? 73 : 69) - i); });
    renderFields();
    if (!$("#thanks").hidden) showThanks(JSON.parse(store.get(SENT_KEY) || "null"));
  }

  // ───────── card art: the host's photo, grainy black and white (photoStyle "grainy"),
  //            an illustration shown as it is (photoStyle "original"), or the seven-swords stand-in ─────────
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mixRgb = (a, b, k) => a.map((v, i) => Math.round(v * (1 - k) + b[i] * k));
  // "original": a finished illustration, shown as it is (cover-fit, no filter)
  function drawOriginal(cv, src) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = cv.clientWidth, H = cv.clientHeight;
    if (!W || !H) return;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const ctx = cv.getContext("2d");
    ctx.fillStyle = C.card.windowColour || (C.colours && C.colours.card) || "#f4eedf";
    ctx.fillRect(0, 0, cv.width, cv.height);
    const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
    const k = Math.max(cv.width / sw, cv.height / sh), dw = sw * k, dh = sh * k;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src, (cv.width - dw) / 2, (cv.height - dh) / 2, dw, dh);
  }
  function drawCard() {
    const col = C.colours || {};
    if (photoSrc && photoSrc.tagName === "IMG" && C.card.photoStyle === "original") return drawOriginal($("#halftone"), photoSrc);
    Halftone.photo($("#halftone"), photoSrc, {
      ink: rgb(col.ink || "#2a2926"),
      paper: mixRgb(rgb(col.card || "#f4eedf"), [255, 255, 255], .55),
    });
  }
  function loadPhoto() {
    $("#c-placeholder").hidden = true;
    if (!C.card.photo) { photoSrc = Halftone.standIn(); drawCard(); return; }
    const img = new Image();
    img.onload = () => { photoSrc = img; drawCard(); };
    img.onerror = () => { console.error("photo not found:", C.card.photo); photoSrc = Halftone.standIn(); drawCard(); };
    img.src = C.card.photo;
  }
  let rT; addEventListener("resize", () => { clearTimeout(rT); rT = setTimeout(() => photoSrc && drawCard(), 150); });

  // ───────── opening sequence ─────────
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function open() {
    if (phase !== "closed") return;
    phase = "opening"; $("#hint").textContent = "";
    if (navigator.vibrate) navigator.vibrate(18);
    stage.classList.add("peeled");
    await wait(620);
    stage.classList.add("open");
    await wait(380);
    stage.classList.add("flap-behind");
    await wait(300);
    stage.classList.add("rising");
    await wait(1150);
    stage.classList.add("dropped");
    card.setAttribute("tabindex", "0");
    await wait(900);
    stage.classList.add("gone");
    phase = "open";
    document.body.classList.add("opened");
    $("#hint").textContent = t("tapCard");
    $("#rsvp").hidden = false; $("#letter").hidden = !L(C.content.letter);
    $("#to-rsvp").hidden = false;
    autoFlip();
    store.set(`opened:${C.eventSlug}`, "1");
  }
  let touched = false; // the guest turned it themself
  function flip() {
    if (phase !== "open") return;
    touched = true;
    card.classList.toggle("flipped");
  }
  // show the text side once by itself, so nobody has to guess the card turns
  function autoFlip() {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => { if (!touched && phase === "open") card.classList.add("flipped"); }, still ? 0 : 2000);
  }
  // the reply button sticks to the bottom on phones and steps aside once the form is on screen
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => document.body.classList.toggle("rsvp-in-view", e.isIntersecting), { threshold: 0.05 })
      .observe($("#rsvp"));
  }
  $("#seal").addEventListener("click", open);
  card.addEventListener("click", (e) => { if (!e.target.closest("a")) flip(); }); // links on the card only open
  card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
  $("#lang").addEventListener("click", () => { if (LANGS.length < 2) return; lang = lang === "pl" ? "en" : "pl"; store.set("inv-lang", lang); renderText(); });

  // ───────── RSVP (questions come from config.js) ─────────
  const values = {};
  function visible(f) { return !f.showIf || Object.entries(f.showIf).every(([k, v]) => values[k] === v); }
  function renderFields() {
    $("#fields").innerHTML = C.rsvpFields.map((f) => {
      if (!visible(f)) return "";
      const v = values[f.id] ?? "";
      const id = `f-${f.id}`;
      if (f.type === "choice") {
        return `<div class="f" role="radiogroup" aria-labelledby="${id}"><span class="lbl" id="${id}">${esc(L(f.label))}</span><div class="opts">${
          f.options.map((o) => `<label class="opt"><input type="radio" name="${f.id}" value="${esc(o.v)}" ${v === o.v ? "checked" : ""}><span>${esc(o[lang] || o.v)}</span></label>`).join("")}</div></div>`;
      }
      if (f.type === "textarea") {
        return `<div class="f"><label for="${id}">${esc(L(f.label))}</label><textarea id="${id}" name="${f.id}" maxlength="${f.max || 1000}" rows="4">${esc(v)}</textarea></div>`;
      }
      if (f.type === "email") {
        return `<div class="f"><label for="${id}">${esc(L(f.label))}</label><input type="text" inputmode="email" autocomplete="email" spellcheck="false" id="${id}" name="${f.id}" maxlength="${f.max || 200}" value="${esc(v)}" ${f.hint ? `aria-describedby="${id}-hint"` : ""}>${f.hint ? `<p class="hint-small" id="${id}-hint">${esc(L(f.hint))}</p>` : ""}</div>`;
      }
      return `<div class="f"><label for="${id}">${esc(L(f.label))}</label><input type="text" id="${id}" name="${f.id}" maxlength="${f.max || 200}" value="${esc(v)}" ${f.id === "name" ? 'autocomplete="name"' : ""}></div>`;
    }).join("");
  }
  $("#fields").addEventListener("input", (e) => { if (e.target.name) values[e.target.name] = e.target.value; });
  $("#fields").addEventListener("change", (e) => {
    if (e.target.type !== "radio") return;
    values[e.target.name] = e.target.value;
    // re-render only if a dependent question's visibility changed
    if (C.rsvpFields.some((f) => f.showIf && e.target.name in f.showIf)) {
      const focusName = e.target.name, focusVal = e.target.value;
      renderFields();
      const el = document.querySelector(`input[name="${focusName}"][value="${focusVal}"]`); el && el.focus();
    }
  });

  $("#rsvp-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#err");
    err.hidden = true;
    if (e.target.website.value) return; // bot
    const missing = C.rsvpFields.filter((f) => f.required && visible(f) && !String(values[f.id] || "").trim());
    if (missing.length) { err.textContent = t("required") + missing.map((f) => L(f.label)).join(", "); err.hidden = false; return; }
    const badEmail = C.rsvpFields.find((f) => f.type === "email" && visible(f) && values[f.id] && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(values[f.id]).trim()));
    if (badEmail) { err.textContent = t("badEmail"); err.hidden = false; return; }
    const answers = {};
    for (const f of C.rsvpFields) if (f.id !== "name" && visible(f) && values[f.id] != null && values[f.id] !== "") answers[f.id] = String(values[f.id]).trim();
    const name = String(values.name).trim();
    const btn = $("#send"); btn.disabled = true; btn.textContent = t("sending");
    try {
      const res = await InviteData.submitRsvp(name, answers, lang);
      const sent = { name, answers, emailed: !!(res && res.emailed) };
      store.set(SENT_KEY, JSON.stringify(sent));
      showThanks(sent);
    } catch (ex) {
      console.error(ex);
      err.textContent = t("failed"); err.hidden = false;
    } finally { btn.disabled = false; btn.textContent = t("send"); }
  });

  function showThanks(sent) {
    if (!sent) return;
    const yes = sent.answers.attending === "yes", maybe = sent.answers.attending === "maybe";
    $("#rsvp-form").hidden = true;
    const th = $("#thanks");
    th.hidden = false;
    th.innerHTML = `<span class="script">${t("thanks")}</span><span class="heavy">${yes ? t("seeYou") : maybe ? t("hopeSo") : t("missYou")}</span>
      <p>${esc(sent.name)} · ${yes ? t("yesLine", sent.answers.plus_one === "yes") : maybe ? t("maybeLine") : t("noLine")}</p>
      ${sent.emailed && sent.answers.email ? `<p>${esc(t("emailed", sent.answers.email))}</p>` : ""}
      <button type="button" id="change">${t("change")}</button>`;
    $("#change").onclick = () => {
      Object.assign(values, { name: sent.name }, sent.answers);
      th.hidden = true; $("#rsvp-form").hidden = false; renderFields();
    };
  }

  // ───────── image for link previews (?capture=og), built from invite.json ─────────
  function ogPanel() {
    const pl = LANGS[0] === "pl";
    const og = C.og || {};
    document.body.insertAdjacentHTML("beforeend", `
      <div class="og-furn top"><span>${esc(og.host || C.content.host)}</span><span>${esc(og.date)}</span></div>
      <div class="og-text"><span class="script"${pl ? ' style="margin-bottom:-24px"' : ""}>${pl ? "masz" : "you've been"}</span><span class="heavy"${pl ? ' style="font-size:96px"' : ""}>${pl ? "ZAPROSZENIE" : "INVITED"}</span>
        <p>( ${esc(og.line)} )</p></div>
      <div class="og-furn bottom"><span>${pl ? "zaproszenie" : "an invitation"}</span><span>no. ${esc(C.card.number)}</span></div>`);
  }

  // ───────── init ─────────
  function showOpened() {
    // skip the envelope (link from the email: ?open=1)
    stage.style.animation = "none";
    stage.classList.add("peeled", "open", "flap-behind", "rising", "dropped", "gone", "instant");
    phase = "open";
    card.setAttribute("tabindex", "0");
    document.body.classList.add("opened");
    $("#rsvp").hidden = false; $("#letter").hidden = !L(C.content.letter); $("#to-rsvp").hidden = false;
  }
  async function init() {
    try {
      const r = await fetch("event.json", { cache: "no-cache" });
      C.content = await r.json();
    } catch (e) { console.error("event.json", e); return; }
    const capture = params.get("capture"); // front | back | og (tools/capture.sh)
    if (capture) document.body.classList.add("capture", "capture-" + capture);
    if (capture === "og") ogPanel();
    if (capture === "front" || capture === "back" || params.get("open") === "1") showOpened();
    if (capture === "back") card.classList.add("flipped");
    renderText();
    if (capture) $("#hint").textContent = "";
    else if (params.get("open") === "1") autoFlip();
    loadPhoto();
    const prev = JSON.parse(store.get(SENT_KEY) || "null");
    if (prev && !capture) showThanks(prev);
    // fonts change the card's text metrics; redraw after they load
    document.fonts && document.fonts.ready.then(() => { photoSrc && drawCard(); document.body.classList.add("ready"); });
  }
  init();
})();
