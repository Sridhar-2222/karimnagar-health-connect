import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  buildMemberCodeBase,
  getJobRole,
  getPlaceDistanceKm,
  isValidIndianPhone,
  normalizePhone,
  type AdminDashboardData,
  type ApplicantRow,
  type AvailableCandidate,
  type JobListing,
  type JobShift,
  type JobStatus,
  type MemberProfile,
} from "./domain";

const deviceKeySchema = z.string().regex(/^[0-9a-f]{64}$/i, "Invalid device key");

function mapMemberRow(row: {
  id: string;
  role: string;
  member_code: string;
  name: string;
  phone: string;
  place: string;
  titles: string[];
  qualification: string;
  experience_years: number;
  expected_salary: number | null;
  available_from: string | null;
  is_available: boolean;
  created_at: string;
}): MemberProfile {
  return {
    id: row.id,
    role: row.role === "employer" ? "employer" : "seeker",
    memberCode: row.member_code,
    name: row.name,
    phone: row.phone,
    place: row.place,
    titles: row.titles ?? [],
    qualification: row.qualification ?? "",
    experienceYears: row.experience_years ?? 0,
    expectedSalary: row.expected_salary ?? null,
    availableFrom: row.available_from ?? null,
    isAvailable: Boolean(row.is_available),
    createdAt: row.created_at,
  };
}

export const getVapidConfig = createServerFn({ method: "GET" }).handler(async () => {
  const publicKey = process.env["VAPID_PUBLIC_KEY"]?.trim() || null;
  const hasPrivate = Boolean(process.env["VAPID_PRIVATE_KEY"]?.trim());
  return { publicKey: publicKey && hasPrivate ? publicKey : null };
});

export const getSessionMember = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ deviceKey: deviceKeySchema }).parse(input))
  .handler(async ({ data }): Promise<MemberProfile | null> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sha256Hex } = await import("./web-push.server");
    const hash = await sha256Hex(data.deviceKey);
    const { data: row, error } = await supabaseAdmin
      .from("members")
      .select("id, role, member_code, name, phone, place, titles, qualification, experience_years, expected_salary, available_from, is_available, created_at")
      .eq("device_key_hash", hash)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return row ? mapMemberRow(row) : null;
  });

const registerSchema = z.object({
  deviceKey: deviceKeySchema,
  role: z.enum(["employer", "seeker"]),
  name: z.string().trim().min(2, "Enter a valid name").max(100),
  phone: z.string().trim().min(10, "Enter a valid 10-digit phone number").max(16),
  place: z.string().trim().min(2, "Enter a village or town in Karimnagar").max(80),
  titles: z.array(z.string()).max(10).optional(),
  qualification: z.string().trim().max(120).optional(),
  experienceYears: z.number().int().min(0).max(60).optional(),
  expectedSalary: z.number().int().min(0).max(500000).nullable().optional(),
  availableFrom: z.string().nullable().optional(),
  isAvailable: z.boolean().optional(),
});

