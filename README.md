# datagood-sourcing

Client sourcing for [DataGood](https://datagood.studentorg.berkeley.edu/) at UC Berkeley. Project managers open a LinkedIn profile, add the person in one click, and get an email address from the company's format plus a ready-to-edit email signed by them. Drafts land in their own Gmail with their deck attached. Everything is recorded in one club Google Sheet.

**No AI and no paid services.** Emails are templates that fill in the person's name and company, and every email can be edited. It runs on free tiers only (Vercel Hobby, Google Cloud free APIs, Apps Script).

See [docs/PRD.md](docs/PRD.md) for the full spec, and [docs/TEAM_TASKS.md](docs/TEAM_TASKS.md) for who is doing what next.

## How it fits together

```
LinkedIn profile ──> extension side panel ──┐
                                            ├──> web/ (Next.js on Vercel) ──> club Google Sheet
dashboard (sign in with Google) ────────────┘          ▲                      (Leads, Companies,
                                                       │                       Members, Settings)
           each PM's Apps Script ──────────────────────┘
           (makes Gmail drafts with their deck, reports sent / replied / bounced)
```

| Folder | What it is |
| --- | --- |
| `extension/` | Chrome side panel. Reads the open profile (name, position, company), picks the company's email format, checks the whole club sheet for duplicates, and adds the person. Reads only the page you have open. |
| `web/` | The dashboard and API. Pages: **my leads**, **team** (each PM vs. 100 emails a week, club vs. 4 signed projects), **companies** (shared email formats), **profile** (signature, deck, key, Gmail setup, your own version of the email), **admin** (connect the sheet, members, goals, club email). |
| `apps-script/` | Installed by each PM in their own Google account. Turns queued emails into Gmail **drafts** (never sends) and reports back. |
| `web/lib/` | The rules: name cleanup (`names.ts`), email formats (`emailFormat.ts`), template filling (`template.ts`), profile parsing (`parse.ts`), the sheet (`sheet.ts`, `store.ts`). |

## Try it on a laptop (no Google setup)

You need Node 20+.

```bash
npm install
npm run dev
```

Open http://localhost:3000. With no Google credentials, the app runs in **local test mode**: data goes to `web/data/sheet.json` and you sign in by typing an email. Sign in as `datagood@berkeley.edu` (the default admin), press **Connect** on the Admin page with any link, add yourself as a PM, then sign in as yourself.

To try the extension against it: `npm run build -w extension`, load `extension/dist` in Chrome (below), and in the panel's Settings use `http://localhost:3000` and the key from your Profile page.

## Set up for the club (once, signed in as datagood@berkeley.edu)

### 1. Google Cloud project (free)

At [console.cloud.google.com](https://console.cloud.google.com), create a project owned by the club account, then:

1. **APIs & Services → Library**: enable **Google Sheets API**, **Google Drive API**, and (for the deck picker) **Google Picker API**.
2. **OAuth consent screen**: user type **Internal** if Berkeley allows it, otherwise External. App name "DataGood Sourcing". Only the basic scopes (email, profile) are needed for sign-in.
3. **Credentials → Create credentials → OAuth client ID** → *Web application*. Authorized JavaScript origins: your Vercel address (and `http://localhost:3000` for testing). Copy the **Client ID**.
4. **Credentials → Create credentials → Service account**. Open it → **Keys → Add key → JSON**. Keep the file private.
5. Optional, for the deck picker: **Credentials → Create credentials → API key** (restrict it to the Picker API and your Vercel address). Note the **project number** on the project dashboard.

### 2. Deploy to Vercel (free)

1. At [vercel.com](https://vercel.com), import this repo with **Root Directory** = `web`.
2. Add the environment variables from [`web/.env.example`](web/.env.example): `GOOGLE_CLIENT_ID`, `SESSION_SECRET` (any long random string), `ADMIN_EMAILS` (`datagood@berkeley.edu`), `GOOGLE_SERVICE_ACCOUNT_JSON` (paste the whole JSON file), and optionally `GOOGLE_PICKER_API_KEY` and `GOOGLE_PROJECT_NUMBER`.
3. Deploy, and add the Vercel address to the OAuth client's JavaScript origins.

### 3. Connect the club spreadsheet

1. Create a Google Sheet in the club account.
2. **Share** it with the service account's email (shown on the Admin page) as **Editor**.
3. Sign in to the dashboard as datagood@berkeley.edu → **Admin** → paste the sheet's link → **Connect**. The tool creates its tabs (Leads, Companies, Members, Settings) and never touches other tabs.
4. Add each PM's Berkeley email under **Members**. A new semester can switch to a new sheet the same way.

### 4. Each PM, once

1. Sign in with Google, fill in **Profile** (name, majors, LinkedIn, phone if wanted) and add your **deck**.
2. **Make my key** on the Profile page.
3. Load the extension: `npm run build -w extension`, then `chrome://extensions` → **Developer mode** → **Load unpacked** → `extension/dist`. Open the side panel → **Settings** → dashboard address + your key → **Save and test**. (Admins can also zip `extension/dist` and share it.)
4. Set up the Gmail script: follow **gmail drafts.** on your Profile page (about 5 minutes).

## Daily use

1. Open someone's LinkedIn profile. The side panel reads their name, position and company, and warns if anyone in the club has already added them.
2. If the company has no email format yet, type its domain and pick the format (shown as real examples). It's saved for everyone.
3. **Add**. The person is in the sheet with their email filled in from your template.
4. On **my leads**, look over or edit any email (subject too), then **Create Gmail drafts**. Within 5 minutes they're in your Gmail drafts with your deck attached. Send or schedule them from Gmail.
5. Sent, replied and bounced update by themselves. Move a lead to Meeting, Proposal or **Signed** as it progresses; **team** shows everyone's progress toward 100 a week and the club's toward 4 projects.

## Development

```bash
npm test            # unit tests: names, email formats, templates, profile parsing, weeks
npm run typecheck   # web and extension
npm run build       # web and extension
```

## Privacy

- The repo is public, so nothing personal lives in it: signatures, phone numbers and decks come from each PM's profile, and keys and the sheet link live in Vercel's environment and the sheet itself.
- The service account can only open sheets someone shares with it. PM keys are stored hashed.
- The extension reads only the LinkedIn profile you have open, when you open it. It never visits other pages.
