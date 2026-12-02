# Live demo

## The dashboard demo (no sign-in)

The demo build runs the whole dashboard in the browser on made-up sample data: 7 team members,
12 sample organizations and about 200 leads, dated around the current week. Nothing is emailed and
nothing leaves the browser. **reset demo** (top right) puts the sample data back.

What to show:
- **my leads**: open someone to see the filled-in email (name, company and mission line). Edit the
  subject or text, change the address, then **Create Gmail drafts**. In the demo the drafts are
  marked made right away (the real Gmail script does it within a few minutes).
- **+ Add someone by hand**: add a person at a sample company and the address comes from its format.
- **companies**: the shared email-format picker. Harborlight Literacy Project has no format yet, so its
  leads are blocked until one is set.
- **team**: everyone's week against the 100-email goal, and signed projects against the goal of 4.
- **profile** and **admin**: signature fields, the club template and goals.

Hosting: `.github/workflows/demo-pages.yml` publishes it to GitHub Pages on every push to main,
once Settings > Pages > Source is set to **GitHub Actions**. To build it yourself:
`DEMO_BASE_PATH= bash web/scripts/build-demo.sh`, then serve `web/out`.

## The Chrome extension on a LinkedIn profile

The extension needs a running dashboard to add people to, so for a demo run the app on your laptop
in local test mode (no Google setup needed). Needs Node 20+.

1. In the repo: `npm install`, then `npm run dev`. Open http://localhost:3000.
2. Sign in as `datagood@berkeley.edu` (local mode lets you type any email). On **admin**, press
   **Connect** with any link, add yourself as a PM, then sign out and sign in as yourself.
3. On **profile**, fill in your name, majors and LinkedIn, and press **Make a key**. Copy the key.
4. Get the extension: `npm run build -w extension` (makes `extension/dist`), or unzip
   `datagood-extension.zip` from the project files.
5. In Chrome open `chrome://extensions`, turn on **Developer mode** (top right), press
   **Load unpacked** and pick the `dist` (or unzipped `datagood-extension`) folder.
6. Pin it from the puzzle-piece menu, open any LinkedIn profile and click the extension icon to open
   the side panel.
7. In the panel's **Settings**: server `http://localhost:3000` and your key, then **Save and test**.
8. On the profile, the panel shows the name, position, company and the address from the company's
   format. Press **Add**, then show the person on the dashboard's **my leads**.

If live LinkedIn reading misbehaves during the talk, fall back to **+ Add someone by hand** on the
hosted demo.
