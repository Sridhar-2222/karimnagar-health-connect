import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  buildCandidateCode,
  canRateUrgentShift,
  getJobRole,
  getPlaceDistanceKm,
  karimnagarDateKey,
  type AdminExtrasData,
  type ChatSourceType,
  type ChatState,
  type EmployerType,
  type UrgentAssignment,
  type UrgentAssignmentStatus,
  type UrgentAvailability,
  type UrgentShift,
  type UrgentShiftStatus,
} from "./domain";
import { getMemberForDevice, mapMemberRow, requireVerifiedMember } from "./member-auth.server";
import { requireSeekerProof } from "./whatsapp-profile";
import { sendMemberPush } from "./notifications.server";
import { getRatingSummaries } from "./ratings.server";
import {
  getChatMessages,
  getChatState,
  resolveChatAccess,
  resolveChatSource,
} from "./matched-chat.server";

const deviceKeySchema = z.string().regex(/^[0-9a-f]{64}$/i, "Invalid device key");
const sourceTypeSchema = z.enum(["application", "urgent"]);
const chatSourceSchema = z.object({
  deviceKey: deviceKeySchema,
  sourceType: sourceTypeSchema,
  sourceId: z.string().uuid(),
});

function one<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function employerType(value: string | undefined): EmployerType {
  return value === "clinic" || value === "pharmacy" ? value : "hospital";
}

function urgentStatus(value: string): UrgentShiftStatus {
  return value === "filled" || value === "closed" ? value : "open";
}

function assignmentStatus(value: string): UrgentAssignmentStatus {
  return value === "cancelled" ? "cancelled" : "accepted";
}

async function verifyAdminPin(pin: string): Promise<boolean> {
  const expectedPin = process.env["ADMIN_PIN"]?.trim();
  if (!expectedPin) throw new Error("ADMIN_PIN is not configured.");
  const { timingSafeEqual } = await import("./web-push.server");
  return timingSafeEqual(pin, expectedPin);
}

export const updateAvailableToday = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        deviceKey: deviceKeySchema,
        on: z.boolean(),
        titles: z.array(z.string().min(1)).max(10).optional(),
        place: z.string().trim().min(2).max(80).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<UrgentAvailability> => {
    const member = await requireVerifiedMember(data.deviceKey, "seeker");
    const titles = data.on ? (data.titles?.length ? data.titles : member.titles ?? []) : [];
    if (data.on && titles.length === 0) throw new Error("Select at least one title for today.");
    const place = data.on ? (data.place?.trim() || member.place) : "";
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("members")
      .update({
        available_today_date: data.on ? karimnagarDateKey() : null,
        available_today_titles: titles,
        available_today_place: place,
      })
      .eq("id", member.id);
    if (error) throw new Error(error.message);
    return { on: data.on, titles, place };
  });

const createUrgentSchema = z.object({
  deviceKey: deviceKeySchema,
  roleId: z.string().min(1),
  shiftDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  payPerShift: z.number().int().min(1).max(100000),
  neededCount: z.number().int().min(1).max(50),
  place: z.string().trim().min(2).max(80),
  note: z.string().trim().max(300),
});

