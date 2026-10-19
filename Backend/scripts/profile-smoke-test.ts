/**
 * End-to-end test of profile setup, editing, role rules and profile photos.
 *   npm run dev                (terminal 1)
 *   npm run smoke:profile      (terminal 2)
 *   npm run db:clean-test      (afterwards)
 *
 * Part A runs against the server in terminal 1, with photo upload in whatever state its
 * .env leaves it (normally: not configured).
 *
 * Part B exercises the photo pipeline without real Cloudinary credentials: it starts a
 * local stand-in for the Cloudinary API that checks request signatures the documented way,
 * and a second API instance (port 4100) pointed at it with throwaway credentials generated
 * for this run. Nothing is written to .env.
 */
import "dotenv/config";
import { spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { Client } from "pg";
import { createLegacyOutsider, departmentsFor } from "./smoke-kit";

const PREFIX = process.env.API_PREFIX ?? "/api/v1";
const MAIN_BASE = process.env.SMOKE_BASE_URL ?? `http://localhost:${process.env.PORT ?? 4000}`;
const PHOTO_PORT = 4100;

const STUDENT_DOMAIN = (process.env.SEED_STUDENT_DOMAINS ?? "srmist.edu.in").split(",")[0]!.trim();
const FACULTY_DOMAIN = (process.env.SEED_FACULTY_DOMAINS ?? "faculty.srmist.edu.in").split(",")[0]!.trim();
const stamp = Date.now();

let passed = 0;
let failed = 0;

function check(label: string, condition: boolean, detail?: unknown) {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${label}`);
  } else {
    failed += 1;
    console.error(`  FAIL  ${label}`, detail !== undefined ? JSON.stringify(detail) : "");
  }
}

function client(base: string) {
  return async function call(
    method: string,
    path: string,
    options: { body?: unknown; token?: string } = {},
  ): Promise<{ status: number; json: any }> {
    const response = await fetch(`${base}${PREFIX}${path}`, {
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
  };
}

const main = client(MAIN_BASE);

interface TestUser {
  id: string;
  token: string;
  user: any;
}

async function signUp(call: ReturnType<typeof client>, label: string, name: string, domain: string): Promise<TestUser> {
  const email = `smoke.student.profile${label}.${stamp}@${domain}`;
  const requested = await call("POST", "/auth/otp/request", { body: { email, fullName: name } });
  const verified = await call("POST", "/auth/otp/verify", { body: { email, code: requested.json?.data?.devCode } });
  if (verified.status !== 200) throw new Error(`signup failed for ${email}: ${JSON.stringify(verified.json)}`);
  return { id: verified.json.data.user.id, token: verified.json.data.tokens.accessToken, user: verified.json.data.user };
}

function birthDateYearsAgo(years: number): string {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - years);
  return date.toISOString().slice(0, 10);
}

// ------------------------------------------------------------------ fake Cloudinary

interface FakeAsset {
  public_id: string;
  bytes: number;
  format: string;
}

function sign(params: Record<string, string>, secret: string): string {
  const toSign = Object.keys(params)
    .filter((key) => !["file", "cloud_name", "resource_type", "api_key", "signature"].includes(key))
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return crypto.createHash("sha1").update(toSign + secret).digest("hex");
}

function startFakeCloudinary(cloud: string, apiKey: string, secret: string) {
  const assets = new Map<string, FakeAsset>();
  const destroyed: string[] = [];
  let signatureRejections = 0;

  const server = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = Buffer.concat(chunks);
    const url = new URL(req.url ?? "/", "http://localhost");
    const send = (status: number, payload: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(payload));
    };

    if (req.method === "POST" && url.pathname === `/${cloud}/image/upload`) {
      const form = await new Response(body, { headers: { "content-type": req.headers["content-type"] ?? "" } }).formData();
      const fields: Record<string, string> = {};
      let file: File | null = null;
      form.forEach((value, key) => {
        if (typeof value === "string") fields[key] = value;
        else file = value as File;
      });
      if (fields.api_key !== apiKey || fields.signature !== sign(fields, secret)) {
        signatureRejections += 1;
        return send(401, { error: { message: "Invalid Signature" } });
      }
      if (!file) return send(400, { error: { message: "Missing file" } });
      const upload = file as File;
      const format = upload.name.split(".").pop()!.toLowerCase();
      if (!fields.allowed_formats!.split(",").includes(format)) {
        return send(400, { error: { message: `Image format ${format} not allowed` } });
      }
      const publicId = fields.public_id!;
      if (fields.overwrite === "false" && assets.has(publicId)) return send(200, { existing: true });
      const asset = { public_id: publicId, bytes: upload.size, format };
      assets.set(publicId, asset);
      return send(200, { ...asset, version: 1, secure_url: `https://res.cloudinary.test/${cloud}/image/upload/v1/${publicId}.${format}` });
    }

    const resourcePrefix = `/${cloud}/resources/image/upload/`;
    if (req.method === "GET" && url.pathname.startsWith(resourcePrefix)) {
      if (req.headers.authorization !== `Basic ${Buffer.from(`${apiKey}:${secret}`).toString("base64")}`) {
        return send(401, { error: { message: "Invalid credentials" } });
      }
      const publicId = decodeURIComponent(url.pathname.slice(resourcePrefix.length));
      const asset = assets.get(publicId);
      if (!asset) return send(404, { error: { message: "Resource not found" } });
      return send(200, {
        ...asset,
        resource_type: "image",
        secure_url: `https://res.cloudinary.test/${cloud}/image/upload/v1/${publicId}.${asset.format}`,
      });
    }

    if (req.method === "POST" && url.pathname === `/${cloud}/image/destroy`) {
      const fields = Object.fromEntries(new URLSearchParams(body.toString()));
      if (fields.api_key !== apiKey || fields.signature !== sign(fields, secret)) {
        signatureRejections += 1;
        return send(401, { error: { message: "Invalid Signature" } });
      }
      assets.delete(fields.public_id!);
      destroyed.push(fields.public_id!);
      return send(200, { result: "ok" });
    }

    send(404, { error: { message: "Not found" } });
  });

  return new Promise<{
    port: number;
    assets: Map<string, FakeAsset>;
    destroyed: string[];
    rejections: () => number;
    close: () => void;
  }>((resolve) => {
    server.listen(0, () =>
      resolve({
        port: (server.address() as AddressInfo).port,
        assets,
        destroyed,
        rejections: () => signatureRejections,
        close: () => server.close(),
      }),
    );
  });
}

