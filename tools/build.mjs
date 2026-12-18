#!/usr/bin/env node
// Builds a client's invites from their settings files.
//   node tools/build.mjs <slug>    build one event
//   node tools/build.mjs           build every event in events/
// Reads   client.json                  (the client: domain, Supabase, defaults)
//         events/<slug>/invite.json    (one event: words, date, place, card…)
// Writes  <slug>/index.html, admin.html, config.js, event.json (+ photo)
//         index.html at the top (sends the plain domain to the "current" event)
//         CNAME (the domain, for GitHub Pages)
// Never edit the written files by hand: change the .json files and rebuild.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rel = (p) => path.relative(ROOT, p) || ".";
const fail = (title, list) => {
  console.error(`\n✗ ${title}`);
  for (const p of list) console.error(`   - ${p}`);
  console.error("\nFix these in the file named above, save, and run the build again. This event was not written.\n");
  process.exit(1);
};
const RESERVED = ["kit", "templates", "tools", "supabase", "events", "demo", "img", "originals", "node_modules"];
const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,39}$/;
const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const readJson = (file, problems) => {
  if (!fs.existsSync(file)) { problems.push(`${rel(file)} is missing`); return null; }
  try { return JSON.parse(fs.readFileSync(file, "utf8")); }
  catch (e) { problems.push(`${rel(file)} is not valid JSON (often a missing comma or quote): ${e.message}`); return null; }
};
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (hex, to, k) => "#" + rgb(hex).map((v) => Math.round(v * (1 - k) + to * k).toString(16).padStart(2, "0")).join("");
const blend = (a, b, k) => "#" + rgb(a).map((v, i) => Math.round(v * (1 - k) + rgb(b)[i] * k).toString(16).padStart(2, "0")).join("");
const rgba = (hex, a) => `rgba(${rgb(hex).join(", ")}, ${a})`;

// ───────── client.json ─────────
function loadClient() {
  const problems = [];
  const C = readJson(path.join(ROOT, "client.json"), problems);
  if (!C) fail("client.json can't be read", [...problems, "make it with: cp client.json.example client.json"]);
  const site = String(C.site || "").replace(/\/+$/, "");
  if (!site) problems.push('site: the address of the invites, like "https://zaproszenie.their-brand.pl"');
  else if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(site)) problems.push(`site "${C.site}": must be just https:// plus the domain, no path (e.g. https://event.brand.pl)`);
  const url = String(C.supabaseUrl || "").trim(), key = String(C.supabaseAnonKey || "").trim();
  if (!!url !== !!key) problems.push("supabaseUrl and supabaseAnonKey: fill in both, or leave both empty (empty = DEMO MODE)");
  if (url && !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url)) problems.push(`supabaseUrl "${url}": should look like https://abcdefghijklmnopqrst.supabase.co (Supabase → Project Settings → API)`);
  if (key) {
    if (/^sb_secret_/.test(key)) problems.push("supabaseAnonKey: this is the SECRET key. Never put it in the invite. Use the anon / publishable key.");
    else if (/^eyJ/.test(key)) {
      try {
        const role = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role;
        if (role !== "anon") problems.push(`supabaseAnonKey: this key's role is "${role}". Never put it in the invite. Use the "anon public" key.`);
      } catch { problems.push("supabaseAnonKey: doesn't look like a Supabase key"); }
    } else if (!/^sb_publishable_/.test(key)) problems.push('supabaseAnonKey: should start with "eyJ" (anon public) or "sb_publishable_"');
  }
  if (C.current && !SLUG_RE.test(C.current)) problems.push(`current "${C.current}": must be the slug of an event in events/`);
  if (problems.length) fail("client.json needs fixing:", problems);
  return { ...C, site, supabaseUrl: url, supabaseAnonKey: key };
}

