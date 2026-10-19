/**
 * UniLearn's library: the read-only Exclutch archive, members' own uploads, and the filters
 * over both.
 *
 *   npm run smoke:library     (needs EXCLUTCH_MONGODB_URI and LIBRARY_MONGODB_URI in .env;
 *                              afterwards: npm run db:clean-test)
 *
 * Three parts. The first calls the services directly - the reading, the kind split, the
 * semester derivation and the department mapping - and needs no server. The second starts its
 * own API instance on :4310 and walks GET /library as a registered student. The third seeds one
 * upload row in **this project's own** cluster and walks the verify rules with a second member,
 * then deletes it again.
 *
 * **Read-only against Exclutch.** This suite performs no write of any kind against that
 * database, and neither does the service it calls. Do not add one. (Its own cluster and
 * Postgres do get throwaway rows, like every other smoke suite here.)
 */
import "dotenv/config";
import { spawn, type ChildProcess } from "node:child_process";
import { ObjectId } from "mongodb";
import { env } from "../src/config/env";
import { disconnectLibrary, uploadsCollection } from "../src/db/mongo";
import { academicCatalogue } from "../src/lib/academics";
import {
  listLibraryDocuments,
  readSemesters,
  UNLABELLED,
  type LibraryKind,
  type LibraryQuery,
} from "../src/services/library.service";
import { register } from "./smoke-kit";

let passed = 0;
let failed = 0;