export const registerMember = createServerFn({ method: "POST" })
  .inputValidator((input) => registerSchema.parse(input))
  .handler(async ({ data }): Promise<MemberProfile> => {
    if (!isValidIndianPhone(data.phone)) {
      throw new Error("Please enter a valid 10-digit Indian mobile number.");
    }
    const phone = normalizePhone(data.phone);
    const titles = data.role === "seeker" ? (data.titles ?? []).filter(Boolean) : [];
    if (data.role === "seeker" && titles.length === 0) {
      throw new Error("Please select at least one job title.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sha256Hex } = await import("./web-push.server");
    const deviceKeyHash = await sha256Hex(data.deviceKey);

    const { data: existingDevice } = await supabaseAdmin
      .from("members")
      .select("id, member_code, role")
      .eq("device_key_hash", deviceKeyHash)
      .maybeSingle();

    const availableFrom =
      data.availableFrom && /^\d{4}-\d{2}-\d{2}$/.test(data.availableFrom) ? data.availableFrom : null;

    if (existingDevice) {
      const { data: updated, error } = await supabaseAdmin
        .from("members")
        .update({
          role: data.role,
          name: data.name,
          phone,
          place: data.place,
          titles,
          qualification: data.qualification ?? "",
          experience_years: data.experienceYears ?? 0,
          expected_salary: data.expectedSalary ?? null,
          available_from: availableFrom,
          is_available: data.role === "seeker" ? Boolean(data.isAvailable) : false,
        })
        .eq("id", existingDevice.id)
        .select("id, role, member_code, name, phone, place, titles, qualification, experience_years, expected_salary, available_from, is_available, created_at")
        .single();
      if (error) {
        if (error.code === "23505") throw new Error("This phone number is already registered on another phone.");
        throw new Error(error.message);
      }
      return mapMemberRow(updated);
    }

    const baseCode = buildMemberCodeBase(data.role, data.name, titles);
    let memberCode = baseCode;
    for (let attempt = 0; attempt < 25; attempt++) {
      const candidate = attempt === 0 ? baseCode : `${baseCode}${attempt + 1}`;
      const { data: taken } = await supabaseAdmin
        .from("members")
        .select("id")
        .eq("member_code", candidate)
        .maybeSingle();
      if (!taken) {
        memberCode = candidate;
        break;
      }
    }

    const { data: created, error } = await supabaseAdmin
      .from("members")
      .insert({
        role: data.role,
        member_code: memberCode,
        name: data.name,
        phone,
        device_key_hash: deviceKeyHash,
        place: data.place,
        titles,
        qualification: data.qualification ?? "",
        experience_years: data.experienceYears ?? 0,
        expected_salary: data.expectedSalary ?? null,
        available_from: availableFrom,
        is_available: data.role === "seeker" ? Boolean(data.isAvailable) : false,
      })
      .select("id, role, member_code, name, phone, place, titles, qualification, experience_years, expected_salary, available_from, is_available, created_at")
      .single();

    if (error) {
      if (error.code === "23505") throw new Error("This phone number is already registered on another phone.");
      throw new Error(error.message);
    }
    return mapMemberRow(created);
  });

export const updateSeekerAvailability = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        deviceKey: deviceKeySchema,
        isAvailable: z.boolean(),
        availableFrom: z.string().nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<MemberProfile> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sha256Hex } = await import("./web-push.server");
    const hash = await sha256Hex(data.deviceKey);
    const { data: member } = await supabaseAdmin
      .from("members")
      .select("id, role")
      .eq("device_key_hash", hash)
      .maybeSingle();
    if (!member || member.role !== "seeker") {
      throw new Error("Only registered job seekers can update availability.");
    }
    const patch: { is_available: boolean; available_from?: string | null } = {
      is_available: data.isAvailable,
    };
    if (data.availableFrom !== undefined) {
      patch.available_from =
        data.availableFrom && /^\d{4}-\d{2}-\d{2}$/.test(data.availableFrom) ? data.availableFrom : null;
    }
    const { data: updated, error } = await supabaseAdmin
      .from("members")
      .update(patch)
      .eq("id", member.id)
      .select("id, role, member_code, name, phone, place, titles, qualification, experience_years, expected_salary, available_from, is_available, created_at")
      .single();
    if (error) throw new Error(error.message);
    return mapMemberRow(updated);
  });

