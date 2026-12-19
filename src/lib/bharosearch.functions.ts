import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  buildCandidateCode,
  canRevealContact,
  getJobRole,
  getPlaceDistanceKm,
  type AdminDashboardData,
  type ApplicantRow,
  type ApplicationInitiator,
  type ApplicationStatus,
  type AvailableCandidate,
  type EmployerType,
  type JobListing,
  type JobShift,
  type JobStatus,
  type MemberProfile,
} from "./domain";
import { MEMBER_SELECT, getMemberForDevice, mapMemberRow, requireVerifiedMember } from "./member-auth.server";
import { sendMemberPush } from "./notifications.server";
import { getRatingSummaries } from "./ratings.server";
import { requireSeekerProof } from "./whatsapp-profile";

const deviceKeySchema = z.string().regex(/^[0-9a-f]{64}$/i, "Invalid device key");
const APPLICATION_SELECT = "id, job_id, seeker_id, status, initiated_by, created_at, updated_at";
const JOB_SELECT =
  "id, job_code, employer_id, role_id, custom_title, posts_count, salary_min, salary_max, shift, experience, qualification, place, last_date, status, created_at, employer:members!jobs_employer_id_fkey(employer_type)";

function applicationStatus(value: string): ApplicationStatus {
  return value === "interested" || value === "shortlisted" || value === "declined" ? value : "applied";
}

function applicationInitiator(value: string): ApplicationInitiator {
  return value === "employer" ? "employer" : "seeker";
}

function employerType(value: string | undefined): EmployerType {
  return value === "clinic" || value === "pharmacy" ? value : "hospital";
}

export const getVapidConfig = createServerFn({ method: "GET" }).handler(async () => {
  const publicKey = process.env["VAPID_PUBLIC_KEY"]?.trim() || null;
  const hasPrivate = Boolean(process.env["VAPID_PRIVATE_KEY"]?.trim());
  return { publicKey: publicKey && hasPrivate ? publicKey : null };
});

export const getSessionMember = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ deviceKey: deviceKeySchema }).parse(input))
  .handler(async ({ data }): Promise<MemberProfile | null> => {
    const row = await getMemberForDevice(data.deviceKey);
    return row ? mapMemberRow(row) : null;
  });

const registerSchema = z.object({
  deviceKey: deviceKeySchema,
  role: z.enum(["employer", "seeker"]),
  name: z.string().trim().min(2, "Enter a valid name").max(100),
  employerType: z.enum(["hospital", "clinic", "pharmacy"]).optional(),
  // Owner, 19 Dec 2026: town buttons removed; town is optional now.
  place: z.string().trim().max(80).default(""),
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
    const member = await requireVerifiedMember(data.deviceKey);
    if (member.role !== data.role) throw new Error("Start WhatsApp verification again to change your side.");
    const titles = data.role === "seeker" ? (data.titles ?? []).filter(Boolean) : [];
    if (data.role === "seeker" && titles.length === 0) throw new Error("Please select at least one job title.");
    const availableFrom =
      data.availableFrom && /^\d{4}-\d{2}-\d{2}$/.test(data.availableFrom) ? data.availableFrom : null;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: updated, error } = await supabaseAdmin
      .from("members")
      .update({
        name: data.name,
        employer_type: data.role === "employer" ? (data.employerType ?? "hospital") : "hospital",
        place: data.place,
        titles,
        qualification: data.qualification ?? "",
        experience_years: data.experienceYears ?? 0,
        expected_salary: data.expectedSalary ?? null,
        available_from: availableFrom,
        is_available: data.role === "seeker" ? Boolean(data.isAvailable) : false,
      })
      .eq("id", member.id)
      .select(MEMBER_SELECT)
      .single();
    if (error) throw new Error(error.message);
    return mapMemberRow(updated);
  });

