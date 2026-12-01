# Team tasks for tonight's deliverable

**PMs:** Adrian, Sherry · **Team:** Paco, Sophia, Madhav, Julina, Lochan

The tool is built and merged to `main` (see [README](../README.md) and [PRD](PRD.md)). Tonight's goal is to get it **running for real**, **test every part**, and **ship improvements as small pull requests**.

Suggested checkpoints (PMs, adjust to the deliverable time):

| By | What |
| --- | --- |
| 6:00 PM | Everyone can run it locally. Adrian has the real setup started. |
| 8:00 PM | Testing done, issues filed on GitHub. The live site works for at least one PM. |
| 10:00 PM | Improvement PRs open and reviewed. PMs merge. |

---

## 0. Everyone first (15 minutes)

1. Get added as a collaborator on [s85rr25/datagood-sourcing](https://github.com/s85rr25/datagood-sourcing) (ask Sherry).
2. Install [Node 20+](https://nodejs.org) and Chrome.
3. Run it locally in **test mode** (no Google account needed):

   ```bash
   git clone https://github.com/s85rr25/datagood-sourcing.git
   cd datagood-sourcing
   npm install
   npm run dev
   ```

4. Open http://localhost:3000. Test mode has no passwords and never contacts Google, so you **don't need access to the datagood@berkeley.edu inbox**: just type it in the sign-in box to act as the admin. Press **Connect** on the Admin page with any link (it's ignored), add your own email as a PM, then sign out and sign in by typing your own email.
5. Load the extension: `npm run build -w extension`, go to `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, pick `extension/dist`. In the side panel's **Settings**, use `http://localhost:3000` and the key from your **Profile** page.
6. Check `npm test` passes before you change anything.

If any step here fails or is confusing, that is a bug. File it (section 3).

---

## 1. Assignments

### Adrian: real setup (first, so everyone else can use the live site)

Follow the README's **Set up for the club** section. **For now, use your own Berkeley Google account instead of datagood@berkeley.edu**, since the team doesn't have the club login yet:

- Create the Google Cloud project, the service account and the club sheet in your account.
- In Vercel, set `ADMIN_EMAILS` to your Berkeley email and Sherry's, comma-separated. You both become admins.
- Later, when the club account is available: add `datagood@berkeley.edu` to `ADMIN_EMAILS`, share the sheet with it (or connect a sheet it owns), and move the Cloud project's ownership to it. Nothing in the code changes.

- [ ] Google Cloud project: enable Sheets, Drive and Picker APIs.
- [ ] OAuth consent screen. Try **Internal** first; note whether Berkeley allows it.
- [ ] OAuth client ID (web) and service account with a JSON key. **Never commit the key or paste it in chat.**
- [ ] Optional: Picker API key and project number, for the deck picker.
- [ ] Deploy to Vercel (root directory `web`) and add the environment variables.
- [ ] Create the club sheet, share it with the service account, and connect it on **Admin**.
- [ ] Add every team member's Berkeley email on **Admin → Members** as PM.
- [ ] Post the live URL in the team chat.
- [ ] **Deliverable:** a PR that fixes anything in the README that was wrong or unclear while you did this.

### Lochan: Gmail script and follow-up emails

- [ ] Once the live site is up: fill in your profile, add a deck, make your key, and install the Gmail script from your Profile page.
- [ ] Add 3 people (one with a real address you control, e.g. a second Berkeley account), press **Create Gmail drafts**, and check within 5 minutes:
  - the draft is in Gmail with the right subject, formatting, the DataGood link, the LinkedIn link, and the deck attached as a PDF
  - after you send it, the lead turns **Sent**; after a reply, **Replied**
  - an address that doesn't exist turns **Bounced**, and the company shows a bounce
- [ ] Fix what breaks in `apps-script/Code.gs` and `web/app/api/gmail/`.
- [ ] Then build **follow-up emails** (PRD M7, not built yet): after 7 days with no reply, a follow-up from a template appears on **my leads**; the PM edits and approves it; the script saves it as a reply draft in the same thread. ib-recruiting's `createReplyDraft_` in its `apps-script/Code.gs` shows how.
- [ ] **Deliverable:** a PR with Gmail fixes, and a PR (or draft PR) for follow-ups.

### Paco and Sophia: Chrome extension on real LinkedIn profiles

Use the live site once Adrian posts it, or local mode until then. The extension reads real LinkedIn profiles in both: local mode only changes where the results are saved.

- [ ] Each of you open at least **15 real profiles** and press **Add** (use test companies or people you're happy to have in the sheet). Cover each of these shapes:
  - one current job ("Head of Data" / "Clay · Full-time")
  - several roles at the same company (grouped under one company name)
  - no Experience section, headline only ("Founder @ Bright Futures")
  - names with accents, hyphens, "Dr.", ", PhD", pronouns, emojis, nicknames in quotes
  - someone already added (should be blocked) and someone with the same name (should warn)
- [ ] For each one, note in a shared sheet: profile URL, what the panel read (name / position / company), what was wrong.
- [ ] Wrong position or company → fix the rules in `web/lib/parse.ts` (`firstExperience`, `fromHeadline`) or the page reading in `extension/src/extract.ts`. **Add a test** in `web/lib/lib.test.ts` with the lines that broke it.
- [ ] **Deliverable:** at least one PR each with parsing fixes and their tests.

### Madhav: names, email formats and validation

- [ ] Collect **30+ real name examples** from LinkedIn that look tricky (two first names, two last names, initials, non-English names, credentials) and check what `splitName` gives for each.
- [ ] For 10 real companies, look up their actual email format and check the picker generates the right address.
- [ ] Check the warnings: bad domains, uppercase, double dots, missing last names.
- [ ] Ideas if time allows: a setting to drop hyphens per company; a better guess for "Mary Ann" style first names; suggest the most common formats first.
- [ ] **Deliverable:** a PR with new test cases in `web/lib/lib.test.ts` and any fixes in `web/lib/names.ts` / `web/lib/emailFormat.ts`.

### Julina: dashboard pages and design

Go through every page as a PM, then as an admin: **my leads**, **team**, **companies**, **profile**, **admin**, and the login page.

- [ ] Check every button does what its label says, every error message makes sense, and nothing breaks on a phone-width window.
- [ ] Check it matches the [DataGood site](https://datagood.studentorg.berkeley.edu/): colors, fonts, lowercase "headings.", tone.
- [ ] Edit an email and its subject, undo edits, change a status, remove a lead, add someone by hand.
- [ ] Ideas if time allows: sort and filter on the team pipeline, a "copy email" button, an empty state with a short how-to for first-time PMs, a bulk status change.
- [ ] **Deliverable:** a PR with UI fixes, before and after screenshots in the PR description.

### Sherry and Adrian (after setup): review and merge

- [ ] Add everyone as a collaborator on the GitHub repo.
- [ ] On the live site, run the whole flow yourselves once: profile, deck, extension, add 5 people, drafts in Gmail. Check **team** shows the right numbers.
- [ ] Review and merge everyone's PRs (section 2). Decide what's in tonight's deliverable.

---

## 2. How to make a PR

1. Start from the latest `main`:

   ```bash
   git checkout main && git pull
   git checkout -b yourname/short-description     # e.g. paco/grouped-roles-parsing
   ```

2. Make **one** change per branch. Keep PRs small: they get reviewed and merged faster.
3. Before pushing, all three must pass:

   ```bash
   npm test
   npm run typecheck
   npm run build
   ```

4. Push and open the PR:

   ```bash
   git push -u origin yourname/short-description
   ```

   Then on GitHub click **Compare & pull request**. In the description write:
   - **What** you changed and **why** (link the issue: "Fixes #12")
   - **How you tested it** (which profiles, which pages, screenshots for UI changes)
5. Request a review from **Sherry** or **Adrian**. Don't merge your own PR.
6. If `main` moved on while you worked: `git pull origin main` into your branch, fix any conflicts, run the checks again, push.

**Never commit:** `.env.local`, the service account JSON, anyone's key (`dg_…`), or `web/data/`. They're in `.gitignore`; keep it that way.

---

## 3. How to report a bug or idea

Open a [GitHub issue](https://github.com/s85rr25/datagood-sourcing/issues/new) with:

- **Title:** what's wrong, in a few words ("Grouped roles read the duration as the position")
- **Steps:** what you did, what you expected, what happened
- **Evidence:** screenshot, or the profile's Experience text (not someone's private details)
- **Area:** extension / dashboard / gmail script / setup

If you're going to fix it yourself, assign the issue to yourself so nobody else starts on it.

---

## 4. Where things are in the code

| You're changing | Look in |
| --- | --- |
| How a profile is read | `extension/src/extract.ts` (in the page), `web/lib/parse.ts` (rules) |
| The side panel | `extension/src/App.tsx`, `extension/src/styles.css` |
| Names and email addresses | `web/lib/names.ts`, `web/lib/emailFormat.ts` |
| The email template and how it's filled | `web/lib/template.ts` |
| Dashboard pages | `web/app/` (one folder per page), shared bits in `web/app/_ui/`, styles in `web/app/globals.css` |
| API | `web/app/api/` |
| The sheet and data rules | `web/lib/sheet.ts`, `web/lib/store.ts` |
| Gmail drafts and tracking | `apps-script/Code.gs` |
| Tests | `web/lib/lib.test.ts` |
