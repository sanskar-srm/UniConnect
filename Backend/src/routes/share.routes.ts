import { randomBytes } from "node:crypto";
import { Router } from "express";
import { env } from "../config/env";
import { LIBRARY_SOURCES, type LibrarySource } from "../services/library.types";

/**
 * The public side of "Share" in UniLearn's library.
 *
 * A shared link has to survive being pasted into WhatsApp, so it is an ordinary https URL on
 * this server - `/l/<source>/<id>` - rather than a `uniconnect://` one. Chat apps linkify
 * https and nothing else, and a link nobody can tap is not a share feature.
 *
 * What happens when it is tapped, best case first:
 *
 * 1. **The app opens directly, no browser.** Android App Links and iOS Universal Links claim
 *    these paths for the app, verified against `/.well-known/assetlinks.json` and
 *    `/.well-known/apple-app-site-association` below. Needs ANDROID_CERT_FINGERPRINTS and
 *    IOS_APP_ID set, and - for iOS - the app rebuilt, since iOS fetches that file at install.
 * 2. **This page opens and hands off.** It redirects to the app's own scheme at once, which
 *    opens the app for anybody who has it, verified or not.
 * 3. **The visitor does not have the app.** They get the store link, and the document opens
 *    the first time they come back to this link with the app installed.
 *
 * Deliberately NOT here: anything about the document itself. The page never looks it up, so
 * no title or subject is readable without signing in, nothing public depends on either Mongo
 * cluster, and a crawler cannot walk the library through these URLs.
 */
export const shareRouter: Router = Router();

const PLAY_URL = `https://play.google.com/store/apps/details?id=${env.ANDROID_PACKAGE}`;
const APP_STORE_SEARCH = "https://apps.apple.com/search?term=UniConnect";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isSource(value: string): value is LibrarySource {
  return (LIBRARY_SOURCES as readonly string[]).includes(value);
}

/** The in-app destination a link resolves to - the same route the app registers. */
function appUrl(source: LibrarySource, id: string): string {
  return `${env.APP_SCHEME}://library/doc/${source}/${encodeURIComponent(id)}`;
}

function landingPage(target: string, nonce: string): string {
  // `target` is built from a validated source and an encoded id, and is escaped again here:
  // it is written into both an attribute and a script, so neither context is trusted to the
  // step before it.
  const safeTarget = escapeHtml(target);
  const safeJsonTarget = JSON.stringify(target).replace(/</g, "\\u003c");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Open in UniConnect</title>
<style nonce="${nonce}">
  :root { color-scheme: light dark; --bg: #faf7f2; --fg: #1b1512; --muted: #6b6259; --accent: #d48b55; --card: #fff; --border: #e8e0d5; }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #0f0b09; --fg: #f5efe8; --muted: #a2978b; --card: #1a1512; --border: #2e2621; }
  }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px;
         background: var(--bg); color: var(--fg);
         font: 16px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
  main { width: 100%; max-width: 380px; text-align: center; background: var(--card);
         border: 1px solid var(--border); border-radius: 20px; padding: 32px 24px; }
  h1 { margin: 0 0 8px; font-size: 20px; letter-spacing: -0.2px; }
  p { margin: 0 0 24px; color: var(--muted); font-size: 14px; }
  a { display: block; text-decoration: none; border-radius: 14px; padding: 13px 16px;
      font-size: 14px; font-weight: 700; }
  .primary { background: var(--accent); color: #fff; }
  .secondary { color: var(--muted); border: 1px solid var(--border); margin-top: 10px; }
</style>
</head>
<body>
<main>
  <h1>Open in UniConnect</h1>
  <p>Someone shared a document from the UniLearn library with you.</p>
  <a class="primary" href="${safeTarget}">Open the app</a>
  <a class="secondary" id="store" href="${escapeHtml(PLAY_URL)}">Get UniConnect</a>
</main>
<script nonce="${nonce}">
  (function () {
    var target = ${safeJsonTarget};
    var store = document.getElementById('store');
    if (/iPhone|iPad|iPod/.test(navigator.userAgent)) store.href = ${JSON.stringify(APP_STORE_SEARCH)};
    // Hand off straight away: anybody who has the app never sees this page for longer than a
    // blink. A device without the app stays here, with the store link, rather than erroring.
    window.location.replace(target);
  })();
</script>
</body>
</html>
`;
}

shareRouter.get("/l/:source/:id", (req, res) => {
  const { source, id } = req.params;

  if (!isSource(source) || id.length === 0 || id.length > 64) {
    res.status(404).type("text/plain").send("That link does not point at anything in the library.");
    return;
  }

  const nonce = randomBytes(16).toString("base64");
  res
    .status(200)
    .type("html")
    // Helmet's default policy would block the inline style and script. Rather than loosening
    // it globally, this one page gets its own policy: its own nonce, and nothing else at all.
    .setHeader(
      "Content-Security-Policy",
      `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'`,
    )
    .send(landingPage(appUrl(source, id), nonce));
});

/**
 * What Android checks to decide whether this site may open the app without a browser. Served
 * only when a fingerprint is configured: an empty list would claim the site is linked to an
 * app it cannot prove, so an unconfigured server honestly has no such file.
 */
shareRouter.get("/.well-known/assetlinks.json", (_req, res) => {
  if (env.androidCertFingerprints.length === 0) {
    res.status(404).json({ error: "No Android app is linked to this server" });
    return;
  }

  res.status(200).type("application/json").json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: env.ANDROID_PACKAGE,
        sha256_cert_fingerprints: env.androidCertFingerprints,
      },
    },
  ]);
});

/**
 * The iOS equivalent. Note `/l/*` rather than the exact paths: iOS fetches this file when the
 * app is installed or updated and then caches it, so narrowing it later would need an App
 * Store release to take effect. One generous prefix now costs nothing.
 */
shareRouter.get("/.well-known/apple-app-site-association", (_req, res) => {
  if (env.IOS_APP_ID.length === 0) {
    res.status(404).json({ error: "No iOS app is linked to this server" });
    return;
  }

  res
    .status(200)
    .type("application/json")
    .json({
      applinks: {
        details: [
          // The modern form first, then the pre-iOS-13 one, so both are understood.
          { appIDs: [env.IOS_APP_ID], components: [{ "/": "/l/*", comment: "A shared library document" }] },
          { appID: env.IOS_APP_ID, paths: ["/l/*"] },
        ],
      },
    });
});
