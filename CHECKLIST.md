# Checklist: separate client invites

Three paths:
- **A. New client (first time):** their own folder, GitHub repo, domain, Supabase and email. About 2 hours, once per client.
- **B. Next event for an existing client:** same everything, one new event folder. About 30 minutes.
- **C. Change an existing event.**

Plus **D. After the event** and **E. If something goes wrong**.

Rules all the way through:
- Nothing goes online before Ola has seen the preview and said yes.
- No email to anyone, test or real, without asking Ola first.
- Never commit, paste or screenshot `.private/` (keys and private links) or `originals/`.
- Never show guests' emails anywhere.
- No AI attribution in commit messages.
- `.json` files are the only files you edit. Then run `node tools/build.mjs`.

---

## A. New client (first time)

### A1. Intake
Collect everything in **one** message to the client:
- name and brand
- the domain for invites, usually a subdomain like `zaproszenie.brand.pl` or `event.brand.pl`, and who manages its DNS
- the event: title, date, start and end time, place, address, a short note, and an optional longer letter
- languages (PL, EN or both), and who signs it
- seal letters and wax colour
- a photo, a finished illustration, or nothing (then the seven-swords stand-in is used)
- RSVP: Maybe on or off, +1, message box, any extra questions
- the email address for "new reply" notifications

Ask the client to make their own free **Supabase** account. The free plan allows only 2 projects per account, so one per client keeps them separate and free. Do the same for **Resend**: its free plan allows 1 sending domain.

### A2. Make the folder
```bash
cd ~/Documents/coding\ projects/zaproszenie-szablon
tools/new-client.sh zaproszenia-<client>          # e.g. zaproszenia-kiss-the-frog
cd ~/Documents/coding\ projects/zaproszenia-<client>
```

### A3. Fill in the settings
- `client.json`: name, `site`, sender, colours, seal, languages. Leave `supabaseUrl` and `supabaseAnonKey` **empty** for now. That's DEMO MODE.
- Run `tools/new-event.sh <event>`, e.g. `tools/new-event.sh swieta-2027`.
- Fill in `events/<event>/invite.json`. Every line is explained in `SETTINGS.md`.
- In `client.json`, set `"current": "<event>"`.

### A4. Picture
- **People photo:** save the original in `originals/`, then run `swift tools/photo.swift originals/<file>.jpg events/<event>/photo.jpg`. Set `"card": { "photo": "photo.jpg" }`.
  - If it's too dark, add `0.35 1.25` at the end of the command.
  - If it's too flat, add `0.45 1.4`.
- **Finished illustration:** copy it into `events/<event>/` and set `"photo": "art.jpg", "photoStyle": "original"`.
  - Add `"windowColour": "#000000"` if the artwork sits on black.
  - Big files are made web-sized (max 1600 px) by the build.
- **Nothing:** leave `"photo": ""` and the seven-swords stand-in is used.

### A5. Build and look (demo mode)
```bash
node tools/build.mjs
python3 -m http.server 8890          # leave it running; Ctrl+C stops it
```
- Open `http://localhost:8890/` in the browser. It jumps to the current event.
- If the build lists problems, fix them in the file it names and run it again.

Check:
- [ ] the seal opens, the card rises, and it turns itself once
- [ ] no text runs out of the card: the big word, the script line and the signature
- [ ] both languages, if there are two (PL / EN at the top)
- [ ] the letter shows under the card, if there is one
- [ ] Yes shows email + extra questions; No hides them; Maybe shows if it's on
- [ ] send a test reply, then open `http://localhost:8890/<event>/admin.html` and check it's there with no email shown; "clear test answers"
- [ ] on a phone: the Reply button sticks to the bottom

Make the images for link previews and emails (the preview must be running):
```bash
tools/capture.sh <event>
```
Look at `<event>/img/og.jpg`, `card-front.jpg` and `card-back-pl.jpg`.

Show Ola screenshots: the envelope, the card front, the card back, og.jpg, and any wording you drafted. **Wait for her yes.**

### A6. GitHub repo (empty, public, served by Pages)
1. On github.com, click **+** → **New repository**.
   - Owner: Ola's account, or an organisation for that client (KTF has one).
   - Name: e.g. `zaproszenia-<client>`. **Public**. Don't add a README.
