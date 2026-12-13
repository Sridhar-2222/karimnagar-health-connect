import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { buildMemberCodeBase, isValidIndianPhone, normalizePhone, type MemberProfile, type MemberRole } from "./domain";
import { MEMBER_SELECT, getMemberForDevice, mapMemberRow } from "./member-auth.server";
import { mapWhatsAppSeekerProfile, parseWhatsAppProfile, type WhatsAppProfile } from "./whatsapp-profile";

const deviceKeySchema = z.string().regex(/^[0-9a-f]{64}$/i, "Invalid device key");
const roleSchema = z.enum(["seeker", "employer"]);
const CODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const RX_RPC_URL = "https://fsftbvchnifshndssowe.supabase.co/rest/v1/rpc/hj_claim_login";
const RX_PUBLISHABLE_KEY = "sb_publishable_JqyG8yttNL0nOLEkOiH0Zw_68xKgW7C";

function makeLoginCode(): string {
  const random = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(random, (value) => CODE_ALPHABET[value % CODE_ALPHABET.length] ?? "A").join("");
}

interface RxClaimResult {
  ok?: boolean;
  phone?: string;
  name?: string;
  reason?: string;
  wa_profile?: unknown;
}

async function claimWithWhatsAppBot(code: string): Promise<RxClaimResult> {
  const response = await fetch(RX_RPC_URL, {
    method: "POST",
    headers: {
      apikey: RX_PUBLISHABLE_KEY,
      "Content-Type": "application/json",
      "Content-Profile": "public",
      "Accept-Profile": "public",
    },
    body: JSON.stringify({ p_code: code }),
  });
  const body = await response.text();
  if (!response.ok) {
    console.error(`WhatsApp login RPC failed [${response.status}]: ${body}`);
    throw new Error("WhatsApp verification is temporarily unavailable. Please try again.");
  }
  const parsed = JSON.parse(body) as RxClaimResult | RxClaimResult[];
  return Array.isArray(parsed) ? (parsed[0] ?? { ok: false, reason: "bad_code" }) : parsed;
}

async function bindVerifiedMember(input: {
  deviceKey: string;
  role: MemberRole;
  phone: string;
  whatsappName: string;
  waProfile: WhatsAppProfile | null;
}): Promise<MemberProfile> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { sha256Hex } = await import("./web-push.server");
  const deviceKeyHash = await sha256Hex(input.deviceKey);
  const phone = normalizePhone(input.phone);
  if (!isValidIndianPhone(phone)) throw new Error("WhatsApp returned an invalid Indian mobile number.");
  const name = input.whatsappName.trim().slice(0, 100) || "WhatsApp Member";
  const verifiedAt = new Date().toISOString();

  const [deviceMember, phoneMember] = await Promise.all([
    getMemberForDevice(input.deviceKey),
    supabaseAdmin
      .from("members")
      .select(MEMBER_SELECT)
      .eq("phone", phone)
      .eq("role", input.role)
      .maybeSingle(),
  ]);
  if (phoneMember.error) throw new Error(phoneMember.error.message);

  if (deviceMember && phoneMember.data && deviceMember.id !== phoneMember.data.id) {
    throw new Error("This WhatsApp number is linked to a different profile on this device. Contact the owner for help.");
  }

  const existingMember = deviceMember ?? phoneMember.data;
  const wa = input.role === "seeker" ? input.waProfile : null;
  const proofFields = wa ? { wa_code: wa.code, wa_proof_status: wa.status, wa_has_proof: wa.has_proof, wa_profile: wa } : {};
  const importedFields = wa && (!existingMember || existingMember.titles.length === 0)
    ? mapWhatsAppSeekerProfile(wa) : {};
  if (existingMember) {
    const id = existingMember.id;
    const { data: updated, error } = await supabaseAdmin
      .from("members")
      .update({
        device_key_hash: deviceKeyHash,
        role: input.role,
        phone,
        name: existingMember.name === "WhatsApp Member" ? name : existingMember.name,
        phone_verified_at: verifiedAt,
        ...proofFields,
        ...importedFields,
      })
      .eq("id", id)
      .select(MEMBER_SELECT)
      .single();
    if (error) throw new Error(error.message);
    return mapMemberRow(updated);
  }

  const baseCode = buildMemberCodeBase(input.role, name, []);
  let memberCode = baseCode;
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const candidate = attempt === 0 ? baseCode : `${baseCode}${attempt + 1}`;
    const { data: taken, error } = await supabaseAdmin.from("members").select("id").eq("member_code", candidate).maybeSingle();
    if (error) throw new Error(error.message);
    if (!taken) {
      memberCode = candidate;
      break;
    }
  }

  const { data: created, error } = await supabaseAdmin
    .from("members")
    .insert({
      role: input.role,
      member_code: memberCode,
      name,
      phone,
      phone_verified_at: verifiedAt,
      device_key_hash: deviceKeyHash,
      place: "Karimnagar Town",
      titles: [],
      is_available: false,
      ...proofFields,
      ...importedFields,
    })
    .select(MEMBER_SELECT)
    .single();
  if (error) throw new Error(error.message);
  return mapMemberRow(created);
}

