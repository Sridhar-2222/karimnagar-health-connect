import * as React from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Bell, Lock, MapPin } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { ChatPanel } from "@/components/ChatPanel";
import { ContactButtons } from "@/components/ContactButtons";
import { ShiftRating } from "@/components/ShiftRating";
import { VoiceInput } from "@/components/VoiceInput";
import { useApp } from "@/lib/app-context";
import { JOB_ROLES, getJobRole, getRoleLabel, isProfileComplete, karimnagarDateKey, type UrgentAvailability, type UrgentShift } from "@/lib/domain";
import { acceptUrgentShift, cancelUrgentAssignment, createUrgentShift, listUrgentShifts, updateAvailableToday, updateUrgentShiftStatus } from "@/lib/urgent-chat.functions";
import { DEMO_URGENT_SHIFTS } from "@/lib/demo-data";
import { Button } from "@/components/ui/button";
import { WhatsAppProofBadge } from "@/components/WhatsAppProofBadge";
import { canSubmitSeekerProof } from "@/lib/whatsapp-profile";

export const Route = createFileRoute("/urgent")({
  validateSearch: (search: Record<string, unknown>): { role?: string } => {
    const role = typeof search["role"] === "string" && search["role"].trim() ? search["role"].trim() : undefined;
    return role ? { role } : {};
  },
  head: () => ({
    meta: [
      { title: "Urgent Healthcare Shifts in Karimnagar — BharoSearch" },
      { name: "description", content: "Anonymous same-day healthcare shifts, instant matching, private chat, and ratings in Karimnagar." },
      { property: "og:title", content: "Urgent Healthcare Shifts — BharoSearch Karimnagar" },
      { property: "og:description", content: "Available today alerts and anonymous urgent shifts with contact revealed only after acceptance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: UrgentPage,
});

function UrgentPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { lang, deviceKey, member, demoMode, pushEnabled, enablePushAlerts } = useApp();
  const listFn = useServerFn(listUrgentShifts);
  const createFn = useServerFn(createUrgentShift);
  const acceptFn = useServerFn(acceptUrgentShift);
  const availableFn = useServerFn(updateAvailableToday);
  const statusFn = useServerFn(updateUrgentShiftStatus);
  const cancelFn = useServerFn(cancelUrgentAssignment);
  const [shifts, setShifts] = React.useState<UrgentShift[]>([]);
  const [availability, setAvailability] = React.useState<UrgentAvailability>({ on: false, titles: [], place: "" });
  const [roleFilter, setRoleFilter] = React.useState(search.role ?? "all");
  const [placeFilter, setPlaceFilter] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [showForm, setShowForm] = React.useState(false);
  const [form, setForm] = React.useState({ roleId: "staff_nurse_female", shiftDate: karimnagarDateKey(), startTime: "20:00", endTime: "08:00", payPerShift: "1500", neededCount: "1", place: member?.place ?? "Karimnagar Town", note: "" });

  const completeEmployer = member?.role === "employer" && isProfileComplete(member);
  const completeSeeker = member?.role === "seeker" && isProfileComplete(member);
  const proofPending = !demoMode && member?.role === "seeker" && !canSubmitSeekerProof(member);

  const load = React.useCallback(async () => {
    if (demoMode) {
      let demo = DEMO_URGENT_SHIFTS;
      if (roleFilter !== "all") demo = demo.filter((shift) => shift.roleId === roleFilter);
      if (placeFilter.trim()) demo = demo.filter((shift) => shift.place.toLowerCase().includes(placeFilter.trim().toLowerCase()));
      setShifts(demo);
      setAvailability({ on: true, titles: member?.titles ?? [], place: member?.place ?? "Karimnagar Town" });
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const result = await listFn({ data: { deviceKey: deviceKey || undefined, roleId: roleFilter, place: placeFilter.trim() || undefined } });
      setShifts(result.shifts);
      setAvailability(result.availability);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load urgent shifts.");
    } finally {
      setLoading(false);
    }
  }, [demoMode, deviceKey, listFn, member?.place, member?.titles, placeFilter, roleFilter]);

  React.useEffect(() => void load(), [load]);
  React.useEffect(() => setRoleFilter(search.role ?? "all"), [search.role]);

  const updateForm = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const postUrgent = async (event: React.FormEvent) => {
    event.preventDefault();
    if (demoMode) {
      toast.success(lang === "te" ? "డెమో అర్జెంట్ షిఫ్ట్ సిద్ధంగా ఉంది" : "Demo urgent shift ready");
      setShowForm(false);
      return;
    }
    setBusyId("create");
    try {
      const result = await createFn({ data: { deviceKey, roleId: form.roleId, shiftDate: form.shiftDate, startTime: form.startTime, endTime: form.endTime, payPerShift: Number(form.payPerShift), neededCount: Number(form.neededCount), place: form.place, note: form.note } });
      toast.success(lang === "te" ? `🚨 ${result.urgentCode} పోస్ట్ అయింది · ${result.notifiedSeekers} మందికి అలర్ట్` : `🚨 ${result.urgentCode} posted · ${result.notifiedSeekers} alerts sent`);
      setShowForm(false);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not post urgent shift.");
    } finally {
      setBusyId(null);
    }
  };

  const toggleAvailability = async () => {
    const next = !availability.on;
    if (next && availability.titles.length === 0) {
      toast.error(lang === "te" ? "కనీసం ఒక ఉద్యోగ శీర్షిక ఎంచుకోండి" : "Select at least one title");
      return;
    }
    if (demoMode) {
      setAvailability((current) => ({ ...current, on: next }));
      return;
    }
    setBusyId("availability");
    try {
      const result = await availableFn({ data: { deviceKey, on: next, titles: availability.titles, place: availability.place } });
      setAvailability(result);
      toast.success(next ? (lang === "te" ? "🟢 ఈరోజు అందుబాటులో ఆన్ — అర్ధరాత్రి వరకు" : "🟢 Available today until midnight") : (lang === "te" ? "ఈరోజు అందుబాటు ఆఫ్" : "Available today off"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update availability.");
    } finally {
      setBusyId(null);
    }
  };

  const accept = async (shift: UrgentShift) => {
    if (!completeSeeker) {
      await navigate({ to: "/join", search: { role: "seeker" } });
      return;
    }
    if (demoMode) {
      setShifts((current) => current.map((item) => item.id === shift.id ? { ...item, myAssignmentId: "demo-assignment-1", myAssignmentStatus: "accepted", acceptedCount: item.acceptedCount + 1, employerName: "Demo Hospital", employerPhone: "9848099887" } : item));
      return;
    }
    setBusyId(shift.id);
    try {
      await acceptFn({ data: { deviceKey, shiftId: shift.id } });
      toast.success(lang === "te" ? "✅ షిఫ్ట్ అంగీకరించబడింది — కాంటాక్ట్ తెరిచింది" : "✅ Shift accepted — contact unlocked");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not accept shift.");
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const changeShiftStatus = async (shift: UrgentShift, status: "open" | "closed") => {
    if (demoMode) return;
    setBusyId(shift.id);
    try {
      await statusFn({ data: { deviceKey, shiftId: shift.id, status } });
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update shift.");
    } finally {
      setBusyId(null);
    }
  };

  const cancelPerson = async (assignmentId: string) => {
    if (!window.confirm(lang === "te" ? "ఈ వ్యక్తిని రద్దు చేసి స్థానం తిరిగి తెరవాలా?" : "Cancel this person and reopen the slot for a replacement?")) return;
    if (demoMode) return;
    setBusyId(assignmentId);
    try {
      await cancelFn({ data: { deviceKey, assignmentId } });
      toast.success(lang === "te" ? "స్థానం తిరిగి తెరవబడింది" : "Slot reopened for a replacement");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not cancel person.");
    } finally {
      setBusyId(null);
    }
  };

  const employerTypeLabel = (shift: UrgentShift) => shift.employerType === "pharmacy" ? (lang === "te" ? "💊 ఫార్మసీ" : "💊 Pharmacy") : shift.employerType === "clinic" ? (lang === "te" ? "🩺 క్లినిక్" : "🩺 Clinic") : (lang === "te" ? "🏥 ఆసుపత్రి" : "🏥 Hospital");

  return (
    <>
      <AppHeader pageKey="urgent" />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-5">
        {member && <WhatsAppProofBadge member={member} lang={lang} />}
        <section className="tile-employer rounded-3xl p-5 text-center">
          <p className="text-4xl">⚡</p>
          <h1 className="mt-1 text-2xl font-extrabold text-foreground">{lang === "te" ? "ఈరోజు / అర్జెంట్ షిఫ్టులు" : "Today / Urgent shifts"}</h1>
          <p className="mt-1 flex items-center justify-center gap-1.5 text-xs font-bold text-muted-foreground"><Lock className="size-3.5" />{lang === "te" ? "Accept అయ్యే వరకు పేరు మరియు ఫోన్ దాగి ఉంటాయి" : "Names and phones stay hidden until acceptance"}</p>
        </section>

        {completeSeeker && <section className="surface-card space-y-3 rounded-2xl p-4">
          <div className="flex items-center justify-between gap-3"><div><h2 className="text-base font-extrabold text-foreground">🟢 {lang === "te" ? "ఈరోజు అందుబాటులో" : "Available today"}</h2><p className="text-xs font-medium text-muted-foreground">{lang === "te" ? "కరీంనగర్ అర్ధరాత్రి తర్వాత ఆటోమేటిక్ ఆఫ్" : "Automatically expires at Karimnagar midnight"}</p></div><button type="button" disabled={busyId === "availability"} onClick={() => void toggleAvailability()} className={`min-h-12 rounded-xl border-2 px-4 text-sm font-extrabold ${availability.on ? "border-seeker bg-seeker text-seeker-foreground" : "border-border bg-secondary text-secondary-foreground"}`}>{availability.on ? "ON" : "OFF"}</button></div>
          <div><p className="mb-2 text-xs font-extrabold text-muted-foreground">{lang === "te" ? "ఈరోజు ఉద్యోగ శీర్షికలు" : "Titles for today"}</p><div className="flex flex-wrap gap-2">{(member.titles ?? []).map((id) => { const selected = availability.titles.includes(id); return <button key={id} type="button" onClick={() => setAvailability((current) => ({ ...current, titles: selected ? current.titles.filter((title) => title !== id) : [...current.titles, id] }))} className={`min-h-11 rounded-xl border-2 px-3 text-xs font-extrabold ${selected ? "border-seeker bg-seeker-soft text-seeker" : "border-border bg-card text-muted-foreground"}`}>{getJobRole(id).icon} {getRoleLabel(id, lang)}</button>; })}</div></div>
          <VoiceInput value={availability.place} onChange={(place) => setAvailability((current) => ({ ...current, place }))} ariaLabel={lang === "te" ? "ఈరోజు ప్రాంతం" : "Place today"} placeholder={lang === "te" ? "ఈరోజు ఊరు / పట్టణం" : "Today's place"} />
          <button type="button" onClick={() => void enablePushAlerts()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-seeker-border bg-seeker-soft text-sm font-extrabold text-seeker"><Bell className="size-4" />{pushEnabled ? (lang === "te" ? "అలర్ట్‌లు ఆన్" : "Alerts on") : (lang === "te" ? "అర్జెంట్ అలర్ట్‌లు ఆన్ చేయండి" : "Turn on urgent alerts")}</button>
        </section>}

        {completeEmployer && <section className="surface-card space-y-3 rounded-3xl p-4">
          <button type="button" onClick={() => setShowForm((value) => !value)} className="tap-target w-full rounded-2xl bg-employer px-5 text-lg font-extrabold text-employer-foreground">🚨 {lang === "te" ? "అర్జెంట్ సిబ్బంది కావాలి" : "Urgent need"}</button>
          {showForm && <form onSubmit={postUrgent} className="space-y-3 border-t border-border pt-4">
            <select aria-label={lang === "te" ? "ఉద్యోగ శీర్షిక" : "Job title"} value={form.roleId} onChange={(event) => updateForm("roleId", event.target.value)} className="tap-target w-full rounded-xl border-2 border-input bg-card px-3 text-base font-bold text-foreground">{JOB_ROLES.map((role) => <option key={role.id} value={role.id}>{role.icon} {lang === "te" ? role.nameTe : role.nameEn}</option>)}</select>
            <label className="block text-xs font-extrabold text-muted-foreground">{lang === "te" ? "తేదీ" : "Date"}<input type="date" required min={karimnagarDateKey()} value={form.shiftDate} onChange={(event) => updateForm("shiftDate", event.target.value)} className="tap-target mt-1 w-full rounded-xl border-2 border-input bg-card px-3 text-base font-bold text-foreground" /></label>
            <div className="grid grid-cols-2 gap-3"><label className="text-xs font-extrabold text-muted-foreground">{lang === "te" ? "ప్రారంభం" : "Start"}<input type="time" required value={form.startTime} onChange={(event) => updateForm("startTime", event.target.value)} className="tap-target mt-1 w-full rounded-xl border-2 border-input bg-card px-3 text-base font-bold text-foreground" /></label><label className="text-xs font-extrabold text-muted-foreground">{lang === "te" ? "ముగింపు" : "End"}<input type="time" required value={form.endTime} onChange={(event) => updateForm("endTime", event.target.value)} className="tap-target mt-1 w-full rounded-xl border-2 border-input bg-card px-3 text-base font-bold text-foreground" /></label></div>
            <VoiceInput value={form.payPerShift} onChange={(value) => updateForm("payPerShift", value)} type="number" digitsOnly ariaLabel={lang === "te" ? "షిఫ్ట్ జీతం" : "Pay per shift"} placeholder={lang === "te" ? "ఒక షిఫ్ట్‌కు ₹" : "Pay per shift ₹"} required />
            <VoiceInput value={form.neededCount} onChange={(value) => updateForm("neededCount", value)} type="number" digitsOnly ariaLabel={lang === "te" ? "ఎంత మంది కావాలి" : "Number needed"} placeholder={lang === "te" ? "ఎంత మంది కావాలి" : "Number needed"} required />
            <VoiceInput value={form.place} onChange={(value) => updateForm("place", value)} ariaLabel={lang === "te" ? "షిఫ్ట్ ప్రాంతం" : "Shift place"} placeholder={lang === "te" ? "ఊరు / పట్టణం" : "Village / town"} required />
            <VoiceInput value={form.note} onChange={(value) => updateForm("note", value)} ariaLabel={lang === "te" ? "చిన్న గమనిక" : "Short note"} placeholder={lang === "te" ? "చిన్న గమనిక (ఐచ్ఛికం)" : "Short note (optional)"} maxLength={300} />
            <button type="submit" disabled={busyId === "create"} className="tap-target w-full rounded-2xl bg-employer text-lg font-extrabold text-employer-foreground disabled:opacity-60">{busyId === "create" ? "..." : (lang === "te" ? "🚨 అర్జెంట్ షిఫ్ట్ పోస్ట్ చేయండి" : "🚨 Post urgent shift")}</button>
          </form>}
        </section>}

        {!completeEmployer && !completeSeeker && <Link to="/join" search={{ role: "seeker" }} className="tile-seeker flex min-h-14 items-center justify-center rounded-2xl px-4 text-center text-sm font-extrabold text-foreground">📲 {lang === "te" ? "Accept చేయడానికి WhatsApp లాగిన్" : "Log in with WhatsApp to accept"}</Link>}

        <section className="surface-card grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-2">
          <select aria-label={lang === "te" ? "శీర్షిక ఫిల్టర్" : "Title filter"} value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} className="tap-target rounded-xl border-2 border-input bg-card px-3 text-base font-bold text-foreground"><option value="all">{lang === "te" ? "అన్ని శీర్షికలు" : "All titles"}</option>{JOB_ROLES.map((role) => <option key={role.id} value={role.id}>{role.icon} {lang === "te" ? role.nameTe : role.nameEn}</option>)}</select>
          <VoiceInput value={placeFilter} onChange={setPlaceFilter} ariaLabel={lang === "te" ? "ప్రాంతం ఫిల్టర్" : "Place filter"} placeholder={lang === "te" ? "ఊరు వెతకండి..." : "Filter by place..."} />
        </section>

        {loading ? <p className="py-10 text-center font-bold text-muted-foreground">{lang === "te" ? "అర్జెంట్ షిఫ్టులు లోడ్ అవుతున్నాయి..." : "Loading urgent shifts..."}</p> : shifts.length === 0 ? <div className="surface-card rounded-3xl p-8 text-center font-extrabold text-muted-foreground">{lang === "te" ? "ప్రస్తుతం అర్జెంట్ షిఫ్టులు లేవు" : "No urgent shifts right now"}</div> : <div className="space-y-4">{shifts.map((shift) => {
          const role = getJobRole(shift.roleId);
          const acceptedAssignmentId = shift.myAssignmentStatus === "accepted" ? shift.myAssignmentId : null;
          return <article key={shift.id} className="surface-card space-y-4 rounded-3xl p-5">
            <div className="flex items-start justify-between gap-3"><div className="flex items-start gap-3"><span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-employer-soft text-3xl">{role.icon}</span><div><h2 className="text-xl font-extrabold text-foreground">{getRoleLabel(shift.roleId, lang)}</h2><p className="text-sm font-bold text-employer">{employerTypeLabel(shift)}</p><p className="font-display text-xs font-extrabold text-muted-foreground">{shift.urgentCode}</p></div></div><span className="rounded-xl bg-accent px-3 py-1 text-xs font-extrabold text-accent-foreground">{shift.acceptedCount}/{shift.neededCount} {lang === "te" ? "నిండాయి" : "filled"}</span></div>
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-background p-3 text-sm font-bold"><p>📅 {shift.shiftDate}</p><p>🕒 {shift.startTime}–{shift.endTime}</p><p className="text-lg font-extrabold text-seeker">₹{shift.payPerShift.toLocaleString("en-IN")}<span className="text-xs">/{lang === "te" ? "షిఫ్ట్" : "shift"}</span></p><p className="flex items-center gap-1"><MapPin className="size-4 text-primary" />{shift.place}</p></div>
            <div className="flex flex-wrap gap-2 text-xs font-bold text-muted-foreground"><span>{shift.status === "open" ? "🟢 Open" : shift.status === "filled" ? "✅ Filled" : "Closed"}</span>{shift.employerRatingCount > 0 && <span>⭐ {shift.employerRatingAvg} ({shift.employerRatingCount})</span>}</div>
            {shift.note && <p className="rounded-xl bg-muted p-3 text-sm font-medium text-foreground">{shift.note}</p>}

            {!completeEmployer && acceptedAssignmentId && shift.employerName && shift.employerPhone && <div className="space-y-3 rounded-2xl border border-seeker-border bg-seeker-soft p-3"><p className="font-extrabold text-seeker">✅ {lang === "te" ? "మ్యాచ్ — కాంటాక్ట్ తెరిచింది" : "Matched — contact unlocked"}</p><p className="text-lg font-extrabold text-foreground">{shift.employerName}</p><ContactButtons phone={shift.employerPhone} whatsappText={`Namaste ${shift.employerName}, regarding ${shift.urgentCode} on BharoSearch Health Jobs.`} /><ChatPanel sourceType="urgent" sourceId={acceptedAssignmentId} /><ShiftRating assignmentId={acceptedAssignmentId} shiftDate={shift.shiftDate} startTime={shift.startTime} endTime={shift.endTime} myRating={shift.myRating} onRated={() => void load()} /></div>}
            {!completeEmployer && !acceptedAssignmentId && <Button type="button" disabled={proofPending || shift.status !== "open" || busyId === shift.id} onClick={() => void accept(shift)} className="tap-target h-auto w-full whitespace-normal rounded-2xl bg-seeker px-5 py-3 text-lg font-extrabold text-seeker-foreground disabled:bg-muted disabled:text-muted-foreground">{proofPending ? (lang === "te" ? "రుజువు పరిశీలన పెండింగ్" : "Proof check pending") : shift.status === "open" ? (lang === "te" ? "✅ Accept — కాంటాక్ట్ చూడండి" : "✅ Accept — reveal contact") : (lang === "te" ? "స్థానాలు నిండాయి" : "Slots filled")}</Button>}

            {completeEmployer && <div className="space-y-3 border-t border-border pt-3"><div className="flex gap-2">{shift.status === "closed" ? <button type="button" onClick={() => void changeShiftStatus(shift, "open")} className="min-h-11 rounded-xl border-2 border-seeker-border bg-seeker-soft px-4 text-sm font-extrabold text-seeker">{lang === "te" ? "తిరిగి తెరవండి" : "Reopen"}</button> : <button type="button" onClick={() => void changeShiftStatus(shift, "closed")} className="min-h-11 rounded-xl border-2 border-border px-4 text-sm font-extrabold text-muted-foreground">{lang === "te" ? "షిఫ్ట్ మూసివేయండి" : "Close shift"}</button>}</div>{shift.assignments.length === 0 ? <p className="text-sm font-bold text-muted-foreground">{lang === "te" ? "ఇంకా ఎవరూ Accept చేయలేదు" : "No one has accepted yet"}</p> : shift.assignments.map((assignment) => <div key={assignment.id} className="space-y-3 rounded-2xl border border-border p-4"><div className="flex justify-between gap-2"><div><p className="text-lg font-extrabold text-foreground">{assignment.name ?? assignment.candidateCode}</p><p className="text-xs font-bold text-primary">{assignment.titles.map((id) => getRoleLabel(id, lang)).join(" · ")}</p><p className="text-xs font-bold text-muted-foreground">{assignment.place}{assignment.ratingCount > 0 ? ` · ⭐ ${assignment.ratingAvg} (${assignment.ratingCount})` : ""}</p></div><span className="text-xs font-extrabold text-muted-foreground">{assignment.status}</span></div>{assignment.status === "accepted" && assignment.phone && assignment.name && <><ContactButtons phone={assignment.phone} whatsappText={`Namaste ${assignment.name}, regarding ${shift.urgentCode} on BharoSearch Health Jobs.`} /><ChatPanel sourceType="urgent" sourceId={assignment.id} /><ShiftRating assignmentId={assignment.id} shiftDate={shift.shiftDate} startTime={shift.startTime} endTime={shift.endTime} myRating={assignment.myRating} onRated={() => void load()} /><button type="button" onClick={() => void cancelPerson(assignment.id)} className="min-h-11 w-full rounded-xl border-2 border-destructive text-sm font-extrabold text-destructive">{lang === "te" ? "రద్దు / మార్పు" : "Cancel / replace person"}</button></>}</div>)}</div>}
          </article>;
        })}</div>}
      </main>
    </>
  );
}
