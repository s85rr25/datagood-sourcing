# Gmail drafts script

Each project manager installs their own copy of [`Code.gs`](Code.gs) in their own Berkeley Google
account. It **only creates drafts**: it never sends. Every 5 minutes it:

1. turns the emails the PM pressed **Create Gmail drafts** on into Gmail drafts, as formatted HTML
   with real links and the PM's deck attached as a PDF,
2. checks those threads and reports when each email was sent, replied to, or bounced, so the
   dashboard and the club sheet stay up to date without anyone typing it in.

The step-by-step setup (about 5 minutes) is on each PM's **Profile** page on the dashboard, with
their server address filled in. In short:

1. [script.google.com](https://script.google.com) → **New project**, name it "DataGood drafts".
2. Paste [`Code.gs`](Code.gs) over the default code.
3. **Project Settings** → tick **Show "appsscript.json"**, then paste [`appsscript.json`](appsscript.json) over it.
4. **Project Settings → Script properties**: `SERVER_URL` (the dashboard address, no trailing
   slash) and `API_TOKEN` (the key from your Profile page).
5. Pick `setup` and press **Run**. Approve the permissions. If Google says the app isn't verified,
   choose **Advanced → Go to DataGood drafts**: it's your own script.

To check it, open **Executions** in the script editor.

## Permissions it asks for, and why

| Permission | Why |
| --- | --- |
| Manage drafts and send email (`gmail.compose`) | Create the drafts. The script never calls send. |
| Read email (`gmail.readonly`) | See when a draft was sent, whether someone replied, and bounce notices. |
| Read Drive files (`drive.readonly`) | Attach your deck. |
| Connect to an external service | Talk to the dashboard. |
| Run on a schedule | The 5-minute trigger. |
