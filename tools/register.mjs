#!/usr/bin/env node
// Gets one event ready to go live (run it once per event).
//   node tools/register.mjs <slug> [--notify host@example.com] [--new-key]
// - makes the event's private guest-list key once (kept in .private/, never committed)
// - writes .private/<slug>.sql : paste into Supabase → SQL editor and run
//   (it holds only the key's sha256 fingerprint, never the key itself)
// - writes .private/<slug>.txt : the two links to hand over
// Running it again keeps the same key (and so the same private link),
// unless you add --new-key (only if the private link leaked).
// --notify: where the host's "new reply" emails go. Leave it out to use the
// CONTACT_NOTIFY_TO secret of the Supabase project (or keep an address set earlier).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--notify");
const fresh = args.includes("--new-key");
const ni = args.indexOf("--notify");
const notify = ni >= 0 ? String(args[ni + 1] || "").trim() : "";
const die = (m) => { console.error("✗ " + m); process.exit(1); };
if (!slug || !/^[a-z0-9][a-z0-9-]{2,39}$/.test(slug)) die("usage: node tools/register.mjs <event-slug> [--notify host@example.com] [--new-key]");
if (ni >= 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(notify)) die(`--notify "${notify}": that doesn't look like an email address`);

const client = JSON.parse(fs.readFileSync(path.join(ROOT, "client.json"), "utf8"));
const evFile = path.join(ROOT, "events", slug, "invite.json");
if (!fs.existsSync(evFile)) die(`events/${slug}/invite.json not found`);
const J = JSON.parse(fs.readFileSync(evFile, "utf8"));
if (!fs.existsSync(path.join(ROOT, slug, "event.json"))) die(`build it first: node tools/build.mjs ${slug}`);
const base = String(client.site || "").replace(/\/+$/, "");
if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(base)) die('client.json "site" must be like https://zaproszenie.brand.pl');
if (!client.supabaseUrl) console.warn("! client.json has no supabaseUrl yet: the invite is still in DEMO MODE. Fill it in and rebuild before you push.");

const priv = path.join(ROOT, ".private");
fs.mkdirSync(priv, { recursive: true, mode: 0o700 });
const keyFile = path.join(priv, `${slug}.key`);
let key = !fresh && fs.existsSync(keyFile) ? fs.readFileSync(keyFile, "utf8").trim() : "";
const newKey = !key;
if (newKey) { key = crypto.randomBytes(18).toString("base64url"); fs.writeFileSync(keyFile, key + "\n", { mode: 0o600 }); }
const hash = crypto.createHash("sha256").update(key).digest("hex");

const site = `${base}/${slug}`;
const sender = String(J.sender || client.sender || J.host || client.host || "").replace(/[<>"\r\n]/g, "").slice(0, 60).trim();
const q = (s) => (s ? `'${String(s).replace(/'/g, "''")}'` : "null");
const sql = `-- ${slug}: paste into Supabase → SQL editor → Run (safe to run again)
insert into public.events (slug, admin_key_hash, site, sender, event_date, notify, notify_to)
values (${q(slug)}, ${q(hash)}, ${q(site)}, ${q(sender)}, ${q(J.date)}, true, ${q(notify)})
on conflict (slug) do update set
  admin_key_hash = excluded.admin_key_hash, site = excluded.site, sender = excluded.sender,
  event_date = excluded.event_date, notify = excluded.notify${notify ? ", notify_to = excluded.notify_to" : ""};
select slug, site, sender, event_date, notify, notify_to is not null as own_notify_address,
       admin_key_hash is not null as has_key
  from public.events where slug = ${q(slug)};
`;
fs.writeFileSync(path.join(priv, `${slug}.sql`), sql);
const title = typeof J.title === "string" ? J.title : (J.title?.pl || J.title?.en || slug);
fs.writeFileSync(path.join(priv, `${slug}.txt`), `${title}

Guest link (send to everyone):
${site}/

Private guest list (only for the host, don't share):
${site}/admin.html#k=${key}

Guests' replies and emails are deleted 30 days after the event (${J.date}).
`, { mode: 0o600 });
console.log(`✓ ${newKey ? "new" : "kept the existing"} private key for ${slug}`);
console.log(`  .private/${slug}.sql  → paste into Supabase → SQL editor → Run`);
console.log(`  .private/${slug}.txt  → the guest link + the private guest-list link (don't paste it anywhere public)`);
if (!newKey && !fresh) console.log("  (the key and private link are the same as before, so the SQL is safe to run again)");
