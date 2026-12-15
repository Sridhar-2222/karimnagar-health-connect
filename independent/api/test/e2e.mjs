// End-to-end test of hj-api: every one of the 31 server functions runs against a
// real PostgreSQL (schema "hj") through PostgREST, the same way Supabase serves it.
//   deno run --allow-net --allow-env --allow-read independent/api/test/e2e.mjs
// Needs PostgREST on 127.0.0.1:3000 serving schema hj (see .github/workflows).
// Nothing here touches a real project: the WhatsApp bot and file storage are
// answered by this file, and any other outside address fails the test.
import http from "node:http";
import { Buffer } from "node:buffer";

const isDeno = typeof Deno !== "undefined";
const setEnv = (name, value) => (isDeno ? Deno.env.set(name, value) : (process.env[name] = value));
const getEnv = (name) => (isDeno ? Deno.env.get(name) : process.env[name]);

const POSTGREST = getEnv("HJ_TEST_POSTGREST") ?? "http://127.0.0.1:3000";
const JWT_SECRET = getEnv("HJ_TEST_JWT_SECRET") ?? "hj-ci-only-test-secret-0123456789abcdef";
const PROXY_PORT = 54329;
const BOT_HOST = "fsftbvchnifshndssowe.supabase.co";
const ADMIN_PIN = "ci-admin-pin";

// ---- a service_role token for the test PostgREST -------------------------------
const b64url = (bytes) => Buffer.from(bytes).toString("base64").replace(/=+$/, "").replaceAll("+", "-").replaceAll("/", "_");
async function signJwt(payload) {
  const head = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify(payload));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(JWT_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64url(new Uint8Array(signature))}`;
}
const serviceKey = await signJwt({ role: "service_role", iss: "hj-ci", exp: Math.floor(Date.now() / 1000) + 3600 });

// ---- a stand-in for the Supabase gateway ---------------------------------------
// /rest/v1 goes to PostgREST; /storage/v1 is answered here. Every request is
// checked against the safety rule: schema hj and hj- buckets only.
const violations = [];
const uploads = [];
const realFetch = globalThis.fetch.bind(globalThis);

const proxy = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks);
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PROXY_PORT}`);
  const send = (status, payload, headers = {}) => {
    res.writeHead(status, { "content-type": "application/json", ...headers });
    res.end(typeof payload === "string" ? payload : JSON.stringify(payload));
  };
  try {
    if (url.pathname.startsWith("/rest/v1/")) {
      const profile = req.headers["content-profile"] ?? req.headers["accept-profile"];
      if (profile !== "hj") violations.push(`database request outside schema hj: ${req.method} ${url.pathname} (${profile ?? "no schema"})`);
      const headers = {};
      for (const [name, value] of Object.entries(req.headers)) {
        if (["host", "connection", "content-length", "apikey"].includes(name)) continue;
        headers[name] = Array.isArray(value) ? value.join(",") : value;
      }
      const upstream = await realFetch(`${POSTGREST}${url.pathname.slice("/rest/v1".length)}${url.search}`, {
        method: req.method,
        headers,
        body: ["GET", "HEAD"].includes(req.method ?? "GET") ? undefined : body,
      });
      const text = Buffer.from(await upstream.arrayBuffer());
      const out = {};
      upstream.headers.forEach((value, name) => {
        if (!["content-length", "transfer-encoding", "connection", "content-encoding"].includes(name)) out[name] = value;
      });
      res.writeHead(upstream.status, out);
      res.end(req.method === "HEAD" ? undefined : text);
      return;
    }
    if (url.pathname.startsWith("/storage/v1/object/")) {
      const rest = url.pathname.slice("/storage/v1/object/".length);
      const signing = rest.startsWith("sign/");
      const [bucket, ...pathParts] = (signing ? rest.slice(5) : rest).split("/");
      if (!bucket.startsWith("hj-")) violations.push(`storage request outside hj- buckets: ${req.method} ${url.pathname}`);
      if (signing) {
        const { paths } = JSON.parse(body.toString("utf8"));
        return send(200, paths.map((path) => ({ error: null, path, signedURL: `/object/sign/${bucket}/${path}?token=test` })));
      }
      if (req.method === "POST") {
        uploads.push({ bucket, path: pathParts.join("/"), bytes: body.length });
        return send(200, { Key: `${bucket}/${pathParts.join("/")}`, Id: "test" });
      }
      if (req.method === "DELETE") return send(200, []);
    }
    violations.push(`unexpected gateway request: ${req.method} ${url.pathname}`);
    send(404, { message: "not found" });
  } catch (error) {
    send(500, { message: String(error) });
  }
});
await new Promise((resolve) => proxy.listen(PROXY_PORT, "127.0.0.1", resolve));

