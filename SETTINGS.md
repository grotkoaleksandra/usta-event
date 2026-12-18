# Settings, line by line

A client folder has **two kinds of settings files**. They are the only files you edit.
Everything else (`<event>/index.html`, `admin.html`, `config.js`, `event.json`, the top `index.html`, `CNAME`) is written by `node tools/build.mjs`. Never edit those by hand: they get overwritten.

- `client.json`: one per client. Their domain, their Supabase, and defaults for all their events.
- `events/<event>/invite.json`: one per event. The words, date, place and card of that one event.

JSON rules: text in "double quotes", a comma between lines but **not** after the last one in a `{ }` block. If the build says "not valid JSON", a comma or quote is missing.

**Text in one or two languages.** Any text can be written once (`"title": "Lato 2027"`, same in every language) or per language (`"title": { "pl": "Lato", "en": "Summer" }`). If the invite is in PL + EN, every per-language text needs both.

---

## client.json

| line | what it is |
|---|---|
| `client` | The client's name. Top left of every page, and on the link-preview image. |
| `site` | Where the invites live: `https://` + the domain, no slash at the end, e.g. `https://zaproszenie.brand.pl`. Each event is at `<site>/<event>/`. The `CNAME` file is made from this. |
| `current` | The event the plain domain opens (e.g. `lato-2027`). Change it when the next event goes out. Old events keep working at their own links. |
| `supabaseUrl` | From the client's Supabase: Project Settings → API → Project URL (`https://xxxx.supabase.co`). **Empty = DEMO MODE**: replies stay in the browser and no email is sent. |
| `supabaseAnonKey` | Same page: the **anon public** key (starts with `eyJ`) or the **publishable** key (starts with `sb_publishable_`). It's public by design. **Never** the `service_role` / `secret` key: the build refuses it. |
| `sender` | The name guests see the email from, e.g. "Kiss the Frog". The address itself is the `FROM_ADDRESS` secret in Supabase. |
| `host` | Who invites, by default. Signs the card unless an event sets `sign`. |
| `voice` | `"f"` (she invites), `"m"` (he invites), `"we"` (a couple, group or business). Changes "Dziękuję" ↔ "Dziękujemy" etc. |
| `languages` | `["pl"]`, `["en"]` or `["pl", "en"]`. The first one is the main one. |
| `colours` | `ink` (text and lines, default `#2a2926`), `paper` (page background, default `#e9e8e4`), `card` (card paper, default cream `#f4eedf`). Colours like `#2a2926`. |
| `seal` | `initials`: 1–3 characters pressed into the wax (`"K"`, `"AT"`, `"A&T"`). `wax`: the wax colour, default oxblood `#6e1018`. |
| `footer` | Small text in the middle of the bottom bar, e.g. "kiss the frog · events". Empty = the event's title. |

`host`, `voice`, `languages`, `sender`, `colours`, `seal` and `footer` are **defaults**: any event can set its own in its invite.json.

---

## events/&lt;event&gt;/invite.json

The event's name is its folder name (e.g. `events/lato-2027/`): short, lowercase, dashes. It becomes the link `<site>/lato-2027/`. Don't rename it once guests have the link.