export const createUrgentShift = createServerFn({ method: "POST" })
  .inputValidator((input) => createUrgentSchema.parse(input))
  .handler(async ({ data }): Promise<{ shiftId: string; urgentCode: string; notifiedSeekers: number }> => {
    const employer = await requireVerifiedMember(data.deviceKey, "employer");
    const today = karimnagarDateKey();
    if (data.shiftDate < today) throw new Error("Choose today or a future date.");
    if (data.startTime === data.endTime) throw new Error("Start and end time must be different.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin
      .from("urgent_shifts")
      .insert({
        employer_id: employer.id,
        role_id: data.roleId,
        shift_date: data.shiftDate,
        start_time: data.startTime,
        end_time: data.endTime,
        pay_per_shift: data.payPerShift,
        needed_count: data.neededCount,
        place: data.place,
        note: data.note,
        status: "open",
      })
      .select("id, urgent_code")
      .single();
    if (error) throw new Error(error.message);

    const { data: candidates, error: candidateError } = await supabaseAdmin
      .from("members")
      .select("id, place, available_today_place")
      .eq("role", "seeker")
      .not("phone_verified_at", "is", null)
      .eq("available_today_date", today)
      .contains("available_today_titles", [data.roleId])
      .limit(200);
    if (candidateError) throw new Error(candidateError.message);
    const candidateIds = (candidates ?? []).map((row) => row.id);
    const { data: blocks, error: blockError } = candidateIds.length
      ? await supabaseAdmin
          .from("member_blocks")
          .select("blocker_id, blocked_id")
          .or(`blocker_id.eq.${employer.id},blocked_id.eq.${employer.id}`)
          .limit(200)
      : { data: [], error: null };
    if (blockError) throw new Error(blockError.message);
    const blockedIds = new Set(
      (blocks ?? []).map((row) => (row.blocker_id === employer.id ? row.blocked_id : row.blocker_id)),
    );
    const nearbyIds = (candidates ?? [])
      .filter((row) => !blockedIds.has(row.id))
      .filter((row) => getPlaceDistanceKm(row.available_today_place || row.place, data.place) <= 30)
      .map((row) => row.id);
    const role = getJobRole(data.roleId);
    const notifiedSeekers = await sendMemberPush(nearbyIds, {
      title: `🚨 Urgent ${role.nameEn} shift near ${data.place}`,
      body: `${created.urgent_code} · ${data.shiftDate} ${data.startTime}–${data.endTime} · ₹${data.payPerShift.toLocaleString("en-IN")}`,
      url: `/urgent?role=${encodeURIComponent(data.roleId)}`,
    });
    return { shiftId: created.id, urgentCode: created.urgent_code, notifiedSeekers };
  });

export const listUrgentShifts = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        deviceKey: z.string().optional(),
        roleId: z.string().optional(),
        place: z.string().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<{ shifts: UrgentShift[]; availability: UrgentAvailability }> => {
    const caller = data.deviceKey && /^[0-9a-f]{64}$/i.test(data.deviceKey)
      ? await getMemberForDevice(data.deviceKey)
      : null;
    const member = caller?.phone_verified_at ? caller : null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const today = karimnagarDateKey();
    const isEmployer = member?.role === "employer";
    const isSeeker = member?.role === "seeker";

    const { data: ownAssignmentRows, error: ownAssignmentError } = isSeeker
      ? await supabaseAdmin
          .from("urgent_assignments")
          .select("id, shift_id, status")
          .eq("seeker_id", member.id)
          .order("accepted_at", { ascending: false })
          .limit(100)
      : { data: [], error: null };
    if (ownAssignmentError) throw new Error(ownAssignmentError.message);
    const ownAssignments = ownAssignmentRows ?? [];
    const ownAssignmentByShift = new Map(ownAssignments.map((row) => [row.shift_id, row]));
    const ownShiftIds = ownAssignments.map((row) => row.shift_id);

    let query = supabaseAdmin
      .from("urgent_shifts")
      .select("id, urgent_code, employer_id, role_id, shift_date, start_time, end_time, pay_per_shift, needed_count, place, note, status, created_at, employer:members!urgent_shifts_employer_id_fkey(employer_type)")
      .order("shift_date", { ascending: isEmployer ? false : true })
      .limit(100);
    if (isEmployer) {
      query = query.eq("employer_id", member.id);
    } else {
      query = ownShiftIds.length
        ? query.or(`shift_date.gte.${today},id.in.(${ownShiftIds.join(",")})`)
        : query.gte("shift_date", today);
      query = query.neq("status", "closed");
    }
    if (data.roleId && data.roleId !== "all") query = query.eq("role_id", data.roleId);
    const { data: shiftRows, error: shiftError } = await query;
    if (shiftError) throw new Error(shiftError.message);
    const shifts = shiftRows ?? [];
    const shiftIds = shifts.map((row) => row.id);

    const { data: countRows, error: countError } = shiftIds.length
      ? await supabaseAdmin
          .from("urgent_assignments")
          .select("shift_id, status")
          .in("shift_id", shiftIds)
          .eq("status", "accepted")
          .limit(500)
      : { data: [], error: null };
    if (countError) throw new Error(countError.message);
    const acceptedCounts = new Map<string, number>();
    for (const row of countRows ?? []) {
      acceptedCounts.set(row.shift_id, (acceptedCounts.get(row.shift_id) ?? 0) + 1);
    }

    const { data: assignmentRows, error: assignmentError } = isEmployer && shiftIds.length
      ? await supabaseAdmin
          .from("urgent_assignments")
          .select("id, shift_id, status, accepted_at, seeker:members!urgent_assignments_seeker_id_fkey(id, public_seq, titles, place)")
          .in("shift_id", shiftIds)
          .order("accepted_at", { ascending: false })
          .limit(500)
      : { data: [], error: null };
    if (assignmentError) throw new Error(assignmentError.message);
    const assignments = assignmentRows ?? [];
    const acceptedSeekerIds = assignments
      .filter((row) => row.status === "accepted")
      .map((row) => one(row.seeker)?.id)
      .filter((id): id is string => Boolean(id));
    const matchedEmployerIds = isSeeker
      ? shifts.filter((row) => ownAssignmentByShift.get(row.id)?.status === "accepted").map((row) => row.employer_id)
      : [];
    const [seekerContactResult, employerContactResult] = await Promise.all([
      acceptedSeekerIds.length
        ? supabaseAdmin.from("members").select("id, name, phone").in("id", acceptedSeekerIds)
        : Promise.resolve({ data: [], error: null }),
      matchedEmployerIds.length
        ? supabaseAdmin.from("members").select("id, name, phone").in("id", matchedEmployerIds)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (seekerContactResult.error) throw new Error(seekerContactResult.error.message);
    if (employerContactResult.error) throw new Error(employerContactResult.error.message);
    const seekerContacts = new Map((seekerContactResult.data ?? []).map((row) => [row.id, row]));
    const employerContacts = new Map((employerContactResult.data ?? []).map((row) => [row.id, row]));

    const assignmentIds = [
      ...assignments.map((row) => row.id),
      ...ownAssignments.map((row) => row.id),
    ];
    const { data: myRatingRows, error: myRatingError } = member && assignmentIds.length
      ? await supabaseAdmin
          .from("shift_ratings")
          .select("assignment_id, rating")
          .eq("rater_id", member.id)
          .in("assignment_id", assignmentIds)
          .limit(500)
      : { data: [], error: null };
    if (myRatingError) throw new Error(myRatingError.message);
    const myRatings = new Map((myRatingRows ?? []).map((row) => [row.assignment_id, row.rating]));

    const seekerIds = assignments.map((row) => one(row.seeker)?.id).filter((id): id is string => Boolean(id));
    const ratingMap = await getRatingSummaries([...shifts.map((row) => row.employer_id), ...seekerIds]);
    const assignmentsByShift = new Map<string, UrgentAssignment[]>();
    for (const row of assignments) {
      const seeker = one(row.seeker);
      if (!seeker) continue;
      const contact = row.status === "accepted" ? seekerContacts.get(seeker.id) : undefined;
      const rating = ratingMap.get(seeker.id);
      const bucket = assignmentsByShift.get(row.shift_id) ?? [];
      bucket.push({
        id: row.id,
        shiftId: row.shift_id,
        seekerId: seeker.id,
        candidateCode: buildCandidateCode(seeker.titles ?? [], seeker.public_seq),
        name: contact?.name ?? null,
        phone: contact?.phone ?? null,
        titles: seeker.titles ?? [],
        place: seeker.place,
        status: assignmentStatus(row.status),
        acceptedAt: row.accepted_at,
        ratingAvg: rating?.average ?? null,
        ratingCount: rating?.count ?? 0,
        myRating: myRatings.get(row.id) ?? null,
      });
      assignmentsByShift.set(row.shift_id, bucket);
    }

    const placeFilter = data.place?.trim().toLowerCase() ?? "";
    let mapped: UrgentShift[] = shifts.map((row) => {
      const employer = one(row.employer);
      const ownAssignment = ownAssignmentByShift.get(row.id);
      const contact = ownAssignment?.status === "accepted" ? employerContacts.get(row.employer_id) : undefined;
      const rating = ratingMap.get(row.employer_id);
      return {
        id: row.id,
        urgentCode: row.urgent_code,
        employerId: row.employer_id,
        employerName: contact?.name ?? null,
        employerPhone: contact?.phone ?? null,
        employerType: employerType(employer?.employer_type),
        roleId: row.role_id,
        shiftDate: row.shift_date,
        startTime: row.start_time.slice(0, 5),
        endTime: row.end_time.slice(0, 5),
        payPerShift: row.pay_per_shift,
        neededCount: row.needed_count,
        acceptedCount: acceptedCounts.get(row.id) ?? 0,
        place: row.place,
        note: row.note,
        status: urgentStatus(row.status),
        createdAt: row.created_at,
        employerRatingAvg: rating?.average ?? null,
        employerRatingCount: rating?.count ?? 0,
        myAssignmentId: ownAssignment?.id ?? null,
        myAssignmentStatus: ownAssignment ? assignmentStatus(ownAssignment.status) : null,
        myRating: ownAssignment ? (myRatings.get(ownAssignment.id) ?? null) : null,
        assignments: assignmentsByShift.get(row.id) ?? [],
      };
    });
    if (placeFilter) mapped = mapped.filter((shift) => shift.place.toLowerCase().includes(placeFilter));
    if (!isEmployer) {
      mapped.sort((a, b) =>
        (b.employerRatingAvg ?? 0) - (a.employerRatingAvg ?? 0) ||
        a.shiftDate.localeCompare(b.shiftDate) ||
        a.startTime.localeCompare(b.startTime),
      );
    }
    return {
      shifts: mapped,
      availability: {
        on: isSeeker && member.available_today_date === today,
        titles: isSeeker ? (member.available_today_titles?.length ? member.available_today_titles : (member.titles ?? [])) : [],
        place: isSeeker ? (member.available_today_place || member.place) : "",
      },
    };
  });

export const acceptUrgentShift = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ deviceKey: deviceKeySchema, shiftId: z.string().uuid() }).parse(input))
  .handler(async ({ data }): Promise<{ assignmentId: string; accepted: boolean; pushSent: number }> => {
    const seeker = await requireVerifiedMember(data.deviceKey, "seeker");
    requireSeekerProof(mapMemberRow(seeker));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: shift, error: shiftError } = await supabaseAdmin
      .from("urgent_shifts")
      .select("id, urgent_code, employer_id, role_id, shift_date, start_time, end_time, status")
      .eq("id", data.shiftId)
      .maybeSingle();
    if (shiftError) throw new Error(shiftError.message);
    if (!shift || shift.status !== "open") throw new Error("This urgent shift is no longer open.");
    if (canRateUrgentShift(shift.shift_date, shift.start_time, shift.end_time)) {
      throw new Error("This urgent shift has already ended.");
    }
    const { data: rpcRows, error: rpcError } = await supabaseAdmin.rpc("accept_urgent_shift", {
      p_shift_id: shift.id,
      p_seeker_id: seeker.id,
    });
    if (rpcError) throw new Error(rpcError.message);
    const result = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;
    if (!result?.accepted || !result.assignment_id) {
      const reason = result?.reason === "slots_full" ? "All slots were just filled." : "This urgent shift cannot be accepted.";
      throw new Error(reason);
    }
    const [{ data: employer, error: employerError }, role] = await Promise.all([
      supabaseAdmin.from("members").select("id, name").eq("id", shift.employer_id).single(),
      Promise.resolve(getJobRole(shift.role_id)),
    ]);
    if (employerError) throw new Error(employerError.message);
    const pushMessage = {
      title: "✅ Urgent shift accepted — contact unlocked",
      body: `${shift.urgent_code} · ${role.nameEn} · ${seeker.name}`,
    };
    const employerPush = await sendMemberPush([shift.employer_id], { ...pushMessage, url: "/urgent" });
    const seekerPush = await sendMemberPush([seeker.id], {
      title: "✅ Urgent shift accepted",
      body: `${shift.urgent_code} · ${employer.name} · Contact unlocked`,
      url: "/urgent",
    });
    return { assignmentId: result.assignment_id, accepted: true, pushSent: employerPush + seekerPush };
  });