2. In the folder, Ola (or Claude, when she asks) runs:
   ```bash
   git init -b main
   git add -A
   git status            # check: no .private/, no originals/
   git commit -m "Invite site for <client>"
   git remote add origin https://github.com/<owner>/<repo>.git
   git push -u origin main
   ```
3. On the repo page, go to **Settings → Pages**. Set Source to "Deploy from a branch", Branch to `main` / `(root)`, and click **Save**.

### A7. Domain
1. At the domain's DNS provider (the client's, or with their login), add a record:
   - Type **CNAME**
   - Name: the subdomain, e.g. `zaproszenie`
   - Value: `<owner>.github.io.` (the GitHub account or organisation that owns the repo)
2. Go to GitHub → repo → **Settings → Pages → Custom domain**. Type the domain, e.g. `zaproszenie.brand.pl`, and click **Save**.
   - The `CNAME` file in the folder says the same, so it stays after every push.
3. Wait until the DNS check is green, then tick **Enforce HTTPS**.
   - If the certificate is stuck for more than about 30 minutes, remove the custom domain, save, add it again and save. That worked for KTF.

### A8. Supabase (the client's own account)
1. Go to supabase.com and click **New project**.
   - Name: e.g. `zaproszenia-<client>`
   - Region: Central EU (Frankfurt)
   - Make a strong database password and give it to the client. Don't keep it here.
2. Click **SQL Editor → New query**, paste the whole of `supabase/setup.sql`, and click **Run**.
   - The last row should say `true` in the first five columns.
3. Deploy the email function (no CLI needed):
   1. Go to **Edge Functions → Deploy a new function → Via Editor**.
   2. Name it exactly `rsvp`.
   3. Replace the example code with the whole of `supabase/functions/rsvp/index.ts`, then click **Deploy**.
   4. **Verify JWT:**
      - If the key you'll put in `client.json` starts with `eyJ` (the "anon public" key), leave Verify JWT **ON**.
      - If it starts with `sb_publishable_`, turn it **OFF** (function → Details → "Verify JWT with legacy secret" → off → Save). Otherwise every reply fails with 401.
      - The function checks everything itself, so OFF is safe too.
4. Go to **Edge Functions → Secrets** and add four:
   - `SITE_URL`: the same as `site` in client.json, e.g. `https://zaproszenie.brand.pl`. If an old domain must keep working too, add both, separated by a comma.
   - `FROM_ADDRESS`: e.g. `zaproszenie@brand.pl`. It must be on the domain verified in Resend (A9).
   - `RESEND_API_KEY`: from Resend (A9).
   - `CONTACT_NOTIFY_TO`: the host's email. It gets "new reply" emails and is the reply-to on guests' emails.
5. Go to **Project Settings → API**. Copy the **Project URL** and the **anon public** (or publishable) key into `client.json` → `supabaseUrl` / `supabaseAnonKey`.
   - **Never** copy the service_role or secret key. The build refuses it anyway.

### A9. Resend (sending email from the client's domain)
1. In the client's Resend account (resend.com), go to **Domains → Add domain**.
   - Use the domain the emails come from, e.g. `brand.pl`. For KTF it was the main domain.
2. Add the DNS records Resend shows (TXT/MX for SPF and DKIM) at the DNS provider, then click **Verify**. It can take from minutes to a few hours.
3. Go to **API Keys → Create** with sending access, and paste the key into the Supabase secret `RESEND_API_KEY`.

### A10. Connect and register the event
```bash
node tools/build.mjs                                      # now LIVE MODE
node tools/register.mjs <event> --notify host@brand.pl    # --notify optional: else CONTACT_NOTIFY_TO
```
- Open `.private/<event>.sql`, paste it into Supabase → SQL Editor → **Run**. The last row should show `has_key = true`.
- **From now on the local preview talks to the LIVE database.** Any reply you send locally is real, and a Yes with an email sends a real email.
  - For safe local clicking, add `?demo=1` to the address.

### A11. Publish
```bash
tools/capture.sh <event>        # if anything visual changed since A5
git add -A
git status                      # no .private/, no originals/
git commit -m "<event>: live"
git push
```
- Wait about 1 minute (Pages can take a few).
- Check that `https://<domain>/` jumps to the event and `https://<domain>/<event>/event.json` shows the right date.

### A12. Live test (no emails to anyone)
1. On the live link, open the invite and answer **No** with the name **TEST**.
   - A No never asks for an email, so no guest email goes out.
   - The host gets one "new reply" email if notify is on. **Tell Ola before you do this.**