function check(label: string, condition: boolean, detail?: unknown) {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${label}`);
  } else {
    failed += 1;
    console.error(`  FAIL  ${label}`, detail !== undefined ? JSON.stringify(detail).slice(0, 600) : "");
  }
}

const PORT = 4310;
const PREFIX = process.env.API_PREFIX ?? "/api/v1";
const BASE = `http://localhost:${PORT}`;
const STUDENT_DOMAIN = (process.env.SEED_STUDENT_DOMAINS ?? "srmist.edu.in").split(",")[0]!.trim();

async function call(
  method: string,
  path: string,
  options: { body?: unknown; token?: string } = {},
): Promise<{ status: number; json: any }> {
  const response = await fetch(`${BASE}${PREFIX}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const text = await response.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: response.status, json };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(predicate: () => boolean, timeoutMs: number): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (predicate()) return true;
    await sleep(100);
  }
  return predicate();
}

interface Member {
  id: string;
  token: string;
}

/** A throwaway verified student: the library is members-only. */
async function student(label: string): Promise<Member> {
  const email = `smoke.student.lib${label}.${Date.now()}@${STUDENT_DOMAIN}`;
  const requested = await call("POST", "/auth/otp/request", { body: { email } });
  const verified = await call("POST", "/auth/otp/verify", {
    body: { email, code: requested.json?.data?.devCode },
  });
  if (verified.status !== 200) throw new Error(`signup failed for ${email}: ${JSON.stringify(verified.json)}`);
  const token = verified.json.data.tokens.accessToken as string;
  await register(call, { token, user: verified.json.data.user }, `Library Smoke ${label}`);
  return { id: verified.json.data.user.id as string, token };
}

function list(kind: LibraryKind, extra: Partial<LibraryQuery> = {}) {
  return listLibraryDocuments({
    kind,
    semester: null,
    department: null,
    course: null,
    q: null,
    limit: 20,
    cursor: null,
    viewerId: "00000000-0000-0000-0000-000000000000",
    viewerIsAdmin: false,
    ...extra,
  });
}

/** The HTTP half: the routes, their auth, their validation and the payload the app receives. */
async function overHttp() {
  console.log("\nOver HTTP (GET /library)");

  const anonymous = await call("GET", "/library?kind=notes");
  check("no token is refused", anonymous.status === 401, anonymous.json);

  const member = await student("a");

  const notes = await call("GET", "/library?kind=notes&limit=5", { token: member.token });
  check("a member gets notes", notes.status === 200 && notes.json?.data?.length === 5, {
    status: notes.status,
    count: notes.json?.data?.length,
  });
  check(
    "the payload carries the app's fields",
    notes.json?.data?.every(
      (document: any) =>
        typeof document.id === "string" &&
        (document.source === "exclutch" || document.source === "upload") &&
        document.kind === "notes" &&
        typeof document.title === "string" &&
        Array.isArray(document.semesters) &&
        "department" in document &&
        "course" in document &&
        "canVerify" in document &&
        "viewUrl" in document &&
        "downloadUrl" in document,
    ),
    notes.json?.data?.[0],
  );
  check(
    "the filter counts ride along",
    typeof notes.json?.counts?.total === "number" &&
      typeof notes.json?.counts?.unlabelled === "number" &&
      Object.keys(notes.json?.counts?.bySemester ?? {}).length === 8 &&
      typeof notes.json?.counts?.byDepartment === "object" &&
      typeof notes.json?.counts?.byCourse === "object",
    notes.json?.counts,
  );

  const meta = await call("GET", "/library/meta", { token: member.token });
  const engineering = meta.json?.data?.departments?.find((d: any) => d.shortName === "ENGG");
  check("meta lists the departments and their courses", meta.status === 200 && engineering?.courses?.length > 0, {
    status: meta.status,
    departments: meta.json?.data?.departments?.map((d: any) => d.shortName),
  });
  check("meta says whether uploading is configured", typeof meta.json?.data?.uploadsEnabled === "boolean", meta.json?.data);

  const byDepartment = await call("GET", `/library?kind=notes&department=${engineering.id}`, { token: member.token });
  check(
    "department filters over HTTP",
    byDepartment.status === 200 &&
      byDepartment.json.data.every((document: any) => document.department?.id === engineering.id),
    byDepartment.json?.data?.map((d: any) => d.department?.shortName),
  );

  const course = engineering.courses.find((c: any) => c.shortName === "CSE_DSAI") ?? engineering.courses[0];
  const byCourse = await call("GET", `/library?kind=notes&course=${course.id}`, { token: member.token });
  check(
    "course filters over HTTP",
    byCourse.status === 200 && byCourse.json.data.every((document: any) => document.course?.id === course.id),
    byCourse.json?.data?.map((d: any) => d.course?.shortName),
  );

  const unlabelledDepartment = await call("GET", "/library?kind=notes&department=unlabelled", { token: member.token });
  check(
    "department=unlabelled returns only documents with none",
    unlabelledDepartment.status === 200 &&
      unlabelledDepartment.json.data.every((document: any) => document.department === null),
  );

  const pyq = await call("GET", "/library?kind=pyq&semester=3", { token: member.token });
  check(
    "semester=3 filters over HTTP too",
    pyq.status === 200 && pyq.json.data.every((document: any) => document.semesters.includes(3)),
    pyq.json?.data?.map((document: any) => document.title),
  );

  const search = await call("GET", "/library?kind=notes&q=java", { token: member.token });
  check("search works over HTTP", search.status === 200 && search.json.data.length > 0, search.json?.data?.length);

  const noKind = await call("GET", "/library", { token: member.token });
  check("a missing kind is a 400", noKind.status === 400, noKind.json);
  const badKind = await call("GET", "/library?kind=slides", { token: member.token });
  check("an unknown kind is a 400", badKind.status === 400, badKind.json);
  const badSemester = await call("GET", "/library?kind=notes&semester=9", { token: member.token });
  check("semester 9 is a 400", badSemester.status === 400, badSemester.json);
  const badDepartment = await call("GET", "/library?kind=notes&department=not-a-uuid", { token: member.token });
  check("a department that is not an id is a 400", badDepartment.status === 400, badDepartment.json);

  await uploads(member);
}

/** The smallest thing Drive will accept as a PDF, so the real upload path can be exercised. */
const TINY_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n" +
    "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\n" +
    "trailer<</Root 1 0 R>>\n%%EOF\n",
  "utf8",
);

/**
 * The whole upload path against the real Google Drive: the session the API handed out, the
 * bytes, the row, and the clean-up. Anything it creates in the folder is deleted again.
 */
async function realUpload(owner: Member, uploadUrl: string | undefined) {
  if (!uploadUrl) return;

  const sent = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": "application/pdf", "Content-Length": String(TINY_PDF.byteLength) },
    body: TINY_PDF,
  });
  const uploaded = (await sent.json().catch(() => null)) as { id?: string } | null;
  check("Google accepts the PDF on that session", sent.ok && typeof uploaded?.id === "string", {
    status: sent.status,
  });
  if (!uploaded?.id) return;

  const published = await call("POST", "/library/uploads", {
    token: owner.token,
    body: {
      driveFileId: uploaded.id,
      kind: "notes",
      title: `Smoke upload ${new Date().toISOString()}`,
      description: "Uploaded by npm run smoke:library - deleted again at the end of the run.",
      semester: 7,
    },
  });
  check("the row publishes", published.status === 201 && typeof published.json?.data?.id === "string", published.json);
  const id = published.json?.data?.id as string | undefined;
  if (!id) return;

  try {
    const listed = await call("GET", "/library?kind=notes&semester=7", { token: owner.token });
    const mine = listed.json?.data?.find((document: any) => document.id === id);
    check("a real upload is listed with its Drive link", String(mine?.viewUrl).includes(uploaded.id), mine?.viewUrl);
    check("it arrives unverified and mine", mine?.verified === false && mine?.isMine === true, mine);

    // Anyone with the link must be able to read it, or the card would open nothing.
    const publicRead = await fetch(`https://drive.google.com/uc?id=${uploaded.id}&export=download`, {
      redirect: "follow",
    });
    check("the file is readable by anyone with the link", publicRead.ok, { status: publicRead.status });

    const notOurs = await call("POST", "/library/uploads", {
      token: owner.token,
      body: { driveFileId: "not-a-file-of-ours", kind: "notes", title: "Someone else's file" },
    });
    check("a file id that is not ours is refused", notOurs.status === 400, notOurs.json);
  } finally {
    const removed = await call("DELETE", `/library/uploads/${id}`, { token: owner.token });
    check("the real upload is removed again (and its PDF with it)", removed.status === 204, removed.status);
  }
}