export const updateUrgentShiftStatus = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ deviceKey: deviceKeySchema, shiftId: z.string().uuid(), status: z.enum(["open", "closed"]) }).parse(input),
  )
  .handler(async ({ data }): Promise<{ status: UrgentShiftStatus }> => {
    const employer = await requireVerifiedMember(data.deviceKey, "employer");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: shift, error } = await supabaseAdmin
      .from("urgent_shifts")
      .select("id, needed_count")
      .eq("id", data.shiftId)
      .eq("employer_id", employer.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!shift) throw new Error("Urgent shift not found.");
    let nextStatus: UrgentShiftStatus = data.status;
    if (nextStatus === "open") {
      const { count, error: countError } = await supabaseAdmin
        .from("urgent_assignments")
        .select("id", { count: "exact", head: true })
        .eq("shift_id", shift.id)
        .eq("status", "accepted");
      if (countError) throw new Error(countError.message);
      if ((count ?? 0) >= shift.needed_count) nextStatus = "filled";
    }
    const { error: updateError } = await supabaseAdmin
      .from("urgent_shifts")
      .update({ status: nextStatus })
      .eq("id", shift.id)
      .eq("employer_id", employer.id);
    if (updateError) throw new Error(updateError.message);
    return { status: nextStatus };
  });