// ---- the WhatsApp bot, answered by the test ------------------------------------
const botLoginAnswers = new Map(); // login code -> answer of hj_claim_login
const botLinkAnswers = new Map(); // one-tap secret -> answer of hj_claim_link
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  if (url.hostname === "127.0.0.1") return realFetch(input, init);
  if (url.hostname === BOT_HOST && url.pathname.startsWith("/rest/v1/rpc/hj_claim_")) {
    const { p_code } = JSON.parse(String(init?.body ?? "{}"));
    const answers = url.pathname.endsWith("hj_claim_login") ? botLoginAnswers : botLinkAnswers;
    const answer = answers.get(p_code) ?? { ok: false, reason: url.pathname.endsWith("hj_claim_login") ? "not_yet" : "bad_code" };
    return new Response(JSON.stringify(answer), { status: 200, headers: { "content-type": "application/json" } });
  }
  violations.push(`outside address called: ${url.origin}${url.pathname}`);
  throw new Error(`test: outside address ${url.hostname} is not allowed`);
};

setEnv("SUPABASE_URL", `http://127.0.0.1:${PROXY_PORT}`);
setEnv("SUPABASE_SERVICE_ROLE_KEY", serviceKey);
setEnv("ADMIN_PIN", ADMIN_PIN);
setEnv("HJ_STRICT_JSON", "1");
setEnv("HJ_ALLOWED_ORIGINS", "https://allowed.example");

const { handle, functionNames } = await import("../bundle/hj-api.js");