async function uploadWithTicket(ticket: any, file: { name: string; bytes: number }, tamper?: Record<string, string>) {
  const form = new FormData();
  for (const [key, value] of Object.entries({ ...ticket.fields, ...tamper })) form.append(key, String(value));
  form.append("file", new Blob([Buffer.alloc(file.bytes, 1)], { type: "image/png" }), file.name);
  const response = await fetch(ticket.uploadUrl, { method: "POST", body: form });
  return { status: response.status, json: (await response.json()) as any };
}

async function waitFor(condition: () => boolean, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (condition()) return true;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return condition();
}

// ------------------------------------------------------------------------------ main

async function partA(db: Client) {
  console.log(`\nPart A - profile rules against ${MAIN_BASE}`);

  const config = await main("GET", "/auth/config");
  const uploadsOn = config.json?.data?.photoUploadsEnabled === true;
  check("/auth/config reports whether photo upload is available", typeof config.json?.data?.photoUploadsEnabled === "boolean");
  console.log(`        (photo upload on this server: ${uploadsOn ? "ON" : "OFF"})`);

  const student = await signUp(main, "s", "Profile Student", STUDENT_DOMAIN);
  const departments = await departmentsFor(main, student.user.university.id);
  // dept1 has branches (Engineering), dept2 has none (e.g. Law).
  const dept1 = departments.find((d) => d.branches.length > 0)!;
  const dept2 = departments.find((d) => d.branches.length === 0)!;
  check("the university has departments with and without branches", Boolean(dept1 && dept2));
  check("a new account starts with an incomplete profile", student.user.profileComplete === false && student.user.profileCompletedAt === null);
  check("a new student account has role STUDENT", student.user.role === "STUDENT");

  const valid = {
    role: "STUDENT",
    fullName: "Profile Student Updated",
    dateOfBirth: "2004-05-17",
    departmentId: dept1.id,
    branchId: dept1.branches[0]!.id,
    gender: "FEMALE",
  };

  const noRole = await main("PUT", "/users/me/profile", { token: student.token, body: { ...valid, role: undefined } });
  check("first save without choosing a role is rejected (400)", noRole.status === 400, noRole.json);

  const claimFaculty = await main("PUT", "/users/me/profile", { token: student.token, body: { ...valid, role: "FACULTY" } });
  check("a student-verified account cannot choose Faculty (403)", claimFaculty.status === 403, claimFaculty.json);

  const invalid: [string, Record<string, unknown>][] = [
    ["empty name", { fullName: "  " }],
    ["impossible date (Feb 30)", { dateOfBirth: "2004-02-30" }],
    ["future date of birth", { dateOfBirth: "2999-01-01" }],
    ["under the minimum age", { dateOfBirth: birthDateYearsAgo(10) }],
    ["date before 1900", { dateOfBirth: "1899-12-31" }],
    ["badly formatted date", { dateOfBirth: "17/05/2004" }],
    ["unknown gender", { gender: "OTHER" }],
    ["missing gender", { gender: undefined }],
    ["missing branch (department has branches)", { branchId: undefined }],
    ["a branch on a department without branches", { departmentId: dept2.id }],
    ["no department (university has some)", { departmentId: null }],
    ["a department that does not exist", { departmentId: crypto.randomUUID() }],
  ];
  for (const [label, override] of invalid) {
    const result = await main("PUT", "/users/me/profile", { token: student.token, body: { ...valid, ...override } });
    check(`rejects ${label} (400)`, result.status === 400, result.json?.error?.message);
  }

  const setup = await main("PUT", "/users/me/profile", { token: student.token, body: valid });
  if (uploadsOn) {
    check("with uploads on, setup without a photo is rejected (400)", setup.status === 400, setup.json);
  } else {
    check("student profile setup succeeds (200)", setup.status === 200, setup.json);
    const saved = setup.json?.data?.user;
    check("profile is complete after setup", saved?.profileComplete === true && Boolean(saved?.profileCompletedAt));
    check(
      "every field was stored",
      saved?.fullName === valid.fullName &&
        saved?.dateOfBirth === valid.dateOfBirth &&
        saved?.gender === valid.gender &&
        saved?.branch?.id === valid.branchId &&
        saved?.department?.id === dept1.id,
      saved,
    );
    check("role stayed STUDENT", saved?.role === "STUDENT");

    const me = await main("GET", "/auth/me", { token: student.token });
    check("GET /auth/me returns the saved profile (persisted)", me.json?.data?.user?.dateOfBirth === valid.dateOfBirth && me.json?.data?.user?.branch?.id === valid.branchId);

    const edits = { fullName: "Edited Student", dateOfBirth: "2003-01-09", departmentId: dept2.id, branchId: null, gender: "PREFER_NOT_TO_SAY" };
    const edited = await main("PUT", "/users/me/profile", { token: student.token, body: { ...edits } });
    check("editing without a role works once setup is done (200)", edited.status === 200, edited.json);
    const reread = (await main("GET", "/auth/me", { token: student.token })).json?.data?.user;
    check(
      "every edited field persisted",
      reread?.fullName === edits.fullName &&
        reread?.dateOfBirth === edits.dateOfBirth &&
        reread?.department?.id === dept2.id &&
        reread?.gender === edits.gender &&
        reread?.branch === null,
      reread,
    );

    const noDob = await main("PUT", "/users/me/profile", { token: student.token, body: { ...edits, dateOfBirth: undefined } });
    check("date of birth is optional and left as it was when omitted", noDob.status === 200 && noDob.json?.data?.user?.dateOfBirth === edits.dateOfBirth, noDob.json);

    const switchRole = await main("PUT", "/users/me/profile", { token: student.token, body: { ...edits, role: "FACULTY" } });
    check("Edit Profile cannot switch Student -> Faculty (403)", switchRole.status === 403, switchRole.json);
    const sameRole = await main("PUT", "/users/me/profile", { token: student.token, body: { ...edits, role: "STUDENT" } });
    check("re-sending the same role is harmless (200)", sameRole.status === 200);

    const ticket = await main("POST", "/users/me/photo-upload", { token: student.token });
    check("photo-upload ticket says upload is not configured (503)", ticket.status === 503, ticket.json);
  }

  // ------------------------------------------------------------------------ faculty
  const faculty = await signUp(main, "f", "Profile Faculty", FACULTY_DOMAIN);
  check("a faculty-domain account is FACULTY / VERIFIED_FACULTY", faculty.user.role === "FACULTY" && faculty.user.verificationStatus === "VERIFIED_FACULTY");

  const facultyAsStudent = await main("PUT", "/users/me/profile", { token: faculty.token, body: { ...valid, role: "STUDENT", fullName: "Dr Profile Faculty" } });
  check("a faculty-verified account cannot choose Student (403)", facultyAsStudent.status === 403, facultyAsStudent.json);

  if (!uploadsOn) {
    const facultySetup = await main("PUT", "/users/me/profile", {
      token: faculty.token,
      body: {
        role: "FACULTY",
        fullName: "Dr Profile Faculty",
        namePrefix: "DR",
        designation: "ASSOCIATE_PROFESSOR",
        departmentId: dept1.id,
        dateOfBirth: "1980-02-02",
        gender: "MALE",
      },
    });
    check("faculty profile setup succeeds (200)", facultySetup.status === 200, facultySetup.json);
    check("faculty role persisted", facultySetup.json?.data?.user?.role === "FACULTY");

    const switchBack = await main("PUT", "/users/me/profile", { token: faculty.token, body: { ...valid, role: "STUDENT", fullName: "Dr Profile Faculty" } });
    check("Edit Profile cannot switch Faculty -> Student (403)", switchBack.status === 403);

    // ---------------------------------------------- the role reaches every identity surface
    const search = await main("GET", `/users/search?q=${encodeURIComponent("Dr Profile Faculty")}`, { token: student.token });
    const hit = search.json?.data?.find((u: any) => u.id === faculty.id);
    check("search results carry role FACULTY for the faculty member", hit?.role === "FACULTY", search.json);
    check("search results carry designation and no branch for faculty", hit?.designation === "ASSOCIATE_PROFESSOR" && hit?.branch === null, hit);
    check("search never exposes date of birth, gender or email", hit && !("dateOfBirth" in hit) && !("gender" in hit) && !("email" in hit));

    const publicProfile = await main("GET", `/users/${faculty.id}`, { token: student.token });
    const pub = publicProfile.json?.data?.user;
    check("public profile carries role FACULTY", pub?.role === "FACULTY");
    check("public profile hides date of birth and gender", pub && !("dateOfBirth" in pub) && !("gender" in pub));

    const post = await main("POST", "/posts", { token: student.token, body: { category: "GENERAL", content: "profile smoke post" } });
    const comment = await main("POST", `/posts/${post.json?.data?.id}/comments`, { token: faculty.token, body: { content: "faculty reply" } });
    check("comment author carries role FACULTY", comment.json?.data?.author?.role === "FACULTY", comment.json);
    const studentComment = await main("POST", `/posts/${post.json?.data?.id}/comments`, { token: student.token, body: { content: "student reply" } });
    check("student comment author carries role STUDENT", studentComment.json?.data?.author?.role === "STUDENT");

    const request = await main("POST", "/message-requests", { token: faculty.token, body: { receiverId: student.id, message: "Office hours?" } });
    check("message request sender carries role FACULTY", request.json?.data?.request?.sender?.role === "FACULTY", request.json);
    const accepted = await main("POST", `/message-requests/${request.json?.data?.request?.id}/accept`, { token: student.token });
    const inbox = await main("GET", "/conversations", { token: student.token });
    const row = inbox.json?.data?.find((c: any) => c.id === accepted.json?.data?.conversationId);
    check("chat list shows the other user with role FACULTY", row?.otherUser?.role === "FACULTY");
    const history = await main("GET", `/conversations/${row?.id}/messages`, { token: student.token });
    check("message sender carries role FACULTY", history.json?.data?.[0]?.sender?.role === "FACULTY");
  }

  // ------------------------------------------------------------------- security
  console.log("\n  security");
  const outsider = await createLegacyOutsider(db, `smoke.outsider.profileo.${stamp}@gmail.com`, "Profile Outsider");
  const outsiderFaculty = await main("PUT", "/users/me/profile", { token: outsider.token, body: { ...valid, role: "FACULTY", departmentId: null, branchId: null } });
  check("an unverified account cannot choose Faculty (403)", outsiderFaculty.status === 403);
  if (!uploadsOn) {
    const outsiderSetup = await main("PUT", "/users/me/profile", { token: outsider.token, body: { ...valid, departmentId: null, branchId: null } });
    check("an account at a university with no departments can finish setup without one", outsiderSetup.status === 200, outsiderSetup.json);
    const foreignDept = await main("PUT", "/users/me/profile", { token: outsider.token, body: { ...valid, departmentId: dept1.id } });
    check("...but cannot claim another university's department (400)", foreignDept.status === 400);
  }

  const before = (await main("GET", `/users/${faculty.id}`, { token: student.token })).json?.data?.user?.fullName;
  const otherPath = await main("PUT", `/users/${faculty.id}/profile`, { token: student.token, body: { ...valid, fullName: "Hijacked" } });
  check("there is no route to write someone else's profile (404)", otherPath.status === 404);
  const smuggled = await main("PUT", "/users/me/profile", {
    token: student.token,
    body: { ...valid, role: undefined, id: faculty.id, userId: faculty.id, fullName: "Smuggled Name" },
  });
  const after = (await main("GET", `/users/${faculty.id}`, { token: student.token })).json?.data?.user?.fullName;
  check("an id smuggled into the body changes nothing but the caller", after === before && (uploadsOn || smuggled.json?.data?.user?.id === student.id), { before, after });
  const noToken = await main("PUT", "/users/me/profile", { body: valid });
  check("saving a profile requires a token (401)", noToken.status === 401);

  try {
    await db.query(`UPDATE users SET role = 'FACULTY' WHERE id = $1`, [student.id]);
    check("the database refuses FACULTY on a student-verified account", false, "update succeeded");
  } catch (error) {
    check("the database refuses FACULTY on a student-verified account", true);
    console.log(`        (${(error as Error).message.split("\n")[0]})`);
  }
}