export const cancelUrgentAssignment = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ deviceKey: deviceKeySchema, assignmentId: z.string().uuid() }).parse(input))
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    const employer = await requireVerifiedMember(data.deviceKey, "employer");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: assignment, error } = await supabaseAdmin
      .from("urgent_assignments")
      .select("id, seeker_id, status, shift:urgent_shifts!urgent_assignments_shift_id_fkey(id, urgent_code, employer_id, status)")
      .eq("id", data.assignmentId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const shift = one(assignment?.shift ?? null);
    if (!assignment || !shift || shift.employer_id !== employer.id || assignment.status !== "accepted") {
      throw new Error("Accepted person not found for your urgent shift.");
    }
    const { error: updateError } = await supabaseAdmin
      .from("urgent_assignments")
      .update({ status: "cancelled" })
      .eq("id", assignment.id)
      .eq("status", "accepted");
    if (updateError) throw new Error(updateError.message);
    if (shift.status === "filled") {
      const { error: reopenError } = await supabaseAdmin
        .from("urgent_shifts")
        .update({ status: "open" })
        .eq("id", shift.id);
      if (reopenError) throw new Error(reopenError.message);
    }
    await sendMemberPush([assignment.seeker_id], {
      title: "Urgent shift assignment cancelled",
      body: `${shift.urgent_code} · Contact and chat are now locked`,
      url: "/urgent",
    });
    return { ok: true };
  });

