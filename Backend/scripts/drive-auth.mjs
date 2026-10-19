/**
 * Mints the Google Drive refresh token the API uploads with:
 *
 *   npm run drive:auth
 *
 * The server uploads as ONE Google account - the one that owns the uploads folder - so this is
 * run once, by that account's owner, and the token goes in `Backend/.env`.
 *
 * Before running it, in https://console.cloud.google.com for the project that owns the folder:
 *   1. APIs & Services -> Library -> enable **Google Drive API**.
 *   2. APIs & Services -> OAuth consent screen -> add that account under **Test users**, or
 *      Google answers the sign-in with "Error 403: access_denied".
 *      Then **Publish app** (Testing -> Production). A refresh token issued while the app is in
 *      Testing **expires after seven days**, which would silently break uploading a week later;
 *      in Production it keeps working. `drive.file` is not a sensitive scope, so publishing
 *      needs no Google verification - the "unverified app" interstitial can be stepped past
 *      with Advanced -> Go to UniConnect.
 *   3. An OAuth client of type **Desktop app** or **Web application** - either works. Copy its
 *      id and secret into GOOGLE_DRIVE_CLIENT_ID / GOOGLE_DRIVE_CLIENT_SECRET in `.env`.
 *   4. A **Web** client only accepts redirects it lists, so add this script's one to it:
 *      Credentials -> the client -> Authorized redirect URIs -> `http://localhost:4789`.
 *      (Or set GOOGLE_DRIVE_REDIRECT_URI / pass --redirect to use one it already lists.)
 *
 * It asks for the narrow `drive.file` scope: the server can only touch files it created
 * itself, never the rest of that Drive.
 *
 * Two ways to run it:
 *
 *   npm run drive:auth
 *       Prints a sign-in link and catches the redirect itself. Needs a redirect that points at
 *       this machine (localhost), so the client must list it.
 *
 *   npm run drive:auth -- --url --redirect https://developers.google.com/oauthplayground
 *   npm run drive:auth -- --code 4/0Ab... --redirect https://developers.google.com/oauthplayground
 *       For a client whose registered redirects are all remote. The first prints the link; you
 *       approve it in a browser and copy the `code=` value out of the address bar you land on;
 *       the second exchanges that code for the refresh token. The redirect must be the SAME in
 *       both halves - Google checks it again at the exchange.
 */
import "dotenv/config";
import { createInterface } from "node:readline/promises";
import { createServer } from "node:http";

const args = process.argv.slice(2);
const URL_ONLY = args.includes("--url");

function flag(name) {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? null : (args[index + 1] ?? null);
}

const PASTED_CODE = flag("code");
const CLIENT_ID = process.env.GOOGLE_DRIVE_CLIENT_ID?.trim();
const CLIENT_SECRET = process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim();
const SCOPE = "https://www.googleapis.com/auth/drive.file";
const REDIRECT_URI =
  flag("redirect") || process.env.GOOGLE_DRIVE_REDIRECT_URI?.trim() || "http://localhost:4789";

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error(
    "\nSet GOOGLE_DRIVE_CLIENT_ID and GOOGLE_DRIVE_CLIENT_SECRET in Backend/.env first.\n" +
      "They come from an OAuth client - see the comment at the top of this script.\n",
  );
  process.exit(1);
}

const authUrl =
  "https://accounts.google.com/o/oauth2/v2/auth?" +
  new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    scope: SCOPE,
    // Offline plus a forced prompt is what makes Google return a REFRESH token rather than
    // only an access token on a second authorization.
    access_type: "offline",
    prompt: "consent",
  });

/** Waits for Google to redirect back to this machine with the one-time code. */
function waitForCode(port) {
  return new Promise((resolve, reject) => {
    const server = createServer((request, response) => {
      const url = new URL(request.url ?? "/", REDIRECT_URI);
      const code = url.searchParams.get("code");
      const error = url.searchParams.get("error");

      response.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      response.end(
        `<html><body style="font-family:system-ui;padding:40px"><h2>${
          code ? "Done - you can close this tab." : "No code came back."
        }</h2></body></html>`,
      );

      server.close();
      if (code) resolve(code);
      else reject(new Error(error ?? "No authorization code in the redirect"));
    });

    server.on("error", reject);
    server.listen(port);
  });
}

async function exchange(code) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      redirect_uri: REDIRECT_URI,
      grant_type: "authorization_code",
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.refresh_token) {
    console.error("\nGoogle did not return a refresh token:", JSON.stringify(payload, null, 2));
    console.error(
      "\nUsual causes: the code was already used (they are single-use - get a fresh one), the\n" +
        "redirect here is not the one the link used, or the account had already granted this app\n" +
        "(revoke it at https://myaccount.google.com/permissions and authorize again).\n",
    );
    process.exit(1);
  }

  console.log("\nPut this in Backend/.env (and in the API's environment when you deploy):\n");
  console.log(`GOOGLE_DRIVE_REFRESH_TOKEN=${payload.refresh_token}\n`);
  console.log("Keep it secret - it is this server's permission to write to that Drive folder.\n");
}

// --code: the browser half already happened somewhere else; just exchange it.
if (PASTED_CODE) {
  // A code copied out of an address bar is percent-encoded ("4%2F0Ab..."); Google rejects it
  // in that form.
  await exchange(decodeURIComponent(PASTED_CODE.trim()));
  process.exit(0);
}

// --url: print the link and stop, for a client that cannot redirect to this machine.
if (URL_ONLY) {
  console.log("\nOpen this, sign in as the account that owns the uploads folder, and allow:\n");
  console.log(`  ${authUrl}\n`);
  console.log("Then copy the `code=` value out of the address bar you land on and run:\n");
  console.log(`  npm run drive:auth -- --code <code> --redirect ${REDIRECT_URI}\n`);
  process.exit(0);
}

console.log("\nThis OAuth client must list this exact redirect URI (Credentials -> your client):\n");
console.log(`  ${REDIRECT_URI}\n`);
console.log("Then open this URL, sign in as the account that owns the uploads folder, and allow:\n");
console.log(`  ${authUrl}\n`);

const port = Number(new URL(REDIRECT_URI).port || 80);

// Non-interactive (piped stdin) falls straight through to listening, which is what a script
// runner wants; a person at a terminal gets the pause.
if (process.stdin.isTTY) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  await rl.question("Press Enter once you have opened it (waiting for the redirect)... ");
  rl.close();
} else {
  console.log(`Waiting for the redirect on ${REDIRECT_URI} ...`);
}

await exchange(await waitForCode(port));
process.exit(0);