async function partB() {
  console.log(`\nPart B - photo pipeline (stand-in Cloudinary + API on :${PHOTO_PORT})`);

  const cloud = `test-cloud-${stamp}`;
  const apiKey = crypto.randomBytes(8).toString("hex");
  const secret = crypto.randomBytes(24).toString("hex");
  const maxBytes = 4000;
  const fake = await startFakeCloudinary(cloud, apiKey, secret);

  const api: ChildProcess = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    env: {
      ...process.env,
      PORT: String(PHOTO_PORT),
      CLOUDINARY_CLOUD_NAME: cloud,
      CLOUDINARY_API_KEY: apiKey,
      CLOUDINARY_API_SECRET: secret,
      CLOUDINARY_AVATAR_FOLDER: "smoke/avatars",
      CLOUDINARY_API_BASE_URL: `http://localhost:${fake.port}`,
      PROFILE_PHOTO_MAX_BYTES: String(maxBytes),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let apiLog = "";
  api.stdout?.on("data", (chunk) => (apiLog += chunk));
  api.stderr?.on("data", (chunk) => (apiLog += chunk));

  const photo = client(`http://localhost:${PHOTO_PORT}`);
  try {
    const up = await waitFor(() => /listening|Server started/.test(apiLog), 30_000);
    if (!up) throw new Error(`second API instance did not start:\n${apiLog}`);

    const config = await photo("GET", "/auth/config");
    check("with Cloudinary configured, photo upload is reported ON", config.json?.data?.photoUploadsEnabled === true);

    const a = await signUp(photo, "pa", "Photo Alpha", STUDENT_DOMAIN);
    const b = await signUp(photo, "pb", "Photo Bravo", STUDENT_DOMAIN);
    const dept = (await departmentsFor(photo, a.user.university.id)).find((d) => d.branches.length > 0)!;
    const body = { role: "STUDENT", fullName: "Photo Alpha", dateOfBirth: "2003-03-03", departmentId: dept.id, branchId: dept.branches[0]!.id, gender: "MALE" };

    // Since 18 Oct 2026 a picture is never required, even with uploads on.
    const noPhoto = await photo("PUT", "/users/me/profile", { token: a.token, body });
    check("setup without a photo succeeds even when uploads are on (200)", noPhoto.status === 200, noPhoto.json);
    check("...and the profile counts as complete", noPhoto.json?.data?.user?.profileComplete === true);
    check("...with no picture at all", noPhoto.json?.data?.user?.avatarUrl === null && noPhoto.json?.data?.user?.avatarPreset === null);

    const preset = await photo("PUT", "/users/me/profile", { token: a.token, body: { ...body, avatarPreset: "FEMALE" } });
    check("a built-in avatar can be chosen instead (200)", preset.status === 200 && preset.json?.data?.user?.avatarPreset === "FEMALE", preset.json);

    const bothAtOnce = await photo("PUT", "/users/me/profile", { token: a.token, body: { ...body, avatarPreset: "MALE", photoPublicId: "whatever/xyz" } });
    check("a photo and a built-in avatar together are rejected (400)", bothAtOnce.status === 400, bothAtOnce.json);

    const unknownPreset = await photo("PUT", "/users/me/profile", { token: a.token, body: { ...body, avatarPreset: "OTHER" } });
    check("an unknown built-in avatar is rejected (400)", unknownPreset.status === 400);

    const ticketRes = await photo("POST", "/users/me/photo-upload", { token: a.token });
    const ticket = ticketRes.json?.data;
    check("an upload ticket is issued (200)", ticketRes.status === 200, ticketRes.json);
    check("the ticket never contains the API secret", !JSON.stringify(ticketRes.json).includes(secret));
    check("the ticket's public_id is bound to the caller", ticket?.publicId?.startsWith(`smoke/avatars/${a.id}/`));
    check(
      "the ticket signature is Cloudinary's documented SHA-1 over the sorted params",
      ticket?.fields?.signature === sign(ticket?.fields ?? {}, secret),
    );

    const tampered = await uploadWithTicket(ticket, { name: "me.png", bytes: 500 }, { public_id: `smoke/avatars/${b.id}/aaaaaaaaaaaaaaaaaaaaaaaa` });
    check("changing a signed field (public_id) invalidates the signature", tampered.status === 401 && fake.rejections() >= 1);

    const badFormat = await uploadWithTicket(ticket, { name: "doc.pdf", bytes: 500 });
    check("a non-image format is refused by the signed allowed_formats", badFormat.status === 400);

    const uploaded = await uploadWithTicket(ticket, { name: "me.png", bytes: 1500 });
    check("the photo uploads with the ticket", uploaded.status === 200, uploaded.json);

    const stolen = await photo("PUT", "/users/me/profile", { token: b.token, body: { ...body, fullName: "Photo Bravo", photoPublicId: ticket.publicId } });
    check("another user cannot claim A's uploaded photo (400)", stolen.status === 400, stolen.json);

    const ghost = await photo("PUT", "/users/me/profile", { token: a.token, body: { ...body, photoPublicId: `smoke/avatars/${a.id}/${"b".repeat(24)}` } });
    check("a photo that was never uploaded is rejected (400)", ghost.status === 400, ghost.json);

    const saved = await photo("PUT", "/users/me/profile", { token: a.token, body: { ...body, photoPublicId: ticket.publicId } });
    const firstUrl = saved.json?.data?.user?.avatarUrl;
    check("setup with the uploaded photo succeeds (200)", saved.status === 200, saved.json);
    check("the stored URL is the one Cloudinary reported", typeof firstUrl === "string" && firstUrl.endsWith(`${ticket.publicId}.png`));
    check("profile is complete", saved.json?.data?.user?.profileComplete === true);
    check("uploading a photo clears the built-in avatar", saved.json?.data?.user?.avatarPreset === null);

    // Replacing the photo, with a failed attempt first.
    const failedReplace = await photo("PUT", "/users/me/profile", { token: a.token, body: { ...body, photoPublicId: "not-mine/xyz" } });
    const afterFail = (await photo("GET", "/auth/me", { token: a.token })).json?.data?.user;
    check("a failed replacement is rejected and keeps the old photo", failedReplace.status === 400 && afterFail?.avatarUrl === firstUrl);

    const ticket2 = (await photo("POST", "/users/me/photo-upload", { token: a.token })).json?.data;
    check("each ticket gets a fresh public_id", ticket2?.publicId && ticket2.publicId !== ticket.publicId);
    await uploadWithTicket(ticket2, { name: "new.webp", bytes: 1200 });
    const replaced = await photo("PUT", "/users/me/profile", { token: a.token, body: { ...body, photoPublicId: ticket2.publicId } });
    check("replacing the photo succeeds (200)", replaced.status === 200 && replaced.json?.data?.user?.avatarUrl?.endsWith(`${ticket2.publicId}.webp`));
    check("the previous photo is deleted from Cloudinary", await waitFor(() => fake.destroyed.includes(ticket.publicId)));
    check("the new photo is kept", fake.assets.has(ticket2.publicId));

    const editNoPhoto = await photo("PUT", "/users/me/profile", { token: a.token, body: { ...body, fullName: "Photo Alpha Edited" } });
    check("editing other fields keeps the current photo", editNoPhoto.json?.data?.user?.avatarUrl === replaced.json?.data?.user?.avatarUrl);

    const ticket3 = (await photo("POST", "/users/me/photo-upload", { token: a.token })).json?.data;
    await uploadWithTicket(ticket3, { name: "huge.jpg", bytes: maxBytes + 1 });
    const tooBig = await photo("PUT", "/users/me/profile", { token: a.token, body: { ...body, photoPublicId: ticket3.publicId } });
    check("an over-size photo is rejected (400)", tooBig.status === 400, tooBig.json);
    check("...and removed from Cloudinary rather than orphaned", await waitFor(() => fake.destroyed.includes(ticket3.publicId)));
    const stillOld = (await photo("GET", "/auth/me", { token: a.token })).json?.data?.user;
    check("...and the profile keeps its valid photo", stillOld?.avatarUrl === replaced.json?.data?.user?.avatarUrl);

    // Switching from the photo to a built-in avatar: the photo goes, and so does the asset.
    const toPreset = await photo("PUT", "/users/me/profile", { token: a.token, body: { ...body, avatarPreset: "MALE" } });
    check("choosing a built-in avatar clears the photo", toPreset.json?.data?.user?.avatarUrl === null && toPreset.json?.data?.user?.avatarPreset === "MALE", toPreset.json);
    check("...and its Cloudinary asset is deleted", await waitFor(() => fake.destroyed.includes(ticket2.publicId)));

    const toInitials = await photo("PUT", "/users/me/profile", { token: a.token, body: { ...body, avatarPreset: null } });
    check("clearing the built-in avatar leaves initials", toInitials.json?.data?.user?.avatarPreset === null && toInitials.json?.data?.user?.avatarUrl === null);

    const noTokenTicket = await photo("POST", "/users/me/photo-upload");
    check("tickets require a token (401)", noTokenTicket.status === 401);
  } finally {
    api.kill();
    fake.close();
  }
}

async function run() {
  console.log("Profile smoke test");
  const db = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await db.connect();
  try {
    await partA(db);
    await partB();
  } finally {
    await db.end();
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  console.log("Run `npm run db:clean-test` to remove the accounts this created.");
  process.exit(failed === 0 ? 0 : 1);
}

run().catch((error) => {
  console.error("\nProfile smoke test crashed:", error);
  process.exit(1);
});