export const createWhatsAppLogin = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ deviceKey: deviceKeySchema, role: roleSchema }).parse(input))
  .handler(async ({ data }): Promise<{ code: string; expiresAt: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sha256Hex } = await import("./web-push.server");
    const deviceKeyHash = await sha256Hex(data.deviceKey);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const code = makeLoginCode();
      const { error } = await supabaseAdmin.from("whatsapp_login_challenges").insert({
        code,
        device_key_hash: deviceKeyHash,
        role: data.role,
        expires_at: expiresAt,
      });
      if (!error) return { code, expiresAt };
      if (error.code !== "23505") throw new Error(error.message);
    }
    throw new Error("Could not create a login code. Please try again.");
  });

export const checkWhatsAppLogin = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ deviceKey: deviceKeySchema, code: z.string().regex(/^[A-Z0-9]{10}$/) }).parse(input),
  )
  .handler(
    async ({ data }): Promise<
      | { ok: true; member: MemberProfile }
      | { ok: false; reason: "not_yet" | "used" | "bad_code" | "expired" }
    > => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { sha256Hex } = await import("./web-push.server");
      const deviceKeyHash = await sha256Hex(data.deviceKey);
      const { data: challenge, error } = await supabaseAdmin
        .from("whatsapp_login_challenges")
        .select("id, code, role, verified_phone, verified_name, wa_profile, expires_at, consumed_at")
        .eq("code", data.code)
        .eq("device_key_hash", deviceKeyHash)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!challenge) return { ok: false, reason: "bad_code" };

      let phone = challenge.verified_phone;
      let whatsappName = challenge.verified_name ?? "";
      let waProfile = parseWhatsAppProfile(challenge.wa_profile);
      if (!phone) {
        if (new Date(challenge.expires_at).getTime() <= Date.now()) return { ok: false, reason: "expired" };
        const claimed = await claimWithWhatsAppBot(challenge.code);
        if (!claimed.ok) {
          const reason = claimed.reason === "used" ? "used" : claimed.reason === "bad_code" ? "bad_code" : "not_yet";
          return { ok: false, reason };
        }
        phone = claimed.phone ?? "";
        whatsappName = claimed.name?.trim() ?? "";
        waProfile = parseWhatsAppProfile(claimed.wa_profile);
        const { error: saveError } = await supabaseAdmin
          .from("whatsapp_login_challenges")
          .update({ verified_phone: normalizePhone(phone), verified_name: whatsappName, wa_profile: waProfile, consumed_at: new Date().toISOString() })
          .eq("id", challenge.id)
          .is("verified_phone", null);
        if (saveError) throw new Error(saveError.message);
      }

      const member = await bindVerifiedMember({
        deviceKey: data.deviceKey,
        role: challenge.role === "employer" ? "employer" : "seeker",
        phone,
        whatsappName,
        waProfile,
      });
      return { ok: true, member };
    },
  );

// One-tap sign-in from the bot (owner, 13 Dec 2026). The bot's Bharose Health Jobs button carries ?wl=<24-character
// secret>; the bot minted it for the WhatsApp number it is talking to (hj_login_link, service role). It works once, for
// 15 minutes, and gives the same answer as the JOBS LOGIN check, so the person lands signed in without a trip back.
const RX_LINK_RPC_URL = "https://fsftbvchnifshndssowe.supabase.co/rest/v1/rpc/hj_claim_link";

export const claimWhatsAppLink = createServerFn({ method: "POST" })
  .inputValidator((input) =>
    z.object({ deviceKey: deviceKeySchema, link: z.string().regex(/^[A-Z2-9]{24}$/) }).parse(input),
  )
  .handler(
    async ({ data }): Promise<
      | { ok: true; member: MemberProfile }
      | { ok: false; reason: "used" | "expired" | "bad_code" | "unavailable" }
    > => {
      const response = await fetch(RX_LINK_RPC_URL, {
        method: "POST",
        headers: {
          apikey: RX_PUBLISHABLE_KEY,
          "Content-Type": "application/json",
          "Content-Profile": "public",
          "Accept-Profile": "public",
        },
        body: JSON.stringify({ p_code: data.link }),
      });
      const body = await response.text();
      if (!response.ok) {
        console.error(`WhatsApp link RPC failed [${response.status}]: ${body}`);
        return { ok: false, reason: "unavailable" };
      }
      const parsed = JSON.parse(body) as (RxClaimResult & { role?: string }) | (RxClaimResult & { role?: string })[];
      const claimed = (Array.isArray(parsed) ? parsed[0] : parsed) ?? { ok: false, reason: "bad_code" };
      if (!claimed.ok || !claimed.phone) {
        const reason = claimed.reason === "used" ? "used" : claimed.reason === "expired" ? "expired" : "bad_code";
        return { ok: false, reason };
      }
      const member = await bindVerifiedMember({
        deviceKey: data.deviceKey,
        role: claimed.role === "employer" ? "employer" : "seeker",
        phone: claimed.phone,
        whatsappName: claimed.name?.trim() ?? "",
        waProfile: parseWhatsAppProfile(claimed.wa_profile),
      });
      return { ok: true, member };
    },
  );