export const rateUrgentShift = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ deviceKey: deviceKeySchema, assignmentId: z.string().uuid(), rating: z.number().int().min(1).max(5) }).parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    const member = await requireVerifiedMember(data.deviceKey);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: assignment, error } = await supabaseAdmin
      .from("urgent_assignments")
      .select("id, seeker_id, status, shift:urgent_shifts!urgent_assignments_shift_id_fkey(id, urgent_code, employer_id, shift_date, start_time, end_time)")
      .eq("id", data.assignmentId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const shift = one(assignment?.shift ?? null);
    if (!assignment || !shift || assignment.status !== "accepted") throw new Error("Accepted shift not found.");
    const isEmployer = member.id === shift.employer_id && member.role === "employer";
    const isSeeker = member.id === assignment.seeker_id && member.role === "seeker";
    if (!isEmployer && !isSeeker) throw new Error("Only shift participants can rate each other.");
    if (!canRateUrgentShift(shift.shift_date, shift.start_time, shift.end_time)) {
      throw new Error("Rating opens after the shift ends.");
    }
    const ratedId = isEmployer ? assignment.seeker_id : shift.employer_id;
    const { error: ratingError } = await supabaseAdmin.from("shift_ratings").insert({
      assignment_id: assignment.id,
      rater_id: member.id,
      rated_id: ratedId,
      rating: data.rating,
    });
    if (ratingError) {
      if (ratingError.code === "23505") throw new Error("You already rated this shift.");
      throw new Error(ratingError.message);
    }
    await sendMemberPush([ratedId], {
      title: "⭐ New urgent-shift rating",
      body: `${shift.urgent_code} · ${data.rating}/5`,
      url: "/urgent",
    });
    return { ok: true };
  });