export const updateSeekerAvailability = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({ deviceKey: deviceKeySchema, isAvailable: z.boolean(), availableFrom: z.string().nullable().optional() })
      .parse(input),
  )
  .handler(async ({ data }): Promise<MemberProfile> => {
    const member = await requireVerifiedMember(data.deviceKey, "seeker");
    const patch: { is_available: boolean; available_from?: string | null } = { is_available: data.isAvailable };
    if (data.availableFrom !== undefined) {
      patch.available_from =
        data.availableFrom && /^\d{4}-\d{2}-\d{2}$/.test(data.availableFrom) ? data.availableFrom : null;
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: updated, error } = await supabaseAdmin
      .from("members")
      .update(patch)
      .eq("id", member.id)
      .select(MEMBER_SELECT)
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
  .handler(async ({ data }): Promise<{ jobs: JobListing[] }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const caller = data.deviceKey && /^[0-9a-f]{64}$/i.test(data.deviceKey) ? await getMemberForDevice(data.deviceKey) : null;
    const verifiedCaller = caller?.phone_verified_at ? caller : null;

    let query = supabaseAdmin.from("jobs").select(JOB_SELECT).eq("status", "open").order("created_at", { ascending: false }).limit(100);
    if (data.roleId && data.roleId !== "all") query = query.eq("role_id", data.roleId);
    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);

    const applicationRows =
      verifiedCaller?.role === "seeker" && (rows ?? []).length > 0
        ? await supabaseAdmin
            .from("applications")
            .select(APPLICATION_SELECT)
            .eq("seeker_id", verifiedCaller.id)
            .in("job_id", (rows ?? []).map((row) => row.id))
        : { data: [], error: null };
    if (applicationRows.error) throw new Error(applicationRows.error.message);
    const applications = applicationRows.data ?? [];
    const applicationByJob = new Map(applications.map((app) => [app.job_id, app]));

    const matchedEmployerIds = (rows ?? [])
      .filter((row) => canRevealContact(applicationByJob.get(row.id)?.status))
      .map((row) => row.employer_id);
    const { data: matchedEmployers, error: matchedError } = matchedEmployerIds.length
      ? await supabaseAdmin.from("members").select("id, name, phone").in("id", matchedEmployerIds)
      : { data: [], error: null };
    if (matchedError) throw new Error(matchedError.message);
    const employerContacts = new Map((matchedEmployers ?? []).map((row) => [row.id, row]));
    const ratingMap = await getRatingSummaries((rows ?? []).map((row) => row.employer_id));

    const placeFilter = data.place?.trim().toLowerCase() ?? "";
    let list: JobListing[] = (rows ?? []).map((row) => {
      const employer = Array.isArray(row.employer) ? row.employer[0] : row.employer;
      const application = applicationByJob.get(row.id);
      const matched = canRevealContact(application?.status) ? employerContacts.get(row.employer_id) : undefined;
      const rating = ratingMap.get(row.employer_id);
      return {
        id: row.id,
        jobCode: row.job_code,
        employerId: row.employer_id,
        employerName: matched?.name ?? null,
        employerPhone: matched?.phone ?? null,
        employerType: employerType(employer?.employer_type),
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
        appliedByMe: application?.status === "applied" || application?.status === "shortlisted",
        applicationId: application?.id,
        applicationStatus: application ? applicationStatus(application.status) : undefined,
        applicationInitiatedBy: application ? applicationInitiator(application.initiated_by) : undefined,
        employerRatingAvg: rating?.average ?? null,
        employerRatingCount: rating?.count ?? 0,
      };
    });

    if (placeFilter) list = list.filter((job) => job.place.toLowerCase().includes(placeFilter));
    // No known place → newest first (supervisor 7679384271: never rank by a default town).
    const referencePlace = data.place?.trim() || verifiedCaller?.place || "";
    list.sort((a, b) => {
      const ratingDiff = (b.employerRatingAvg ?? 0) - (a.employerRatingAvg ?? 0);
      if (ratingDiff) return ratingDiff;
      if (data.sortBy === "nearest" && referencePlace) {
        const distanceDiff = getPlaceDistanceKm(a.place, referencePlace) - getPlaceDistanceKm(b.place, referencePlace);
        return distanceDiff || b.createdAt.localeCompare(a.createdAt);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
    return { jobs: list };
  });

export const applyToJob = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ deviceKey: deviceKeySchema, jobId: z.string().uuid() }).parse(input))
  .handler(async ({ data }): Promise<{ applied: boolean; pushSent: number }> => {
    const seeker = await requireVerifiedMember(data.deviceKey, "seeker");
    requireSeekerProof(mapMemberRow(seeker));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: job, error: jobError } = await supabaseAdmin
      .from("jobs")
      .select("id, job_code, employer_id, role_id, place, status")
      .eq("id", data.jobId)
      .maybeSingle();
    if (jobError) throw new Error(jobError.message);
    if (!job || job.status !== "open") throw new Error("This job is no longer open.");

    const { data: existing, error: existingError } = await supabaseAdmin
      .from("applications")
      .select(APPLICATION_SELECT)
      .eq("job_id", job.id)
      .eq("seeker_id", seeker.id)
      .maybeSingle();
    if (existingError) throw new Error(existingError.message);
    if (existing?.status === "shortlisted") return { applied: true, pushSent: 0 };
    if (existing?.status === "interested") throw new Error("This employer already sent an Interested request. Tap Accept instead.");
    if (existing?.status === "applied") return { applied: true, pushSent: 0 };

    if (existing) {
      const { error } = await supabaseAdmin
        .from("applications")
        .update({ status: "applied", initiated_by: "seeker" })
        .eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin.from("applications").insert({ job_id: job.id, seeker_id: seeker.id });
      if (error) throw new Error(error.message);
    }

    const candidateCode = buildCandidateCode(seeker.titles ?? [], seeker.public_seq);
    const roleInfo = getJobRole(job.role_id);
    const pushSent = await sendMemberPush([job.employer_id], {
      title: "🙋 New applicant · కొత్త దరఖాస్తు",
      body: `${candidateCode} · ${roleInfo.nameEn} · ${job.job_code}`,
      url: "/employer",
    });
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
  place: z.string().trim().max(80).default(""),
  lastDate: z.string().nullable().optional(),
});

