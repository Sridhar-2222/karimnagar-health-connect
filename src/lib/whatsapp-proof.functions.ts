import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const setWhatsAppProofOverride = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ pin: z.string().trim().min(1).max(64), memberId: z.string().uuid(), approved: z.boolean() }).parse(input))
  .handler(async ({ data }) => {
    const expected = process.env["ADMIN_PIN"]?.trim();
    const { timingSafeEqual } = await import("./web-push.server");
    if (!expected || !timingSafeEqual(data.pin, expected)) throw new Error("Incorrect admin PIN.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: member, error } = await supabaseAdmin.from("members")
      .update({ wa_proof_override: data.approved }).eq("id", data.memberId).eq("role", "seeker")
      .not("wa_code", "is", null).select("id").maybeSingle();
    if (error) throw new Error(error.message);
    if (!member) throw new Error("WhatsApp seeker profile not found.");
    return { saved: true };
  });