export const listChat = createServerFn({ method: "POST" })
  .inputValidator((input) => chatSourceSchema.parse(input))
  .handler(async ({ data }): Promise<ChatState> => {
    const member = await requireVerifiedMember(data.deviceKey);
    const access = await resolveChatAccess(data.sourceType, data.sourceId, member.id);
    return getChatMessages(access, member.id);
  });

const mediaSchema = z.object({
  base64: z.string().max(7_000_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg"]),
});

export const sendChatMessage = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z
      .object({
        deviceKey: deviceKeySchema,
        sourceType: sourceTypeSchema,
        sourceId: z.string().uuid(),
        kind: z.enum(["text", "voice", "photo", "location"]),
        body: z.string().trim().max(2000).optional(),
        media: mediaSchema.optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    const member = await requireVerifiedMember(data.deviceKey);
    const access = await resolveChatAccess(data.sourceType, data.sourceId, member.id);
    const state = await getChatState(access, member.id);
    if (state.readOnly) throw new Error("This chat is read-only.");
    const recipientId = member.id === access.employerId ? access.seekerId : access.employerId;
    let body = data.body?.trim() ?? "";
    let mediaPath: string | null = null;
    if (data.kind === "text" && !body) throw new Error("Write a message first.");
    if (data.kind === "location") {
      if (!/^https:\/\/www\.google\.com\/maps\?q=-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(body)) {
        throw new Error("Share your current location using the location button.");
      }
    }
    if ((data.kind === "voice" || data.kind === "photo") && !data.media) {
      throw new Error("Attach a voice note or photo.");
    }
    if ((data.kind === "text" || data.kind === "location") && data.media) {
      throw new Error("This message type cannot include media.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.media) {
      const binary = atob(data.media.base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      if (bytes.length === 0 || bytes.length > 5 * 1024 * 1024) throw new Error("Media must be smaller than 5 MB.");
      const extension = data.media.mimeType.split("/")[1]?.replace("jpeg", "jpg") ?? "bin";
      mediaPath = `${data.sourceType}/${data.sourceId}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabaseAdmin.storage
        .from("chat-media")
        .upload(mediaPath, bytes, { contentType: data.media.mimeType, upsert: false });
      if (uploadError) throw new Error(uploadError.message);
      body = "";
    }
    const { error: insertError } = await supabaseAdmin.from("chat_messages").insert({
      application_id: data.sourceType === "application" ? data.sourceId : null,
      urgent_assignment_id: data.sourceType === "urgent" ? data.sourceId : null,
      sender_id: member.id,
      recipient_id: recipientId,
      kind: data.kind,
      body,
      media_path: mediaPath,
    });
    if (insertError) {
      if (mediaPath) await supabaseAdmin.storage.from("chat-media").remove([mediaPath]);
      throw new Error(insertError.message);
    }
    await sendMemberPush([recipientId], {
      title: "💬 New matched message",
      body: data.kind === "text" ? body.slice(0, 100) : data.kind === "location" ? "Location shared" : data.kind === "photo" ? "Photo received" : "Voice note received",
      url: data.sourceType === "urgent" ? "/urgent" : member.role === "employer" ? "/jobs" : "/employer",
    });
    return { ok: true };
  });

export const setChatBlock = createServerFn({ method: "POST" })
  .inputValidator((input) => chatSourceSchema.extend({ block: z.boolean() }).parse(input))
  .handler(async ({ data }): Promise<ChatState> => {
    const member = await requireVerifiedMember(data.deviceKey);
    const access = await resolveChatAccess(data.sourceType, data.sourceId, member.id);
    const otherId = member.id === access.employerId ? access.seekerId : access.employerId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.block) {
      const { error } = await supabaseAdmin
        .from("member_blocks")
        .upsert({ blocker_id: member.id, blocked_id: otherId }, { onConflict: "blocker_id,blocked_id" });
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabaseAdmin
        .from("member_blocks")
        .delete()
        .eq("blocker_id", member.id)
        .eq("blocked_id", otherId);
      if (error) throw new Error(error.message);
    }
    return getChatMessages(access, member.id);
  });

export const reportChat = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    chatSourceSchema.extend({
      messageId: z.string().uuid().nullable().optional(),
      reason: z.string().trim().min(3).max(120),
      details: z.string().trim().max(500).optional(),
    }).parse(input),
  )
  .handler(async ({ data }): Promise<{ ok: boolean }> => {
    const member = await requireVerifiedMember(data.deviceKey);
    const access = await resolveChatAccess(data.sourceType, data.sourceId, member.id);
    const reportedId = member.id === access.employerId ? access.seekerId : access.employerId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.messageId) {
      const { data: message, error } = await supabaseAdmin
        .from("chat_messages")
        .select("id, application_id, urgent_assignment_id")
        .eq("id", data.messageId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      const matchesSource = data.sourceType === "application"
        ? message?.application_id === data.sourceId
        : message?.urgent_assignment_id === data.sourceId;
      if (!message || !matchesSource) throw new Error("That message is not part of this chat.");
    }
    const { error } = await supabaseAdmin.from("reports").insert({
      reporter_id: member.id,
      reported_id: reportedId,
      message_id: data.messageId ?? null,
      application_id: data.sourceType === "application" ? data.sourceId : null,
      urgent_assignment_id: data.sourceType === "urgent" ? data.sourceId : null,
      reason: data.reason,
      details: data.details ?? "",
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getAdminChat = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ pin: z.string().trim().min(1).max(64), sourceType: sourceTypeSchema, sourceId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data }): Promise<ChatState> => {
    if (!(await verifyAdminPin(data.pin))) throw new Error("Incorrect admin PIN.");
    const access = await resolveChatSource(data.sourceType, data.sourceId, true);
    return getChatMessages(access);
  });

export const getAdminExtras = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ pin: z.string().trim().min(1).max(64) }).parse(input))
  .handler(async ({ data }): Promise<AdminExtrasData> => {
    if (!(await verifyAdminPin(data.pin))) throw new Error("Incorrect admin PIN.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [shiftResult, ratingResult, reportResult] = await Promise.all([
      supabaseAdmin
        .from("urgent_shifts")
        .select("id, urgent_code, employer_id, role_id, shift_date, start_time, end_time, pay_per_shift, needed_count, place, note, status, created_at, employer:members!urgent_shifts_employer_id_fkey(name, phone, employer_type)")
        .order("created_at", { ascending: false })
        .limit(200),
      supabaseAdmin
        .from("shift_ratings")
        .select("id, rating, created_at, rater:members!shift_ratings_rater_id_fkey(name), rated:members!shift_ratings_rated_id_fkey(name), assignment:urgent_assignments!shift_ratings_assignment_id_fkey(shift:urgent_shifts!urgent_assignments_shift_id_fkey(urgent_code))")
        .order("created_at", { ascending: false })
        .limit(200),
      supabaseAdmin
        .from("reports")
        .select("id, reporter_id, reported_id, reason, details, message_id, application_id, urgent_assignment_id, created_at, reporter:members!reports_reporter_id_fkey(name), reported:members!reports_reported_id_fkey(name)")
        .order("created_at", { ascending: false })
        .limit(200),
    ]);
    if (shiftResult.error) throw new Error(shiftResult.error.message);
    if (ratingResult.error) throw new Error(ratingResult.error.message);
    if (reportResult.error) throw new Error(reportResult.error.message);
    const shifts = shiftResult.data ?? [];
    const shiftIds = shifts.map((row) => row.id);
    const { data: acceptedRows, error: acceptedError } = shiftIds.length
      ? await supabaseAdmin
          .from("urgent_assignments")
          .select("shift_id")
          .in("shift_id", shiftIds)
          .eq("status", "accepted")
          .limit(1000)
      : { data: [], error: null };
    if (acceptedError) throw new Error(acceptedError.message);
    const acceptedCounts = new Map<string, number>();
    for (const row of acceptedRows ?? []) {
      acceptedCounts.set(row.shift_id, (acceptedCounts.get(row.shift_id) ?? 0) + 1);
    }
    const ratingMap = await getRatingSummaries(shifts.map((row) => row.employer_id));
    return {
      urgentShifts: shifts.map((row) => {
        const employer = one(row.employer);
        const rating = ratingMap.get(row.employer_id);
        return {
          id: row.id,
          urgentCode: row.urgent_code,
          employerId: row.employer_id,
          employerName: employer?.name ?? null,
          employerPhone: employer?.phone ?? null,
          employerType: employerType(employer?.employer_type),
          roleId: row.role_id,
          shiftDate: row.shift_date,
          startTime: row.start_time.slice(0, 5),
          endTime: row.end_time.slice(0, 5),
          payPerShift: row.pay_per_shift,
          neededCount: row.needed_count,
          acceptedCount: acceptedCounts.get(row.id) ?? 0,
          place: row.place,
          note: row.note,
          status: urgentStatus(row.status),
          createdAt: row.created_at,
          employerRatingAvg: rating?.average ?? null,
          employerRatingCount: rating?.count ?? 0,
          myAssignmentId: null,
          myAssignmentStatus: null,
          myRating: null,
          assignments: [],
        };
      }),
      ratings: (ratingResult.data ?? []).map((row) => {
        const assignment = one(row.assignment);
        const shift = one(assignment?.shift ?? null);
        return {
          id: row.id,
          urgentCode: shift?.urgent_code ?? "—",
          raterName: one(row.rater)?.name ?? "—",
          ratedName: one(row.rated)?.name ?? "—",
          rating: row.rating,
          createdAt: row.created_at,
        };
      }),
      reports: (reportResult.data ?? []).flatMap((row) => {
        const sourceType: ChatSourceType = row.application_id ? "application" : "urgent";
        const sourceId = row.application_id ?? row.urgent_assignment_id;
        if (!sourceId) return [];
        return [{
          id: row.id,
          reporterName: one(row.reporter)?.name ?? "—",
          reportedName: one(row.reported)?.name ?? "—",
          reason: row.reason,
          details: row.details,
          sourceType,
          sourceId,
          messageId: row.message_id,
          createdAt: row.created_at,
        }];
      }),
    };
  });
