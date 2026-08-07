// Mirrors the live Eduverse site at build time, removes every registration
// link and replaces the CTAs with "Registrations Closed" signs, then emits
// the patched copy as a static site in ./dist.
//
// Runs on Vercel's build servers (the sandbox this was authored in cannot
// reach the site or download binaries). While the build runs, the production
// alias still serves the previous deployment, so BASE always resolves to the
// pre-patch content on first deploy and is a no-op on re-runs.

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const BASE = "https://eduverse-app-mu.vercel.app";
const OUT = "dist";

const ROUTES = [
  "/",
  "/event/mercury",
  "/event/venus",
  "/event/earth",
  "/event/mars",
  "/event/jupiter",
  "/event/saturn",
  "/event/uranus",
  "/event/neptune",
  "/event/pluto",
];

// Ordered: longer/more specific patterns first so substrings don't clobber them.
const REPLACEMENTS = [
  // CTA labels (present in server HTML and in client JS chunks).
  ["Initiate Launch — Register now", "Registrations Closed"],
  ["Initiate Launch — Register", "Registrations Closed"],
  ["Register for Eduverse 2026 ", "Registrations Closed "],
  // Header pill: HTML text node form, then the RSC flight-payload form.
  [">Register <span", ">Registrations Closed<span"],
  [String.raw`\"Register \",[`, String.raw`\"Registrations Closed\",[`],
  // Copy that promotes registering, moved to past tense.
  [
    "Registration closes 5 August — one form covers all events.",
    "Registration closed on 5 August — one form covered all events.",
  ],
  [
    "Registration closes on 5 August 2026, ahead of the festival on 13–14 August. One form covers every event, so pick your worlds before entries shut.",
    "Registration closed on 5 August 2026, ahead of the festival on 13–14 August. Entries are now closed — thank you for the incredible response.",
  ],
  ["When does registration close?", "When did registration close?"],
  [" registration closes on 5 August", " registration closed on 5 August"],
  ["· registration closes 5 August", "· registration closed on 5 August"],
  // Countdown section was prerendered before the deadline; fix the stale
  // pre-hydration snapshot (the client re-renders the post-deadline branch).
  [">Registration closing</p>", ">Mission ahead</p>"],
  [">Registration closes 5 August.</h2>", ">Registrations are closed.</h2>"],
  [" · Registration closes ", " · Registration closed "],
  ["— registration closes 5 August.", "— registrations are now closed."],
  ["One form · all events", "See you on August 13–14"],
];

// Any Google Form / forms.gle link becomes an inert in-page anchor that the
// appended CSS styles as a disabled "closed" sign.
const FORM_URL_RE = /https:\/\/(?:docs\.google\.com\/forms|forms\.gle)\/[^\s"'\\<>)]+/g;
const CLOSED_HREF = "#registrations-closed";

const CLOSED_CSS = `
a[href="${CLOSED_HREF}"]{pointer-events:none!important;cursor:default!important;border-color:rgba(248,113,113,.6)!important;background:rgba(248,113,113,.12)!important;color:#fecaca!important}
a[href="${CLOSED_HREF}"] span{display:none!important}
`;

const ASSET_RE = /\/(?:_next\/static|logos|posters|textures|audio)\/[A-Za-z0-9_\-./]+|\/favicon\.ico/g;
const TEXT_TYPES = /(javascript|ecmascript|json|css|html|text|svg|xml)/;

function patch(text) {
  let out = text.replaceAll(FORM_URL_RE, CLOSED_HREF);
  for (const [from, to] of REPLACEMENTS) out = out.split(from).join(to);
  return out;
}

async function fetchOk(path) {
  const res = await fetch(BASE + path, { redirect: "follow" });
  if (!res.ok) throw new Error(`GET ${path} -> ${res.status}`);
  return res;
}

async function save(relPath, data) {
  const file = join(OUT, relPath);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, data);
}

const seenAssets = new Set();
const pendingAssets = [];
const criticalAssets = new Set(); // referenced directly by page HTML
const savedAssets = new Set();
const patchedTextFiles = new Map(); // relPath -> patched content

function collectAssets(text, critical = false) {
  for (const m of text.match(ASSET_RE) ?? []) {
    const path = m.replace(/[.,]$/, "");
    if (critical) criticalAssets.add(path);
    if (!seenAssets.has(path)) {
      seenAssets.add(path);
      pendingAssets.push(path);
    }
  }
}

async function processAsset(path) {
  const res = await fetch(BASE + path, { redirect: "follow" });
  if (!res.ok) {
    // Minified JS can contain path-prefix fragments that match ASSET_RE but
    // aren't real files; only assets the pages themselves reference are fatal.
    console.warn(`skip ${path} -> ${res.status}`);
    return;
  }
  const type = res.headers.get("content-type") ?? "";
  const rel = path.replace(/^\//, "");
  savedAssets.add(path);
  if (TEXT_TYPES.test(type)) {
    let text = patch(await res.text());
    collectAssets(text);
    patchedTextFiles.set(rel, text);
  } else {
    await save(rel, Buffer.from(await res.arrayBuffer()));
  }
}

// 1. Pages (plus the 404 page Vercel will serve for unknown routes).
const pages = new Map();
for (const route of ROUTES) {
  const html = await (await fetchOk(route)).text();
  pages.set(route, patch(html));
  collectAssets(pages.get(route), true);
  console.log(`fetched ${route} (${html.length} bytes)`);
}
try {
  const res = await fetch(BASE + "/__not-a-real-page__");
  if (res.status === 404) pages.set("/404", patch(await res.text()));
} catch {
  /* optional */
}

// 2. Assets, breadth-first so text assets can reveal more references.
while (pendingAssets.length) {
  const batch = pendingAssets.splice(0, 6);
  await Promise.all(batch.map(processAsset));
}

// 3. Append the "closed sign" styling to every stylesheet.
for (const [rel, text] of patchedTextFiles) {
  if (rel.endsWith(".css")) patchedTextFiles.set(rel, text + CLOSED_CSS);
}

// 4. Write everything.
for (const [route, html] of pages) {
  const rel =
    route === "/" ? "index.html" : route === "/404" ? "404.html" : route.replace(/^\//, "") + "/index.html";
  await save(rel, html);
}
for (const [rel, text] of patchedTextFiles) await save(rel, text);

// 5. Verify: no registration links anywhere, closed signs on every page.
const problems = [];
const everything = [
  ...[...pages.entries()].map(([k, v]) => [`page ${k}`, v]),
  ...patchedTextFiles.entries(),
];
for (const [name, text] of everything) {
  if (FORM_URL_RE.test(text)) problems.push(`${name}: registration form URL still present`);
  FORM_URL_RE.lastIndex = 0;
  if (/Initiate Launch|Register now/.test(text)) problems.push(`${name}: register CTA label still present`);
}
for (const path of criticalAssets) {
  if (!savedAssets.has(path)) problems.push(`missing page asset: ${path}`);
}
for (const route of ROUTES) {
  const count = (pages.get(route).match(/Registrations Closed/g) ?? []).length;
  if (count < 1) problems.push(`page ${route}: no "Registrations Closed" sign`);
  console.log(`${route}: ${count} closed signs, form links: 0`);
}
if (problems.length) {
  console.error("VERIFICATION FAILED:\n" + problems.join("\n"));
  process.exit(1);
}
console.log(`done: ${pages.size} pages, ${patchedTextFiles.size} text assets, ${seenAssets.size - patchedTextFiles.size} binary assets`);