export const listOpenJobs = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        deviceKey: z.string().optional(),
        roleId: z.string().optional(),
        place: z.string().optional(),
        sortBy: z.enum(["newest", "nearest"]).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<{ jobs: JobListing[]; canSeeEmployerPhone: boolean }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sha256Hex } = await import("./web-push.server");

    let caller: { id: string; role: string; place: string } | null = null;
    if (data.deviceKey && /^[0-9a-f]{64}$/i.test(data.deviceKey)) {
      const hash = await sha256Hex(data.deviceKey);
      const { data: m } = await supabaseAdmin
        .from("members")
        .select("id, role, place")
        .eq("device_key_hash", hash)
        .maybeSingle();
      if (m) caller = m;
    }

    const canSeeEmployerPhone = caller?.role === "seeker";

    let query = supabaseAdmin
      .from("jobs")
      .select("id, employer_id, role_id, custom_title, posts_count, salary_min, salary_max, shift, experience, qualification, place, last_date, status, created_at, employer:members!jobs_employer_id_fkey(name, phone)")
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(100);

    if (data.roleId && data.roleId !== "all") {
      query = query.eq("role_id", data.roleId);
    }

    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);

    let appliedJobIds = new Set<string>();
    if (caller?.role === "seeker" && rows && rows.length > 0) {
      const { data: apps } = await supabaseAdmin
        .from("applications")
        .select("job_id")
        .eq("seeker_id", caller.id)
        .in("job_id", rows.map((r) => r.id));
      appliedJobIds = new Set((apps ?? []).map((a) => a.job_id));
    }

    const placeFilter = data.place?.trim().toLowerCase() ?? "";
    let list: JobListing[] = (rows ?? []).map((row) => {
      const emp = Array.isArray(row.employer) ? row.employer[0] : row.employer;
      const showPhone = canSeeEmployerPhone || caller?.id === row.employer_id;
      return {
        id: row.id,
        employerId: row.employer_id,
        employerName: emp?.name ?? "Hospital",
        employerPhone: showPhone ? (emp?.phone ?? null) : null,
        roleId: row.role_id,
        customTitle: row.custom_title,
        postsCount: row.posts_count,
        salaryMin: row.salary_min,
        salaryMax: row.salary_max,
        shift: row.shift as JobShift,
        experience: row.experience,
        qualification: row.qualification,
        place: row.place,
        lastDate: row.last_date,
        status: row.status as JobStatus,
        createdAt: row.created_at,
        appliedByMe: appliedJobIds.has(row.id),
      };
    });

    if (placeFilter) {
      list = list.filter((j) => j.place.toLowerCase().includes(placeFilter));
    }

    const referencePlace = data.place?.trim() || caller?.place || "Karimnagar Town";
    if (data.sortBy === "nearest") {
      list.sort((a, b) => {
        const da = getPlaceDistanceKm(a.place, referencePlace);
        const db = getPlaceDistanceKm(b.place, referencePlace);
        if (da !== db) return da - db;
        return b.createdAt.localeCompare(a.createdAt);
      });
    }

    return { jobs: list, canSeeEmployerPhone };
  });

export const applyToJob = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ deviceKey: deviceKeySchema, jobId: z.string().uuid() }).parse(input))
  .handler(async ({ data }): Promise<{ applied: boolean; pushSent: number }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sha256Hex, sendWebPush } = await import("./web-push.server");
    const hash = await sha256Hex(data.deviceKey);

    const { data: seeker } = await supabaseAdmin
      .from("members")
      .select("id, role, name, place")
      .eq("device_key_hash", hash)
      .maybeSingle();
    if (!seeker || seeker.role !== "seeker") {
      throw new Error("Please join as a job seeker before applying.");
    }

    const { data: job } = await supabaseAdmin
      .from("jobs")
      .select("id, employer_id, role_id, place, status")
      .eq("id", data.jobId)
      .maybeSingle();
    if (!job || job.status !== "open") {
      throw new Error("This job is no longer open.");
    }

    const { error } = await supabaseAdmin
      .from("applications")
      .upsert({ job_id: job.id, seeker_id: seeker.id }, { onConflict: "job_id,seeker_id" });
    if (error) throw new Error(error.message);

    let pushSent = 0;
    const { data: subs } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("member_id", job.employer_id)
      .eq("enabled", true);

    const roleInfo = getJobRole(job.role_id);
    for (const sub of subs ?? []) {
      const res = await sendWebPush(sub, {
        title: "🙋 New applicant · కొత్త దరఖాస్తు",
        body: `${seeker.name} (${seeker.place}) applied for ${roleInfo.nameEn}`,
        url: "/employer",
      });
      if (res.ok) pushSent++;
      if (res.gone) {
        await supabaseAdmin.from("push_subscriptions").delete().eq("id", sub.id);
      }
    }
    return { applied: true, pushSent };
  });

const createJobSchema = z.object({
  deviceKey: deviceKeySchema,
  roleId: z.string().min(1),
  customTitle: z.string().trim().max(80).optional(),
  postsCount: z.number().int().min(1).max(200),
  salaryMin: z.number().int().min(0).max(1000000),
  salaryMax: z.number().int().min(0).max(1000000),
  shift: z.enum(["day", "night", "rotating"]),
  experience: z.string().trim().max(80),
  qualification: z.string().trim().max(120),
  place: z.string().trim().min(2).max(80),
  lastDate: z.string().nullable().optional(),
});