export const createJob = createServerFn({ method: "POST" })
  .inputValidator((input) => createJobSchema.parse(input))
  .handler(async ({ data }): Promise<{ jobId: string; jobCode: string; notifiedSeekers: number }> => {
    if (data.salaryMax < data.salaryMin) throw new Error("Maximum salary must be at least the minimum salary.");
    const employer = await requireVerifiedMember(data.deviceKey, "employer");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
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
      .select("id, job_code")
      .single();
    if (error) throw new Error(error.message);

    const { data: matchingSeekers, error: seekersError } = await supabaseAdmin
      .from("members")
      .select("id")
      .eq("role", "seeker")
      .not("phone_verified_at", "is", null)
      .contains("titles", [data.roleId])
      .limit(200);
    if (seekersError) throw new Error(seekersError.message);
    const roleInfo = getJobRole(data.roleId);
    const titleLabel = data.customTitle?.trim() || roleInfo.nameEn;
    const notifiedSeekers = await sendMemberPush(
      (matchingSeekers ?? []).map((seeker) => seeker.id),
      {
        title: `🏥 New job for ${titleLabel} near ${data.place}`,
        body: `${created.job_code} · ₹${data.salaryMin.toLocaleString("en-IN")}–₹${data.salaryMax.toLocaleString("en-IN")}/mo`,
        url: `/jobs?role=${encodeURIComponent(data.roleId)}`,
      },
    );
    return { jobId: created.id, jobCode: created.job_code, notifiedSeekers };
  });

