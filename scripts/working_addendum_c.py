"""
The content of Addendum C (19 October 2026) - phases 18f to 30.

Kept apart from the renderer in `build_working_addendum.py`: the renderer is the measured house
style and should not need touching again, while this file is what a future addendum copies and
rewrites. Inline markup is minimal - `backticks` set Consolas, **stars** set bold.
"""

from build_working_addendum import Bullets, Heading, Para, Table, Title

DATE_LABEL = "19 October 2026"

REVISION_LINE = "19 October 2026 ‐ Addendum C (page 49) added to the 15 October edition"
# Kept under ~430pt at 11pt Calibri: the cover has no wrapping, and a longer line runs off
# the page. The original 18e line measured 426.
COVERS_LINE = (
    "Work up to Phase 30 (19 October 2026): admin content, societies, UniLearn's library "
    "and sharing"
)

BLOCKS = [
    Title("Addendum C. 19 October 2026"),
    Para(
        "This addendum continues Addendum B with the work of 15 to 19 October: the admin-managed "
        "surfaces that let the home screen change without a release (phases 19, 21, 22), societies "
        "in search and on their own page (23, 24, 26), the iOS push decision and the duplicate "
        "welcome notification (20, 27), the profile picture becoming optional (25), and UniLearn's "
        "library - the shelves themselves (28, 29) and then the document sheet, star ratings and "
        "shareable links (30). Pages 1 to 48 are unchanged; where they disagree with this addendum, "
        "the addendum is current. Sources: Progress.md, UniConnect_Admin/Admin_Progress.md and the "
        "code.",
        space_before=0.0,
        space_after=6.5,
    ),
    Table(
        head=["Section", "Covers"],
        rows=[
            ["C1", "What changed since 15 October"],
            ["C2", "A second service behind the home screen: banners, promotions, notices"],
            ["C3", "Societies: found in search, and a page of their own"],
            ["C4", "iOS push without Firebase, and one welcome notification"],
            ["C5", "A picture is optional, and every warning says what is missing"],
            ["C6", "UniLearn's library: two sources behind one shelf"],
            ["C7", "The document sheet: details, star ratings, download and share"],
            ["C8", "Shared links: how a link in a chat opens the app"],
            ["C9", "Data model, API and configuration additions"],
            ["C10", "Status, verification and open items"],
        ],
        widths=[0.13, 0.87],
    ),

    # ------------------------------------------------------------------ C1
    Heading("C1. What changed since 15 October"),
    Table(
        head=["Date", "Section", "Change", "Outcome"],
        rows=[
            [
                "15 Oct", "Shared",
                "Phase 18f: Activity kept 7 days (server, sweeper and client all agree); one "
                "splash instead of two; Legal and Privacy texts condensed",
                "No migration; needs a native rebuild",
            ],
            [
                "16 Oct", "Home",
                "Phase 19: admin-managed banners, a promotion card, admin announcements and a "
                "societies directory, all from a **second service** (`UniConnect_Admin`) with its "
                "own `admin_*` tables and public read API. `Backend/` untouched",
                "Committed (3060d61)",
            ],
            [
                "17 Oct", "Shared",
                "Phase 20: iOS push goes **Expo push service -> APNs directly**. Firebase is not "
                "used on iOS and `@react-native-firebase/*` is not installed",
                "Decision recorded; needs an iOS build",
            ],
            [
                "17 Oct", "Home",
                "Phase 21: banners pinned and dismissible, promotions placed inside the feed. The "
                "original fault was not a bug - `EXPO_PUBLIC_ADMIN_URL` was unset, which switches "
                "every admin surface off together",
                "Fixed; setting documented",
            ],
            [
                "17 Oct", "Home",
                "Phase 22: **notices** - the one block a member cannot dismiss - plus a "
                "single-university dashboard. Two new `admin_*` tables, created additively",
                "`notices.test.ts` 10/10",
            ],
            [
                "17 Oct", "Home",
                "Phase 23: Home's search bar matches societies as well as people, ranked name-first",
                "`clubSearch.test.ts` 17/17",
            ],
            [
                "17 Oct", "Societies",
                "Phase 24: a society page at `/club/[id]`, served from admin content already in "
                "memory, with an honest \"no longer listed\" for an id the dashboard has removed",
                "Web bundle emits the route",
            ],
            [
                "18 Oct", "Profile",
                "Phase 25: a profile photo is **no longer required** - upload one, pick one of two "
                "built-in avatars, or keep your initials. Every blocked submit now names the "
                "missing field (migration `20261018000000_avatar_preset`)",
                "Closes the open question from phase 9",
            ],
            [
                "18 Oct", "Societies",
                "Phase 26: the society page carries upcoming events, when and where it meets, and "
                "a contact. A follow button and a members list were considered and turned down",
                "Admin-owned fields; no release needed to change them",
            ],
            [
                "18 Oct", "Shared",
                "Phase 27: sign-up delivered **two** welcome notifications; Home asked for "
                "permission as well as `PushProvider`, and the single-flight guard was claimed "
                "after an `await`",
                "Fixed in both places",
            ],
            [
                "19 Oct", "UniLearn",
                "Phase 28: the library - Notes and PYQ shelves over the read-only Exclutch MongoDB "
                "archive, filtered by semester and searched",
                "Seen on an Android emulator",
            ],
            [
                "19 Oct", "UniLearn",
                "Phase 29: department and course filters read out of the archive's free text, and "
                "members' own uploads straight from the phone to Google Drive",
                "`smoke:library`; walked on the emulator",
            ],
            [
                "19 Oct", "UniLearn",
                "Phase 30: tapping a card opens the document's own sheet - details, **1-5 star "
                "ratings**, Download and Share - and a shared link opens that same sheet "
                "(migration `20261019000000_library_ratings`)",
                "`smoke:library-rating` 14/14; not yet on a device",
            ],
        ],
        widths=[0.09, 0.11, 0.57, 0.23],
    ),

    # ------------------------------------------------------------------ C2
    Heading("C2. A second service behind the home screen"),
    Para(
        "Four of the home screen's surfaces are not served by `Backend/` at all. They come from "
        "the admin dashboard in `UniConnect_Admin/`, a separate service with its own `admin_*` "
        "tables in the same database and its own public, unauthenticated read API. The point of "
        "the split is that an administrator can change what the home screen shows - the images, "
        "the words, the links, the schedule, **and whether a surface appears at all** - with no "
        "rebuild and no Play Store update."
    ),
    Table(
        head=["Surface", "What it is", "Can a member dismiss it?"],
        rows=[
            ["Banner", "A swipeable strip above the feed, image-led",
             "Yes - and it stays dismissed"],
            ["Promotion", "A card inside the feed: headline, text, image, button", "Yes"],
            ["Notice", "An exam date, a campus closure, a safety notice. Pinned above banners",
             "**No** - that is the whole point of it"],
            ["Admin announcement",
             "Labelled \"Admin announcement\" because the app already has **faculty** "
             "announcements, which belong to a person and a department. The two must never be "
             "confused",
             "Read like a post"],
        ],
        widths=[0.18, 0.56, 0.26],
    ),
    Para(
        "Where each surface appears - UniLife, UniLearn or both - is a dashboard setting returned "
        "by `GET /public/app-config`, not a constant in the app. The app needs "
        "`EXPO_PUBLIC_ADMIN_URL` to reach any of it. In development the host is inferred from "
        "Metro on port 4100; **a release build must set it**, and a build without it is a "
        "supported state rather than an error - the home screen simply looks as it did in phase "
        "18f. A whole afternoon of phase 21 went on this: the dashboard was right, the API was "
        "right, and the variable was commented out.",
        space_before=2.0,
    ),

    # ------------------------------------------------------------------ C3
    Heading("C3. Societies: found in search, and a page of their own"),
    Para(
        "Home's search bar only ever searched people, so a society's name found nothing. It now "
        "matches both. `lib/clubSearch.ts` imports nothing at all - like `lib/feedRows.ts` and "
        "`lib/notices.ts` - so the matching rules can be tested on their own, and matches are "
        "**ranked by where the hit is**: a name that starts with the text, then a name that "
        "contains it, then the category, then the description. Typing \"the\" therefore puts "
        "**Theia** first rather than a society that happens to say \"the\" in its blurb."
    ),
    Para(
        "A result opens `app/club/[id].tsx`, laid out like a member's profile: a cover band, the "
        "logo overlapping it, the name, the category, the description, then what's on (upcoming "
        "events, soonest first, \"On now\" while one is running), when and where it meets, a "
        "contact, and its links. **There is no request behind the page** - societies arrive with "
        "the rest of the admin content and are already in memory, so opening one is instant and "
        "keeps working offline for as long as that cache lives. The flip side is that a society is "
        "only findable here if it is in that payload, so a missing id says \"This club is no "
        "longer listed\" rather than spinning for ever; \"still loading\" is told from \"genuinely "
        "absent\" by whether any societies have arrived at all."
    ),

    # ------------------------------------------------------------------ C4
    Heading("C4. iOS push without Firebase, and one welcome notification"),
    Para(
        "Phase 20 answered a question that was about to be answered the expensive way: whether to "
        "register an iOS app in Firebase and add `@react-native-firebase/messaging`. It was not "
        "done, and should not be."
    ),
    Table(
        head=["Question", "Decision", "Why"],
        rows=[
            ["iOS transport",
             "**Expo push service -> APNs directly.** No Firebase iOS app, no "
             "`GoogleService-Info.plist`",
             "On iOS, FCM is only a relay *to* APNs. Adding it inserts a hop and a second "
             "credential for nothing"],
            ["`@react-native-firebase/messaging`", "**Not installed**",
             "It hands out FCM tokens; `push_tokens`, `push.service.ts`, the "
             "`DeviceNotRegistered` cleanup and 106 smoke assertions are all built on **Expo** "
             "push tokens"],
            ["Both libraries side by side", "**Refused**",
             "Both claim the APNs callbacks; two claimants drop or duplicate them. RNFirebase "
             "also forces static frameworks, changing linkage for every native module"],
            ["Android", "**Unchanged**",
             "Android already goes through FCM, but *via* Expo - which is why the FCM V1 "
             "service-account key belongs in EAS, not in the app"],
        ],
        widths=[0.22, 0.26, 0.52],
    ),
    Para(
        "Phase 27 then fixed sign-up delivering **two** welcome notifications. Two places asked "
        "for permission - `PushProvider` (which owns the prompt since phase 18e) and a second "
        "effect on the Home screen - and both showed a welcome after the grant. The "
        "`welcomeNotificationShown` preference could not stop it: the flag was read, and the "
        "in-flight guard claimed, only *after* two `await`s, so both calls passed the check "
        "before either wrote. Home no longer asks, and `showWelcomeNotification()` now claims its "
        "guard **synchronously, before the first `await`**. Either fix alone would have done it; "
        "the pair makes a third call site safe.",
        space_before=2.0,
    ),

    # ------------------------------------------------------------------ C5
    Heading("C5. A picture is optional, and every warning says what is missing"),
    Para(
        "Registration demanded a profile photo, so members with none to hand could not get in. A "
        "member now has exactly one picture and it is never required: a photo they uploaded "
        "(`avatarUrl`), one of two built-in avatars (`avatarPreset = MALE | FEMALE`), or neither, "
        "which leaves the initials that were always the fallback. The two are mutually exclusive "
        "as a database CHECK, not merely by convention, so \"what is this member's picture?\" has "
        "exactly one answer whatever writes the row."
    ),
    Para(
        "`avatarPreset` is deliberately **not** derived from `users.gender`: gender is private to "
        "the account and visible only through `serializeUser`, while the picture appears on every "
        "post, comment and chat row. Deriving one from the other would publish the other. The "
        "same phase also made every blocked submit name the field it is waiting for, rather than "
        "greying the button out and saying nothing."
    ),

    # ------------------------------------------------------------------ C6
    Heading("C6. UniLearn's library: two sources behind one shelf"),
    Para(
        "UniLearn opens on two cards, **Notes** and **PYQ's**, each leading to a shelf "
        "(`/library/notes`, `/library/pyq`). A shelf shows documents from two different MongoDB "
        "clusters as one list, newest first, so a student never has to care which side a paper "
        "came from."
    ),
    Table(
        head=["Source", "What it is", "Rule"],
        rows=[
            ["Exclutch archive",
             "A pre-existing database belonging to another project; 100 documents at the time of "
             "writing",
             "**Read only, never write.** Enforced in `db/mongo.ts` (the only module that talks "
             "to Mongo), in the service (nothing but `find`) and in the routes (no POST at all)"],
            ["Members' uploads",
             "This project's own cluster, written freely. The PDF itself goes **straight from the "
             "phone to Google Drive** - the API never touches the bytes",
             "Separate cluster, separate credentials, so an upload can never land in Exclutch"],
        ],
        widths=[0.17, 0.38, 0.45],
    ),
    Para(
        "Three things about the archive shape the whole module. It has **no semester field**, so "
        "a semester is read out of whatever the uploader wrote (\"PYQ Semester 3\", \"SEM 1 AND "
        "2\", \"Sem-4\"); only about a third say one. It has **no department field** either, only "
        "free text in `branch` (\"B.Tech. CSE DSAI\", \"cs\", \"Other\", \"\"), which "
        "`lib/academics.ts` reads against the university's real departments and courses. And "
        "`document_type` is not normalised - \"notes\", \"Notes\", \"question_paper\" and "
        "\"Exam\" all occur, so it is matched case-insensitively. Everything unreadable is "
        "reported as **Not labelled** rather than guessed into a semester or a department it may "
        "not belong to, and every filter chip carries its real count so an empty one is visible "
        "before it is tapped.",
        space_before=2.0,
    ),
    Para(
        "Because semester and department are derived rather than stored, they cannot be Mongo "
        "filters for the archive: the kind and the search text are, and the rest is filtered and "
        "paged in the service, each source capped at 600 rows so a growing collection cannot turn "
        "one request into an unbounded read. Twenty-three of the archive's documents point at a "
        "Supabase project that no longer exists, so those arrive with no links at all; they stay "
        "listed and searchable - the titles are real - but **sink to the end of the shelf** and "
        "say the file is unavailable rather than opening nothing."
    ),

    # ------------------------------------------------------------------ C7
    Heading("C7. The document sheet: details, star ratings, download and share"),
    Para(
        "Until phase 30 a tap on a card opened the PDF immediately, which left nowhere to put "
        "anything a card has no room for. A tap now slides up the document's own sheet - the "
        "subject, the semester, who shared it, when, how many members have vouched for it, how "
        "many downloads - with three things to do: rate it, download it, pass it on. The same "
        "sheet is what a shared link opens, which is why the actions live in "
        "`components/LibraryDocumentSheet.tsx` and not in the shelf: it has to work with nothing "
        "behind it."
    ),
    Para(
        "**Ratings are rows in Postgres, not in Mongo.** Neither half of the library could hold "
        "them: the Exclutch archive is read-only by instruction, and the uploads cluster is a "
        "separate Mongo that an outage can take away - it was in fact unreachable the morning "
        "this was built. `library_ratings` is keyed `(source, documentId, userId)`, so both "
        "halves live in one table, one query rates a whole shelf, and \"one rating per member per "
        "document\" is a primary key rather than a rule the code has to remember."
    ),
    Table(
        head=["Rule", "How it is held"],
        rows=[
            ["1 to 5, whole stars only",
             "A CHECK constraint on the column as well as a Zod schema, so no code path can write "
             "a 0 or a 6"],
            ["Rating again replaces your own star",
             "An upsert on the primary key - changing your mind corrects the average instead of "
             "stuffing it"],
            ["You cannot rate your own upload",
             "The same rule verification follows: a document is vouched for and scored by other "
             "people, never by whoever shared it"],
            ["An unrated document shows \"Not rated yet\"",
             "The average is **null** until somebody rates it, never 0 - \"nobody has said\" and "
             "\"scored zero\" are different things"],
            ["Deleting an account takes its ratings with it", "`ON DELETE CASCADE` on `userId`"],
        ],
        widths=[0.34, 0.66],
    ),
    Para(
        "The listing carries each document's rating already, read for the **page being returned** "
        "rather than for the 600 rows scanned to build it, and a rating lookup that fails leaves "
        "the stars empty instead of failing the shelf. In the app the rating mutation **patches** "
        "the cached shelves rather than invalidating them, so the grid does not reorder under the "
        "reader's thumb; and the shelf holds the **identity** of the open card rather than a copy "
        "of it, because rating re-writes the cached page and a snapshot taken on tap would go on "
        "showing the old stars.",
        space_before=2.0,
    ),

    # ------------------------------------------------------------------ C8
    Heading("C8. Shared links: how a link in a chat opens the app"),
    Para(
        "Share had to survive being pasted into WhatsApp, and chat apps linkify https and nothing "
        "else - so the link is an ordinary https URL on the API, "
        "`<PUBLIC_BASE_URL>/l/<source>/<id>`, not a `uniconnect://` one. A link nobody can tap is "
        "not a share feature. What happens when it is tapped, best case first:"
    ),
    Bullets([
        "**The app opens directly, no browser.** Android App Links and iOS Universal Links claim "
        "those paths, verified against `/.well-known/assetlinks.json` and "
        "`/.well-known/apple-app-site-association`, which this server serves itself.",
        "**The page opens and hands off.** It redirects at once to the app's own scheme, which "
        "opens the app for anybody who has it.",
        "**The visitor does not have the app.** They get the store link, and the document opens "
        "the first time they return to that link with the app installed.",
    ]),
    Para(
        "The page deliberately **never looks the document up**: no title or subject is readable "
        "without signing in, nothing public depends on either Mongo cluster, and a crawler cannot "
        "walk the library through these URLs. Helmet's default policy would have blocked its "
        "inline style and script, so that one response carries its own nonce-based CSP rather "
        "than loosening the policy for the whole API. The two well-known files are a deliberate "
        "**404** until `ANDROID_CERT_FINGERPRINTS` and `IOS_APP_ID` are set - a site claiming a "
        "link it cannot prove is worse than one claiming nothing.",
        space_before=2.0,
    ),
    Para(
        "In the app, `app/library/doc/[source]/[id].tsx` is the landing route: transparent, "
        "holding nothing but the sheet, so a shared link slides the document up over the app "
        "rather than replacing it. **There is no `Linking` listener anywhere** - expo-router maps "
        "the incoming URL onto that file from its path alone, which was checked against the SDK "
        "57 documentation rather than assumed. What the router does not do is survive the auth "
        "gate: the root layout sent a signed-out visitor to Welcome and threw the destination "
        "away, so the pending path is now remembered and resumed after sign-in - including "
        "through registration. Closing is two steps, the sheet sliding down and only then the "
        "screen leaving; navigating on the tap unmounted the sheet mid-slide."
    ),

    # ------------------------------------------------------------------ C9
    Heading("C9. Data model, API and configuration additions"),
    Table(
        head=["Addition", "Detail"],
        rows=[
            ["`library_ratings` (new table)",
             "`source` (`LibrarySource` = EXCLUTCH | UPLOAD), `documentId` VARCHAR(64), `userId` "
             "UUID, `stars` SMALLINT, `createdAt`, `updatedAt`. Primary key over the first three; "
             "indexes on `(source, documentId)` and `userId`. Migration "
             "`20261019000000_library_ratings`, with `rollback.sql`"],
            ["`users.avatarPreset` (phase 25)",
             "`AvatarPreset` = MALE | FEMALE, nullable, with a CHECK that it and `avatarUrl` are "
             "never both set. Migration `20261018000000_avatar_preset`"],
            ["`GET /library/documents/:source/:id`",
             "One document, by the pair a shared link carries. 404 when it is gone - which is "
             "what an old link gets"],
            ["`PUT /library/documents/:source/:id/rating`",
             "Body `{ stars: 1-5 }`. Returns the new average, the count and the viewer's own star"],
            ["`GET /library/meta`",
             "Gained `shareBaseUrl`, so the app does not keep a second copy of the API's public "
             "origin. Null when `PUBLIC_BASE_URL` is unset, and Share then falls back to the "
             "app's scheme"],
            ["`/l/:source/:id` and the two well-known files",
             "Public, unauthenticated, mounted **outside** the API prefix, in "
             "`routes/share.routes.ts`"],
            ["`ApiError.unavailable()`",
             "503 `SERVICE_UNAVAILABLE`. A database that is merely down is no longer reported as "
             "`NOT_IMPLEMENTED`"],
            ["New environment variables",
             "`PUBLIC_BASE_URL`, `APP_SCHEME`, `ANDROID_PACKAGE`, `IOS_BUNDLE_ID`, "
             "`ANDROID_CERT_FINGERPRINTS`, `IOS_APP_ID`. All optional; each one unset degrades a "
             "step rather than failing"],
            ["`app.json`",
             "`android.intentFilters` with `autoVerify` and `ios.associatedDomains`, both "
             "claiming `/l/*` on the Railway host"],
        ],
        widths=[0.30, 0.70],
    ),

    # ------------------------------------------------------------------ C10
    Heading("C10. Status, verification and open items"),
    Table(
        head=["Area", "State"],
        rows=[
            ["Library shelves (28, 29)",
             "**Walked on an Android emulator**: the grid, the filter sheet with real counts, an "
             "upload shared and then removed, the Drive folder empty again afterwards"],
            ["Document sheet and ratings (30)",
             "`smoke:library-rating` **14/14** - the average arithmetic, re-rating replacing "
             "rather than stacking, 0 and 6 stars refused, a dead link 404ing, the listing "
             "carrying ratings. Both `tsc --noEmit` clean, `expo lint` adds no new findings, "
             "`expo export --platform android` bundles. **The sheet has not been seen on a "
             "device**"],
            ["Shared links (30)",
             "The landing page, its 404s and both well-known files were exercised with curl "
             "against a running server. **A real link has not been tapped in a chat app** - that "
             "needs `PUBLIC_BASE_URL` set on Railway first"],
            ["Links that skip the browser",
             "Needs `ANDROID_CERT_FINGERPRINTS` (from `eas credentials -p android`) and "
             "`IOS_APP_ID`. iOS fetches its file at install, so **changing it later needs a new "
             "build** - which is why the claim is the generous `/l/*`"],
            ["The uploads Mongo cluster",
             "**Unreachable on 19 October**: TCP opens on all three shards but TLS is refused "
             "(alert 80), which is a paused or deleted Atlas cluster, not a client fault. The "
             "shelf now serves the archive alone instead of returning 500, and a cluster that "
             "refuses is left alone for 30 s rather than re-dialled on every request"],
            ["Admin surfaces (19, 21, 22)",
             "Built and tested; **not yet seen in a running feed**. A release build must set "
             "`EXPO_PUBLIC_ADMIN_URL` or every admin surface is silently off"],
            ["iOS push (20)",
             "The path is decided and the configuration is in place, but no iOS build has been "
             "produced - it cannot be made on the current machine"],
        ],
        widths=[0.24, 0.76],
    ),
]