| line | what it is |
|---|---|
| `title` | The event's name in email subjects, the browser tab and link previews, e.g. "Śledzik w Kiss the Frog". |
| `scriptName` + `heavyTitle` | The back of the card: a handwritten line over a big CAPS line, e.g. "Ślub" / "ANI I TOMKA". |
| `date` | `YYYY-MM-DD`, e.g. `2027-06-14`. |
| `time` | Start, `HH:MM` (24 h), e.g. `19:00`. |
| `timeEnd` | End, optional, e.g. `23:30`. Shown as 19:00–23:30. Empty = start time only. |
| `tz` | Leave it out: Warsaw time (winter/summer) is worked out by itself. Only for events abroad, e.g. `+02:00`. |
| `durationHours` | Length for the calendar file. Empty = worked out from `timeEnd`, else 6. |
| `place` | The place's name, e.g. "Dom Kultury Ferment". |
| `address` | Street, code, city. |
| `mapUrl` | A Google Maps link. Empty = a search for the place and address. |
| `facebookUrl` | Optional Facebook event link, shown on the card next to the map link and under the reply form. |
| `note` | The short text on the back of the card. An empty line (`\n\n`) starts a new paragraph. Keep it short: the card is small. |
| `sign` | The handwritten signature on the card. Empty = `host`. |
| `letter` | Optional longer letter under the card. **Empty = no letter section.** Paragraphs with `\n\n`. |
| `letterSign` | Signature under the letter. A line break is `\n`. |
| `card.number` | The big Roman numeral at the top of the card front (XII for December, the age, the edition…). |
| `card.titleHeavy` | The big CAPS word on the card front. Best 8 letters or fewer. |
| `card.titleScript` | The handwritten line under it. Best 12 letters or fewer. |
| `card.photo` | A picture file in the event's folder, e.g. `"photo.jpg"`. Empty = the seven-swords stand-in. |
| `card.photoStyle` | `"grainy"` (default): a black-and-white grainy photo look. Run people photos through `tools/photo.swift` first. `"original"`: a finished illustration shown **as it is**, in full colour, filling the card window. No filter. |
| `card.windowColour` | Background of the card window behind the picture, e.g. `"#000000"` for artwork on black. Empty = the card colour. |
| `card.cornerLeft` / `cornerRight` | The small words in the card's top corners. Empty = "no. XII" and the year. |
| `seal`, `colours`, `host`, `voice`, `languages`, `sender`, `footer` | Same as in client.json, for this event only. E.g. `"seal": { "wax": "#2f4a3a" }` or `"colours": { "card": "#efe6d2" }`. Note: `ink` colours both the page text and the card text, so keep it dark on a light `paper` and `card`. For artwork on black, use `card.windowColour`, not a black card. |
| `rsvp.maybe` | `true` adds a "Maybe" answer. Default `false`: Yes / No. |
| `rsvp.plusOne` | `false` hides the "+1?" question. Default on. |
| `rsvp.message` | `false` hides the message box. Default on. |
| `rsvp.question` | Optional own wording of "Will you come?", e.g. `{ "pl": "Wpadniesz?", "en": "Will you drop by?" }`. |
| `rsvp.extra` | The host's own questions, asked after a Yes. E.g. `{ "id": "diet", "type": "text", "label": { "pl": "Dieta?", "en": "Diet?" } }`. `type` can be `"text"`, `"textarea"` or `"choice"` with `"options": [{ "label": { "pl": "Tak", "en": "Yes" } }, …]`. Add `"onlyIfYes": false` to ask everyone, `"required": true` to make it a must. |
| `ogLine` | The small line on the link-preview image, e.g. "targi · 19.12". Empty = `footer`. |

**Optional RSVP switches:** `"no": false` hides the No answer (e.g. an open fair: only Yes/Maybe). `"email": false` doesn't ask for an email at all (then nobody gets a confirmation email). `"labels": { "yes": { "pl": "Będę", "en": "I'll come" } }` renames an answer (yes, maybe, no).

**Footer:** `"footer": false` (in client.json or one event's invite.json) leaves only "made by cotoaleksandra.com", centred.

**Heading above the form:** by default it says "prosimy o RSVP / kindly RSVP". To change it: `"heading": { "script": { "pl": "daj znać", "en": "let us know" }, "heavy": { "pl": "BĘDZIESZ?", "en": "COMING?" } }` inside `rsvp`.

**Email is asked only after a Yes.** It's used once, to send the details and a calendar file. Replies are deleted 30 days after the event.

### Pictures
- **People photo** (grainy look): `swift tools/photo.swift originals/<file>.jpg events/<event>/photo.jpg`. It cuts the person out, makes it black and white and crops it to the card.
- **Finished artwork** (`"photoStyle": "original"`): just put the file in `events/<event>/`. Big print files (e.g. 3508×4961) are fine: the build makes the web copy at most 1600 px on the long side (JPEG quality 85), so the page stays light. Your original stays untouched. By hand: `sips -Z 1600 -s formatOptions 85 big.jpg --out events/<event>/art.jpg`.
- The card window is tall (about 3:4). Wider pictures get their sides cut, so keep the important part in the middle.
