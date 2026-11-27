import * as React from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { useApp } from "@/lib/app-context";
import { getRoleLabel, type AdminExtrasData, type ChatSourceType, type ChatState } from "@/lib/domain";
import { getAdminChat, getAdminExtras } from "@/lib/urgent-chat.functions";

export function AdminExtras({ pin }: { pin: string }) {
  const { lang } = useApp();
  const extrasFn = useServerFn(getAdminExtras);
  const chatFn = useServerFn(getAdminChat);
  const [data, setData] = React.useState<AdminExtrasData | null>(null);
  const [chat, setChat] = React.useState<ChatState | null>(null);
  const [chatTitle, setChatTitle] = React.useState("");

  const load = React.useCallback(async () => {
    try {
      setData(await extrasFn({ data: { pin } }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load urgent admin data.");
    }
  }, [extrasFn, pin]);
  React.useEffect(() => void load(), [load]);

  const openChat = async (sourceType: ChatSourceType, sourceId: string, reportId: string) => {
    try {
      setChat(await chatFn({ data: { pin, sourceType, sourceId } }));
      setChatTitle(`Report ${reportId.slice(0, 8)} · ${sourceType}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open reported chat.");
    }
  };

  if (!data) return <p className="text-center text-sm font-bold text-muted-foreground">Loading urgent needs, ratings and reports...</p>;
  return (
    <>
      <section className="grid grid-cols-3 gap-3">
        {[[lang === "te" ? "అర్జెంట్" : "Urgent", data.urgentShifts.length], [lang === "te" ? "రేటింగ్‌లు" : "Ratings", data.ratings.length], [lang === "te" ? "రిపోర్టులు" : "Reports", data.reports.length]].map(([label, value]) => (
          <div key={String(label)} className="surface-card rounded-2xl p-4"><p className="text-xs font-bold text-muted-foreground">{label}</p><p className="mt-1 font-display text-3xl font-extrabold text-employer">{value}</p></div>
        ))}
      </section>
      <section className="surface-card space-y-3 rounded-3xl p-5">
        <div className="flex items-center justify-between"><h2 className="text-lg font-extrabold text-foreground">🚨 {lang === "te" ? "అర్జెంట్ షిఫ్టులు" : "Urgent needs"} ({data.urgentShifts.length})</h2><button type="button" onClick={() => void load()} className="flex min-h-11 items-center gap-1 rounded-xl border border-border px-3 text-xs font-bold"><RefreshCw className="size-4" />Refresh</button></div>
        <div className="space-y-3">{data.urgentShifts.length === 0 ? <p className="text-sm text-muted-foreground">No urgent shifts.</p> : data.urgentShifts.map((shift) => (
          <article key={shift.id} className="rounded-2xl border border-border p-4 text-sm">
            <p className="font-extrabold text-foreground">{shift.urgentCode} · {getRoleLabel(shift.roleId, lang)}</p>
            <p className="font-bold text-employer">{shift.employerName} · {shift.employerPhone}</p>
            <p className="text-muted-foreground">{shift.shiftDate} {shift.startTime}–{shift.endTime} · {shift.place} · ₹{shift.payPerShift.toLocaleString("en-IN")}</p>
            <p className="font-bold">{shift.acceptedCount}/{shift.neededCount} accepted · {shift.status}</p>
          </article>
        ))}</div>
      </section>
      <section className="surface-card space-y-3 rounded-3xl p-5">
        <h2 className="text-lg font-extrabold text-foreground">⭐ {lang === "te" ? "రేటింగ్‌లు" : "Ratings"} ({data.ratings.length})</h2>
        <div className="space-y-2">{data.ratings.length === 0 ? <p className="text-sm text-muted-foreground">No ratings.</p> : data.ratings.map((rating) => <div key={rating.id} className="rounded-xl border border-border p-3 text-sm"><span className="font-extrabold text-employer">{rating.rating}★</span> · {rating.raterName} → {rating.ratedName}<span className="block text-xs text-muted-foreground">{rating.urgentCode} · {rating.createdAt.slice(0, 10)}</span></div>)}</div>
      </section>
      <section className="surface-card space-y-3 rounded-3xl p-5">
        <h2 className="text-lg font-extrabold text-foreground">🛡️ {lang === "te" ? "రిపోర్టులు" : "Reports"} ({data.reports.length})</h2>
        <div className="space-y-2">{data.reports.length === 0 ? <p className="text-sm text-muted-foreground">No reports.</p> : data.reports.map((report) => <div key={report.id} className="space-y-2 rounded-xl border border-destructive p-3 text-sm"><p className="font-extrabold">{report.reporterName} → {report.reportedName}</p><p>{report.reason}{report.details ? ` · ${report.details}` : ""}</p><p className="text-xs text-muted-foreground">{report.createdAt}</p><button type="button" onClick={() => void openChat(report.sourceType, report.sourceId, report.id)} className="min-h-11 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground">View private chat</button></div>)}</div>
      </section>
      {chat && <section className="surface-card space-y-3 rounded-3xl p-5"><div className="flex justify-between gap-2"><h2 className="text-sm font-extrabold">{chatTitle}</h2><button type="button" onClick={() => setChat(null)} className="text-xs font-bold text-muted-foreground">Close</button></div><p className="text-xs font-bold text-muted-foreground">Admin read-only · {chat.messages.length} messages</p>{chat.messages.map((message) => <div key={message.id} className="rounded-xl bg-muted p-3 text-sm">{message.kind === "photo" && message.mediaUrl ? <img src={message.mediaUrl} alt="Reported chat" className="max-h-64 rounded-xl" /> : message.kind === "voice" && message.mediaUrl ? <audio controls src={message.mediaUrl} className="w-full" /> : message.kind === "location" ? <a href={message.body} target="_blank" rel="noreferrer" className="font-bold underline">{message.body}</a> : <p>{message.body}</p>}<p className="mt-1 text-xs text-muted-foreground">{message.senderId} · {message.createdAt}</p></div>)}</section>}
    </>
  );
}