export const updateJobStatus = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ deviceKey: deviceKeySchema, jobId: z.string().uuid(), status: z.enum(["open", "filled", "closed"]) }).parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    const employer = await requireVerifiedMember(data.deviceKey, "employer");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("jobs").update({ status: data.status }).eq("id", data.jobId).eq("employer_id", employer.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getEmployerDashboard = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ deviceKey: deviceKeySchema }).parse(input))
  .handler(
    async ({ data }): Promise<{ hasOpenJob: boolean; jobs: JobListing[]; applicantsByJob: Record<string, ApplicantRow[]> }> => {
      const employer = await requireVerifiedMember(data.deviceKey, "employer");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: jobRows, error } = await supabaseAdmin
        .from("jobs")
        .select(JOB_SELECT)
        .eq("employer_id", employer.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw new Error(error.message);
      const jobIds = (jobRows ?? []).map((job) => job.id);
      const applicantsByJob: Record<string, ApplicantRow[]> = {};

      const applicationResult = jobIds.length
        ? await supabaseAdmin
            .from("applications")
            .select(
              "id, job_id, status, initiated_by, created_at, seeker:members!applications_seeker_id_fkey(id, public_seq, titles, experience_years, qualification, place, expected_salary, available_from)",
            )
            .in("job_id", jobIds)
            .order("created_at", { ascending: false })
            .limit(300)
        : { data: [], error: null };
      if (applicationResult.error) throw new Error(applicationResult.error.message);
      const applications = applicationResult.data ?? [];
      const matchedSeekerIds = applications.filter((app) => canRevealContact(app.status)).map((app) => {
        const seeker = Array.isArray(app.seeker) ? app.seeker[0] : app.seeker;
        return seeker?.id ?? "";
      }).filter(Boolean);
      const { data: matchedSeekers, error: contactError } = matchedSeekerIds.length
        ? await supabaseAdmin.from("members").select("id, name, phone").in("id", matchedSeekerIds)
        : { data: [], error: null };
      if (contactError) throw new Error(contactError.message);
      const contacts = new Map((matchedSeekers ?? []).map((row) => [row.id, row]));
      const ratingMap = await getRatingSummaries(applications.map((app) => {
        const seeker = Array.isArray(app.seeker) ? app.seeker[0] : app.seeker;
        return seeker?.id ?? "";
      }));

      for (const app of applications) {
        const seeker = Array.isArray(app.seeker) ? app.seeker[0] : app.seeker;
        if (!seeker) continue;
        const contact = canRevealContact(app.status) ? contacts.get(seeker.id) : undefined;
        const rating = ratingMap.get(seeker.id);
        const bucket = applicantsByJob[app.job_id] ?? [];
        bucket.push({
          applicationId: app.id,
          appliedAt: app.created_at,
          status: applicationStatus(app.status),
          initiatedBy: applicationInitiator(app.initiated_by),
          seekerId: seeker.id,
          candidateCode: buildCandidateCode(seeker.titles ?? [], seeker.public_seq),
          name: contact?.name ?? null,
          titles: seeker.titles ?? [],
          experienceYears: seeker.experience_years ?? 0,
          qualification: seeker.qualification ?? "",
          place: seeker.place,
          expectedSalary: seeker.expected_salary ?? null,
          availableFrom: seeker.available_from ?? null,
          phone: contact?.phone ?? null,
          ratingAvg: rating?.average ?? null,
          ratingCount: rating?.count ?? 0,
        });
        applicantsByJob[app.job_id] = bucket;
      }
      for (const list of Object.values(applicantsByJob)) {
        list.sort((a, b) => (b.ratingAvg ?? 0) - (a.ratingAvg ?? 0) || b.appliedAt.localeCompare(a.appliedAt));
      }

      const jobs: JobListing[] = (jobRows ?? []).map((row) => {
        const employerInfo = Array.isArray(row.employer) ? row.employer[0] : row.employer;
        return {
          id: row.id,
          jobCode: row.job_code,
          employerId: row.employer_id,
          employerName: null,
          employerPhone: null,
          employerType: employerType(employerInfo?.employer_type),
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
        };
      });
      return { hasOpenJob: jobs.some((job) => job.status === "open"), jobs, applicantsByJob };
    },
  );