export const createJob = createServerFn({ method: "POST" })
  .inputValidator((input) => createJobSchema.parse(input))
  .handler(async ({ data }): Promise<{ jobId: string; notifiedSeekers: number }> => {
    if (data.salaryMax < data.salaryMin) {
      throw new Error("Maximum salary must be at least the minimum salary.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sha256Hex, sendWebPush } = await import("./web-push.server");
    const hash = await sha256Hex(data.deviceKey);

    const { data: employer } = await supabaseAdmin
      .from("members")
      .select("id, role, name")
      .eq("device_key_hash", hash)
      .maybeSingle();
    if (!employer || employer.role !== "employer") {
      throw new Error("Only registered hospitals, clinics, or pharmacies can post jobs.");
    }

    const lastDate = data.lastDate && /^\d{4}-\d{2}-\d{2}$/.test(data.lastDate) ? data.lastDate : null;

    const { data: created, error } = await supabaseAdmin
      .from("jobs")
      .insert({
        employer_id: employer.id,
        role_id: data.roleId,
        custom_title: data.customTitle ?? "",
        posts_count: data.postsCount,
        salary_min: data.salaryMin,
        salary_max: data.salaryMax,
        shift: data.shift,
        experience: data.experience,
        qualification: data.qualification,
        place: data.place,
        last_date: lastDate,
        status: "open",
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    let notifiedSeekers = 0;
    const { data: matchingSeekers } = await supabaseAdmin
      .from("members")
      .select("id")
      .eq("role", "seeker")
      .contains("titles", [data.roleId])
      .limit(200);

    const seekerIds = (matchingSeekers ?? []).map((s) => s.id);
    if (seekerIds.length > 0) {
      const { data: subs } = await supabaseAdmin
        .from("push_subscriptions")
        .select("id, endpoint, p256dh, auth")
        .in("member_id", seekerIds)
        .eq("enabled", true);

      const roleInfo = getJobRole(data.roleId);
      const titleLabel = data.customTitle?.trim() || roleInfo.nameEn;
      for (const sub of subs ?? []) {
        const res = await sendWebPush(sub, {
          title: `🏥 New job for ${titleLabel} near ${data.place}`,
          body: `${employer.name} · ₹${data.salaryMin.toLocaleString("en-IN")}–₹${data.salaryMax.toLocaleString("en-IN")}/mo`,
          url: `/jobs?role=${encodeURIComponent(data.roleId)}`,
        });
        if (res.ok) notifiedSeekers++;
        if (res.gone) {
          await supabaseAdmin.from("push_subscriptions").delete().eq("id", sub.id);
        }
      }
    }

    return { jobId: created.id, notifiedSeekers };
  });

export const updateJobStatus = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        deviceKey: deviceKeySchema,
        jobId: z.string().uuid(),
        status: z.enum(["open", "filled", "closed"]),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sha256Hex } = await import("./web-push.server");
    const hash = await sha256Hex(data.deviceKey);

    const { data: employer } = await supabaseAdmin
      .from("members")
      .select("id, role")
      .eq("device_key_hash", hash)
      .maybeSingle();
    if (!employer || employer.role !== "employer") {
      throw new Error("Unauthorized");
    }

    const { error } = await supabaseAdmin
      .from("jobs")
      .update({ status: data.status })
      .eq("id", data.jobId)
      .eq("employer_id", employer.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getEmployerDashboard = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ deviceKey: deviceKeySchema }).parse(input))
  .handler(
    async ({
      data,
    }): Promise<{
      hasOpenJob: boolean;
      jobs: JobListing[];
      applicantsByJob: Record<string, ApplicantRow[]>;
    }> => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { sha256Hex } = await import("./web-push.server");
      const hash = await sha256Hex(data.deviceKey);

      const { data: employer } = await supabaseAdmin
        .from("members")
        .select("id, role, name, phone")
        .eq("device_key_hash", hash)
        .maybeSingle();
      if (!employer || employer.role !== "employer") {
        throw new Error("Only registered employers can view this dashboard.");
      }

      const { data: jobRows, error } = await supabaseAdmin
        .from("jobs")
        .select("id, employer_id, role_id, custom_title, posts_count, salary_min, salary_max, shift, experience, qualification, place, last_date, status, created_at")
        .eq("employer_id", employer.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw new Error(error.message);

      const hasOpenJob = (jobRows ?? []).some((j) => j.status === "open");
      const jobIds = (jobRows ?? []).map((j) => j.id);
      const applicantsByJob: Record<string, ApplicantRow[]> = {};

      if (jobIds.length > 0) {
        const { data: appRows, error: appErr } = await supabaseAdmin
          .from("applications")
          .select("id, job_id, created_at, seeker:members!applications_seeker_id_fkey(id, name, member_code, titles, experience_years, qualification, place, expected_salary, phone)")
          .in("job_id", jobIds)
          .order("created_at", { ascending: false })
          .limit(300);
        if (appErr) throw new Error(appErr.message);

        for (const app of appRows ?? []) {
          const s = Array.isArray(app.seeker) ? app.seeker[0] : app.seeker;
          if (!s) continue;
          const bucket = applicantsByJob[app.job_id] ?? [];
          bucket.push({
            applicationId: app.id,
            appliedAt: app.created_at,
            seekerId: s.id,
            name: s.name,
            memberCode: s.member_code,
            titles: s.titles ?? [],
            experienceYears: s.experience_years ?? 0,
            qualification: s.qualification ?? "",
            place: s.place,
            expectedSalary: s.expected_salary ?? null,
            // Privacy rule: seeker phone visible ONLY when employer has an open job
            phone: hasOpenJob ? s.phone : null,
          });
          applicantsByJob[app.job_id] = bucket;
        }
      }

      const jobs: JobListing[] = (jobRows ?? []).map((row) => ({
        id: row.id,
        employerId: row.employer_id,
        employerName: employer.name,
        employerPhone: employer.phone,
        roleId: row.role_id,
        customTitle: row.custom_title,
        postsCount: row.posts_count,
        salaryMin: row.salary_min,
        salaryMax: row.salary_max,
        shift: row.shift as JobShift,
        experience: row.experience,
        qualification: row.qualification,
        place: row.place,
        lastDate: row.last_date,
        status: row.status as JobStatus,
        createdAt: row.created_at,
        applicantCount: (applicantsByJob[row.id] ?? []).length,
      }));

      return { hasOpenJob, jobs, applicantsByJob };
    },
  );

export const searchAvailableSeekers = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        deviceKey: deviceKeySchema,
        roleId: z.string().optional(),
        place: z.string().optional(),
      })
      .parse(input),
  )
  .handler(
    async ({ data }): Promise<{ hasOpenJob: boolean; candidates: AvailableCandidate[] }> => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { sha256Hex } = await import("./web-push.server");
      const hash = await sha256Hex(data.deviceKey);

      const { data: employer } = await supabaseAdmin
        .from("members")
        .select("id, role")
        .eq("device_key_hash", hash)
        .maybeSingle();
      if (!employer || employer.role !== "employer") {
        throw new Error("Only registered employers can search available staff.");
      }

      const { count: openCount } = await supabaseAdmin
        .from("jobs")
        .select("id", { count: "exact", head: true })
        .eq("employer_id", employer.id)
        .eq("status", "open");
      const hasOpenJob = (openCount ?? 0) > 0;

      let query = supabaseAdmin
        .from("members")
        .select("id, member_code, name, titles, qualification, experience_years, place, expected_salary, available_from, phone")
        .eq("role", "seeker")
        .eq("is_available", true)
        .order("updated_at", { ascending: false })
        .limit(60);

      if (data.roleId && data.roleId !== "all") {
        query = query.contains("titles", [data.roleId]);
      }

      const { data: rows, error } = await query;
      if (error) throw new Error(error.message);

      const placeFilter = data.place?.trim().toLowerCase() ?? "";
      const candidates: AvailableCandidate[] = (rows ?? [])
        .filter((r) => (!placeFilter ? true : r.place.toLowerCase().includes(placeFilter)))
        .map((r) => ({
          id: r.id,
          memberCode: r.member_code,
          name: r.name,
          titles: r.titles ?? [],
          qualification: r.qualification ?? "",
          experienceYears: r.experience_years ?? 0,
          place: r.place,
          expectedSalary: r.expected_salary ?? null,
          availableFrom: r.available_from ?? null,
          // Privacy rule: seeker phone numbers visible ONLY to employers with an open job
          phone: hasOpenJob ? r.phone : null,
        }));

      return { hasOpenJob, candidates };
    },
  );

