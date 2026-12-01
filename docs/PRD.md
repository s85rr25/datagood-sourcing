# DataGood Client Sourcing Tool: PRD

**Status:** Draft v4 for review · **Project managers:** Adrian, Sherry · **Team:** Paco, Sophia, Madhav, Julina, Lochan
**Date:** Dec 1, 2026 · **Repo:** `datagood-sourcing` (new, public) · **Modeled on:** [s85rr25/ib-recruiting](https://github.com/s85rr25/ib-recruiting)

Items marked **[Decide]** are open questions. Each has a proposed default so the build can start if nobody objects.

---

## 1. Problem and goal

Every semester, DataGood project managers have to find their own clients. Doing that well means sending a lot of good, personal emails: finding the right people on LinkedIn, working out each person's email address, writing the same pitch again with a new name and company, and keeping track of who has already been contacted and by whom.

**Goal:** a free tool that lets a project manager open someone's LinkedIn profile, add them in one click with their name, position and company, turn that into a correctly guessed email address and a ready-to-send email signed by that PM, and track every lead in one club spreadsheet until it becomes a client or a no.

This semester, Adrian and Sherry's project team is **building** the tool. From next semester on, every project manager in the club **uses** it to source their own project.

### Targets

| Metric | Target |
| --- | --- |
| Emails sent | **100 per person per week** |
| Client projects signed for next semester (Spring 2027) | **4** |
| Users next semester | About 8 project managers, plus the club admins |
| Time from opening a profile to the person being added with an email ready | Under 15 seconds |
| Same person emailed twice by the club | 0 |

### Hard constraints

- **No AI and no paid services.** No model calls, no paid email finders or verifiers, no paid hosting.
- **No scoring.** Every lead is treated equally. PMs decide who to add.
- **Nothing sends automatically.** Emails land in the PM's Gmail drafts; the PM sends or schedules them.
- **The club spreadsheet is the source of truth.** Admins link one Google Sheet and all the data lives there, so the club keeps it when the tool's builders graduate.
- **No personal details in the repo.** The repo is public, so phone numbers, emails and the sheet link live in each member's profile or in settings, never in code.

---

## 2. Who uses it

| Role | Who | What they can do |
| --- | --- | --- |
| **Admin** | The club-owned Google account (used by the President and VP of Projects) | Link the club spreadsheet, add and remove users and set their roles, edit the default email template, see every PM's progress. |
| **Project manager (PM)** | About 8 next semester | Set up their own profile, extract leads from LinkedIn, pick email formats, review and draft emails, update each lead's status. |
| **Viewer** (optional) | Project team members | See the pipeline; can be upgraded to PM. |

**[Decide] D1.** Should project team members (not PMs) also be able to send outreach for their PM? Default: no, only PMs and admins send. Admins can give anyone the PM role.

---

## 3. How it fits together

```
LinkedIn profile you have open
        │  (extension scrolls it to load Experience, then reads name, position, company)
        ▼
Chrome extension side panel ──► Web app (Next.js on Vercel, free) ──► Club Google Sheet (the database)
                                   │  sign in with Google                 Leads, Companies, Members,
Dashboard (browser tab) ───────────┘                                      Templates, Settings tabs
                                   │
                                   ▼
             Each PM's Apps Script ──► that PM's own Gmail DRAFTS (HTML, links, deck)
                                       and reports back sent / replied / bounced
```

| Part | ib-recruiting | DataGood version |
| --- | --- | --- |
| `extension/` | Scores one open profile with Claude | Reads the open profile **in code** (no Claude, no score), generates the email address from the company's format, and adds the person in one click |
| `web/` | Dashboard for one person, password login | Multi-user dashboard with **Google sign-in**, roles, member profiles, company email formats, per-PM progress |
| Storage | Supabase table + Google Sheet for dedupe | **Only the club Google Sheet**, written through a Google service account. No Supabase. |
| `apps-script/` | Hayden's Gmail drafts and reply tracking | Same script, installed **once per PM** in their own account, plus **bounce detection** |
| `web/lib/claude.ts`, `scoring.ts` | Claude scoring and drafting | **Removed.** Replaced by `names.ts` (name cleanup), `emailFormat.ts` (address patterns) and `template.ts` (fill-in) |

### Reused from ib-recruiting
- LinkedIn capture helpers in `extension/src/extract.ts`: waiting for the page to render, auto-scrolling to load content, reading text without depending on LinkedIn's class names.
- Google Sheets access with a service account (`sheet.ts`), including reading links behind cells.
- Duplicate checking by LinkedIn URL, email and name (`contacted.ts`).
- The Apps Script that creates HTML drafts in Gmail with an attachment and reports sent and replied threads.
- The side panel layout, settings screen and extension token flow.

---

## 4. Main flow (what a PM does every day)

1. **Find people on LinkedIn** however you like: a company's People tab, a search, someone's connections.
2. **Open a profile.** The side panel scrolls the profile so LinkedIn loads the Experience section, then shows the person's **name, current position and company**, with every field editable.
3. If anyone in the club has already contacted this person, the panel says who and when, and the Add button is blocked.
4. **Email address:** if the company's email format is already set (by you or anyone in the club), the address is filled in. If not, pick the format once (for example `jane.doe@clay.com`) and it's used for everyone at that company from then on.
5. **Press "Add".** The person is written to the club sheet as your lead, with the email filled in. The panel shows "37 of your 100 this week". Go to the next profile.
6. **Open the dashboard** to look over the emails. Edit any one if you want; no editing is required.
7. **Press "Create Gmail drafts".** Within 5 minutes your drafts appear in your own Gmail, formatted with links, your signature and the deck attached. Send or schedule them from Gmail.
8. The tool marks them **Sent** when they leave your Gmail, **Replied** when someone answers, and **Bounced** if the address was wrong, which also flags that company's email format.

---

## 5. Features

Priority: **P0** is the first usable version, **P1** comes right after, **P2** is later.

### 5.1 Chrome extension: add from a profile

| # | Feature | Priority |
| --- | --- | --- |
| X1 | **Read the open profile automatically** (auto-read toggle, as in ib-recruiting): name, first name, current position, current company, company LinkedIn link, location, and any email listed on the page. Parsed with rules in code, no AI. | P0 |
| X2 | **Auto-scroll** the profile so LinkedIn loads the Experience section (where the current company is), then put the page back where it was. Reuses ib-recruiting's `scrollToLoad`. | P0 |
| X3 | **Current position and company** come from the first Experience entry ("Head of Data" / "Clay · Full-time"), falling back to the headline ("Head of Data at Clay", "@ Clay", "| Clay"). If it's unclear, the field is highlighted for the PM to fill. | P0 |
| X4 | **Every field is editable** before adding, since rules will sometimes misread a profile. | P0 |
| X5 | **Clean the name** before generating the address (see 6.1). Profiles with non-Latin names ask the PM to type the address parts. | P0 |
| X6 | **Email address** generated from the company's format, with a picker right in the panel if the company has none yet (see 5.2). An email listed on the profile wins over the generated one. | P0 |
| X7 | **Duplicate check** against the whole club sheet by LinkedIn URL, email and name. Red if already contacted (says who and when, Add is blocked), yellow for a possible name match. | P0 |
| X8 | **Add** writes the person to the Leads tab with `sourced_by` = the signed-in PM, and shows "37 of your 100 this week". | P0 |
| X9 | **Email preview** in the panel with a quick edit, for PMs who want to check it before moving on. | P1 |
| X10 | **Add manually** form on the dashboard for leads found elsewhere (events, org websites). | P1 |

No cap on how many profiles a PM can add. The extension only reads the profile the PM has open and never visits pages on its own, the same as ib-recruiting.

### 5.2 Email addresses from company formats

| # | Feature | Priority |
| --- | --- | --- |
| F1 | **Companies tab** in the sheet: company name, website domain, email format, who set it, when, and how many bounces. One format per company, shared by the whole club. | P0 |
| F2 | **Choose a format** from a list, shown as examples for the actual person so it's easy to pick: | P0 |

| Pattern | Example for Jane Doe |
| --- | --- |
| `{first}.{last}` | jane.doe@ |
| `{first}{last}` | janedoe@ |
| `{f}{last}` | jdoe@ |
| `{first}{l}` | janed@ |
| `{first}` | jane@ |
| `{f}.{last}` | j.doe@ |
| `{first}_{last}` | jane_doe@ |
| `{first}-{last}` | jane-doe@ |
| `{last}.{first}` | doe.jane@ |
| `{last}{first}` | doejane@ |
| `{last}{f}` | doej@ |
| `{last}` | doe@ |
| `{f}{l}` | jd@ |
| Custom | any mix of `{first}`, `{last}`, `{f}`, `{l}`, `.`, `_`, `-` |

| # | Feature | Priority |
| --- | --- | --- |
| F3 | **Domain**: typed once per company (`clay.com`), validated as a real-looking domain, and remembered. | P0 |
| F4 | **Shared across the club**: once a format is set, every later lead at that company gets it automatically. Changing it regenerates every not-yet-drafted lead at that company. | P0 |
| F5 | **Format confidence**: "unknown" until one email at that company is sent without bouncing, then "confirmed". After 2 bounces the format is flagged "probably wrong" and new leads there are held until someone picks another format. | P1 |
| F6 | **Override** any single person's address by hand. | P0 |
| F7 | **Help finding the format**: a link that opens a Google search for `"@clay.com"` so the PM can spot the pattern on the web. Free, no lookup service. | P1 |

### 5.3 Email formatting and validation ("formatted correctly")

| # | Rule | Priority |
| --- | --- | --- |
| V1 | **Address check**: lowercase, only `a-z 0-9 . _ -`, no double or trailing dots, valid domain. Anything that fails is shown in red and can't be drafted. | P0 |
| V2 | **Name cleanup for addresses and greetings**: strip accents (José → jose), titles and credentials (Dr., PhD, MBA, CFA, "she/her"), emojis, parentheses and nicknames in quotes; keep hyphenated last names (`mary-jane`, with a setting to drop the hyphen); use the last word as the last name, ignoring "Jr." or "III". | P0 |
| V3 | **Greeting uses the display first name** with normal capitalization ("Hi Shriya!"), even when the address uses a different form. | P0 |
| V4 | **Body formatting**: sent as an HTML email in Gmail's normal font (as in ib-recruiting), with real paragraphs, the **DataGood** hyperlink, the **LinkedIn** link in the signature, and the deck attached. No stray blank fields: a missing value stops the draft and highlights the gap instead of sending "Hi ,". | P0 |
| V5 | **Preview** exactly as the recipient will see it before drafting. | P0 |

### 5.4 Member profiles and templates

| # | Feature | Priority |
| --- | --- | --- |
| M1 | **Each PM creates their own profile** on first sign-in: name, role ("project manager"), majors, phone (optional), email, LinkedIn URL, and **their own deck** (M8). Used for the sign-off, signature and attachment. | P0 |
| M2 | **Club default template** (edited by admins): the email in section 7. | P0 |
| M3 | **Personal copy**: each PM can save their own version of the template wording. If they don't, the club default is used. | P0 |
| M4 | **Fill-in fields**: `{first_name}`, `{company}`, `{company_line}`, and the sender fields `{my_name}`, `{my_role}`, `{my_majors}`, `{my_phone}`, `{my_email}`, `{my_linkedin}`. | P0 |
| M5 | **Edit any single email**, both the **subject line** and the body, on the dashboard or in the side panel before drafting. Edits are saved for that lead only. | P0 |
| M6 | **Company line** (optional, per company): one sentence about the company's mission, written once and used for every person at that company. If empty, a general sentence is used, so no customization is ever required. | P1 |
| M7 | **Follow-up template**: one follow-up as a reply in the same thread after 7 days with no reply, created as a draft for the PM to send. | P1 |
| M8 | **Each PM uploads their own deck** on their profile page: upload a PDF (or pick one already in their Google Drive) through Google's free Drive picker. The file stays in the PM's own Drive, the profile stores its id, and the PM's Apps Script attaches it to every draft they create. They can replace it any time, and the profile shows the file name and when it was last changed. A PM with no deck gets a warning before drafting. | P0 |

### 5.5 Dashboard and tracking

| # | Feature | Priority |
| --- | --- | --- |
| D1 | **My week**: my leads this week, my progress toward 100, and buttons to create Gmail drafts for everything ready. | P0 |
| D2 | **Lead statuses**: Added → Drafted → Sent → Replied → Meeting → Proposal → **Signed** / Not interested / No reply / Bounced. Sent, Replied and Bounced update by themselves; the rest the PM sets. | P0 |
| D3 | **Sourced by** on every lead, never changes, so the club always knows which PM found each person. | P0 |
| D4 | **Team view** (all users can see): each PM's emails this week vs. 100, replies, meetings, signed. Club total of signed projects vs. **4**. | P0 |
| D5 | **Companies view**: every company, its format and domain, how many people were emailed and by whom, and the best status reached. | P1 |
| D6 | Filters by PM, status, company, week; search by name. | P1 |
| D7 | **Notes** on each lead (for example "call Thursday 2pm"). | P1 |

### 5.6 Admin settings

| # | Feature | Priority |
| --- | --- | --- |
| A1 | **Link the club spreadsheet**: an admin pastes the Google Sheet link. The app shows the service account address to share the sheet with (as Editor), checks access, and creates the tabs it needs if they're missing. | P0 |
| A2 | **Users**: add people by their berkeley.edu email and set Admin, PM or Viewer. Only listed users can sign in. | P0 |
| A3 | Default template, weekly goal (100), club project goal (4), follow-up delay. | P0 |
| A4 | **Switch to a new sheet** for a new semester while keeping the old one readable for duplicate checks. | P1 |

---

## 6. Rules in code (no AI)

### 6.1 Turning a LinkedIn name into address parts

| LinkedIn shows | first | last | f | l |
| --- | --- | --- | --- | --- |
| Jane Doe | jane | doe | j | d |
| Dr. José García-López, PhD | jose | garcia-lopez | j | g |
| Robert "Bobby" Smith Jr. | robert | smith | r | s |
| Mary Ann O'Neil | mary | oneil | m | o |
| 王伟 (non-Latin script) | skipped, PM types it | | | |
| Jane D. | skipped: last name hidden | | | |

**[Decide] D4.** For two-word first names like "Mary Ann", default is to use the first word. The PM can override.

### 6.2 The spreadsheet

The service account reads and writes only these tabs, which the app creates. Anyone in the club can open the sheet and see everything.

| Tab | One row per | Columns |
| --- | --- | --- |
| **Leads** | person | id, name, first name, position, company, LinkedIn URL, email, email source (format / manual), sourced by, added at, status, subject, body (if edited), template used, drafted at, sent at, replied at, bounced, follow-up status, notes |
| **Companies** | company | name, domain, email format, format status, set by, bounce count, company line |
| **Members** | user | email, name, role, majors, phone, LinkedIn, personal template, deck file id and name, drafts connected |
| **Templates** | template | id, owner (club or member), subject, body |
| **Settings** | setting | key, value |

Sheets is fine at this size: 8 PMs × 100 emails × 15 weeks is about 12,000 rows a semester. Writes are batched so a page of 25 people is one request.

---

## 7. Default email template

Based on Sherry's email to Clay. Fields in `{braces}` are filled in automatically; **bold** marks links.

**Subject:** `UC Berkeley x {company}: data science project for social good` (editable per email, see M5)

> Hi {first_name}!
>
> My name is {my_name}, and I am a {my_role} at **DataGood**, a data science consulting club at UC Berkeley. At DataGood, we work with established organizations on technical projects, with past clients including National Geographic, HP, and Synopsys, among others. Our team members have backgrounds from Google, Microsoft, Databricks, Jane Street, and OpenAI, so we bring strong technical depth to the work.
>
> Unlike most campus consulting clubs, DataGood is committed to complete SWE, PM, and ML projects for our clients to promote social good, whether that means protecting baby seabirds with National Geographic or promoting educational equity with Teach For America. {company_line}
>
> I have attached a deck for your reference, including summaries of previous client projects we have completed. Let me know if you're interested in having a quick 15-20 minute chat about the possibility of a {company} x DataGood collaboration!
>
> Best,
>
> {my_name}
>
> {my_majors}
>
> University of California, Berkeley
>
> {my_phone} | {my_email} | **LinkedIn**

- **DataGood** links to https://datagood.studentorg.berkeley.edu/ and **LinkedIn** to `{my_linkedin}`.
- `{company_line}` when the company has one: "I feel like DataGood would very much align with your mission of {mission}, and we would very much love to support {company} in its growth."
- `{company_line}` when it doesn't: "We would very much love to explore how DataGood could support {company} in its growth."
- If `{my_phone}` is empty, it and the separator after it are left out.

---

## 8. Sending through Gmail

| # | Feature | Priority |
| --- | --- | --- |
| G1 | **Create Gmail drafts**: each PM installs the DataGood Apps Script in their own berkeley.edu account once (about 5 minutes, same steps as ib-recruiting). Every 5 minutes it turns that PM's ready emails into HTML drafts with the deck attached. | P0 |
| G2 | **Tracking**: the script reports when each draft is sent, when someone replies, and when Gmail returns a bounce ("Delivery Status Notification"). | P0 for sent and replied, P1 for bounces |
| G3 | **Open in Gmail** fallback for a PM without the script: opens a compose window with recipient, subject and body (plain text, so the links show as URLs), then **Mark sent**. | P1 |
| G4 | **Sending limits**: 100 emails a week per PM is far below Gmail's daily limit for Berkeley accounts. Drafts are never sent by the tool, so PMs control pacing. Suggest scheduling sends across weekday mornings. | Note |

**[Decide] D6.** Default: PMs must install the Apps Script to use the tool (needed for links and the deck). If Berkeley blocks the permission screen for some users, they fall back to G3.

---

## 9. Free stack

| Need | Service | Cost |
| --- | --- | --- |
| Web app and API | Vercel Hobby | Free |
| Sign in | Google sign-in (name and email only) | Free |
| Data | The club Google Sheet, via a Google Cloud service account (Sheets API) | Free |
| Gmail drafts, sent, reply and bounce tracking | Apps Script in each PM's account | Free |
| Decks | Each PM's own Google Drive, chosen with the Drive picker | Free |
| Extension | Loaded unpacked from `extension/dist` | Free |

---

## 10. Out of scope

- AI writing, scoring or summarizing.
- Lead scoring or ranking of any kind.
- Sending email automatically or in bulk without a person pressing send.
- Extracting from LinkedIn search results pages, or the extension visiting pages or profiles on its own.
- Paid email finding or verification.

---

## 11. Milestones and a suggested split for the team

| Milestone | Contents |
| --- | --- |
| **M0** | Repo, this PRD on a branch, PR for review |
| **M1. One PM end to end** | Admin links sheet; Google sign-in; member profile; read a profile and add it; pick company format; add to sheet; default template filled in; Apps Script drafts with links and deck; sent and replied tracking |
| **M2. The club** | Roles and users; team view with progress toward 100 and 4; companies view; duplicate checks across the whole sheet; personal templates; manual add |
| **M3. Polish** | Bounce detection and format confidence; follow-ups; company lines; Open in Gmail fallback; new-semester sheet switch |

Suggested owners (PMs to adjust):

| Area | Suggested |
| --- | --- |
| Extension: profile reading, auto-scroll, add flow | Paco, Sophia |
| Name cleanup, email formats, validation, tests | Madhav |
| Dashboard, profiles, templates, team view | Julina |
| Sheet backend, admin settings, Apps Script drafts and tracking | Lochan |
| PRD, priorities, testing with real PMs | Adrian, Sherry |

---

## 12. Decided

- **No scoring, no AI, no paid services.**
- **One profile at a time**, no daily cap.
- **No limit or warning** on how many people a PM emails at one company.
- **Subject:** `UC Berkeley x {company}: data science project for social good`, editable per email.
- **Decks belong to each PM's profile**: every PM uploads their own version; there's no club-wide deck.
- **Admin is the club-owned Google account.** It owns the club sheet, the Google Cloud project (service account and sign-in), and the Vercel project, so the tool stays with the club after the builders graduate.

## 13. Open questions

| # | Question | Proposed default |
| --- | --- | --- |
| D1 | Can non-PM team members send outreach? | No, only PMs and admins |
| D4 | Two-word first names | Use the first word, PM can override |
| D6 | Is the Apps Script required for every PM? | Yes, with Open in Gmail as a fallback |