// ---- helpers --------------------------------------------------------------------
const covered = new Set();
const log = [];
async function raw(fn, data, headers = {}) {
  const response = await handle(
    new Request("http://hj.test/", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify({ fn, data: data ?? null }),
    }),
  );
  return { status: response.status, body: await response.json(), headers: response.headers };
}
async function ok(fn, data) {
  const { status, body } = await raw(fn, data);
  if (status !== 200 || body.ok !== true) throw new Error(`${fn} should work, got ${status}: ${body?.error?.message}`);
  covered.add(fn);
  log.push(`ok       ${fn}`);
  return body.result;
}
async function refused(fn, data, expected) {
  const { status, body } = await raw(fn, data);
  if (body.ok !== false) throw new Error(`${fn} should be refused (${expected}) but worked`);
  if (!String(body.error?.message ?? "").includes(expected)) {
    throw new Error(`${fn} refused with "${body.error?.message}", expected "${expected}" (${status})`);
  }
  log.push(`refused  ${fn}: ${expected}`);
}
function check(condition, message) {
  if (!condition) throw new Error(`check failed: ${message}`);
}
async function db(pathAndQuery, init = {}) {
  const response = await realFetch(`${POSTGREST}${pathAndQuery}`, {
    ...init,
    headers: {
      authorization: `Bearer ${serviceKey}`,
      "accept-profile": "hj",
      "content-profile": "hj",
      "content-type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`test database call failed: ${response.status} ${text}`);
  return text ? JSON.parse(text) : null;
}
const key = (digit) => digit.repeat(64);
const indiaDay = (offsetDays) => new Date(Date.now() + (5.5 + 24 * offsetDays) * 3600 * 1000).toISOString().slice(0, 10);
const ROLE = "staff_nurse_female";

const employerKey = key("a");
const seekerOneKey = key("b");
const seekerTwoKey = key("c");
const strangerKey = key("d");

try {
  // ---- how the address behaves --------------------------------------------------
  const health = await handle(new Request("http://hj.test/"));
  const healthBody = await health.json();
  check(healthBody.result.functions === 31 && functionNames.length === 31, "31 server functions are loaded");
  const preflight = await handle(new Request("http://hj.test/", { method: "OPTIONS", headers: { origin: "https://allowed.example" } }));
  check(preflight.status === 204 && preflight.headers.get("access-control-allow-origin") === "https://allowed.example", "the app's own site may call");
  const foreign = await raw("getVapidConfig", null, { origin: "https://other.example" });
  check(foreign.status === 403, "another website is refused");
  const unknown = await raw("dropEverything", {});
  check(unknown.status === 404, "an unknown request is refused");

  // ---- before sign-in -------------------------------------------------------------
  const vapid = await ok("getVapidConfig");
  check(vapid.publicKey === null, "push is reported as not set up");
  check((await ok("getSessionMember", { deviceKey: employerKey })) === null, "a new phone has no member");
  await refused("createJob", { deviceKey: strangerKey, roleId: ROLE, postsCount: 1, salaryMin: 1, salaryMax: 2, shift: "day", experience: "", qualification: "", place: "Testpur" }, "verify with WhatsApp");

  // ---- employer signs in with a JOBS LOGIN code ----------------------------------
  const employerLogin = await ok("createWhatsAppLogin", { deviceKey: employerKey, role: "employer" });
  check(/^[A-Z0-9]{10}$/.test(employerLogin.code), "a 10-character login code is made");
  const waiting = await ok("checkWhatsAppLogin", { deviceKey: employerKey, code: employerLogin.code });
  check(waiting.ok === false && waiting.reason === "not_yet", "login waits until WhatsApp confirms");
  const wrongPhone = await ok("checkWhatsAppLogin", { deviceKey: strangerKey, code: employerLogin.code });
  check(wrongPhone.ok === false && wrongPhone.reason === "bad_code", "a code only works on the phone that asked for it");
  botLoginAnswers.set(employerLogin.code, { ok: true, phone: "919876500001", name: "Test Hospital" });
  const employerIn = await ok("checkWhatsAppLogin", { deviceKey: employerKey, code: employerLogin.code });
  check(employerIn.ok === true && employerIn.member.role === "employer", "employer is signed in");
  const employer = await ok("registerMember", { deviceKey: employerKey, role: "employer", name: "Test Hospital", employerType: "hospital", place: "Testpur" });
  check(employer.id === employerIn.member.id && employer.name === "Test Hospital", "employer profile is saved");

  // ---- seeker one signs in with the one-tap link ---------------------------------
  const oneTap = "ABCDEFGHJKMNPQRSTUVWXYZ2";
  const badLink = await ok("claimWhatsAppLink", { deviceKey: seekerOneKey, link: "22222222222222222222222Z" });
  check(badLink.ok === false, "an unknown one-tap link is refused");
  // The bot also hands over the seeker's WhatsApp profile, as it does for real one-tap links.
  botLinkAnswers.set(oneTap, {
    ok: true, phone: "919876500002", name: "Seeker One", role: "seeker",
    wa_profile: { code: "HJ-TEST-1", status: "verified", has_proof: true, profile: { name: "Seeker One", title: ROLE, qualification: "GNM", experience_years: 3, town: "Testpur", expected_salary: 18000 } },
  });
  const seekerOneIn = await ok("claimWhatsAppLink", { deviceKey: seekerOneKey, link: oneTap });
  check(seekerOneIn.ok === true && seekerOneIn.member.role === "seeker", "seeker one is signed in by one tap");
  const seekerOne = await ok("registerMember", { deviceKey: seekerOneKey, role: "seeker", name: "Seeker One", place: "Testpur", titles: [ROLE], qualification: "GNM", experienceYears: 3, expectedSalary: 18000, isAvailable: true });
  check(seekerOne.id === seekerOneIn.member.id, "seeker one profile is saved");
  const session = await ok("getSessionMember", { deviceKey: seekerOneKey });
  check(session?.id === seekerOne.id, "the phone remembers the member");

  // ---- seeker two signs in with a code --------------------------------------------
  const seekerTwoLogin = await ok("createWhatsAppLogin", { deviceKey: seekerTwoKey, role: "seeker" });
  botLoginAnswers.set(seekerTwoLogin.code, { ok: true, phone: "919876500003", name: "Seeker Two" });
  const seekerTwoIn = await ok("checkWhatsAppLogin", { deviceKey: seekerTwoKey, code: seekerTwoLogin.code });
  check(seekerTwoIn.ok === true, "seeker two is signed in");
  const seekerTwo = await ok("registerMember", { deviceKey: seekerTwoKey, role: "seeker", name: "Seeker Two", place: "Testpur", titles: [ROLE], qualification: "BSc Nursing", experienceYears: 1, expectedSalary: 15000, isAvailable: true });

  // ---- job posting, search and applications ---------------------------------------
  await refused("createJob", { deviceKey: seekerOneKey, roleId: ROLE, postsCount: 1, salaryMin: 1, salaryMax: 2, shift: "day", experience: "", qualification: "", place: "Testpur" }, "Only verified employers");
  await refused("createJob", { deviceKey: employerKey, roleId: ROLE, postsCount: 1, salaryMin: 20000, salaryMax: 10000, shift: "day", experience: "1 year", qualification: "GNM", place: "Testpur" }, "Maximum salary");
  const job = await ok("createJob", { deviceKey: employerKey, roleId: ROLE, postsCount: 2, salaryMin: 15000, salaryMax: 20000, shift: "day", experience: "1 year", qualification: "GNM", place: "Testpur", lastDate: indiaDay(20) });
  check(typeof job.jobId === "string" && typeof job.jobCode === "string", "the job gets an id and a code");
  const openForAll = await ok("listOpenJobs", {});
  check(openForAll.jobs.some((item) => item.id === job.jobId), "the job shows in the public list");
  const openForSeeker = await ok("listOpenJobs", { deviceKey: seekerOneKey, roleId: ROLE, place: "Testpur", sortBy: "nearest" });
  check(openForSeeker.jobs.some((item) => item.id === job.jobId), "the job shows in a filtered search");

  const applied = await ok("applyToJob", { deviceKey: seekerOneKey, jobId: job.jobId });
  check(applied.applied === true, "seeker one applied");
  const [applicationOne] = await db(`/applications?job_id=eq.${job.jobId}&seeker_id=eq.${seekerOne.id}&select=id,status`);
  check(applicationOne?.status === "applied", "the application is stored");
  const dashboard = await ok("getEmployerDashboard", { deviceKey: employerKey });
  check(JSON.stringify(dashboard).includes(applicationOne.id), "the employer dashboard shows the application");
  await refused("updateApplicationStatus", { deviceKey: seekerOneKey, applicationId: applicationOne.id, action: "shortlist" }, "Only the employer can shortlist");
  const shortlisted = await ok("updateApplicationStatus", { deviceKey: employerKey, applicationId: applicationOne.id, action: "shortlist" });
  check(shortlisted.status === "shortlisted", "the employer shortlisted the applicant");

  const found = await ok("searchAvailableSeekers", { deviceKey: employerKey, roleId: ROLE });
  check(found.hasOpenJob === true && found.candidates.some((item) => item.id === seekerTwo.id), "the employer finds an available candidate");
  const interest = await ok("sendCandidateInterest", { deviceKey: employerKey, jobId: job.jobId, seekerId: seekerTwo.id });
  check(interest.status === "interested", "interest is sent to the candidate");
  const [applicationTwo] = await db(`/applications?job_id=eq.${job.jobId}&seeker_id=eq.${seekerTwo.id}&select=id`);
  const accepted = await ok("updateApplicationStatus", { deviceKey: seekerTwoKey, applicationId: applicationTwo.id, action: "accept" });
  check(accepted.status === "shortlisted", "the candidate accepted the interest");

  const notAvailable = await ok("updateSeekerAvailability", { deviceKey: seekerOneKey, isAvailable: false, availableFrom: null });
  check(notAvailable.id === seekerOne.id, "availability is updated");
  const push = await ok("savePushSubscription", { deviceKey: seekerOneKey, endpoint: "https://push.example/subscription/1", p256dh: "p256dh-test-key-value", auth: "auth-test" });
  check(push.saved === true, "a push subscription is stored");

  // ---- employer and applicant chat ----------------------------------------------
  const chatSource = { sourceType: "application", sourceId: applicationOne.id };
  const emptyChat = await ok("listChat", { deviceKey: employerKey, ...chatSource });
  check(Array.isArray(emptyChat.messages) && emptyChat.readOnly === false, "the matched pair can chat");
  await refused("listChat", { deviceKey: seekerTwoKey, ...chatSource }, "Only the two matched members");
  await ok("sendChatMessage", { deviceKey: employerKey, ...chatSource, kind: "text", body: "Please come on Monday." });
  await ok("sendChatMessage", { deviceKey: seekerOneKey, ...chatSource, kind: "photo", media: { base64: "iVBORw0KGgo=", mimeType: "image/png" } });
  check(uploads.length === 1 && uploads[0].bucket === "hj-chat-media", "the photo went to the hj-chat-media bucket");
  const chat = await ok("listChat", { deviceKey: seekerOneKey, ...chatSource });
  check(chat.messages.length === 2, "both messages are in the chat");
  const blocked = await ok("setChatBlock", { deviceKey: seekerOneKey, ...chatSource, block: true });
  check(blocked.blockedByMe === true && blocked.readOnly === true, "a block makes the chat read-only");
  await refused("sendChatMessage", { deviceKey: employerKey, ...chatSource, kind: "text", body: "Hello?" }, "read-only");
  const unblocked = await ok("setChatBlock", { deviceKey: seekerOneKey, ...chatSource, block: false });
  check(unblocked.readOnly === false, "the block is lifted");
  const report = await ok("reportChat", { deviceKey: employerKey, ...chatSource, reason: "Test report", details: "Automated test." });
  check(report.ok === true, "a chat report is stored");

  // ---- urgent shifts ------------------------------------------------------------
  const today = await ok("updateAvailableToday", { deviceKey: seekerOneKey, on: true, titles: [ROLE], place: "Testpur" });
  check(today.on === true, "seeker one is available today");
  const shift = await ok("createUrgentShift", { deviceKey: employerKey, roleId: ROLE, shiftDate: indiaDay(1), startTime: "09:00", endTime: "17:00", payPerShift: 1200, neededCount: 1, place: "Testpur", note: "Ward duty" });
  check(typeof shift.shiftId === "string" && typeof shift.urgentCode === "string", "the urgent shift gets an id and a code");
  const shiftsForSeeker = await ok("listUrgentShifts", { deviceKey: seekerOneKey });
  check(JSON.stringify(shiftsForSeeker.shifts).includes(shift.shiftId), "the seeker sees the urgent shift");
  const firstAccept = await ok("acceptUrgentShift", { deviceKey: seekerOneKey, shiftId: shift.shiftId });
  check(firstAccept.accepted === true, "the first seeker gets the slot");
  await refused("acceptUrgentShift", { deviceKey: seekerTwoKey, shiftId: shift.shiftId }, "no longer open");
  const urgentChat = await ok("listChat", { deviceKey: employerKey, sourceType: "urgent", sourceId: firstAccept.assignmentId });
  check(Array.isArray(urgentChat.messages), "the urgent pair has a chat");
  const cancelled = await ok("cancelUrgentAssignment", { deviceKey: employerKey, assignmentId: firstAccept.assignmentId });
  check(cancelled.ok === true, "the employer cancelled the accepted person");
  const secondAccept = await ok("acceptUrgentShift", { deviceKey: seekerTwoKey, shiftId: shift.shiftId });
  check(secondAccept.accepted === true, "the freed slot goes to the next seeker");
  const shiftsForEmployer = await ok("listUrgentShifts", { deviceKey: employerKey });
  check(JSON.stringify(shiftsForEmployer.shifts).includes(shift.shiftId), "the employer sees the urgent shift");
  await refused("rateUrgentShift", { deviceKey: employerKey, assignmentId: secondAccept.assignmentId, rating: 5 }, "after the shift ends");
  // The shift is moved into the past in the test database so that rating opens.
  await db(`/urgent_shifts?id=eq.${shift.shiftId}`, { method: "PATCH", body: JSON.stringify({ shift_date: indiaDay(-2) }) });
  check((await ok("rateUrgentShift", { deviceKey: employerKey, assignmentId: secondAccept.assignmentId, rating: 5 })).ok === true, "the employer rated the seeker");
  check((await ok("rateUrgentShift", { deviceKey: seekerTwoKey, assignmentId: secondAccept.assignmentId, rating: 4 })).ok === true, "the seeker rated the employer");
  await refused("rateUrgentShift", { deviceKey: employerKey, assignmentId: secondAccept.assignmentId, rating: 1 }, "already rated");
  const secondShift = await ok("createUrgentShift", { deviceKey: employerKey, roleId: ROLE, shiftDate: indiaDay(2), startTime: "20:00", endTime: "06:00", payPerShift: 1500, neededCount: 2, place: "Testpur", note: "" });
  const closed = await ok("updateUrgentShiftStatus", { deviceKey: employerKey, shiftId: secondShift.shiftId, status: "closed" });
  check(closed.status === "closed", "the employer closed an urgent shift");

  // ---- job closes; owner's admin screens -----------------------------------------
  check((await ok("updateJobStatus", { deviceKey: employerKey, jobId: job.jobId, status: "filled" })).ok === true, "the employer marked the job filled");
  const afterClose = await ok("listOpenJobs", {});
  check(!afterClose.jobs.some((item) => item.id === job.jobId), "a filled job leaves the public list");

  const wrongPin = await ok("getAdminDashboard", { pin: "not-the-pin" });
  check(wrongPin.configured === true && wrongPin.authorized === false && wrongPin.data === null, "a wrong admin PIN shows nothing");
  const admin = await ok("getAdminDashboard", { pin: ADMIN_PIN });
  check(admin.authorized === true && admin.data !== null, "the admin PIN opens the dashboard");
  const adminChat = await ok("getAdminChat", { pin: ADMIN_PIN, ...chatSource });
  check(adminChat.messages.length === 2, "the admin can review a reported chat");
  await ok("getAdminExtras", { pin: ADMIN_PIN });
  await ok("setWhatsAppProofOverride", { pin: ADMIN_PIN, memberId: seekerOne.id, approved: true });
  const [overridden] = await db(`/members?id=eq.${seekerOne.id}&select=wa_proof_override`);
  check(overridden?.wa_proof_override === true, "the proof override is stored");
  const [carried] = await db(`/members?id=eq.${seekerOne.id}&select=wa_code,wa_proof_status`);
  check(carried?.wa_code === "HJ-TEST-1" && carried?.wa_proof_status === "verified", "the WhatsApp profile came across with the one-tap sign-in");

  // ---- nothing was missed, nothing went outside ----------------------------------
  const missed = functionNames.filter((name) => !covered.has(name));
  check(missed.length === 0, `every server function ran (missed: ${missed.join(", ")})`);
  check(violations.length === 0, `no request left schema hj / hj- buckets (${violations.join("; ")})`);

  console.log(log.join("\n"));
  console.log(`\nhj-api end-to-end: all ${covered.size} server functions passed; ${uploads.length} file upload(s); 0 requests outside schema hj.`);
} catch (error) {
  console.log(log.join("\n"));
  console.error(`\nFAILED: ${error instanceof Error ? error.message : String(error)}`);
  if (violations.length > 0) console.error(`violations: ${violations.join("; ")}`);
  proxy.close();
  if (isDeno) Deno.exit(1);
  process.exit(1);
}
proxy.close();
if (isDeno) Deno.exit(0);
process.exit(0);
