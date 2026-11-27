import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendWebPush } from "./web-push.server";

export async function sendMemberPush(
  memberIds: string[],
  message: { title: string; body: string; url: string },
): Promise<number> {
  const ids = [...new Set(memberIds)].filter(Boolean);
  if (ids.length === 0) return 0;
  const { data: subs, error } = await supabaseAdmin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .in("member_id", ids)
    .eq("enabled", true);
  if (error) throw new Error(error.message);

  let sent = 0;
  for (const sub of subs ?? []) {
    const result = await sendWebPush(sub, message);
    if (result.ok) sent += 1;
    if (result.gone) {
      await supabaseAdmin.from("push_subscriptions").delete().eq("id", sub.id);
    }
  }
  return sent;
}