export const savePushSubscription = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        deviceKey: deviceKeySchema,
        endpoint: z.string().url(),
        p256dh: z.string().min(10),
        auth: z.string().min(6),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<{ saved: boolean }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sha256Hex } = await import("./web-push.server");
    const hash = await sha256Hex(data.deviceKey);

    const { data: member } = await supabaseAdmin
      .from("members")
      .select("id")
      .eq("device_key_hash", hash)
      .maybeSingle();
    if (!member) throw new Error("Please join first before enabling alerts.");

    const { error } = await supabaseAdmin.from("push_subscriptions").upsert(
      {
        member_id: member.id,
        endpoint: data.endpoint,
        p256dh: data.p256dh,
        auth: data.auth,
        enabled: true,
      },
      { onConflict: "endpoint" },
    );
    if (error) throw new Error(error.message);
    return { saved: true };
  });

export const getAdminDashboard = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ pin: z.string().trim().min(1).max(64) }).parse(input))
  .handler(
    async ({
      data,
    }): Promise<{ configured: boolean; authorized: boolean; data: AdminDashboardData | null }> => {
      const expectedPin = process.env["ADMIN_PIN"]?.trim();
      if (!expectedPin) {
        return { configured: false, authorized: false, data: null };
      }
      const { timingSafeEqual } = await import("./web-push.server");
      if (!timingSafeEqual(data.pin, expectedPin)) {
        return { configured: true, authorized: false, data: null };
      }

      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const [
        totalMembersRes,
        employersRes,
        seekersRes,
        availableRes,
        openJobsRes,
        closedJobsRes,
        appsRes,
        pushRes,
        jobsRes,
        membersRes,
      ] = await Promise.all([
        supabaseAdmin.from("members").select("id", { count: "exact", head: true }),
        supabaseAdmin.from("members").select("id", { count: "exact", head: true }).eq("role", "employer"),
        supabaseAdmin.from("members").select("id", { count: "exact", head: true }).eq("role", "seeker"),
        supabaseAdmin
          .from("members")
          .select("id", { count: "exact", head: true })
          .eq("role", "seeker")
          .eq("is_available", true),
        supabaseAdmin.from("jobs").select("id", { count: "exact", head: true }).eq("status", "open"),
        supabaseAdmin.from("jobs").select("id", { count: "exact", head: true }).neq("status", "open"),
        supabaseAdmin.from("applications").select("id", { count: "exact", head: true }),
        supabaseAdmin.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("enabled", true),
        supabaseAdmin
          .from("jobs")
          .select("id, employer_id, role_id, custom_title, posts_count, salary_min, salary_max, shift, experience, qualification, place, last_date, status, created_at, employer:members!jobs_employer_id_fkey(name, phone), applications(count)")
          .order("created_at", { ascending: false })
          .limit(200),
        supabaseAdmin
          .from("members")
          .select("id, role, member_code, name, phone, place, titles, qualification, experience_years, expected_salary, available_from, is_available, created_at")
          .order("created_at", { ascending: false })
          .limit(300),
      ]);

      const jobs = (jobsRes.data ?? []).map((row) => {
        const emp = Array.isArray(row.employer) ? row.employer[0] : row.employer;
        const appCountArr = Array.isArray(row.applications) ? row.applications : [];
        const firstCount = appCountArr[0] as { count?: number } | undefined;
        return {
          id: row.id,
          employerId: row.employer_id,
          employerName: emp?.name ?? "Hospital",
          employerPhone: emp?.phone ?? null,
          roleId: row.role_id,
          customTitle: row.custom_title,
          postsCount: row.posts_count,
          salaryMin: row.salary_min,
          salaryMax: row.salary_max,
          shift: row.shift as JobShift,
          experience: row.experience,
          qualification: row.qualification,
          place: row.place,
          lastDate: row.last_date,
          status: row.status as JobStatus,
          createdAt: row.created_at,
          applicantCount: firstCount?.count ?? 0,
        };
      });

      return {
        configured: true,
        authorized: true,
        data: {
          counts: {
            totalMembers: totalMembersRes.count ?? 0,
            employers: employersRes.count ?? 0,
            seekers: seekersRes.count ?? 0,
            availableSeekers: availableRes.count ?? 0,
            openJobs: openJobsRes.count ?? 0,
            closedJobs: closedJobsRes.count ?? 0,
            applications: appsRes.count ?? 0,
            pushSubscribers: pushRes.count ?? 0,
          },
          jobs,
          members: (membersRes.data ?? []).map(mapMemberRow),
        },
      };
    },
  );