2. Open the private guest-list link from `.private/<event>.txt` (on Ola's machine, don't paste it anywhere). TEST should be there. Click **remove**.
3. If it says "couldn't send":
   - Check Supabase → Edge Functions → rsvp → **Logs**.
   - The usual causes are a missing secret, `SITE_URL` not matching `site`, the event SQL not run, or Verify JWT (A8.3).

### A13. Hand over
- Open `.private/<event>.txt` for Ola (reveal it in Finder). Don't paste the private link into chat.
- Message for the client (PL):
  > Twoje zaproszenie jest gotowe ✉︎
  > Link dla gości (wyślij wszystkim): <guest link>
  > Twoja prywatna lista gości (tylko dla Ciebie, nie udostępniaj): <private link>
  > Otwórz prywatny link raz na swoim telefonie, a zapamięta go. Goście, którzy powiedzą „tak", dostaną maila ze szczegółami i plikiem do kalendarza. Odpowiedzi znikają 30 dni po wydarzeniu.

---

## B. Next event for an existing client
Same repo, domain, Supabase, function, secrets and Resend. Nothing new to set up.
```bash
cd ~/Documents/coding\ projects/zaproszenia-<client>
git pull                                         # if anyone else pushed
tools/new-event.sh <new-event> <previous-event>  # copies the old settings to edit
```
1. Edit `events/<new-event>/invite.json`: title, date, times, place, note, letter, card, picture. Remove the old photo if it doesn't fit.
2. Run `node tools/build.mjs <new-event>` and preview with `python3 -m http.server 8890` → `http://localhost:8890/<new-event>/?demo=1`. **Keep `?demo=1`: this client is live.**
3. Run `tools/capture.sh <new-event>`. Show Ola, and **wait for her yes**.
4. Run `node tools/register.mjs <new-event> [--notify host@…]`, then run `.private/<new-event>.sql` in the client's Supabase SQL Editor.
5. When the new invite should become what the plain domain opens, set `"current": "<new-event>"` in `client.json`, then run `node tools/build.mjs`.
6. Push:
   ```bash
   git add -A && git status && git commit -m "<new-event>" && git push
   ```
7. Live test: answer No as TEST, check the private list, remove it (as in A12). Then hand over (A13).

Old events keep working at `<domain>/<old-event>/`, each with its own private list, until their replies are deleted 30 days after their date.

---

## C. Change an existing event
1. Edit `events/<event>/invite.json` (or `client.json` for things all events share), then run `node tools/build.mjs <event>`.
   - Run plain `node tools/build.mjs` to rebuild every event.
2. Preview with `?demo=1`. If the picture, seal, colours or card text changed, run `tools/capture.sh <event>`.
3. Push.

Cache busting is automatic: each build stamps the files with a version (`?v=…`), so browsers don't mix old and new files.
- Safari can still show the old page for a minute. Reload it, or open the link in a private window.
- If the date changed, run `node tools/register.mjs <event>` again (it keeps the same key) and run the new `.sql`. That keeps the 30-day clean-up right.

---

## D. After the event
- Replies (names, emails, messages) are deleted automatically 30 days after the date, every night at 03:00 UTC. The event row stays.
- If the host wants the list, they can use **Download CSV** on their private page before then.
- If the client has no more events planned, the site can stay up, since nothing private is in it. To take it down: GitHub → repo → Settings → Pages → **Unpublish**, and remove the DNS record.
- To free a Supabase slot, pause the project (Settings → General → Pause) once the 30 days have passed.

---

## E. If something goes wrong
- **Build lists problems:** fix them in the file it names. The messages say what's expected.
- **"unknown event" on a live reply:** the `.private/<event>.sql` wasn't run, or it was run in a different Supabase project.
- **"event not set up":** `SITE_URL` doesn't match `site` in client.json. Check https vs http and the trailing slash.
- **Reply fails with 401:** Verify JWT (A8.3).
- **No email arrives:**
  - Check Supabase → Edge Functions → rsvp → Logs.
  - Resend → Domains should be "Verified", and `FROM_ADDRESS` must be on that domain.
  - Check the guest's spam folder.
- **404 right after a push:** GitHub Pages can take a few minutes.
- **HTTPS stuck:** remove and re-add the custom domain (A7.3).
- **The private list says "opens only with your private link":** open the full link from `.private/<event>.txt` once on that device.