export const searchAvailableSeekers = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ deviceKey: deviceKeySchema, roleId: z.string().optional(), place: z.string().optional() }).parse(input),
  )
  .handler(
    async ({ data }): Promise<{
      hasOpenJob: boolean;
      openJobs: Array<{ id: string; jobCode: string; label: string }>;
      candidates: AvailableCandidate[];
    }> => {
      const employer = await requireVerifiedMember(data.deviceKey, "employer");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: openJobRows, error: openJobsError } = await supabaseAdmin
        .from("jobs")
        .select("id, job_code, role_id, custom_title")
        .eq("employer_id", employer.id)
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(50);
      if (openJobsError) throw new Error(openJobsError.message);
      const openJobs = (openJobRows ?? []).map((job) => ({
        id: job.id,
        jobCode: job.job_code,
        label: `${job.job_code} · ${job.custom_title || getJobRole(job.role_id).nameEn}`,
      }));

      let query = supabaseAdmin
        .from("members")
        .select("id, public_seq, titles, qualification, experience_years, place, expected_salary, available_from")
        .eq("role", "seeker")
        .not("phone_verified_at", "is", null)
        .eq("is_available", true)
        .order("updated_at", { ascending: false })
        .limit(60);
      if (data.roleId && data.roleId !== "all") query = query.contains("titles", [data.roleId]);
      const { data: rows, error } = await query;
      if (error) throw new Error(error.message);

      const candidateIds = (rows ?? []).map((row) => row.id);
      const openJobIds = openJobs.map((job) => job.id);
      const applicationResult = candidateIds.length && openJobIds.length
        ? await supabaseAdmin
            .from("applications")
            .select(APPLICATION_SELECT)
            .in("job_id", openJobIds)
            .in("seeker_id", candidateIds)
            .order("updated_at", { ascending: false })
        : { data: [], error: null };
      if (applicationResult.error) throw new Error(applicationResult.error.message);
      const applicationBySeeker = new Map<string, (typeof applicationResult.data)[number]>();
      for (const app of applicationResult.data ?? []) {
        if (!applicationBySeeker.has(app.seeker_id)) applicationBySeeker.set(app.seeker_id, app);
      }
      const matchedIds = (applicationResult.data ?? []).filter((app) => canRevealContact(app.status)).map((app) => app.seeker_id);
      const { data: contacts, error: contactsError } = matchedIds.length
        ? await supabaseAdmin.from("members").select("id, name, phone").in("id", matchedIds)
        : { data: [], error: null };
      if (contactsError) throw new Error(contactsError.message);
      const contactById = new Map((contacts ?? []).map((row) => [row.id, row]));
      const ratingMap = await getRatingSummaries(candidateIds);

      const placeFilter = data.place?.trim().toLowerCase() ?? "";
      const candidates = (rows ?? [])
        .filter((row) => (!placeFilter ? true : row.place.toLowerCase().includes(placeFilter)))
        .map((row) => {
          const application = applicationBySeeker.get(row.id);
          const contact = canRevealContact(application?.status) ? contactById.get(row.id) : undefined;
          const rating = ratingMap.get(row.id);
          return {
            id: row.id,
            candidateCode: buildCandidateCode(row.titles ?? [], row.public_seq),
            name: contact?.name ?? null,
            titles: row.titles ?? [],
            qualification: row.qualification ?? "",
            experienceYears: row.experience_years ?? 0,
            place: row.place,
            expectedSalary: row.expected_salary ?? null,
            availableFrom: row.available_from ?? null,
            phone: contact?.phone ?? null,
            applicationId: application?.id,
            applicationStatus: application ? applicationStatus(application.status) : undefined,
            applicationInitiatedBy: application ? applicationInitiator(application.initiated_by) : undefined,
            ratingAvg: rating?.average ?? null,
            ratingCount: rating?.count ?? 0,
          };
        })
        .sort((a, b) =>
          (b.ratingAvg ?? 0) - (a.ratingAvg ?? 0) ||
          getPlaceDistanceKm(a.place, employer.place) - getPlaceDistanceKm(b.place, employer.place) ||
          a.candidateCode.localeCompare(b.candidateCode),
        );
      return { hasOpenJob: openJobs.length > 0, openJobs, candidates };
    },
  );

