import type { Capture } from "./types";

type PageRead = Capture & { hasExperience: boolean; debug: { mainChars: number; nameFrom: string } };

// Runs inside the LinkedIn tab via chrome.scripting.executeScript, so it must be
// self-contained: no imports, no closures over outside variables.
//
// LinkedIn changes its markup often, so this leans on structure, not class names:
// - name: the first <h1>, otherwise the tab title ("(17) Jane Doe | LinkedIn")
// - headline: the first line of text after the name that isn't pronouns or "· 1st"
// - experience: the text of the section holding the "Experience" heading (or #experience)
// The server turns those lines into position and company (web/lib/parse.ts).
function readProfilePage(): PageRead {
  const clean = (s: string) => s.replace(/\n{3,}/g, "\n\n").trim();
  const main = document.querySelector("main") as HTMLElement | null;
  const mainText = main ? clean(main.innerText) : "";
  const text = mainText.length >= 200 ? mainText : clean(document.body.innerText);

  const h1 = ((main?.querySelector("h1") ?? document.querySelector("h1"))?.textContent ?? "").trim();
  const titleName = document.title.replace(/^\(\d+\)\s*/, "").split("|")[0].trim();
  const name = h1 || (/^linkedin$/i.test(titleName) ? "" : titleName);

  // Headline and location: the lines right after the name in the top card.
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const at = lines.findIndex((l) => l === name);
  const after = at >= 0 ? lines.slice(at + 1, at + 12) : [];
  const skip = /^(he\/him|she\/her|they\/them|.*\/.*|· ?\d(st|nd|rd|th)|\d(st|nd|rd|th)( degree connection)?|verified|contact info|\d+\+? (connections|followers)|message|follow|connect|more|open to|.*degree connection)$/i;
  const top = after.filter((l) => !skip.test(l) && l !== name);
  const headline = top[0] ?? "";
  const location = top.find((l, i) => i > 0 && /,|area|united states|remote/i.test(l) && l.length < 80) ?? "";

  // The Experience section.
  let section: Element | null = document.getElementById("experience")?.closest("section") ?? null;
  if (!section) {
    const heading = Array.from((main ?? document).querySelectorAll("h2, h3, div[role='heading']")).find((e) => /^\s*Experience\s*$/i.test(e.textContent ?? ""));
    section = heading?.closest("section") ?? null;
  }
  const experience = section ? (section as HTMLElement).innerText.split("\n").slice(0, 60) : [];

  return {
    url: location_(),
    name,
    headline,
    location,
    experience,
    text: text.slice(0, 50000),
    hasExperience: experience.length > 2 || /^\s*Experience\s*$/m.test(text),
    debug: { mainChars: mainText.length, nameFrom: h1 ? "h1" : name ? "title" : "none" },
  };

  function location_() {
    return window.location.href;
  }
}

// Also runs inside the LinkedIn tab. Scrolls down through the page and back, so LinkedIn
// loads the sections it only renders once they're near the screen (Experience).
async function scrollToLoad(): Promise<void> {
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const main = document.querySelector("main");
  const scrollers: Element[] = [document.scrollingElement ?? document.documentElement];
  for (let el = main?.parentElement ?? null; el; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (/(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 50) scrollers.push(el);
  }
  for (const el of scrollers) {
    const start = el.scrollTop;
    for (let i = 1; i <= 5; i++) {
      el.scrollTop = (el.scrollHeight * i) / 6;
      await pause(300);
    }
    el.scrollTop = start;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function read(tabId: number): Promise<PageRead | undefined> {
  const [res] = await chrome.scripting.executeScript({ target: { tabId }, func: readProfilePage });
  return res?.result as PageRead | undefined;
}

/**
 * Reads the open profile: waits for it to render, scrolls once so LinkedIn loads the
 * Experience section, and waits up to ~15 seconds for it. Never opens other pages.
 */
export async function captureProfile(tabId: number, opts: { onStatus?: (m: string) => void; cancelled?: () => boolean } = {}): Promise<Capture> {
  await sleep(700); // LinkedIn swaps profile content shortly after the URL changes
  let last: PageRead | undefined;
  for (let attempt = 0; attempt < 8; attempt++) {
    last = await read(tabId);
    if (last && last.name && (last.text?.length ?? 0) > 200) break;
    await sleep(800);
  }
  if (!last || !last.name) {
    throw new Error(`Couldn't read this profile. Wait for it to load, then press Read again. (name: ${last?.debug.nameFrom ?? "none"})`);
  }
  if (!last.hasExperience) {
    opts.onStatus?.("Scrolling to load Experience…");
    await chrome.scripting.executeScript({ target: { tabId }, func: scrollToLoad }).catch(() => undefined);
    for (let waited = 0; waited < 15000 && !last.hasExperience && !opts.cancelled?.(); waited += 1500) {
      await sleep(1500);
      last = (await read(tabId)) ?? last;
    }
  }
  const { debug: _d, hasExperience: _h, ...capture } = last;
  return capture;
}
