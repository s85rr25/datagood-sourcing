# Team tasks for tonight's deliverable

**PMs:** Adrian, Sherry · **Team:** Paco, Sophia, Madhav, Julina, Lochan

The tool is built and merged to `main` (see [README](../README.md) and [PRD](PRD.md)). Tonight's goal is to get it **running for real**, **test every part**, and **ship improvements as small pull requests**.

**Everything is done by 7:00 PM.** Each person has about 1 to 2 hours of work: do your part, open one PR, and be ready to **demo it live** in the presentation (section 5).

| By | What |
| --- | --- |
| 2:00 PM | Everyone can run it locally. Adrian has started the real setup. |
| 5:00 PM | Testing done. Each person's PR is open. The live site works. |
| 6:30 PM | Everyone has done one practice run of their demo on the live site. |
| 7:00 PM | PMs have reviewed and merged. Done. |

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
- [ ] **Deliverable:** one PR with Gmail fixes, or a GitHub issue per problem if the fix is bigger. Follow-up emails (PRD M7) wait until after tonight.

### Paco and Sophia: Chrome extension on real LinkedIn profiles (split the shapes below)

Use the live site once Adrian posts it, or local mode until then. The extension reads real LinkedIn profiles in both: local mode only changes where the results are saved.

- [ ] Each of you open **5 real profiles** and press **Add** (use test companies or people you're happy to have in the sheet). Between you, cover each of these shapes:
  - one current job ("Head of Data" / "Clay · Full-time")
  - several roles at the same company (grouped under one company name)
  - no Experience section, headline only ("Founder @ Bright Futures")
  - names with accents, hyphens, "Dr.", ", PhD", pronouns, emojis, nicknames in quotes
  - someone already added (should be blocked) and someone with the same name (should warn)
- [ ] For each one, note in a shared sheet: profile URL, what the panel read (name / position / company), what was wrong.
- [ ] Wrong position or company → fix the rules in `web/lib/parse.ts` (`firstExperience`, `fromHeadline`) or the page reading in `extension/src/extract.ts`. **Add a test** in `web/lib/lib.test.ts` with the lines that broke it.
- [ ] **Deliverable:** one PR each with parsing fixes and their tests. If nothing was wrong, post your notes in the team chat instead.

### Madhav: names, email formats and validation

- [ ] Collect **10 real name examples** from LinkedIn that look tricky (two first names, two last names, initials, non-English names, credentials) and check what `splitName` gives for each.
- [ ] For 5 real companies, look up their actual email format and check the picker generates the right address.
- [ ] Check the warnings: bad domains, uppercase, double dots, missing last names.
- [ ] **Deliverable:** a PR with new test cases in `web/lib/lib.test.ts` and any fixes in `web/lib/names.ts` / `web/lib/emailFormat.ts`.

### Julina: dashboard pages and design

Go through every page as a PM, then as an admin: **my leads**, **team**, **companies**, **profile**, **admin**, and the login page.

- [ ] Check every button does what its label says, every error message makes sense, and nothing breaks on a phone-width window.
- [ ] Check it matches the [DataGood site](https://datagood.studentorg.berkeley.edu/): colors, fonts, lowercase "headings.", tone.
- [ ] Edit an email and its subject, undo edits, change a status, remove a lead, add someone by hand.
- [ ] **Deliverable:** one PR with the fixes you find most important, before and after screenshots in the PR description. List the rest as GitHub issues.

### Sherry and Adrian (after setup): review and merge

- [ ] Sherry: add everyone as a collaborator on the GitHub repo first thing.
- [ ] Review and merge PRs as they come in (section 2), all merged by 7:00 PM. Anything not ready by then waits for next time.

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

---

## 5. Presentation: live demo, no slides

The whole presentation is the tool running live. Each person demos **their own part** for about **1 minute**, then says in one sentence what they found, what they changed, and their PR number. No deck.

| Order | Who | Demos live |
| --- | --- | --- |
| 1 | Sherry | What it's for (100 emails a week each, 4 projects), then the full flow: open a LinkedIn profile → **Add** in the side panel → the lead on **my leads** with the email filled in. |
| 2 | Adrian | The **admin** page: the connected club sheet, members, goals. Open the Google Sheet and show the lead Sherry just added. |
| 3 | Paco | A profile with several roles at one company, read correctly. |
| 4 | Sophia | A headline-only profile, a name with an accent or pronouns, and the duplicate warning when re-adding someone. |
| 5 | Madhav | Adding a new company: type the domain, pick the format from the examples, and the address appears. Show a warning on a bad domain. |
| 6 | Julina | Edit an email and its subject, change a status, and the **team** page with everyone's progress. |
| 7 | Lochan | **Create Gmail drafts**, then the draft in Gmail with the deck attached. Send it to his own second address and show the lead turn **Sent**. |
| 8 | Adrian | What's next: follow-up emails, moving to the club account, next semester's PMs. |

**To make sure the demo works:**

- [ ] Adrian: the live site is up by 5:00 PM, and every presenter can sign in. Presenters add their own leads, so each can show their own part.
- [ ] Each presenter: pick your LinkedIn profiles ahead of time and keep the tabs open. Use real people you're fine showing on screen.
- [ ] Each presenter: run your demo once on the live site by 6:30 PM. If something breaks, tell the PMs in the team chat right away.
- [ ] Lochan: install the Gmail script before 6:30 PM and keep one draft ready, since drafts take up to 5 minutes to appear.
- [ ] Backup: one laptop with the extension loaded and test mode running locally (section 0), in case the live site or Wi-Fi fails. One laptop shares the screen; presenters take turns at it or share their own screen.