export const sendCandidateInterest = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ deviceKey: deviceKeySchema, jobId: z.string().uuid(), seekerId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }): Promise<{ status: ApplicationStatus; pushSent: number }> => {
    const employer = await requireVerifiedMember(data.deviceKey, "employer");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: job, error: jobError } = await supabaseAdmin
      .from("jobs")
      .select("id, job_code, role_id, place, employer_id, status")
      .eq("id", data.jobId)
      .eq("employer_id", employer.id)
      .maybeSingle();
    if (jobError) throw new Error(jobError.message);
    if (!job || job.status !== "open") throw new Error("Choose one of your open jobs.");
    const { data: seeker, error: seekerError } = await supabaseAdmin
      .from("members")
      .select("id, role, is_available")
      .eq("id", data.seekerId)
      .eq("role", "seeker")
      .not("phone_verified_at", "is", null)
      .maybeSingle();
    if (seekerError) throw new Error(seekerError.message);
    if (!seeker || !seeker.is_available) throw new Error("This candidate is no longer available.");

    const { data: existing, error: existingError } = await supabaseAdmin
      .from("applications")
      .select(APPLICATION_SELECT)
      .eq("job_id", job.id)
      .eq("seeker_id", seeker.id)
      .maybeSingle();
    if (existingError) throw new Error(existingError.message);
    if (existing?.status === "shortlisted") return { status: "shortlisted", pushSent: 0 };
    if (existing?.status === "applied") return { status: "applied", pushSent: 0 };

    if (existing) {
      const { error } = await supabaseAdmin.from("applications").update({ status: "interested", initiated_by: "employer" }).eq("id", existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin.from("applications").insert({ job_id: job.id, seeker_id: seeker.id, status: "interested", initiated_by: "employer" });
      if (error) throw new Error(error.message);
    }
    const pushSent = await sendMemberPush([seeker.id], {
      title: "🏥 New Interested request",
      body: `${job.job_code} · ${getJobRole(job.role_id).nameEn} · ${job.place}`,
      url: "/jobs",
    });
    return { status: "interested", pushSent };
  });

export const updateApplicationStatus = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ deviceKey: deviceKeySchema, applicationId: z.string().uuid(), action: z.enum(["shortlist", "accept", "decline"]) }).parse(input),
  )
  .handler(async ({ data }): Promise<{ status: ApplicationStatus }> => {
    const member = await requireVerifiedMember(data.deviceKey);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: application, error } = await supabaseAdmin
      .from("applications")
      .select("id, job_id, seeker_id, status, initiated_by, job:jobs!applications_job_id_fkey(id, job_code, employer_id, role_id, status)")
      .eq("id", data.applicationId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const job = application ? (Array.isArray(application.job) ? application.job[0] : application.job) : null;
    if (!application || !job) throw new Error("This request no longer exists.");
    const isEmployer = member.id === job.employer_id && member.role === "employer";
    const isSeeker = member.id === application.seeker_id && member.role === "seeker";
    if (!isEmployer && !isSeeker) throw new Error("You are not part of this request.");

    let nextStatus: ApplicationStatus;
    if (data.action === "decline") {
      nextStatus = "declined";
    } else if (data.action === "shortlist") {
      if (!isEmployer || application.status !== "applied" || application.initiated_by !== "seeker" || job.status !== "open") {
        throw new Error("Only the employer can shortlist a new applicant on an open job.");
      }
      nextStatus = "shortlisted";
    } else {
      if (!isSeeker || application.status !== "interested" || application.initiated_by !== "employer" || job.status !== "open") {
        throw new Error("Only the candidate can accept an Interested request on an open job.");
      }
      requireSeekerProof(mapMemberRow(member));
      nextStatus = "shortlisted";
    }

    const { error: updateError } = await supabaseAdmin.from("applications").update({ status: nextStatus }).eq("id", application.id);
    if (updateError) throw new Error(updateError.message);

    if (nextStatus === "shortlisted") {
      const [{ data: employer, error: employerError }, { data: seeker, error: seekerError }] = await Promise.all([
        supabaseAdmin.from("members").select("id, name, phone").eq("id", job.employer_id).single(),
        supabaseAdmin.from("members").select("id, name, phone").eq("id", application.seeker_id).single(),
      ]);
      if (employerError) throw new Error(employerError.message);
      if (seekerError) throw new Error(seekerError.message);
      const pushMessage = {
        title: "✅ Match confirmed — contact unlocked",
        body: `${job.job_code} · ${employer.name} ↔ ${seeker.name}`,
      };
      await sendMemberPush([employer.id], { ...pushMessage, url: "/employer" });
      await sendMemberPush([seeker.id], { ...pushMessage, url: "/jobs" });
    }
    return { status: nextStatus };
  });

