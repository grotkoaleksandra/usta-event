# zaproszenie-szablon

This is the starter for cotoaleksandra envelope invites, for clients who need **everything separate**:
- their own folder and GitHub repo
- their own domain
- their own Supabase project
- their own sending address

Guests tap the wax seal, the envelope opens, a card rises and turns itself over, and they RSVP with no account. A Yes gets an email with the details and a calendar file. The host sees replies at a private link.

**One client folder holds all of that client's events.** The first event sets everything up. Every later event is one new folder in `events/` plus a push: no new repo, domain or Supabase.

## This or `zaproszenia`?
- **`zaproszenia`** (the shared one): every client lives at `zaproszenie.cotoaleksandra.com/<client>/`, on Ola's one Supabase project and sending address. It's cheap and quick: the 449 zł product.
- **`zaproszenie-szablon`** (this one): for a business or client who wants it on their own domain, their own data and their own email, like Kiss the Frog. More setup the first time (see CHECKLIST.md, path A). After that, new events are quick (path B).

## Start
```bash
cd ~/Documents/coding\ projects/zaproszenie-szablon
tools/new-client.sh zaproszenia-<client>     # makes ~/Documents/coding projects/zaproszenia-<client>/
```
Then follow **CHECKLIST.md**. Every setting is explained in **SETTINGS.md**.

## What's in a client folder
- `client.json`: the client (domain, Supabase, defaults). **You edit this.**
- `events/<event>/invite.json` (+ picture): one event. **You edit this.**
- `<event>/`: the built event page, guest list, `config.js`, `event.json` and `img/`. Generated, so don't edit it.
- `index.html`, `CNAME`: generated. The plain domain opens the `current` event.
- `kit/`: the shared invite code (envelope, card, RSVP, guest list, photo filter).
- `templates/`: the page templates with `{{placeholders}}`, and `invite.json.example`.
- `supabase/setup.sql`: the database. Run it once per client.
- `supabase/functions/rsvp/index.ts`: the email function. Deploy it once per client; it has no client names in it.
- `.private/`, `originals/`: private keys, links and client originals. Git-ignored; **never commit them**.

## Tools
- `tools/new-client.sh <folder>`: a fresh client folder from this template.
- `tools/new-event.sh <event> [copy-from]`: start an event, optionally as a copy of an earlier one.
- `node tools/build.mjs [<event>]`:
  - checks the settings and lists any problems in plain words
  - writes the event pages, the top `index.html` and `CNAME`
  - stamps a version on every file, so browsers never mix old and new
  - makes big pictures web-sized
- `swift tools/photo.swift in.jpg out.jpg`: cuts out a person, black and white, cropped for the card.
- `tools/capture.sh <event>`: renders the link-preview and email images into `<event>/img/`. Needs the local preview running.
- `node tools/register.mjs <event> [--notify x@y] [--new-key]`: the event's private key, its SQL line and its two links, all in `.private/`.

## Look at the demo
`demo/` holds a fictional client (Ania & Tomek) with two events, in demo mode:
```bash
tools/new-client.sh /tmp/demo-client && cp -R demo/client.json demo/events /tmp/demo-client/
cd /tmp/demo-client && node tools/build.mjs && python3 -m http.server 8890
```
Then open http://localhost:8890/.

## Changing the shared code
Changes to `kit/` here only reach **new** clients. To bring a fix to an existing client:
1. Copy the changed `kit/` file into their folder.
2. Rebuild.
3. Check it.
4. Push.