// ───────── one event ─────────
function buildEvent(slug, client) {
  const evDir = path.join(ROOT, "events", slug);
  const outDir = path.join(ROOT, slug);
  const file = path.join(evDir, "invite.json");
  const problems = [];
  if (!SLUG_RE.test(slug)) fail(`event name "${slug}"`, ["use 3–40 lowercase letters, digits and dashes, e.g. wigilia-2027"]);
  if (RESERVED.includes(slug)) fail(`event name "${slug}"`, [`"${slug}" is taken by the template, pick another`]);
  const J = readJson(file, problems);
  if (!J) fail(`${rel(file)} can't be read`, [...problems, `start an event with: tools/new-event.sh ${slug}`]);

  // event settings win over the client's defaults
  const pick = (k) => (J[k] !== undefined && J[k] !== "" ? J[k] : client[k]);
  const langs = pick("languages") && pick("languages").length ? pick("languages") : ["pl"];
  if (!Array.isArray(langs) || !langs.every((l) => l === "pl" || l === "en")) problems.push('languages: a list with "pl" and/or "en", e.g. ["pl"] or ["pl", "en"]');
  const need = (k, v) => { if (v === undefined || v === null || String(v).trim() === "") problems.push(`${k}: missing`); };
  // text can be the same in every language ("…") or per language ({ "pl": "…", "en": "…" })
  const loc = (k, v, required = true) => {
    if (v == null || v === "" || (typeof v === "object" && !Object.values(v).some(Boolean))) {
      if (required) problems.push(`${k}: missing`);
      return { pl: "", en: "" };
    }
    if (typeof v === "string") return { pl: v, en: v };
    if (typeof v !== "object") { problems.push(`${k}: should be text`); return { pl: "", en: "" }; }
    for (const l of langs) if (!v[l]) problems.push(`${k}.${l}: missing (the invite is in ${langs.join(" + ")})`);
    const first = v[langs[0]] ?? v.pl ?? v.en ?? "";
    return { pl: v.pl || first, en: v.en || first };
  };

  const host = pick("host");
  need("host (who invites)", host);
  need("date", J.date);
  if (J.date && !/^\d{4}-\d{2}-\d{2}$/.test(J.date)) problems.push(`date "${J.date}": write it as YYYY-MM-DD, e.g. 2027-06-14`);
  else if (J.date && isNaN(new Date(J.date + "T12:00:00Z"))) problems.push(`date "${J.date}": not a real date`);
  need("time", J.time);
  if (J.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(J.time)) problems.push(`time "${J.time}": write it as HH:MM, e.g. 19:00`);
  if (J.timeEnd && !/^([01]\d|2[0-3]):[0-5]\d$/.test(J.timeEnd)) problems.push(`timeEnd "${J.timeEnd}": write it as HH:MM, or leave it empty`);
  if (J.tz && !/^[+-]\d{2}:\d{2}$/.test(J.tz)) problems.push(`tz "${J.tz}": like +01:00, or leave it out (Warsaw time is worked out by itself)`);
  if (J.durationHours != null && J.durationHours !== "" && !(Number(J.durationHours) > 0)) problems.push("durationHours: a number of hours, e.g. 4");
  need("place", J.place);
  const title = loc("title", J.title);
  const scriptName = loc("scriptName", J.scriptName);
  const heavyTitle = loc("heavyTitle", J.heavyTitle);
  const address = loc("address", J.address);
  const note = loc("note", J.note);
  const sign = loc("sign", J.sign, false);
  const letter = loc("letter", J.letter, false);
  const letterSign = loc("letterSign", J.letterSign, false);
  if (J.facebookUrl && !/^https:\/\//.test(J.facebookUrl)) problems.push("facebookUrl: a full link starting with https://, or leave it out");
  if (J.mapUrl && !/^https:\/\//.test(J.mapUrl)) problems.push("mapUrl: a full link starting with https://, or leave it empty");

  const card = J.card || {};
  need("card.number", card.number);
  need("card.titleHeavy", card.titleHeavy);
  need("card.titleScript", card.titleScript);
  if (card.titleHeavy && [...String(card.titleHeavy)].length > 10) problems.push(`card.titleHeavy "${card.titleHeavy}": too long for the card (best 8 letters or fewer)`);
  const photoStyle = card.photoStyle || "grainy";
  if (!["grainy", "original"].includes(photoStyle)) problems.push(`card.photoStyle "${card.photoStyle}": "grainy" (black-and-white photo look) or "original" (show the picture as it is)`);
  if (card.windowColour && !HEX_RE.test(card.windowColour)) problems.push(`card.windowColour "${card.windowColour}": a colour like #000000, or leave it empty`);
  if (card.photo && !/\.(jpe?g|png|webp)$/i.test(card.photo)) problems.push(`card.photo "${card.photo}": use a .jpg, .png or .webp file`);
  if (card.titleScript && [...String(card.titleScript)].length > 16) problems.push(`card.titleScript "${card.titleScript}": too long for the card (best 12 letters or fewer)`);
  if (card.photo && !fs.existsSync(path.join(evDir, card.photo))) problems.push(`card.photo: ${rel(path.join(evDir, card.photo))} not found (put the photo in the event's folder, or leave "photo" empty for the stand-in)`);

  const seal = { ...(client.seal || {}), ...(J.seal || {}) };
  need("seal.initials", seal.initials);
  if (seal.initials && [...String(seal.initials)].length > 3) problems.push(`seal.initials "${seal.initials}": at most 3 characters, e.g. "K", "AT", "A&T"`);
  const wax = seal.wax || "#6e1018";
  if (!HEX_RE.test(wax)) problems.push(`seal.wax "${wax}": a colour like #6e1018`);
  const colours = { ink: "#2a2926", paper: "#e9e8e4", card: "#f4eedf", ...(client.colours || {}), ...(J.colours || {}) };
  for (const k of ["ink", "paper", "card"]) if (!HEX_RE.test(colours[k] || "")) problems.push(`colours.${k} "${colours[k]}": a colour like #2a2926`);

  const voice = pick("voice") || "f";
  if (!["f", "m", "we"].includes(voice)) problems.push('voice: "f" (she invites), "m" (he invites) or "we" (a couple, group or business)');

  const rsvp = J.rsvp || {};
  const extraIds = new Set();
  const RES = ["name", "attending", "plus_one", "email", "message", "website"];
  (rsvp.extra || []).forEach((f, i) => {
    if (!f.id || !/^[a-z][a-z0-9_]{0,29}$/.test(f.id) || RES.includes(f.id) || extraIds.has(f.id)) problems.push(`rsvp.extra[${i}].id "${f.id ?? ""}": a short unique lowercase word like "diet" (not ${RES.join(", ")})`);
    extraIds.add(f.id);
    if (!["text", "choice", "textarea"].includes(f.type || "text")) problems.push(`rsvp.extra[${i}].type: "text", "choice" or "textarea"`);
    if ((f.type || "text") === "choice" && (!Array.isArray(f.options) || f.options.length < 2)) problems.push(`rsvp.extra[${i}].options: give at least 2 answers`);
  });
  if (problems.length) fail(`${rel(file)} needs fixing (${problems.length}):`, problems);

  // ── RSVP questions ──
  const lab = (pl, en) => ({ pl, en });
  const yesNo = [{ v: "yes", pl: "Tak", en: "Yes" }, { v: "no", pl: "Nie", en: "No" }];
  // answer labels can be renamed, e.g. "yes": { "pl": "Będę", "en": "I'll come" }
  const ans = (v, pl, en) => { const o = (rsvp.labels || {})[v]; const t = o ? loc(`rsvp.labels.${v}`, o) : { pl, en }; return { v, pl: t.pl, en: t.en }; };
  const attending = [ans("yes", "Tak", "Yes")];
  if (rsvp.maybe) attending.push(ans("maybe", "Może", "Maybe"));
  if (rsvp.no !== false) attending.push(ans("no", "Nie", "No"));
  const fields = [
    { id: "name", type: "text", required: true, max: 80, label: lab("Imię i nazwisko", "Your name") },
    { id: "attending", type: "choice", required: true, label: rsvp.question ? loc("rsvp.question", rsvp.question) : lab("Będziesz?", "Will you come?"), options: attending },
  ];
  if (rsvp.plusOne !== false) fields.push({ id: "plus_one", type: "choice", showIf: { attending: "yes" },
    label: lab("Czy przyjdziesz z osobą towarzyszącą (+1)?", "Are you bringing a +1?"), options: yesNo });
  if (rsvp.email !== false) fields.push({ id: "email", type: "email", required: true, max: 200, showIf: { attending: "yes" }, // only a "yes" gets the details by email
    label: lab("Twój email", "Your email"),
    hint: lab("Dostaniesz potwierdzenie i wszystkie szczegóły. Email służy tylko do tego, nic więcej.",
              "You'll get a confirmation with all the details. Your email is only used for this, nothing else.") });
  for (const [i, f] of (rsvp.extra || []).entries()) {
    const out = { id: f.id, type: f.type || "text", max: 300, label: loc(`rsvp.extra[${i}].label`, f.label) };
    if (f.required) out.required = true;
    if (f.onlyIfYes !== false) out.showIf = { attending: "yes" };
    if (out.type === "choice") out.options = f.options.map((o, k) => {
      const t = loc(`rsvp.extra[${i}].options[${k}]`, o.label ?? o);
      return { v: o.v || `o${k + 1}`, pl: t.pl, en: t.en };
    });
    fields.push(out);
  }
  if (rsvp.message !== false) fields.push({ id: "message", type: "textarea", max: 1000,
    label: lab("Wiadomość lub pytanie (opcjonalnie)", "Message or question (optional)") });
  if (problems.length) fail(`${rel(file)} needs fixing (${problems.length}):`, problems);

  // ── derived ──
  const [y, m, d] = J.date.split("-");
  const dateDots = `${d}.${m}.${y}`;
  // Warsaw offset on that date (winter +01:00, summer +02:00)
  const tz = J.tz || new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", timeZoneName: "longOffset" })
    .formatToParts(new Date(`${J.date}T12:00:00Z`)).find((p) => p.type === "timeZoneName").value.replace("GMT", "") || "+00:00";
  const mins = (s) => { const [h, mm] = s.split(":").map(Number); return h * 60 + mm; };
  const durationHours = Number(J.durationHours) > 0 ? Number(J.durationHours)
    : J.timeEnd ? (((mins(J.timeEnd) - mins(J.time)) + 1440) % 1440 || 1440) / 60 : 6;
  const site = `${client.site}/${slug}`;
  const first = langs[0];
  const footer = pick("footer") || title[first].toLowerCase();
  const sender = String(pick("sender") || host).replace(/[<>"\r\n]/g, "").slice(0, 60).trim();

  // ── write ──
  const event = {
    host, voice, languages: langs, title, scriptName, heavyTitle,
    date: J.date, time: J.time, ...(J.timeEnd ? { timeEnd: J.timeEnd } : {}), tz, durationHours,
    place: J.place, address, mapUrl: J.mapUrl || "", ...(J.facebookUrl ? { facebookUrl: J.facebookUrl } : {}), note,
    ...(sign.pl || sign.en ? { sign } : {}),
    ...(letter.pl || letter.en ? { letter, letterSign } : {}),
    card: { number: card.number, titleHeavy: card.titleHeavy, titleScript: card.titleScript },
  };
  const config = {
    supabaseUrl: client.supabaseUrl, supabaseAnonKey: client.supabaseAnonKey, // the anon key is public by design
    eventSlug: slug, site, languages: langs, voice,
    seal: { initials: seal.initials, wax },
    card: { number: card.number, photo: card.photo ? "photo" + path.extname(card.photo).toLowerCase().replace(".jpeg", ".jpg") : "", photoStyle,
      ...(card.windowColour ? { windowColour: card.windowColour } : {}), titleHeavy: card.titleHeavy, titleScript: card.titleScript },
    colours,
    og: { host: client.client || host, date: dateDots, line: J.ogLine || footer },
    rsvpFields: fields,
    creditOnly: client.footer === false || J.footer === false,   // footer shows only "made by cotoaleksandra.com"
    // optional heading above the form instead of "kindly RSVP": { "script": {pl,en}, "heavy": {pl,en} }
    rsvpHead: rsvp.heading ? { script: loc("rsvp.heading.script", rsvp.heading.script || ""), heavy: loc("rsvp.heading.heavy", rsvp.heading.heavy || "") } : null,
  };
  // version stamp: changes whenever shared code or this event's settings change,
  // so browsers (Safari!) never mix old and new files
  const kitDir = path.join(ROOT, "kit");
  const ver = crypto.createHash("sha1")
    .update(fs.readdirSync(kitDir).sort().map((f) => fs.readFileSync(path.join(kitDir, f))).join(""))
    .update(JSON.stringify(config) + JSON.stringify(event)).digest("hex").slice(0, 8);
  const pageTitle = `${title[first]} · ${first === "pl" ? "Zaproszenie" : "Invitation"}`;
  const vars = {
    ver, lang: first, ogTitle: pageTitle, site, dateDots, footer, number: card.number,
    ogDesc: `${title[first]} · ${dateDots}${J.timeEnd ? `, ${J.time}–${J.timeEnd}` : `, ${J.time}`} · ${J.place}`,
    ogAlt: `${first === "pl" ? "Koperta z woskową pieczęcią" : "A cream envelope sealed with wax"}: ${title[first]}`,
    headerLeft: client.client || host, titleFirst: title[first],
    cornerLeft: card.cornerLeft || `no. ${String(card.number).padStart(2, "0")}`, cornerRight: card.cornerRight || y,
    ink: colours.ink, paper: colours.paper, card: colours.card,
    rule: rgba(colours.ink, .38), mute: blend(colours.ink, colours.paper, .4),
    wax, waxLight: mix(wax, 255, .35), waxDark: mix(wax, 0, .6),
  };
  const fill = (name) => fs.readFileSync(path.join(ROOT, "templates", name), "utf8")
    .replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in vars)) fail(`templates/${name}`, [`uses {{${k}}}, which build.mjs doesn't know`]); return esc(vars[k]); });
  fs.mkdirSync(outDir, { recursive: true });
  const banner = "// Built by tools/build.mjs from client.json + events/" + slug + "/invite.json. Edit those and rebuild; changes here are overwritten.\n";
  fs.writeFileSync(path.join(outDir, "index.html"), fill("index.html"));
  fs.writeFileSync(path.join(outDir, "admin.html"), fill("admin.html"));
  fs.writeFileSync(path.join(outDir, "config.js"), banner + "window.INVITE = " + JSON.stringify(config, null, 2) + ";\n");
  fs.writeFileSync(path.join(outDir, "event.json"), JSON.stringify(event, null, 2) + "\n");
  for (const f of fs.readdirSync(outDir)) if (/^photo\.(jpe?g|png|webp)$/i.test(f)) fs.rmSync(path.join(outDir, f));
  if (card.photo) copyPhoto(path.join(evDir, card.photo), path.join(outDir, config.card.photo));
  const mode = client.supabaseUrl ? "LIVE (replies go to Supabase)" : "DEMO MODE (replies stay in the browser)";
  console.log(`✓ ${slug}/  ${langs.join("+")} · ${fields.length} questions · ${card.photo ? (photoStyle === "original" ? "picture as it is" : "grainy photo") : "stand-in card"} · ${mode}`);
  console.log(`  ${site}/`);
  return { slug, vars, title, first };
}