export const savePushSubscription = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ deviceKey: deviceKeySchema, endpoint: z.string().url(), p256dh: z.string().min(10), auth: z.string().min(6) }).parse(input),
  )
  .handler(async ({ data }): Promise<{ saved: boolean }> => {
    const member = await requireVerifiedMember(data.deviceKey);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("push_subscriptions").upsert(
      { member_id: member.id, endpoint: data.endpoint, p256dh: data.p256dh, auth: data.auth, enabled: true },
      { onConflict: "endpoint" },
    );
    if (error) throw new Error(error.message);
    return { saved: true };
  });

export const getAdminDashboard = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ pin: z.string().trim().min(1).max(64) }).parse(input))
  .handler(async ({ data }): Promise<{ configured: boolean; authorized: boolean; data: AdminDashboardData | null }> => {
    const expectedPin = process.env["ADMIN_PIN"]?.trim();
    if (!expectedPin) return { configured: false, authorized: false, data: null };
    const { timingSafeEqual } = await import("./web-push.server");
    if (!timingSafeEqual(data.pin, expectedPin)) return { configured: true, authorized: false, data: null };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [totalMembersRes, employersRes, seekersRes, availableRes, openJobsRes, closedJobsRes, appsRes, pushRes, jobsRes, membersRes] = await Promise.all([
      supabaseAdmin.from("members").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("members").select("id", { count: "exact", head: true }).eq("role", "employer"),
      supabaseAdmin.from("members").select("id", { count: "exact", head: true }).eq("role", "seeker"),
      supabaseAdmin.from("members").select("id", { count: "exact", head: true }).eq("role", "seeker").eq("is_available", true),
      supabaseAdmin.from("jobs").select("id", { count: "exact", head: true }).eq("status", "open"),
      supabaseAdmin.from("jobs").select("id", { count: "exact", head: true }).neq("status", "open"),
      supabaseAdmin.from("applications").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("enabled", true),
      supabaseAdmin
        .from("jobs")
        .select("id, job_code, employer_id, role_id, custom_title, posts_count, salary_min, salary_max, shift, experience, qualification, place, last_date, status, created_at, employer:members!jobs_employer_id_fkey(name, phone, employer_type), applications(count)")
        .order("created_at", { ascending: false })
        .limit(200),
      supabaseAdmin.from("members").select(MEMBER_SELECT).order("created_at", { ascending: false }).limit(300),
    ]);

    const jobs = (jobsRes.data ?? []).map((row) => {
      const employer = Array.isArray(row.employer) ? row.employer[0] : row.employer;
      const counts = Array.isArray(row.applications) ? row.applications : [];
      const firstCount = counts[0] as { count?: number } | undefined;
      return {
        id: row.id,
        jobCode: row.job_code,
        employerId: row.employer_id,
        employerName: employer?.name ?? null,
        employerPhone: employer?.phone ?? null,
        employerType: employerType(employer?.employer_type),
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
  });
