import { supabaseAdmin } from "@/integrations/supabase/client.server";

export interface RatingSummary {
  average: number | null;
  count: number;
}

export async function getRatingSummaries(memberIds: string[]): Promise<Map<string, RatingSummary>> {
  const ids = [...new Set(memberIds.filter(Boolean))];
  const result = new Map<string, RatingSummary>();
  if (ids.length === 0) return result;
  const { data, error } = await supabaseAdmin
    .from("shift_ratings")
    .select("rated_id, rating")
    .in("rated_id", ids)
    .limit(5000);
  if (error) throw new Error(error.message);
  const totals = new Map<string, { sum: number; count: number }>();
  for (const row of data ?? []) {
    const current = totals.get(row.rated_id) ?? { sum: 0, count: 0 };
    current.sum += row.rating;
    current.count += 1;
    totals.set(row.rated_id, current);
  }
  for (const [id, total] of totals) {
    result.set(id, {
      average: Math.round((total.sum / total.count) * 10) / 10,
      count: total.count,
    });
  }
  return result;
}