// The card picture goes on the web at most 1600 px on its long side (a 3508×4961
// print file would make the page slow). The original in events/<slug>/ stays untouched.
function copyPhoto(from, to) {
  fs.copyFileSync(from, to);
  try {
    const out = execFileSync("sips", ["-g", "pixelWidth", "-g", "pixelHeight", to], { encoding: "utf8" });
    const w = +(out.match(/pixelWidth: (\d+)/) || [])[1], h = +(out.match(/pixelHeight: (\d+)/) || [])[1];
    if (Math.max(w, h) > 1600) {
      const args = ["-Z", "1600"];
      if (/\.jpe?g$/i.test(to)) args.push("-s", "formatOptions", "85");
      execFileSync("sips", [...args, to, "--out", to], { stdio: "ignore" });
      console.log(`  picture made lighter for the web: ${w}×${h} → max 1600 px (${Math.round(fs.statSync(to).size / 1024)} KB)`);
    }
  } catch { console.warn("  ! couldn't check the picture's size (sips is macOS only): if it's huge, make it smaller by hand"); }
}

// ───────── the plain domain → the current event ─────────
function buildRoot(client, built) {
  const slugs = fs.existsSync(path.join(ROOT, "events")) ? fs.readdirSync(path.join(ROOT, "events")).filter((s) => fs.existsSync(path.join(ROOT, "events", s, "invite.json"))) : [];
  const cur = client.current;
  if (cur && !slugs.includes(cur)) fail("client.json needs fixing:", [`current "${cur}": there is no events/${cur}/invite.json (events: ${slugs.join(", ") || "none yet"})`]);
  const target = cur || (slugs.length === 1 ? slugs[0] : "");
  let ev = built.find((b) => b.slug === target);
  if (target && !ev && fs.existsSync(path.join(ROOT, target, "index.html"))) {
    // current event not rebuilt this time: take its link-preview lines from its page
    const html = fs.readFileSync(path.join(ROOT, target, "index.html"), "utf8");
    const meta = (p) => (html.match(new RegExp(`property="og:${p}" content="([^"]*)"`)) || [])[1] || "";
    ev = { slug: target, raw: { title: meta("title"), desc: meta("description"), alt: meta("image:alt") } };
  }
  const t = ev ? (ev.raw || { title: esc(ev.vars.ogTitle), desc: esc(ev.vars.ogDesc), alt: esc(ev.vars.ogAlt) }) : null;
  const html = target ? `<!doctype html>
<html>
<head>
  <!-- built by tools/build.mjs: sends the plain domain to the current event (client.json "current") -->
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${t.title}</title>
  <meta property="og:type" content="website">
  <meta property="og:url" content="${esc(client.site)}/${target}/">
  <meta property="og:title" content="${t.title}">
  <meta property="og:description" content="${t.desc}">
  <meta property="og:image" content="${esc(client.site)}/${target}/img/og.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${t.alt}">
  <meta name="twitter:card" content="summary_large_image">
  <meta http-equiv="refresh" content="0; url=./${target}/">
  <link rel="canonical" href="${esc(client.site)}/${target}/">
  <script>location.replace("./${target}/" + location.search + location.hash);</script>
</head>
<body><a href="./${target}/">→ ${t.title}</a></body>
</html>
` : `<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${esc(client.client || "")}</title></head><body></body></html>\n`;
  fs.writeFileSync(path.join(ROOT, "index.html"), html);
  const host = new URL(client.site).host;
  if (/\.github\.io$/i.test(host)) { if (fs.existsSync(path.join(ROOT, "CNAME"))) fs.rmSync(path.join(ROOT, "CNAME")); }
  else fs.writeFileSync(path.join(ROOT, "CNAME"), host + "\n");
  console.log(`✓ index.html → ${target ? target + "/" : "(no event yet)"} · CNAME ${host}`);
}

// ───────── main ─────────
const arg = process.argv[2];
if (arg === "-h" || arg === "--help") { console.log("usage: node tools/build.mjs [<event-slug>]   (no slug = build every event)"); process.exit(0); }
const client = loadClient();
const evRoot = path.join(ROOT, "events");
const all = fs.existsSync(evRoot) ? fs.readdirSync(evRoot).filter((s) => fs.existsSync(path.join(evRoot, s, "invite.json"))).sort() : [];
const slugs = arg ? [arg] : all;
if (!slugs.length) fail("no events yet", ["start one with: tools/new-event.sh <event-name>"]);
const built = slugs.map((s) => buildEvent(s, client));
buildRoot(client, built);