/**
 * Uploading and verifying.
 *
 * With Drive configured this does the **real thing**: asks for a resumable session, sends a
 * tiny PDF straight to Google exactly as the app does, publishes the row, walks the rules on
 * it, and removes it again - which deletes the file from the Drive folder, so the suite leaves
 * nothing behind. Without Drive it asserts the honest 503 instead and seeds the row directly,
 * so the verify rules are still covered on a machine with no credentials.
 */
async function uploads(owner: Member) {
  console.log("\nUploads and verification");

  const ticket = await call("POST", "/library/uploads/ticket", {
    token: owner.token,
    body: { fileName: `smoke-${Date.now()}.pdf`, sizeBytes: TINY_PDF.byteLength },
  });
  if (env.driveUploadsEnabled) {
    check(
      "an upload ticket comes back",
      ticket.status === 201 && typeof ticket.json?.data?.uploadUrl === "string",
      ticket.json,
    );
    await realUpload(owner, ticket.json?.data?.uploadUrl);
  } else {
    // ApiError.notImplemented is a 503 in this API ("configured off", not "route missing").
    check("without Drive configured the ticket route says so (503)", ticket.status === 503, ticket.json);
    const created = await call("POST", "/library/uploads", {
      token: owner.token,
      body: { driveFileId: "smoke-not-a-real-file-id", kind: "notes", title: "Smoke upload" },
    });
    check("and so does the create route", created.status === 503, created.json);
  }

  const badBody = await call("POST", "/library/uploads", { token: owner.token, body: { kind: "notes" } });
  check("an upload without a file or title is a 400", badBody.status === 400 || badBody.status === 501, badBody.json);

  if (!env.libraryUploadsEnabled) {
    console.log("  (LIBRARY_MONGODB_URI is not set - skipping the verify rules)");
    return;
  }

  const collection = await uploadsCollection();
  const seeded = {
    _id: new ObjectId(),
    kind: "notes" as const,
    title: `Smoke upload ${Date.now()}`,
    description: "Seeded by smoke:library",
    subject: "Smoke",
    semester: 5,
    department: null,
    course: null,
    drive: { fileId: "smoke-file-id", name: "smoke.pdf", size: 1024 },
    uploader: { id: owner.id, fullName: "Library Smoke a" },
    verifiedBy: [] as string[],
    downloads: 0,
    createdAt: new Date(),
    removedAt: null,
  };
  await collection.insertOne(seeded);

  try {
    const id = String(seeded._id);

    const mine = await call("GET", "/library?kind=notes&semester=5", { token: owner.token });
    const asOwner = mine.json?.data?.find((document: any) => document.id === id);
    check("an upload is listed beside the archive", asOwner !== undefined, mine.json?.data?.map((d: any) => d.title));
    check("it is mine, unverified, and I cannot verify it", asOwner?.isMine === true && asOwner?.verified === false && asOwner?.canVerify === false, asOwner);
    check("its file link points at Drive", String(asOwner?.viewUrl).includes("drive.google.com"), asOwner?.viewUrl);

    const refused = await call("POST", `/library/uploads/${id}/verify`, { token: owner.token });
    check("the uploader cannot verify their own upload", refused.status === 403, refused.json);

    const other = await student("b");
    const theirView = await call("GET", "/library?kind=notes&semester=5", { token: other.token });
    const asOther = theirView.json?.data?.find((document: any) => document.id === id);
    check("another member may verify it", asOther?.canVerify === true && asOther?.isMine === false, asOther);

    const verified = await call("POST", `/library/uploads/${id}/verify`, { token: other.token });
    check("verifying works", verified.status === 200 && verified.json?.data?.verifications === 1, verified.json);

    const again = await call("POST", `/library/uploads/${id}/verify`, { token: other.token });
    check("verifying twice changes nothing", again.status === 200 && again.json?.data?.verifications === 1, again.json);

    const afterwards = await call("GET", "/library?kind=notes&semester=5", { token: owner.token });
    const final = afterwards.json?.data?.find((document: any) => document.id === id);
    check("it now shows as verified", final?.verified === true && final?.verifications === 1, final);

    const deletedByStranger = await call("DELETE", `/library/uploads/${id}`, { token: other.token });
    check("someone else cannot remove it", deletedByStranger.status === 403, deletedByStranger.json);

    const deleted = await call("DELETE", `/library/uploads/${id}`, { token: owner.token });
    check("the uploader can remove it", deleted.status === 204, deleted.json);

    const gone = await call("GET", "/library?kind=notes&semester=5", { token: owner.token });
    check(
      "a removed upload is not listed again",
      !gone.json?.data?.some((document: any) => document.id === id),
      gone.json?.data?.map((d: any) => d.title),
    );
  } finally {
    await collection.deleteOne({ _id: seeded._id });
  }
}

