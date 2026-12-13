import * as React from "react";
import { tr } from "@/lib/i18n";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useApp } from "@/lib/app-context";
import { canRateUrgentShift } from "@/lib/domain";
import { rateUrgentShift } from "@/lib/urgent-chat.functions";

export function ShiftRating({
  assignmentId,
  shiftDate,
  startTime,
  endTime,
  myRating,
  onRated,
}: {
  assignmentId: string;
  shiftDate: string;
  startTime: string;
  endTime: string;
  myRating: number | null;
  onRated: () => void;
}) {
  const { lang, deviceKey, demoMode } = useApp();
  const rateFn = useServerFn(rateUrgentShift);
  const [saving, setSaving] = React.useState(false);
  const canRate = canRateUrgentShift(shiftDate, startTime, endTime);

  const rate = async (rating: number) => {
    if (demoMode) {
      toast.success(lang === "te" ? `డెమో రేటింగ్ ${rating}★` : `Demo rating ${rating}★`);
      return;
    }
    setSaving(true);
    try {
      await rateFn({ data: { deviceKey, assignmentId, rating } });
      toast.success(lang === "te" ? `${rating}★ రేటింగ్ నమోదయింది` : `${rating}★ rating saved`);
      onRated();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save rating.");
    } finally {
      setSaving(false);
    }
  };

  if (myRating) return <p className="rounded-xl bg-accent p-2.5 text-center text-sm font-extrabold text-accent-foreground">{tr(lang, "మీ రేటింగ్", "Your rating")}: {"★".repeat(myRating)}{"☆".repeat(5 - myRating)}</p>;
  if (!canRate) return <p className="text-center text-xs font-bold text-muted-foreground">{tr(lang, "షిఫ్ట్ ముగిసిన తర్వాత ⭐ రేటింగ్ ఇవ్వవచ్చు", "Rate each other after the shift ends")}</p>;
  return (
    <div className="rounded-xl bg-accent p-2 text-center">
      <p className="text-xs font-extrabold text-accent-foreground">{tr(lang, "ఒక్క ట్యాప్‌లో రేటింగ్", "One-tap rating")}</p>
      <div className="mt-1 grid grid-cols-5 gap-1" aria-label={tr(lang, "1 నుండి 5 నక్షత్రాలు", "1 to 5 stars")}>
        {[1, 2, 3, 4, 5].map((rating) => <button key={rating} type="button" disabled={saving} onClick={() => void rate(rating)} aria-label={`${rating} stars`} className="min-h-11 rounded-lg text-2xl text-employer active:scale-95">★</button>)}
      </div>
    </div>
  );
}
