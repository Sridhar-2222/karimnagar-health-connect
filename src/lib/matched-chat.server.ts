import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { chatWorkStatus, isChatReadOnly, type ChatMessageKind, type ChatSourceType, type ChatState } from "./domain";

export interface ChatAccess {
  sourceType: ChatSourceType;
  sourceId: string;
  employerId: string;
  seekerId: string;
  workStatus: string;
}

function one<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function messageKind(value: string): ChatMessageKind {
  return value === "voice" || value === "photo" || value === "location" ? value : "text";
}

export async function resolveChatSource(sourceType: ChatSourceType, sourceId: string, allowInactive = false): Promise<ChatAccess> {
  if (sourceType === "application") {
    const { data, error } = await supabaseAdmin
      .from("applications")
      .select("id, status, seeker_id, job:jobs!applications_job_id_fkey(employer_id, status)")
      .eq("id", sourceId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const job = one(data?.job ?? null);
    if (!data || !job || (!allowInactive && data.status !== "shortlisted")) {
      throw new Error("Chat opens only after a shortlisted match.");
    }
    return {
      sourceType,
      sourceId: data.id,
      employerId: job.employer_id,
      seekerId: data.seeker_id,
      workStatus: job.status,
    };
  }

  const { data, error } = await supabaseAdmin
    .from("urgent_assignments")
    .select("id, status, seeker_id, shift:urgent_shifts!urgent_assignments_shift_id_fkey(employer_id, status)")
    .eq("id", sourceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const shift = one(data?.shift ?? null);
  if (!data || !shift || (!allowInactive && data.status !== "accepted")) {
    throw new Error("Chat opens only after an accepted urgent shift.");
  }
  return {
    sourceType,
    sourceId: data.id,
    employerId: shift.employer_id,
    seekerId: data.seeker_id,
    workStatus: chatWorkStatus(sourceType, shift.status),
  };
}

export async function resolveChatAccess(
  sourceType: ChatSourceType,
  sourceId: string,
  memberId: string,
): Promise<ChatAccess> {
  const access = await resolveChatSource(sourceType, sourceId);
  if (memberId !== access.employerId && memberId !== access.seekerId) {
    throw new Error("Only the two matched members can open this chat.");
  }
  return access;
}

async function getBlocks(access: ChatAccess) {
  const pairFilter = [
    `and(blocker_id.eq.${access.employerId},blocked_id.eq.${access.seekerId})`,
    `and(blocker_id.eq.${access.seekerId},blocked_id.eq.${access.employerId})`,
  ].join(",");
  const { data, error } = await supabaseAdmin
    .from("member_blocks")
    .select("blocker_id, blocked_id")
    .or(pairFilter)
    .limit(2);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getChatState(access: ChatAccess, viewerId?: string): Promise<ChatState> {
  const blocks = await getBlocks(access);
  const blockedByMe = viewerId ? blocks.some((row) => row.blocker_id === viewerId) : false;
  const blockedByOther = viewerId ? blocks.some((row) => row.blocked_id === viewerId) : false;
  return {
    readOnly: isChatReadOnly(access.workStatus, blocks.length > 0),
    blockedByMe,
    blockedByOther,
    messages: [],
  };
}

export async function getChatMessages(access: ChatAccess, viewerId?: string): Promise<ChatState> {
  const [state, messageResult] = await Promise.all([
    getChatState(access, viewerId),
    supabaseAdmin
      .from("chat_messages")
      .select("id, sender_id, kind, body, media_path, created_at")
      .eq(access.sourceType === "application" ? "application_id" : "urgent_assignment_id", access.sourceId)
      .order("created_at", { ascending: true })
      .limit(100),
  ]);
  if (messageResult.error) throw new Error(messageResult.error.message);
  const rows = messageResult.data ?? [];
  const mediaPaths = rows.map((row) => row.media_path).filter((path): path is string => Boolean(path));
  const signedByPath = new Map<string, string>();
  if (mediaPaths.length > 0) {
    const { data: signed, error } = await supabaseAdmin.storage
      .from("chat-media")
      .createSignedUrls(mediaPaths, 60 * 60);
    if (error) throw new Error(error.message);
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) signedByPath.set(item.path, item.signedUrl);
    }
  }
  return {
    ...state,
    messages: rows.map((row) => ({
      id: row.id,
      senderId: row.sender_id,
      kind: messageKind(row.kind),
      body: row.body,
      mediaUrl: row.media_path ? (signedByPath.get(row.media_path) ?? null) : null,
      createdAt: row.created_at,
    })),
  };
}