async function main() {
  console.log("\nUniLearn library smoke test\n");

  console.log("Semester derivation (the archive has no semester field)");
  check("'PYQ Semester 3 - All exams' -> [3]", JSON.stringify(readSemesters("PYQ Semester 3 - All exams")) === "[3]");
  check("'SEM 1 AND 2 Question paper' -> [1,2]", JSON.stringify(readSemesters("SEM 1 AND 2 Question paper")) === "[1,2]");
  check("'CSE ... Sem-4.' -> [4]", JSON.stringify(readSemesters("CSE Previous yearquestion paper Sem-4.")) === "[4]");
  check("'BCA SEMESTER - 3  PYQs' -> [3]", JSON.stringify(readSemesters("BCA SEMESTER - 3  PYQs")) === "[3]");
  check("'3rd semester All subjects' -> [3]", JSON.stringify(readSemesters("3rd semester All subjects ")) === "[3]");
  check("'semester 3-4' -> [3,4]", JSON.stringify(readSemesters("semester 3-4")) === "[3,4]");
  check("a year is not a semester ('PYQ complete 2022')", JSON.stringify(readSemesters("PYQ complete 2022")) === "[]");
  check("'Operating System complete Notes' -> []", JSON.stringify(readSemesters("Operating System complete Notes")) === "[]");

  console.log("\nDepartment mapping (the archive has no department field either)");
  const catalogue = await academicCatalogue();
  const { readAcademics } = await import("../src/lib/academics");
  const dsai = readAcademics("B.Tech. CSE DSAI", catalogue);
  check("'B.Tech. CSE DSAI' -> Engineering / CSE DSAI", dsai.department?.shortName === "ENGG" && dsai.course?.shortName === "CSE_DSAI", dsai);
  const core = readAcademics("B.Tech. CSE Core", catalogue);
  check("'B.Tech. CSE Core' -> Engineering / CSE CORE", core.department?.shortName === "ENGG" && core.course?.shortName === "CSE_CORE", core);
  const others = readAcademics("B.Tech. CSE Others", catalogue);
  check("'B.Tech. CSE Others' -> Engineering, no course", others.department?.shortName === "ENGG" && others.course === null, others);
  const cs = readAcademics("cs", catalogue);
  check("'cs' -> Engineering, no course", cs.department?.shortName === "ENGG" && cs.course === null, cs);
  check("'Other' is left unlabelled", readAcademics("Other", catalogue).department === null);
  check("empty text is left unlabelled", readAcademics("", catalogue).department === null);

  if (!env.libraryEnabled) {
    console.log("\nEXCLUTCH_MONGODB_URI is not set - skipping the database checks.\n");
    console.log(`${passed} passed, ${failed} failed\n`);
    process.exit(failed === 0 ? 0 : 1);
  }

  console.log("\nReading the collection");
  const notes = await list("notes");
  const pyqs = await list("pyq");
  check("notes come back", notes.data.length > 0, { count: notes.data.length });
  check("PYQs come back", pyqs.data.length > 0, { count: pyqs.data.length });
  check("every row is of the kind asked for", [...notes.data, ...pyqs.data].every((d) => d.kind === (notes.data.includes(d) ? "notes" : "pyq")));
  check("every row has a title", [...notes.data, ...pyqs.data].every((d) => d.title.trim().length > 0));

  // 23 of the archive's 100 documents point at a Supabase project that no longer exists; those
  // come back with no links at all rather than with a link that opens nothing.
  const everywhere = [...notes.data, ...pyqs.data];
  const links = everywhere.flatMap((d) => [d.viewUrl, d.downloadUrl].filter(Boolean) as string[]);
  check("no link points at the retired storage", !links.some((url) => url.includes("supabase.co")), links.slice(0, 3));
  check("every link that is served is absolute", links.every((url) => /^https?:\/\//.test(url)));
  check("comment and like id arrays are not serialized", !JSON.stringify(notes.data).includes('"comments"'));

  console.log("\nCounts and the filters");
  check("counts cover semesters 1-8", Object.keys(notes.counts.bySemester).length === 8);
  check(
    "the semester counts never exceed the total",
    Object.values(notes.counts.bySemester).every((n) => n <= notes.counts.total),
  );
  check("departments are counted too", Object.keys(notes.counts.byDepartment).length > 0, notes.counts.byDepartment);
  const sem3 = await list("pyq", { semester: 3 });
  check("semester=3 returns only rows naming semester 3", sem3.data.every((d) => d.semesters.includes(3)), sem3.data.map((d) => d.title));
  check("semester=3 is not empty for PYQs", sem3.data.length > 0);
  const unlabelled = await list("notes", { semester: UNLABELLED });
  check("semester=unlabelled returns only rows naming none", unlabelled.data.every((d) => d.semesters.length === 0));

  const engg = catalogue.departments.find((department) => department.shortName === "ENGG")!;
  const inEngineering = await list("notes", { department: engg.id });
  check("department filters the archive", inEngineering.data.every((d) => d.department?.id === engg.id), inEngineering.data.map((d) => d.branch));
  check("department filtering is not empty", inEngineering.data.length > 0);
  const dsaiCourse = engg.courses.find((course) => course.shortName === "CSE_DSAI")!;
  const inDsai = await list("notes", { course: dsaiCourse.id });
  check("course filters the archive", inDsai.data.every((d) => d.course?.id === dsaiCourse.id));

  console.log("\nSearch");
  const search = await list("notes", { q: "java" });
  check("a search narrows the set", search.counts.total <= notes.counts.total);
  check(
    "every hit mentions the term",
    search.data.every((d) => `${d.title} ${d.description ?? ""} ${d.subject ?? ""} ${d.branch ?? ""}`.toLowerCase().includes("java")),
    search.data.map((d) => d.title),
  );
  const nonsense = await list("notes", { q: "zzzzqqqq-no-such-note" });
  check("a search with no hits is empty, not an error", nonsense.data.length === 0 && nonsense.counts.total === 0);
  const injection = await list("notes", { q: ".*" });
  check("regex metacharacters are escaped, not executed", injection.counts.total === 0, { total: injection.counts.total });

  console.log("\nPaging");
  const firstPage = await list("notes", { limit: 5 });
  check("a limit is respected", firstPage.data.length === 5);
  check("there is a next cursor", firstPage.pagination.hasMore && firstPage.pagination.nextCursor !== null);
  const secondPage = await list("notes", { limit: 5, cursor: firstPage.pagination.nextCursor });
  check(
    "the second page does not repeat the first",
    secondPage.data.every((d) => !firstPage.data.some((f) => f.id === d.id)),
  );
  let badCursor = false;
  try {
    await list("notes", { cursor: "not-a-number" });
  } catch {
    badCursor = true;
  }
  check("a malformed cursor is refused", badCursor);

  await disconnectLibrary();

  const api: ChildProcess = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    env: {
      ...process.env,
      PORT: String(PORT),
      CLOUDINARY_CLOUD_NAME: "",
      CLOUDINARY_API_KEY: "",
      CLOUDINARY_API_SECRET: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  api.stdout?.on("data", (chunk) => (log += chunk));
  api.stderr?.on("data", (chunk) => (log += chunk));

  try {
    const up = await waitFor(() => /listening|Server started/.test(log), 40_000);
    if (!up) throw new Error(`API instance did not start:\n${log}`);
    await overHttp();
  } finally {
    api.kill();
    await disconnectLibrary();
  }

  if (/Unhandled error|INTERNAL_ERROR|"status":500/.test(log)) {
    failed += 1;
    console.error("  FAIL  the API logged an internal error during the run");
  } else {
    passed += 1;
    console.log("  PASS  no internal errors in the API log");
  }

  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch(async (error) => {
  console.error("Smoke test crashed", error);
  await disconnectLibrary().catch(() => {});
  process.exit(1);
});
