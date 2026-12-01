/**
 * DataGood Sourcing: Gmail drafts.
 *
 * Each project manager runs their own copy of this script in their own Berkeley Google
 * account. Every 5 minutes it:
 *   1. turns the emails they queued on the dashboard into Gmail DRAFTS, with their deck attached,
 *   2. checks those threads for when they were sent, replied to, or bounced, and reports back.
 *
 * It never sends an email. The PM opens Gmail, proofreads each draft, and sends or schedules it.
 *
 * Setup: see the "gmail drafts." section of your profile page on the dashboard. Script properties:
 *   SERVER_URL  the dashboard's address, e.g. https://datagood-sourcing.vercel.app
 *   API_TOKEN   your personal key from your profile page (starts with dg_)
 */

function config_() {
  var p = PropertiesService.getScriptProperties();
  var url = (p.getProperty('SERVER_URL') || '').replace(/\/+$/, '');
  var token = (p.getProperty('API_TOKEN') || '').trim();
  if (!url || !token) throw new Error('Set SERVER_URL and API_TOKEN in Project Settings > Script properties');
  return { url: url, token: token };
}

function call_(path, body) {
  var c = config_();
  var res = UrlFetchApp.fetch(c.url + path, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-api-token': c.token },
    payload: JSON.stringify(body || {}),
    muteHttpExceptions: true,
  });
  var code = res.getResponseCode();
  if (code >= 300) throw new Error(path + ' returned ' + code + ': ' + res.getContentText().slice(0, 300));
  return JSON.parse(res.getContentText());
}

/** The main job. The trigger runs this; you can also run it by hand from the editor. */
function sync() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return; // the previous run is still going
  try {
    var work = call_('/api/gmail/sync');
    var created = [];
    var deck = null;
    if (work.drafts.length && work.deckFileId) {
      try {
        deck = deckBlob_(work.deckFileId);
      } catch (e) {
        console.warn('Could not read the deck: ' + e);
      }
    }

    work.drafts.forEach(function (d) {
      try {
        if (!deck) throw new Error('Your deck could not be read. Re-add it on your profile page.');
        var draft = GmailApp.createDraft(d.to, d.subject, d.text, { htmlBody: d.html, attachments: [deck.copyBlob()] });
        created.push({ id: d.id, draftId: draft.getId(), threadId: draft.getMessage().getThread().getId() });
      } catch (e) {
        created.push({ id: d.id, error: String(e && e.message ? e.message : e) });
      }
    });

    var threads = [];
    var bounced = bouncedAddresses_(work.track);
    work.track.forEach(function (t) {
      try {
        var s = threadStatus_(t);
        if (bounced[String(t.email).toLowerCase()]) s.bounced = true;
        threads.push(s);
      } catch (e) {
        console.warn('Could not check ' + t.email + ': ' + e);
      }
    });

    if (created.length || threads.length) call_('/api/gmail/report', { created: created, threads: threads });
    if (created.length) console.log('Made ' + created.length + ' draft(s).');
  } finally {
    lock.releaseLock();
  }
}

/** The PM's deck as a PDF. Google Slides and PowerPoint files are converted. */
function deckBlob_(id) {
  var file = DriveApp.getFileById(id);
  var mime = file.getMimeType();
  // A PDF is attached as is; Google Slides (and anything else Drive can convert) as a PDF export.
  var blob = mime === MimeType.PDF ? file.getBlob() : file.getAs(MimeType.PDF);
  var name = file.getName().replace(/\.[^.]+$/, '');
  blob.setName(name + '.pdf');
  return blob;
}

function myAddresses_() {
  var mine = [Session.getActiveUser().getEmail()].concat(GmailApp.getAliases());
  return mine.map(function (a) { return String(a).toLowerCase(); });
}

function isMine_(from, mine) {
  var f = String(from).toLowerCase();
  return mine.some(function (a) { return a && f.indexOf(a) >= 0; });
}

function findThread_(t) {
  if (t.threadId) {
    try {
      var byId = GmailApp.getThreadById(t.threadId);
      if (byId) return byId;
    } catch (e) {
      // fall back to searching
    }
  }
  if (!t.email) return null;
  var q = 'to:' + t.email + ' subject:"' + String(t.subject).replace(/"/g, '') + '" newer_than:90d';
  var found = GmailApp.search(q, 0, 1);
  return found.length ? found[0] : null;
}

/** When the PM sent the email, and when the other person first replied. */
function threadStatus_(t) {
  var thread = findThread_(t);
  if (!thread) return { id: t.id };
  var mine = myAddresses_();
  var now = new Date();
  var sentAt = null;
  var repliedAt = null;
  var bounced = false;
  thread.getMessages().forEach(function (m) {
    if (m.isDraft()) return;
    var from = m.getFrom();
    if (/mailer-daemon|postmaster/i.test(from)) {
      bounced = true;
    } else if (isMine_(from, mine)) {
      if (!sentAt && m.getDate() <= now) sentAt = m.getDate().toISOString();
    } else if (sentAt && !repliedAt) {
      repliedAt = m.getDate().toISOString();
    }
  });
  var out = { id: t.id, threadId: thread.getId() };
  if (sentAt) out.sentAt = sentAt;
  if (repliedAt) out.repliedAt = repliedAt;
  if (bounced) out.bounced = true;
  return out;
}

/** Addresses that bounced in the last 2 weeks, from Gmail's "Delivery Status Notification" emails. */
function bouncedAddresses_(track) {
  var wanted = {};
  track.forEach(function (t) { if (t.email) wanted[String(t.email).toLowerCase()] = true; });
  var out = {};
  if (!Object.keys(wanted).length) return out;
  var threads = GmailApp.search('from:(mailer-daemon OR postmaster) newer_than:14d', 0, 50);
  threads.forEach(function (th) {
    th.getMessages().forEach(function (m) {
      var text = (m.getPlainBody() || '').toLowerCase();
      Object.keys(wanted).forEach(function (addr) {
        if (text.indexOf(addr) >= 0) out[addr] = true;
      });
    });
  });
  return out;
}

/** Run once: checks the connection, asks for permissions, and starts the 5-minute trigger. */
function setup() {
  var work = call_('/api/gmail/sync'); // throws with a clear message if the URL or key is wrong
  if (work.deckFileId) deckBlob_(work.deckFileId); // asks for Drive access now
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'sync') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('sync').timeBased().everyMinutes(5).create();
  console.log('Connected. Emails you queue on the dashboard will be in your Gmail drafts within 5 minutes.');
}
